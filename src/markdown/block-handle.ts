import { type EditorView, type PluginValue, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { type MarkdownBlock, blockAt } from './blocks.js';
import { moveBlockTo } from './commands.js';
import { markdownOptions, readingMode } from './options.js';
import { element, icon } from './widgets.js';

const EDGE = 40;

class BlockHandle implements PluginValue {
  private readonly handle = element('button', 'cm-lp-handle', icon('grip')) as HTMLButtonElement;
  private readonly line = element('div', 'cm-lp-drop');
  private block: MarkdownBlock | null = null;
  private drag: { startY: number; moved: boolean; before: number } | null = null;

  constructor(readonly view: EditorView) {
    this.handle.type = 'button';
    this.handle.tabIndex = -1;
    this.name();
    this.handle.addEventListener('pointerdown', this.down);
    this.handle.addEventListener('pointermove', this.move);
    this.handle.addEventListener('pointerup', this.up);
    this.handle.addEventListener('pointercancel', this.cancel);
    this.handle.addEventListener('keydown', (event) => { if (event.key === 'Escape') this.cancel(); });
    view.scrollDOM.append(this.handle, this.line);
    view.scrollDOM.addEventListener('mousemove', this.follow);
    view.scrollDOM.addEventListener('mouseleave', this.hide);
  }

  update(update: ViewUpdate) {
    if (update.docChanged) this.cancel();
    if (update.docChanged || update.selectionSet) this.hide();
    if (update.state.facet(markdownOptions) !== update.startState.facet(markdownOptions)) this.name();
  }

  destroy() {
    this.view.scrollDOM.removeEventListener('mousemove', this.follow);
    this.view.scrollDOM.removeEventListener('mouseleave', this.hide);
    this.handle.remove();
    this.line.remove();
  }

  private name() {
    const { moveBlock } = this.view.state.facet(markdownOptions).words;
    this.handle.title = moveBlock;
    this.handle.setAttribute('aria-label', moveBlock);
  }

  private hide = () => {
    if (!this.drag) this.handle.classList.remove('cm-lp-shown');
  };

  /** The block at a height of the screen. */
  private at(y: number): MarkdownBlock {
    const { view } = this;
    return blockAt(view.state, view.lineBlockAtHeight(y - view.documentTop).from);
  }

  /** The place of a block's edge in the scrolled content. */
  private top(pos: number, edge: 'top' | 'bottom'): number {
    const { view } = this;
    return view.lineBlockAt(pos)[edge] + view.documentTop - view.scrollDOM.getBoundingClientRect().top + view.scrollDOM.scrollTop;
  }

  private follow = (event: MouseEvent) => {
    const { view } = this;
    if (this.drag) return;
    const area = view.contentDOM.getBoundingClientRect();
    if (view.state.readOnly || view.state.facet(readingMode) || event.clientY < area.top || event.clientY > area.bottom || event.buttons) return this.hide();
    const block = this.at(event.clientY);
    if (block.kind === 'line' && !view.state.sliceDoc(block.from, block.to).trim()) return this.hide();
    this.block = block;
    const indent = parseFloat(getComputedStyle(view.contentDOM).paddingInlineStart) || 0;
    const start = view.contentDOM.offsetLeft;
    // The middle of the first line, whatever is above it in the same row.
    const first = view.coordsAtPos(block.from), scroller = view.scrollDOM.getBoundingClientRect().top - view.scrollDOM.scrollTop;
    const middle = first && !first.top === false && block.kind === 'line' ? (first.top + first.bottom) / 2 - scroller : this.top(block.from, 'top') + 18;
    this.handle.style.top = `${middle - 12}px`;
    this.handle.style.insetInlineStart = `${Math.max(0, start + indent - 28)}px`;
    this.handle.classList.add('cm-lp-shown');
  };

  private down = (event: PointerEvent) => {
    if (event.button !== 0 || !this.block) return;
    event.preventDefault();
    this.handle.setPointerCapture(event.pointerId);
    this.drag = { startY: event.clientY, moved: false, before: this.block.from };
  };

  private move = (event: PointerEvent) => {
    const { drag, view, block } = this;
    if (!drag || !block) return;
    if (!drag.moved && Math.abs(event.clientY - drag.startY) < 4) return;
    drag.moved = true;
    const area = view.scrollDOM.getBoundingClientRect();
    if (event.clientY < area.top + EDGE) view.scrollDOM.scrollTop -= 12;
    else if (event.clientY > area.bottom - EDGE) view.scrollDOM.scrollTop += 12;
    const over = this.at(event.clientY);
    const middle = (view.lineBlockAt(over.from).top + view.lineBlockAt(over.to).bottom) / 2 + view.documentTop;
    const above = event.clientY < middle;
    drag.before = above ? over.from : over.to + 1;
    this.line.style.top = `${this.top(above ? over.from : over.to, above ? 'top' : 'bottom') - 1}px`;
    this.line.style.insetInline = `${view.contentDOM.offsetLeft + 8}px 8px`;
    this.line.classList.add('cm-lp-shown');
  };

  private up = () => {
    const { drag, view, block } = this;
    this.cancel();
    if (!drag || !block || view.state.readOnly) return;
    if (!drag.moved) {
      view.dispatch({ selection: { anchor: block.from, head: block.to } });
    } else {
      const { main } = view.state.selection, move = moveBlockTo(view.state, block, drag.before);
      if (move) {
        // Someone who was not writing yet goes on at the block; a cursor in it goes along with it.
        const inside = main.from >= block.from && main.to <= block.to;
        const selection = !view.hasFocus ? { anchor: block.to + move.shift }
          : inside ? { anchor: main.anchor + move.shift, head: main.head + move.shift } : undefined;
        view.dispatch({
          changes: move.changes,
          selection,
          userEvent: 'move.line',
        });
      }
    }
    view.focus();
  };

  private cancel = () => {
    this.drag = null;
    this.line.classList.remove('cm-lp-shown');
  };
}

/** A handle beside the block under the pointer; dragging it moves the block, letter for letter. */
export const blockHandle = ViewPlugin.fromClass(BlockHandle);
