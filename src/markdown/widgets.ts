import { type EditorView, WidgetType } from '@codemirror/view';
import type { CalloutKind } from './callout.js';
import { drawInline, drawMath, drawWikiLink } from './inline.js';
import type { ResolvedMarkdownOptions } from './options.js';
import type { MarkdownTable } from './table.js';

/** Paths on a 24 × 24 grid, drawn as lines. */
const ICONS = {
  note: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 11v6M12 7.5v.01',
  tip: 'M12 3l2 6.5 6.5 2.5-6.5 2.5-2 6.5-2-6.5L3.5 12 10 9.5z',
  warning: 'M12 3l10 18H2zM12 10v5M12 18v.01',
  danger: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 7.5v5.5M12 16.5v.01',
  quote: 'M5 5v14M10 8h9M10 12h9M10 16h5',
  image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.5 9v.01',
  grip: 'M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01',
} satisfies Record<CalloutKind | 'image' | 'grip', string>;

export function icon(name: keyof typeof ICONS, className = 'cm-lp-icon'): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

export function element(tag: string, className: string, ...children: (Node | string)[]): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...children);
  return el;
}

/** A drawn block: pressing it puts the cursor into its source, which opens it. */
function opensAt(el: HTMLElement, view: EditorView, position: (event: MouseEvent) => number): HTMLElement {
  el.addEventListener('mousedown', (event) => {
    if (event.button !== 0 || (event.target as Element).closest('.cm-lp-link, .cm-lp-wikilink')) return;
    event.preventDefault();
    if (view.state.readOnly) return;
    view.dispatch({ selection: { anchor: Math.min(position(event), view.state.doc.length) }, scrollIntoView: true });
    view.focus();
  });
  return el;
}

/** Widgets that handle their own presses; a press on a link still reaches the editor's link handling. */
abstract class BlockWidget extends WidgetType {
  override ignoreEvent(event: Event) {
    return !(event.target as Element | null)?.closest?.('.cm-lp-link, .cm-lp-wikilink');
  }
}

export class CheckboxWidget extends WidgetType {
  constructor(readonly checked: boolean, readonly label: string, readonly disabled: boolean) { super(); }
  override eq(other: CheckboxWidget) {
    return other.checked === this.checked && other.label === this.label && other.disabled === this.disabled;
  }
  toDOM(view: EditorView) {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.className = 'cm-lp-checkbox';
    box.checked = this.checked;
    box.disabled = this.disabled;
    box.setAttribute('aria-label', this.label);
    box.addEventListener('click', (event) => {
      event.preventDefault();
      const at = view.posAtDOM(box);
      const mark = /\[[ xX]\]/.exec(view.state.doc.lineAt(at).text);
      if (!mark || view.state.readOnly) return;
      const from = view.state.doc.lineAt(at).from + mark.index + 1;
      view.dispatch({ changes: { from, to: from + 1, insert: this.checked ? ' ' : 'x' }, userEvent: 'input.task' });
    });
    // The label makes the target larger than the box that is drawn. A press must not move the cursor to the line: that would
    // open the line and take the box away.
    const target = element('label', 'cm-lp-marker cm-lp-task', box);
    target.addEventListener('mousedown', (event) => event.preventDefault());
    return target;
  }
  override ignoreEvent() { return true; }
}

export class TextWidget extends WidgetType {
  constructor(readonly className: string, readonly text: string) { super(); }
  override eq(other: TextWidget) { return other.className === this.className && other.text === this.text; }
  toDOM() { return element('span', this.className, this.text); }
  override ignoreEvent() { return false; }
}

export class CalloutHeadWidget extends WidgetType {
  constructor(readonly kind: CalloutKind, readonly title: string) { super(); }
  override eq(other: CalloutHeadWidget) { return other.kind === this.kind && other.title === this.title; }
  toDOM() { return element('span', 'cm-lp-callout-title', icon(this.kind, 'cm-lp-callout-icon'), this.title); }
  override ignoreEvent() { return false; }
}

