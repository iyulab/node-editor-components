import { invertedEffects, isolateHistory } from '@codemirror/commands';
import { type ChangeSpec, type EditorState, type Extension, Facet, StateEffect, StateField, Transaction } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, WidgetType } from '@codemirror/view';
import { diffLines, mergeLines } from './diff.js';
import { markdownOptions, type MarkdownWords } from './options.js';
import { element } from './widgets.js';

export type ConflictChoice = 'mine' | 'theirs' | 'both';

/** Lines that were changed here and elsewhere, each in its own way. What was typed here stays the text until one is chosen. */
export interface MarkdownConflict {
  id: number;
  /** The first and the last line here, from 1. `to` is `from - 1` when the lines were removed here. */
  from: number;
  to: number;
  mine: string;
  theirs: string;
  /** Who made the other change. */
  by: string;
}

export interface MergeResult {
  /** Lines the other change brought in. */
  changed: number;
  conflicts: MarkdownConflict[];
}

interface Conflict {
  id: number;
  /** The start of the first and the end of the last line; where the lines were removed, one position twice. */
  from: number;
  to: number;
  gone: false | 'after' | 'before';
  theirs: readonly string[];
  by: string;
  /** The page asks the person itself. */
  silent: boolean;
}

const splitLines = (text: string) => text.split(/\r\n?|\n/);
const docLines = (state: EditorState) => [...state.doc.iterLines()];

const setSavedText = StateEffect.define<readonly string[]>();
const saved = StateField.define<readonly string[] | null>({
  create: () => null,
  update: (value, tr) => tr.effects.reduce((v, e) => (e.is(setSavedText) ? e.value : v), value),
});

const markChanged = StateEffect.define<readonly number[]>();
const clearChanged = StateEffect.define<null>();
const changedLine = Decoration.line({ class: 'cm-lp-changed' });
const changedLines = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    let next = value.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(clearChanged)) next = Decoration.none;
      if (effect.is(markChanged)) next = next.update({ add: effect.value.map((at) => changedLine.range(at)), sort: true });
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const mapConflict = (c: Conflict, changes: { mapPos(pos: number, assoc?: number): number }): Conflict =>
  ({ ...c, from: changes.mapPos(c.from, c.gone ? 1 : -1), to: changes.mapPos(c.to, 1) });
const addConflicts = StateEffect.define<readonly Conflict[]>({ map: (value, changes) => value.map((c) => mapConflict(c, changes)) });
const removeConflict = StateEffect.define<number>();

const conflicts = StateField.define<readonly Conflict[]>({
  create: () => [],
  update(value, tr) {
    let next = tr.docChanged && value.length ? value.map((c) => mapConflict(c, tr.changes)) : value;
    for (const effect of tr.effects) {
      if (effect.is(removeConflict)) next = next.filter((c) => c.id !== effect.value);
      // A newer change to the same lines takes the older one's place.
      if (effect.is(addConflicts)) next = [...next.filter((c) => !effect.value.some((n) => n.from <= c.to && n.to >= c.from)), ...effect.value];
    }
    return next;
  },
  provide: (field) => EditorView.decorations.compute([field, markdownOptions, 'doc'], (state) => {
    const { words } = state.facet(markdownOptions);
    return Decoration.set(state.field(field).filter((c) => !c.silent).map((c) => {
      const at = state.doc.lineAt(c.to), before = c.gone === 'before';
      return Decoration.widget({ widget: new ConflictWidget(describe(state, c), words, state.readOnly), block: true, side: before ? -1 : 2 }).range(before ? at.from : at.to);
    }), true);
  }),
});

/** Called when a choice is made in the editor. */
export const conflictListener = Facet.define<(conflict: MarkdownConflict, choice: ConflictChoice) => void>();

function lineRange(state: EditorState, c: Conflict): { from: number; to: number } {
  const first = state.doc.lineAt(c.from).number - 1;
  if (c.gone) return c.gone === 'after' ? { from: first + 1, to: first + 1 } : { from: first, to: first };
  return { from: first, to: state.doc.lineAt(c.to).number };
}

function describe(state: EditorState, c: Conflict): MarkdownConflict {
  const { from, to } = lineRange(state, c);
  const mine = c.gone ? '' : state.sliceDoc(state.doc.line(from + 1).from, state.doc.line(to).to);
  return { id: c.id, from: from + 1, to, mine, theirs: c.theirs.join('\n'), by: c.by };
}

