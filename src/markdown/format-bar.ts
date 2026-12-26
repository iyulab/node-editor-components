import { type EditorState, type Extension } from '@codemirror/state';
import { type EditorView, showTooltip, type Tooltip, type TooltipView } from '@codemirror/view';
import { blockAt, openBlocks } from './blocks.js';
import { insertLink, wrapSelection } from './commands.js';
import { markdownOptions, readingMode } from './options.js';
import { element } from './widgets.js';

const PLAIN = new Set(['code', 'math', 'front-matter', 'html']);

function create(view: EditorView): TooltipView {
  const { words } = view.state.facet(markdownOptions);
  const dom = element('div', 'cm-lp-format');
  dom.setAttribute('role', 'toolbar');
  dom.setAttribute('aria-label', words.formatting);
  const add = (label: string, face: Node | string, run: typeof insertLink) => {
    const button = element('button', '', face) as HTMLButtonElement;
    button.type = 'button';
    button.tabIndex = -1;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.addEventListener('mousedown', (event) => event.preventDefault()); // the text stays selected
    button.addEventListener('click', () => {
      run(view);
      view.focus();
    });
    dom.append(button);
  };
  add(words.bold, 'B', wrapSelection('**'));
  add(words.italic, element('i', '', 'I'), wrapSelection('*'));
  add(words.strikethrough, element('s', '', 'S'), wrapSelection('~~'));
  add(words.code, '‹›', wrapSelection('`'));
  add(words.highlight, 'H', wrapSelection('=='));
  add(words.link, '↗', insertLink);
  add(words.noteLink, '[[', wrapSelection('[[', ']]'));
  return { dom };
}

function tooltip(state: EditorState): Tooltip | null {
  const { main } = state.selection, { focused, held } = state.field(openBlocks);
  if (main.empty || !focused || held || state.readOnly || state.facet(readingMode)) return null;
  if (state.doc.lineAt(main.from).number !== state.doc.lineAt(main.to).number || PLAIN.has(blockAt(state, main.from).kind)) return null;
  return { pos: main.from, end: main.to, above: true, create };
}

/** The formatting row over a selection within a line. */
export const formatBar: Extension = showTooltip.compute(['selection', openBlocks, 'doc', readingMode], tooltip);
