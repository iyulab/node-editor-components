import { deleteMarkupBackward, insertNewlineContinueMarkupCommand } from '@codemirror/lang-markdown';
import { type ChangeSpec, EditorSelection, type EditorState, type StateCommand } from '@codemirror/state';
import type { Command, EditorView, KeyBinding } from '@codemirror/view';
import { type MarkdownBlock, blockAt } from './blocks.js';
import { linkAt } from './links.js';
import { markdownOptions } from './options.js';

/** Puts `open` and `close` around each selected text, or takes them off when they are there already. */
export function wrapSelection(open: string, close = open): StateCommand {
  return ({ state, dispatch }) => {
    if (state.readOnly) return false;
    const spec = state.changeByRange((range) => {
      const { from, to } = range, text = state.sliceDoc(from, to);
      const around = state.sliceDoc(from - open.length, from) === open && state.sliceDoc(to, to + close.length) === close
        // `*` inside `**` is not italic
        && !(open === '*' && state.sliceDoc(from - 2, from) === '**' && state.sliceDoc(from - 3, from) !== '***');
      if (around) {
        return {
          changes: [{ from: from - open.length, to: from }, { from: to, to: to + close.length }],
          range: EditorSelection.range(from - open.length, to - open.length),
        };
      }
      if (text.length >= open.length + close.length && text.startsWith(open) && text.endsWith(close) && !(open === '*' && text.startsWith('**') && !text.startsWith('***'))) {
        return {
          changes: { from, to, insert: state.toText(text.slice(open.length, text.length - close.length)) },
          range: EditorSelection.range(from, to - open.length - close.length),
        };
      }
      return {
        changes: [{ from, insert: open }, { from: to, insert: close }],
        range: EditorSelection.range(from + open.length, to + open.length),
      };
    });
    dispatch(state.update(spec, { scrollIntoView: true, userEvent: 'input.format' }));
    return true;
  };
}

/** Makes the selected text a link and selects its address to be typed. */
export const insertLink: StateCommand = ({ state, dispatch }) => {
  if (state.readOnly) return false;
  const { from, to } = state.selection.main, address = 'https://';
  dispatch(state.update({
    changes: [{ from, insert: '[' }, { from: to, insert: `](${address})` }],
    selection: { anchor: to + 3, head: to + 3 + address.length },
    scrollIntoView: true,
    userEvent: 'input.format',
  }));
  return true;
};

/** Whether a line right under a block of this kind would be read as a part of it. */
function runsOn(above: MarkdownBlock | null, line: string | null): boolean {
  if (!above || !line?.trim()) return false;
  if (above.kind === 'html') return true;
  if (above.kind !== 'table' && above.kind !== 'quote') return false;
  return !/^ {0,3}(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|```|~~~|\$\$)/.test(line) && !(above.kind === 'table' && /^ {0,3}>/.test(line));
}

/**
 * The change that puts the lines of `block` before the line at `before` (`doc.length + 1`: after the last one), letter for
 * letter. Where two blocks would run into one — a paragraph under a table becomes a row of it — an empty line goes between.
 */
export function moveBlockTo(state: EditorState, block: MarkdownBlock, before: number): { changes: ChangeSpec; shift: number } | null {
  const { doc } = state;
  if (before >= block.from && before <= block.to + 1) return null;
  const above = (pos: number) => (pos > 0 ? blockAt(state, pos - 1) : null);
  const lineFrom = (pos: number) => (pos <= doc.length ? doc.lineAt(pos).text : null);
  const text = doc.slice(block.from, block.to), atEnd = before > doc.length;

  const lead = (atEnd ? 1 : 0) + (runsOn(above(before), doc.lineAt(block.from).text) ? 1 : 0);
  const trail = atEnd ? 0 : runsOn(block, lineFrom(before)) ? 2 : 1;
  const breaks = (count: number) => state.toText('\n'.repeat(count));
  const inserted = { from: Math.min(before, doc.length), insert: breaks(lead).append(text).append(breaks(trail)) };

  const last = block.to === doc.length, gap = runsOn(above(block.from), last ? null : lineFrom(block.to + 1)) ? 1 : 0;
  const removed = last ? { from: block.from - 1, to: block.to } : { from: block.from, to: block.to + 1, insert: breaks(gap) };
  const start = inserted.from + lead;
  const shift = start - block.from - (before > block.from ? removed.to - removed.from - gap : 0);
  return { changes: [removed, inserted], shift };
}

/** Changes places with the next block that is not empty; what stands between the two stays between them. */
function moveBlock(direction: -1 | 1): StateCommand {
  return ({ state, dispatch }) => {
    if (state.readOnly) return false;
    const { doc } = state, { main } = state.selection, last = blockAt(state, main.to);
    const block = { kind: last.kind, from: blockAt(state, main.from).from, to: last.to };
    let other: MarkdownBlock | null = null;
    for (let edge = direction < 0 ? block.from - 1 : block.to + 1; edge >= 0 && edge <= doc.length;) {
      const next = blockAt(state, edge);
      if (state.sliceDoc(next.from, next.to).trim()) { other = next; break; }
      edge = direction < 0 ? next.from - 1 : next.to + 1;
    }
    if (!other) return true;
    const [top, bottom] = direction < 0 ? [other, block] : [block, other];
    const lineBreak = state.toText('\n'), none = state.toText('');
    const line = (pos: number) => (pos <= doc.length ? doc.lineAt(pos).text : null);
    const lead = top.from > 0 && runsOn(blockAt(state, top.from - 1), line(bottom.from)) ? lineBreak : none;
    const trail = runsOn(top, line(bottom.to + 1)) ? lineBreak : none;
    const between = doc.slice(top.to, bottom.from).append(bottom.from === top.to + 1 && runsOn(bottom, line(top.from)) ? lineBreak : none);
    const text = doc.slice(block.from, block.to);
    const changes = direction < 0
      ? [{ from: top.from, insert: lead.append(text).append(between) }, { from: top.to, to: bottom.to, insert: trail }]
      : [{ from: top.from, to: bottom.from, insert: lead }, { from: bottom.to, insert: between.append(text).append(trail) }];
    const start = direction < 0 ? top.from + lead.length : top.from + lead.length + (bottom.to - bottom.from) + between.length;
    dispatch(state.update({
      changes,
      selection: { anchor: main.anchor + start - block.from, head: main.head + start - block.from },
      scrollIntoView: true,
      userEvent: 'move.line',
    }));
    return true;
  };
}
export const moveBlockUp: StateCommand = moveBlock(-1);
export const moveBlockDown: StateCommand = moveBlock(1);

/** Opens the link the cursor is in. */
export const openLinkAtCursor: Command = (view: EditorView) => {
  const link = linkAt(view.state, view.state.selection.main.head), { openLink } = view.state.facet(markdownOptions);
  if (!link || !openLink) return false;
  openLink(link);
  return true;
};

const continueMarkup = insertNewlineContinueMarkupCommand({ nonTightLists: false });

export const markdownEditingKeymap: readonly KeyBinding[] = [
  { key: 'Enter', run: continueMarkup },
  { key: 'Backspace', run: deleteMarkupBackward },
  { key: 'Mod-b', run: wrapSelection('**'), preventDefault: true },
  { key: 'Mod-i', run: wrapSelection('*'), preventDefault: true },
  { key: 'Alt-ArrowUp', run: moveBlockUp },
  { key: 'Alt-ArrowDown', run: moveBlockDown },
  { key: 'Mod-Enter', run: openLinkAtCursor },
];