/** The change that puts `lines` in place of the lines `from…to` (0-based, `to` excluded), touching only the letters that differ. */
function replaceLines(state: EditorState, from: number, to: number, lines: readonly string[]): ChangeSpec {
  const { doc } = state, insert = lines.join('\n');
  if (from === to) {
    if (!lines.length) return [];
    return from < doc.lines ? { from: doc.line(from + 1).from, insert: state.toText(`${insert}\n`) } : { from: doc.length, insert: state.toText(`\n${insert}`) };
  }
  let start = doc.line(from + 1).from, end = doc.line(to).to;
  if (!lines.length) {
    if (to < doc.lines) end++;
    else if (start > 0) start--;
    return { from: start, to: end };
  }
  const old = doc.sliceString(start, end);
  let head = 0, tail = 0;
  while (head < old.length && head < insert.length && old[head] === insert[head]) head++;
  while (tail < old.length - head && tail < insert.length - head && old[old.length - 1 - tail] === insert[insert.length - 1 - tail]) tail++;
  // Half of a surrogate pair is no letter.
  const isHigh = (s: string, i: number) => i >= 0 && (s.charCodeAt(i) & 0xfc00) === 0xd800;
  if (isHigh(old, head - 1) || isHigh(insert, head - 1)) head--;
  if (tail && (isHigh(old, old.length - tail - 1) || isHigh(insert, insert.length - tail - 1))) tail--;
  return { from: start + head, to: end - tail, insert: state.toText(insert.slice(head, insert.length - tail)) };
}

class ConflictWidget extends WidgetType {
  constructor(readonly conflict: MarkdownConflict, readonly words: MarkdownWords, readonly locked: boolean) { super(); }
  override eq({ conflict: c, words, locked }: ConflictWidget) {
    return c.id === this.conflict.id && c.mine === this.conflict.mine && words === this.words && locked === this.locked;
  }
  toDOM(view: EditorView) {
    const { conflict: { id, mine, theirs, by }, words } = this;
    const title = element('div', 'cm-lp-panel-title', words.conflict(by));
    const side = (label: string, text: string) => element('div', 'cm-lp-panel-side', element('span', 'cm-lp-panel-label', label), text || words.removed);
    const button = (label: string, choice: ConflictChoice) => {
      const el = element('button', 'cm-lp-button', label) as HTMLButtonElement;
      el.type = 'button';
      el.disabled = this.locked;
      el.addEventListener('click', () => {
        resolveConflict(view, id, choice);
        view.focus();
      });
      return el;
    };
    const panel = element('div', 'cm-lp-panel', title,
      element('div', 'cm-lp-panel-sides', side(words.mine, mine), side(words.theirs(by), theirs)),
      element('div', 'cm-lp-actions', button(words.keepMine, 'mine'), button(words.takeTheirs(by), 'theirs'), button(words.keepBoth, 'both')));
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', words.conflict(by));
    return panel;
  }
  override ignoreEvent() { return true; }
}

/** The conflicts nobody has chosen for yet. */
export function openConflicts(state: EditorState): MarkdownConflict[] {
  return (state.field(conflicts, false) ?? []).map((c) => describe(state, c));
}

/** Settles a conflict. It is one edit of the person: undo brings the lines and the question back. */
export function resolveConflict(view: EditorView, id: number, choice: ConflictChoice): boolean {
  const { state } = view, conflict = state.field(conflicts).find((c) => c.id === id);
  if (!conflict || state.readOnly) return false;
  const described = describe(state, conflict), { from, to } = lineRange(state, conflict);
  const changes = choice === 'mine' ? [] : replaceLines(state, choice === 'both' ? to : from, to, conflict.theirs);
  view.dispatch({ changes, effects: removeConflict.of(id), annotations: isolateHistory.of('full'), userEvent: 'input.merge', scrollIntoView: true });
  for (const listener of state.facet(conflictListener)) listener(described, choice);
  return true;
}

/** Tells what the page has stored last. Changes from elsewhere are told from the person's own by it. */
export function setSaved(view: EditorView, text: string): void {
  view.dispatch({ effects: setSavedText.of(splitLines(text)) });
}

/** The lines that differ from what was stored last: how many, and their text. */
export function unsavedLines(state: EditorState): { count: number; text: string; positions: number[] } {
  const base = state.field(saved, false), positions: number[] = [];
  if (!base) return { count: 0, text: '', positions };
  const now = docLines(state), text: string[] = [];
  let count = 0;
  for (const change of diffLines(base, now)) {
    count += Math.max(change.toA - change.fromA, change.toB - change.fromB);
    text.push(...now.slice(change.fromB, change.toB));
    for (let n = change.fromB; n < change.toB; n++) positions.push(state.doc.line(n + 1).from);
  }
  return { count, text: text.join('\n'), positions };
}