export class WikiLinkWidget extends WidgetType {
  constructor(readonly source: string, readonly options: ResolvedMarkdownOptions) { super(); }
  override eq(other: WikiLinkWidget) { return other.source === this.source && other.options === this.options; }
  toDOM() { return drawWikiLink(this.source, this.options); }
  override ignoreEvent() { return false; }
}

export class FrontMatterWidget extends BlockWidget {
  constructor(readonly keys: readonly string[], readonly count: string) { super(); }
  override eq(other: FrontMatterWidget) { return other.count === this.count && other.keys.join() === this.keys.join(); }
  toDOM(view: EditorView) {
    const pill = element('span', 'cm-lp-frontmatter', [this.count, ...this.keys].join(' · '));
    return opensAt(element('div', 'cm-lp-frontmatter-row', pill), view, () => view.state.doc.line(2).from);
  }
}

export class MathWidget extends BlockWidget {
  constructor(readonly tex: string, readonly display: boolean, readonly options: ResolvedMarkdownOptions) { super(); }
  override eq(other: MathWidget) {
    return other.tex === this.tex && other.display === this.display && other.options.renderMath === this.options.renderMath;
  }
  toDOM(view: EditorView) {
    const el = drawMath(this.tex, this.display, this.options)!;
    return opensAt(el, view, () => view.posAtDOM(el) + (this.display ? 2 : 1));
  }
}

export class TableWidget extends BlockWidget {
  constructor(readonly source: string, readonly table: MarkdownTable, readonly options: ResolvedMarkdownOptions) { super(); }
  override eq(other: TableWidget) { return other.source === this.source && other.options === this.options; }
  toDOM(view: EditorView) {
    const row = (tag: 'th' | 'td', cells: MarkdownTable['header']) => {
      const tr = document.createElement('tr');
      cells.forEach((cell, i) => {
        const el = element(tag, this.table.align[i] ? `cm-lp-align-${this.table.align[i]}` : '', drawInline(cell.text, this.options));
        el.dataset.from = String(cell.from);
        tr.append(el);
      });
      return tr;
    };
    const table = document.createElement('table');
    const head = document.createElement('thead'), body = document.createElement('tbody');
    head.append(row('th', this.table.header));
    body.append(...this.table.rows.map((cells) => row('td', cells)));
    table.append(head, body);
    const el = element('div', 'cm-lp-table', table);
    return opensAt(el, view, (event) => view.posAtDOM(el) + Number((event.target as Element).closest<HTMLElement>('th, td')?.dataset.from ?? 0));
  }
}

export class ImageWidget extends BlockWidget {
  constructor(readonly url: string, readonly alt: string, readonly alone: boolean, readonly options: ResolvedMarkdownOptions) { super(); }
  override eq(other: ImageWidget) {
    return other.url === this.url && other.alt === this.alt && other.alone === this.alone && other.options.resolveUrl === this.options.resolveUrl;
  }
  toDOM(view: EditorView) {
    const address = this.options.resolveUrl ? this.options.resolveUrl(this.url) : ownAddress(this.url);
    const el = element('span', this.alone ? 'cm-lp-image cm-lp-image-block' : 'cm-lp-image');
    const placeholder = () => element('span', 'cm-lp-image-placeholder', icon('image'), `${this.options.words.blockedImage} · ${this.url}`);
    if (address) {
      const img = document.createElement('img');
      img.alt = this.alt;
      img.addEventListener('load', () => view.requestMeasure());
      img.addEventListener('error', () => { img.replaceWith(placeholder()); view.requestMeasure(); });
      img.src = address;
      el.append(img);
    } else {
      el.append(placeholder());
    }
    if (this.alone && this.alt) el.append(element('span', 'cm-lp-image-caption', this.alt));
    return opensAt(el, view, () => view.posAtDOM(el));
  }
}

/** The address when it is the page's own or carries the image itself, else `undefined`. */
function ownAddress(url: string): string | undefined {
  try {
    const { protocol, origin, href } = new URL(url, document.baseURI);
    return protocol === 'data:' || protocol === 'blob:' || origin === location.origin ? href : undefined;
  } catch {
    return undefined;
  }
}
