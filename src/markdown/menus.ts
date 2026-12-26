import { autocompletion, type Completion, type CompletionContext, type CompletionResult, completionKeymap, startCompletion } from '@codemirror/autocomplete';
import { type Extension, Prec } from '@codemirror/state';
import { type EditorView, keymap } from '@codemirror/view';
import { blockAt } from './blocks.js';
import { type BlockMenuItem, type BuiltInBlock, markdownOptions, type MarkdownWords } from './options.js';
import { element } from './widgets.js';

const BUILT_IN: Record<BuiltInBlock, Pick<BlockMenuItem, 'mark' | 'hint' | 'insert'>> = {
  'heading-1': { mark: 'H1', hint: '#', insert: '# |' },
  'heading-2': { mark: 'H2', hint: '##', insert: '## |' },
  'heading-3': { mark: 'H3', hint: '###', insert: '### |' },
  task: { mark: '☐', hint: '[]', insert: '- [ ] |' },
  list: { mark: '•', hint: '-', insert: '- |' },
  numbered: { mark: '1.', hint: '1.', insert: '1. |' },
  quote: { mark: '“', hint: '>', insert: '> |' },
  callout: { mark: 'i', hint: '!', insert: '> [!note] |\n> ' },
  code: { mark: '‹›', hint: '```', insert: '```|\n\n```' },
  table: { mark: '▦', hint: '|', insert: '\\| | \\|  \\|\n\\|---\\|---\\|\n\\|  \\|  \\|' },
  math: { mark: '∑', hint: '$$', insert: '$$\n|\n$$' },
  divider: { mark: '—', hint: '---', insert: '---\n|' },
};

function items(words: MarkdownWords, added: readonly BlockMenuItem[] = []): BlockMenuItem[] {
  return [...(Object.keys(BUILT_IN) as BuiltInBlock[]).map((id) => ({ id, label: words.items[id], ...BUILT_IN[id] })), ...added];
}

/** Splits a menu entry's text at its cursor mark. */
function template(insert: string): { text: string; cursor: number } {
  let text = '', cursor = -1;
  for (let i = 0; i < insert.length; i++) {
    if (insert[i] === '\\' && insert[i + 1] === '|') text += insert[++i];
    else if (insert[i] === '|' && cursor < 0) cursor = text.length;
    else text += insert[i];
  }
  return { text, cursor: cursor < 0 ? text.length : cursor };
}

interface MenuCompletion extends Completion { mark: string }

function blockSource(context: CompletionContext): CompletionResult | null {
  const { state, pos } = context, line = state.doc.lineAt(pos);
  const typed = /^(\s*)\/([^/\s]*)$/.exec(state.sliceDoc(line.from, pos));
  if (!typed || line.to !== pos || blockAt(state, pos).kind !== 'line') return null;
  const { words, blockItems } = state.facet(markdownOptions), query = typed[2].toLowerCase();
  const found = items(words, blockItems).filter((item) => !query || item.label.toLowerCase().includes(query) || item.id.startsWith(query) || item.hint?.startsWith(query));
  if (!found.length) return null;
  const section = { name: words.blocks, rank: 0 };
  return {
    from: line.from + typed[1].length,
    filter: false,
    options: found.map((item): MenuCompletion => ({
      label: item.label,
      detail: item.hint,
      mark: item.mark ?? '',
      section,
      apply(view, _completion, from, to) {
        const { text, cursor } = template(item.insert);
        view.dispatch({ changes: { from, to, insert: view.state.toText(text) }, selection: { anchor: from + cursor }, scrollIntoView: true, userEvent: 'input.complete' });
      },
    })),
  };
}

async function linkSource(context: CompletionContext): Promise<CompletionResult | null> {
  const { state, pos } = context, { linkCandidates, words } = state.facet(markdownOptions);
  const typed = linkCandidates && context.matchBefore(/\[\[[^[\]\n|#]*$/);
  if (!typed || ['code', 'math'].includes(blockAt(state, pos).kind)) return null;
  const query = typed.text.slice(2);
  const found = await linkCandidates(query);
  if (context.aborted) return null;
  const closed = state.sliceDoc(pos, pos + 2) === ']]';
  const apply = (target: string) => (view: EditorView, _completion: Completion, from: number, to: number) => {
    const text = closed ? target : `${target}]]`;
    view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + target.length + 2 }, scrollIntoView: true, userEvent: 'input.complete' });
  };
  const section = { name: words.notes, rank: 0 };
  const options: MenuCompletion[] = found.map((note) => ({ label: note.name, detail: note.path, mark: '¶', section, apply: apply(note.target ?? note.name) }));
  const name = query.trim();
  if (name && !found.some((note) => note.name === name)) options.push({ label: words.newNote(name), mark: '+', section, apply: apply(name) });
  return options.length ? { from: typed.from + 2, filter: false, options } : null;
}

/** The `/` menu on an empty line and the notes offered after `[[`. A composed word (Korean, Japanese) is looked up when it is done. */
export const markdownMenus: Extension = [
  autocompletion({
    override: [blockSource, linkSource],
    defaultKeymap: false,
    icons: false,
    tooltipClass: () => 'cm-lp-menu',
    addToOptions: [{ position: 20, render: (completion) => element('span', 'cm-lp-menu-mark', (completion as MenuCompletion).mark) }],
  }),
  Prec.highest(keymap.of(completionKeymap)),
];

/** Opens the `/` menu in the line of the cursor when that is empty, else on a new line after its block. */
export function openBlockMenu(view: EditorView): void {
  if (view.state.readOnly) return;
  const { state } = view, block = blockAt(state, state.selection.main.head);
  const empty = !state.sliceDoc(block.from, block.to).trim();
  const insert = empty ? '/' : '\n/';
  view.dispatch({
    changes: { from: empty ? block.from : block.to, to: block.to, insert: state.toText(insert) },
    selection: { anchor: (empty ? block.from : block.to) + insert.length },
    scrollIntoView: true,
    userEvent: 'input.type',
  });
  view.focus();
  startCompletion(view);
}