let last = 0;

/**
 * Brings in the text as it is now where it is stored, after someone else changed it. Lines only they changed are replaced
 * where they stand — the cursor, the selection and the undo history stay the person's; lines both changed become a conflict
 * ({@link MarkdownConflict}). `text` counts as stored from then on. While a word is being composed it waits for its end.
 *
 * @param options.claim - asked for each conflict; `true` keeps the editor's own question away, and the page settles it with
 * {@link resolveConflict}.
 */
export async function mergeExternal(
  view: EditorView, text: string, options: { by?: string; claim?: (conflict: MarkdownConflict) => boolean } = {},
): Promise<MergeResult> {
  await composed(view);
  const { state } = view, mine = docLines(state), theirs = splitLines(text);
  const merged = mergeLines(state.field(saved) ?? mine, mine, theirs);
  const by = options.by ?? state.facet(markdownOptions).words.someone;
  const changes = state.changes(merged.changes.map((c) => replaceLines(state, c.from, c.to, c.lines)));

  const found = merged.conflicts.map(({ from, to, theirs: lines }): Conflict => {
    const gone = from < to ? false : from > 0 ? 'after' : 'before';
    const at = gone === 'after' ? state.doc.line(from).to : gone ? 0 : state.doc.line(from + 1).from;
    const conflict: Conflict = { id: ++last, from: at, to: gone ? at : state.doc.line(to).to, gone, theirs: lines, by, silent: false };
    return { ...conflict, silent: options.claim?.(describe(state, conflict)) ?? false };
  });

  const after = changes.apply(state.doc), marks = new Set<number>();
  let changed = 0, shift = 0;
  for (const { from, to, lines } of merged.changes) {
    changed += Math.max(to - from, lines.length);
    for (let n = from + shift; n < from + shift + Math.max(1, lines.length); n++) marks.add(after.line(Math.min(n + 1, after.lines)).from);
    shift += lines.length - (to - from);
  }
  view.dispatch({
    changes,
    effects: [
      setSavedText.of(theirs),
      clearChanged.of(null),
      markChanged.of([...marks].sort((a, b) => a - b)),
      addConflicts.of(found.map((c) => mapConflict(c, changes))),
    ],
    annotations: [Transaction.addToHistory.of(false), Transaction.remote.of(true)],
  });
  return { changed, conflicts: found.map((c) => describe(view.state, view.state.field(conflicts).find((now) => now.id === c.id) ?? c)) };
}

/** When no word is being composed: re-drawing the text in between would break the letter or enter it twice. */
function composed(view: EditorView): Promise<void> | undefined {
  if (!view.composing && !view.compositionStarted) return undefined;
  return new Promise((resolve) => {
    view.contentDOM.addEventListener('compositionend', () => setTimeout(resolve, 50), { once: true });
  }).then(() => composed(view));
}

/** Takes the bands off the lines the last {@link mergeExternal} brought in. */
export function clearChangeMarks(view: EditorView): void {
  view.dispatch({ effects: clearChanged.of(null) });
}

/** The start of the next stretch of changed lines after `pos`, around the end; `null` when none is marked. */
export function nextChange(state: EditorState, pos: number): number | null {
  const starts: number[] = [];
  let line = -1;
  for (const cursor = state.field(changedLines).iter(); cursor.value; cursor.next()) {
    const { number } = state.doc.lineAt(cursor.from);
    if (number !== line + 1) starts.push(cursor.from);
    line = number;
  }
  return starts.find((at) => at > pos) ?? starts[0] ?? null;
}

const unsavedLine = Decoration.line({ class: 'cm-lp-unsaved' });

/** Marks the lines that are not stored yet, for the time storing fails or the text was locked. */
export const showUnsaved: Extension = EditorView.decorations.compute(['doc', saved], (state) =>
  Decoration.set(unsavedLines(state).positions.map((at) => unsavedLine.range(at))));

/** Changes from elsewhere: {@link mergeExternal} needs it. `savedText` is what is stored now. */
export function externalChanges(savedText: string): Extension {
  return [
    saved.init(() => splitLines(savedText)),
    changedLines,
    conflicts,
    invertedEffects.of((tr) => tr.effects.flatMap((effect): StateEffect<unknown>[] => {
      if (effect.is(removeConflict)) return [addConflicts.of(tr.startState.field(conflicts).filter((c) => c.id === effect.value))];
      return effect.is(addConflicts) && !tr.annotation(Transaction.remote) ? effect.value.map((c) => removeConflict.of(c.id)) : [];
    })),
  ];
}
