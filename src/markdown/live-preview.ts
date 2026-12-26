import { syntaxTree } from '@codemirror/language';
import { type EditorState, type Extension, Prec, type Range, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, keymap, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { IterMode, type SyntaxNodeRef } from '@lezer/common';
import { type MarkdownBlock, isOpen, markdownBlocks, openBlocks, pointerWatch } from './blocks.js';
import { type CalloutHeader, parseCallout } from './callout.js';
import { frontMatterKeys, frontMatterLines } from './front-matter.js';
import { INLINE_CLASS, INLINE_MARKS } from './inline.js';
import { markdownOptions, readingMode } from './options.js';
import { isFootnoteDefinition } from './syntax.js';
import { parseTable } from './table.js';
import { livePreviewTheme } from './theme.js';
import {
  CalloutHeadWidget, CheckboxWidget, FrontMatterWidget, ImageWidget, MathWidget, TableWidget, TextWidget, WikiLinkWidget,
} from './widgets.js';

const line = (className: string) => Decoration.line({ class: className });
const mark = (className: string) => Decoration.mark({ class: className });
const memo = <T>(make: (key: string) => T) => {
  const made = new Map<string, T>();
  return (key: string) => made.get(key) ?? made.set(key, make(key)).get(key)!;
};
const lineOf = memo(line), markOf = memo(mark);
const hidden = Decoration.replace({});

/** The drawing that stands in for a whole block, or `undefined` when the block is styled line by line. */
function drawnBlock(state: EditorState, block: MarkdownBlock): Decoration | undefined {
  const options = state.facet(markdownOptions);
  const source = () => state.sliceDoc(block.from, block.to);
  if (block.kind === 'front-matter') {
    const keys = frontMatterKeys(state.doc);
    return Decoration.replace({ block: true, widget: new FrontMatterWidget(keys, options.words.properties(keys.length)) });
  }
  if (block.kind === 'table') {
    const text = source(), table = parseTable(text);
    return table ? Decoration.replace({ block: true, widget: new TableWidget(text, table, options) }) : undefined;
  }
  if (block.kind === 'math' && options.renderMath) {
    const tex = /^\s*\$\$([\s\S]+)\$\$\s*$/.exec(source())?.[1].trim();
    return tex ? Decoration.replace({ block: true, widget: new MathWidget(tex, true, options) }) : undefined;
  }
  return undefined;
}

function drawBlocks(state: EditorState): DecorationSet {
  const out: Range<Decoration>[] = [];
  for (const block of state.field(markdownBlocks)) {
    if (isOpen(state, block.from, block.to)) continue;
    const drawn = drawnBlock(state, block);
    if (drawn) out.push(drawn.range(block.from, block.to));
  }
  return Decoration.set(out);
}

/** Block widgets cannot come from a view plugin, so they are a field; they are made again only when a block or what is open changed. */
const drawnBlocks = StateField.define<DecorationSet>({
  create: drawBlocks,
  update(value, tr) {
    const changed = tr.state.field(markdownBlocks) !== tr.startState.field(markdownBlocks)
      || tr.state.field(openBlocks).ranges !== tr.startState.field(openBlocks).ranges
      || tr.state.facet(markdownOptions) !== tr.startState.facet(markdownOptions);
    return changed ? drawBlocks(tr.state) : value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

function drawVisible(view: EditorView): DecorationSet {
  const { state } = view, { doc } = state;
  const options = state.facet(markdownOptions), { words } = options;
  const out: Range<Decoration>[] = [];
  const drawn = state.field(drawnBlocks);
  const covered = (pos: number) => {
    let found = false;
    drawn.between(pos, pos, () => { found = true; });
    return found;
  };
  const lines = (from: number, to: number, each: (from: number, first: boolean, last: boolean) => void) => {
    const first = doc.lineAt(from).number, last = doc.lineAt(to).number;
    for (let n = first; n <= last; n++) each(doc.line(n).from, n === first, n === last);
  };
  // A plugin may not take a line break away, and what is drawn in its place must lie in one line.
  const replace = (from: number, to: number, drawing: Decoration) => {
    if (from < to && to <= doc.lineAt(from).to) out.push(drawing.range(from, to));
  };
  const hide = (from: number, to: number) => replace(from, to, hidden);

  for (const { from, to } of state.field(openBlocks).ranges) lines(from, to, (at) => out.push(lineOf('cm-lp-source').range(at)));

  // The grammar does not know front matter; it reads a rule and a heading in it.
  const front = frontMatterLines(doc), frontEnd = front ? doc.line(front).to : -1;
  if (front && isOpen(state, 0, frontEnd)) lines(0, frontEnd, (at) => out.push(lineOf('cm-lp-codeblock cm-lp-raw-text').range(at)));

  const quote = (node: SyntaxNodeRef) => {
    const first = doc.lineAt(node.from), open = isOpen(state, first.from, doc.lineAt(node.to).to);
    const head = node.node.parent?.name === 'Document' ? /^ {0,3}> ?/.exec(first.text) : null;
    const callout: CalloutHeader | null = head && parseCallout(first.text.slice(head[0].length));
    const name = callout ? `cm-lp-callout cm-lp-callout-${callout.kind}` : 'cm-lp-quote';
    if (node.node.parent?.name === 'Document') {
      lines(node.from, node.to, (at, isFirst, isLast) => {
        out.push(lineOf([name, isFirst && callout && `cm-lp-callout-head cm-lp-callout-head-${callout.kind}`, isFirst && 'cm-lp-first', isLast && 'cm-lp-last'].filter(Boolean).join(' ')).range(at));
      });
    }
    if (callout && !open) {
      const from = first.from, to = from + head![0].length + callout.markerLength;
      const title = callout.title ? '' : (words.callouts[callout.type.toLowerCase()] ?? callout.type[0].toUpperCase() + callout.type.slice(1));
      const space = callout.title ? /^\s*/.exec(doc.sliceString(to, first.to))![0].length : 0;
      replace(from, to + space, Decoration.replace({ widget: new CalloutHeadWidget(callout.kind, title) }));
      return to; // the parser reads «[!note]» as a link
    }
    return node.from;
  };

  const listItem = (node: SyntaxNodeRef) => {
    const at = doc.lineAt(node.from);
    if (isOpen(state, at.from, at.to)) return;
    let depth = -1;
    for (let n = node.node.parent; n; n = n.parent) if (n.name === 'BulletList' || n.name === 'OrderedList') depth++;
    out.push(lineOf(`cm-lp-item cm-lp-item-${Math.min(depth, 6)}`).range(at.from));
    hide(at.from, node.from);
    const listMark = node.node.getChild('ListMark');
    if (!listMark) return;
    const task = node.node.getChild('Task')?.getChild('TaskMarker');
    const end = task ? task.to : listMark.to;
    const space = doc.sliceString(end, end + 1) === ' ' ? 1 : 0;
    if (task) {
      const checked = /x/i.test(doc.sliceString(task.from, task.to));
      replace(listMark.from, end + space, Decoration.replace({ widget: new CheckboxWidget(checked, words.taskDone, state.readOnly) }));
      if (checked && end + space < at.to) out.push(markOf('cm-lp-done').range(end + space, at.to));
    } else {
      const text = node.node.parent?.name === 'BulletList' ? '•' : doc.sliceString(listMark.from, listMark.to);
      replace(listMark.from, end + space, Decoration.replace({ widget: new TextWidget('cm-lp-marker', text) }));
    }
  };

  const seen = new Set<number>(); // quotes and lists begun above the first visible line come once per visible range
  for (const range of view.visibleRanges) {
    let skipTo = -1;
    syntaxTree(state).iterate({
      from: range.from,
      to: range.to,
      mode: IterMode.IgnoreMounts,
      enter(node) {
        const { name, from, to } = node;
        if (name === 'Document' || name === 'BulletList' || name === 'OrderedList' || name === 'Paragraph') return true;
        if (from < skipTo || from < frontEnd) return false;
        if (covered(from) && name !== 'ListItem') return false;
        const at = doc.lineAt(from);
        const open = isOpen(state, at.from, at.to);

        if (name === 'Table') {
          if (!seen.has(from)) lines(from, to, (lineFrom) => out.push(lineOf('cm-lp-mono').range(lineFrom)));
          seen.add(from);
          return true;
        }
        const heading = /^(?:ATX|Setext)Heading(\d)$/.exec(name);
        if (heading) {
          out.push(lineOf(`cm-lp-h${heading[1]}`).range(at.from));
          return true;
        }
        if (name === 'ListItem') {
          if (!seen.has(from)) listItem(node);
          seen.add(from);
          return true;
        }
        if (name === 'Blockquote') {
          if (!seen.has(from)) skipTo = quote(node);
          seen.add(from);
          return true;
        }
        if (name === 'QuoteMark') {
          if (!open) hide(from, doc.sliceString(to, to + 1) === ' ' ? to + 1 : to);
          return false;
        }
        if (name === 'FencedCode' || name === 'CodeBlock' || name === 'BlockMath') {
          const last = doc.lineAt(to);
          const fences = name === 'FencedCode' && !open;
          const closed = node.node.getChildren('CodeMark').length > 1;
          if (!seen.has(from)) {
            lines(from, to, (lineFrom, isFirst, isLast) => {
              const fence = fences && (isFirst || (isLast && closed));
              out.push(lineOf(`cm-lp-codeblock${isFirst ? ' cm-lp-first' : ''}${isLast ? ' cm-lp-last' : ''}${fence ? ' cm-lp-fence' : ''}`).range(lineFrom));
            });
            if (fences) {
              const info = node.node.getChild('CodeInfo');
              replace(at.from, at.to, Decoration.replace({ widget: new TextWidget('cm-lp-code-language', info ? doc.sliceString(info.from, info.to) : '') }));
              if (closed && last.number > at.number) hide(last.from, last.to);
            }
          }
          seen.add(from);
          return false;
        }
        if (name === 'HTMLBlock' || name === 'CommentBlock' || name === 'ProcessingInstructionBlock') {
          if (!open && !seen.has(from)) asWritten(from, to);
          seen.add(from);
          return false;
        }
        if (name === 'LinkReference') {
          if (!open && !isFootnoteDefinition(at.text)) asWritten(from, to);
          return false;
        }
        if (name === 'HorizontalRule') {
          if (!open) replace(at.from, at.to, Decoration.replace({ widget: new TextWidget('cm-lp-hr', '') }));
          return false;
        }
        if (name === 'TaskMarker' && open) out.push(markOf('cm-lp-syntax').range(from, to));
        if (INLINE_CLASS[name]) out.push(markOf(INLINE_CLASS[name]).range(from, to));
        if (name === 'WikiLink') {
          if (open) out.push(markOf('cm-lp-link').range(from, to));
          else replace(from, to, Decoration.replace({ widget: new WikiLinkWidget(doc.sliceString(from, to), options) }));
          return false;
        }
        if (name === 'FootnoteReference') {
          if (isFootnoteDefinition(at.text) && from === at.from) return false;
          if (!open) replace(from, to, Decoration.replace({ widget: new TextWidget('cm-lp-footnote', doc.sliceString(from + 2, to - 1)) }));
          return false;
        }
        if (name === 'InlineMath') {
          if (!open && options.renderMath) replace(from, to, Decoration.replace({ widget: new MathWidget(doc.sliceString(from + 1, to - 1), false, options) }));
          else out.push(markOf('cm-lp-code').range(from, to));
          return false;
        }
        if (name === 'Image' && !open) {
          const url = node.node.getChild('URL'), marks = node.node.getChildren('LinkMark');
          if (!url || !marks[1]) return false;
          const alone = !doc.sliceString(at.from, from).trim() && !doc.sliceString(to, at.to).trim();
          replace(from, to, Decoration.replace({
            widget: new ImageWidget(doc.sliceString(url.from, url.to), doc.sliceString(marks[0].to, marks[1].from), alone, options),
          }));
          return false;
        }
        if (name === 'Link') {
          const url = node.node.getChild('URL');
          if (!url) return false; // «[text]» without an address is text
          out.push(Decoration.mark({ class: 'cm-lp-link', attributes: { 'data-href': doc.sliceString(url.from, url.to) } }).range(from, to));
          return true;
        }
        if (name === 'URL') {
          const parent = node.node.parent?.name;
          if (parent === 'Link') {
            if (!open) hide(from, to);
          } else if (parent !== 'Image') {
            const href = doc.sliceString(from, to);
            out.push(Decoration.mark({ class: 'cm-lp-link', attributes: { 'data-href': href } }).range(from, to));
          }
          return false;
        }
        if (name === 'LinkTitle' && !open) {
          hide(from - (/\s/.test(doc.sliceString(from - 1, from)) ? 1 : 0), to);
          return false;
        }
        if (name === 'HeaderMark' && !open) {
          const closing = from > at.from + 3 || node.node.parent?.name.startsWith('Setext');
          if (!node.node.parent?.name.startsWith('Setext')) {
            if (closing) hide(from - (doc.sliceString(from - 1, from) === ' ' ? 1 : 0), to);
            else hide(from, doc.sliceString(to, to + 1) === ' ' ? to + 1 : to);
          }
          return false;
        }
        if (INLINE_MARKS.has(name) && !open) hide(from, to);
        if (name === 'Escape' && !open) hide(from, from + 1);
        return true;
      },
    });
    for (let pos = range.from; pos <= range.to;) {
      const at = doc.lineAt(pos);
      if (isFootnoteDefinition(at.text) && !seen.has(-at.from - 1) && !isOpen(state, at.from, at.to) && !covered(at.from)) {
        seen.add(-at.from - 1);
        asWritten(at.from, at.to);
      }
      pos = at.to + 1;
    }
  }
  return Decoration.set(out, true);

  /** What this editor has no drawing for is shown as it is written, and says so. */
  function asWritten(from: number, to: number) {
    lines(from, to, (at, isFirst, isLast) => out.push(lineOf(`cm-lp-raw${isFirst ? ' cm-lp-first' : ''}${isLast ? ' cm-lp-last' : ''}`).range(at)));
    out.push(Decoration.widget({ widget: new TextWidget('cm-lp-raw-label', words.asWritten), side: -1 }).range(doc.lineAt(from).from));
  }
}

const visiblePreview = ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  constructor(view: EditorView) {
    this.decorations = drawVisible(view);
  }
  update(update: ViewUpdate) {
    const { state, startState } = update;
    if (update.docChanged || update.viewportChanged
      || syntaxTree(state) !== syntaxTree(startState)
      || state.field(openBlocks).ranges !== startState.field(openBlocks).ranges
      || state.facet(markdownOptions) !== startState.facet(markdownOptions)
      || state.facet(readingMode) !== startState.facet(readingMode)
      || state.readOnly !== startState.readOnly) this.decorations = drawVisible(update.view);
  }
}, { decorations: (plugin) => plugin.decorations });

/** Up and down go into a drawn block, which opens it. The editor's own motion would pass over it. */
const intoDrawnBlock = (forward: boolean) => (view: EditorView) => {
  const { state } = view, { main } = state.selection;
  if (!main.empty || state.facet(readingMode)) return false;
  const at = state.doc.lineAt(main.head), next = view.moveVertically(main, forward);
  if (next.head !== main.head && next.head >= at.from && next.head <= at.to) return false; // another row of a wrapped line
  const beside = forward ? at.to + 1 : at.from - 1;
  if (beside < 0 || beside > state.doc.length) return false;
  let into: number | null = null;
  state.field(drawnBlocks).between(beside, beside, (from, to) => { into = forward ? from : state.doc.lineAt(to).from; });
  if (into === null) return false;
  view.dispatch({ selection: { anchor: into }, scrollIntoView: true, userEvent: 'select' });
  return true;
};
const drawnBlockKeys = Prec.high(keymap.of([{ key: 'ArrowDown', run: intoDrawnBlock(true) }, { key: 'ArrowUp', run: intoDrawnBlock(false) }]));

/**
 * Draws Markdown over its source: headings, lists, links, tables and the rest look like what they mean, and the block with the
 * cursor shows its source. The document is never changed by it. Needs {@link markdownSupport}.
 */
export const livePreview: Extension = [markdownBlocks, openBlocks, pointerWatch, drawnBlocks, drawnBlockKeys, visiblePreview, livePreviewTheme];
