import type { SyntaxNode } from '@lezer/common';
import { type MarkdownParser, parser, GFM } from '@lezer/markdown';
import type { ResolvedMarkdownOptions } from './options.js';
import { markdownSyntax } from './syntax.js';
import { parseWikiLink, wikiLinkLabel } from './wiki-link.js';

/** The classes of the inline nodes, in the text and in table cells alike. */
export const INLINE_CLASS: Record<string, string> = {
  StrongEmphasis: 'cm-lp-strong',
  Emphasis: 'cm-lp-em',
  Strikethrough: 'cm-lp-strike',
  InlineCode: 'cm-lp-code',
  Highlight: 'cm-lp-highlight',
};
/** The marks that are hidden where the text is drawn. */
export const INLINE_MARKS = new Set(['EmphasisMark', 'CodeMark', 'StrikethroughMark', 'HighlightMark', 'LinkMark']);

const cellParser: MarkdownParser = parser.configure([GFM, ...markdownSyntax]);

function span(className: string, text = ''): HTMLElement {
  const el = document.createElement('span');
  el.className = className;
  el.textContent = text;
  return el;
}

/** A `[[link]]` as drawn. What a click opens is read back from its attributes with {@link linkOf}. */
export function drawWikiLink(source: string, options: ResolvedMarkdownOptions): HTMLElement {
  const link = parseWikiLink(source);
  const found = !link.target || !options.resolveLink ? true : options.resolveLink(link.target);
  const known = found !== undefined && found !== false;
  const el = span(known ? 'cm-lp-wikilink' : 'cm-lp-wikilink cm-lp-wikilink-unresolved', wikiLinkLabel(link));
  el.dataset.wikilinkTarget = link.target;
  if (link.heading) el.dataset.wikilinkHeading = link.heading;
  if (typeof found === 'string') el.dataset.wikilinkPath = found;
  if (!known) el.title = options.words.unknownNote(link.target);
  return el;
}

/** Draws TeX with the page's renderer, or `undefined` when there is none or it refuses the formula. */
export function drawMath(tex: string, display: boolean, options: ResolvedMarkdownOptions): HTMLElement | undefined {
  if (!options.renderMath) return undefined;
  const el = document.createElement(display ? 'div' : 'span');
  el.className = display ? 'cm-lp-math-block' : 'cm-lp-math-inline';
  try {
    options.renderMath(tex, el, display);
  } catch (error) {
    el.className += ' cm-lp-math-error';
    el.textContent = tex;
    el.title = error instanceof Error ? error.message : String(error);
  }
  return el;
}

/** The inline Markdown of a table cell as DOM. Text goes in as text; nothing is read as HTML. */
export function drawInline(source: string, options: ResolvedMarkdownOptions): DocumentFragment {
  const out = document.createDocumentFragment();
  const paragraph = cellParser.parse(source).topNode.firstChild;
  if (paragraph?.name !== 'Paragraph' || paragraph.nextSibling) out.append(source);
  else drawChildren(paragraph, source, options, out);
  return out;
}

function drawChildren(node: SyntaxNode, source: string, options: ResolvedMarkdownOptions, into: Node): void {
  let at = node.from;
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.from > at) into.appendChild(document.createTextNode(source.slice(at, child.from)));
    at = child.to;
    const text = source.slice(child.from, child.to);
    if (INLINE_MARKS.has(child.name)) continue;
    if (INLINE_CLASS[child.name]) {
      const el = span(INLINE_CLASS[child.name]);
      drawChildren(child, source, options, el);
      into.appendChild(el);
    } else if (child.name === 'Escape') {
      into.appendChild(document.createTextNode(text.slice(1)));
    } else if (child.name === 'WikiLink') {
      into.appendChild(drawWikiLink(text, options));
    } else if (child.name === 'InlineMath') {
      into.appendChild(drawMath(text.slice(1, -1), false, options) ?? document.createTextNode(text));
    } else if (child.name === 'Link') {
      const el = span('cm-lp-link');
      const url = child.getChild('URL'), marks = child.getChildren('LinkMark');
      if (url) el.dataset.href = source.slice(url.from, url.to);
      const label = document.createDocumentFragment();
      drawChildren(child, source.slice(0, marks[1]?.from ?? child.to), options, label);
      el.append(label);
      into.appendChild(el);
    } else if (child.name === 'URL') {
      const el = span('cm-lp-link', text);
      el.dataset.href = text;
      if (node.name !== 'Link') into.appendChild(el);
    } else if (child.name === 'Autolink') {
      drawChildren(child, source, options, into);
    } else if (child.name !== 'LinkTitle') {
      into.appendChild(document.createTextNode(text));
    }
  }
  if (node.to > at) into.appendChild(document.createTextNode(source.slice(at, node.to)));
}
