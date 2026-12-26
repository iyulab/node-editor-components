import { syntaxTree } from '@codemirror/language';
import { type EditorState, type Extension, StateEffect, StateField, type Transaction } from '@codemirror/state';
import { EditorView, ViewPlugin } from '@codemirror/view';
import { frontMatterLines } from './front-matter.js';
import { readingMode } from './options.js';

export type MarkdownBlockKind = 'front-matter' | 'code' | 'math' | 'table' | 'quote' | 'html' | 'line';

/** A stretch of whole lines that is shown, opened and moved as one. `to` is the end of its last line. */
export interface MarkdownBlock { kind: MarkdownBlockKind; from: number; to: number }

const KIND: Record<string, MarkdownBlockKind> = {
  FencedCode: 'code',
  CodeBlock: 'code',
  BlockMath: 'math',
  Table: 'table',
  Blockquote: 'quote',
  HTMLBlock: 'html',
  CommentBlock: 'html',
  ProcessingInstructionBlock: 'html',
};
/** Nodes that can hold blocks. */
const HOLDS = new Set(['Document', 'BulletList', 'OrderedList', 'ListItem']);

function readBlocks(state: EditorState): MarkdownBlock[] {
  const { doc } = state;
  const blocks: MarkdownBlock[] = [];
  const front = frontMatterLines(doc);
  if (front) blocks.push({ kind: 'front-matter', from: 0, to: doc.line(front).to });
  let end = blocks.length ? blocks[0].to : -1;
  syntaxTree(state).iterate({
    enter(node) {
      if (HOLDS.has(node.name)) return true;
      const kind = KIND[node.name];
      if (!kind) return false;
      const from = doc.lineAt(node.from).from, to = doc.lineAt(node.to).to;
      if (from > end) {
        blocks.push({ kind, from, to });
        end = to;
      }
      return false;
    },
  });
  return blocks;
}

/** Whether the parser has got further since the last transaction — it works on in idle time. */
export function treeChanged(tr: Transaction): boolean {
  return syntaxTree(tr.startState) !== syntaxTree(tr.state);
}

/** The blocks of more than one line, or that are drawn as one, in order. Every other line is a block of its own. */
export const markdownBlocks = StateField.define<readonly MarkdownBlock[]>({
  create: readBlocks,
  update: (value, tr) => (tr.docChanged || treeChanged(tr) ? readBlocks(tr.state) : value),
});

/** The block the line at `pos` belongs to. */
export function blockAt(state: EditorState, pos: number): MarkdownBlock {
  const blocks = state.field(markdownBlocks);
  let low = 0, high = blocks.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1, block = blocks[mid];
    if (block.to < pos) low = mid + 1;
    else if (block.from > pos) high = mid - 1;
    else return block;
  }
  const line = state.doc.lineAt(pos);
  return { kind: 'line', from: line.from, to: line.to };
}

const focusChanged = StateEffect.define<boolean>();
const pointerHeld = StateEffect.define<boolean>();

interface Opened { focused: boolean; held: boolean; ranges: readonly { from: number; to: number }[] }

function openRanges(state: EditorState): Opened['ranges'] {
  if (state.facet(readingMode)) return [];
  return state.selection.ranges.map((r) => ({ from: blockAt(state, r.from).from, to: blockAt(state, r.to).to }));
}

/**
 * The stretches that show their source: the blocks the selection touches, while the editor has the focus. They do not change
 * while the mouse button is down — a line that opened under the pointer would shift its text and turn a click into a selection.
 */
export const openBlocks = StateField.define<Opened>({
  create: () => ({ focused: false, held: false, ranges: [] }),
  update(value, tr) {
    let { focused, held } = value;
    for (const effect of tr.effects) {
      if (effect.is(focusChanged)) focused = effect.value;
      if (effect.is(pointerHeld)) held = effect.value;
    }
    const changed = focused !== value.focused || held !== value.held;
    if (!changed && !tr.docChanged && !tr.selection && !treeChanged(tr) && tr.startState.facet(readingMode) === tr.state.facet(readingMode)) return value;
    if (held && !tr.docChanged) return { focused, held, ranges: value.ranges };
    const ranges = focused ? openRanges(tr.state) : [];
    const same = ranges.length === value.ranges.length && ranges.every((r, i) => r.from === value.ranges[i].from && r.to === value.ranges[i].to);
    return changed || !same ? { focused, held, ranges: same ? value.ranges : ranges } : value;
  },
  provide: () => EditorView.focusChangeEffect.of((_state, focusing) => focusChanged.of(focusing)),
});

/** Whether any of `from…to` shows its source. */
export function isOpen(state: EditorState, from: number, to: number): boolean {
  return state.field(openBlocks).ranges.some((r) => r.from <= to && r.to >= from);
}

/** Watches for the mouse button in the text; released anywhere, the block under the cursor opens. */
export const pointerWatch: Extension = ViewPlugin.fromClass(class {
  constructor(readonly view: EditorView) {}

  press() {
    this.listen(true);
    this.view.dispatch({ effects: pointerHeld.of(true) });
  }

  // After the editor's own handling of the release, which still reads positions from the screen.
  private release = () => {
    this.listen(false);
    setTimeout(() => {
      if (this.view.state.field(openBlocks, false)?.held && !this.destroyed) this.view.dispatch({ effects: pointerHeld.of(false) });
    });
  };

  private listen(on: boolean) {
    for (const type of ['mouseup', 'dragend']) {
      if (on) window.addEventListener(type, this.release, true);
      else window.removeEventListener(type, this.release, true);
    }
  }

  private destroyed = false;
  destroy() {
    this.destroyed = true;
    this.listen(false);
  }
}, {
  eventObservers: {
    mousedown(event) {
      if (event.button === 0) this.press();
    },
  },
});
