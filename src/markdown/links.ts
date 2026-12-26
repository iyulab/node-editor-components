import { syntaxTree } from '@codemirror/language';
import type { EditorState, Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { type LinkTarget, markdownOptions } from './options.js';
import { parseWikiLink } from './wiki-link.js';

/** The link the source has at `pos`. */
export function linkAt(state: EditorState, pos: number): LinkTarget | null {
  for (const side of [-1, 1] as const) {
    for (let node: ReturnType<ReturnType<typeof syntaxTree>['resolveInner']> | null = syntaxTree(state).resolveInner(pos, side); node; node = node.parent) {
      if (node.name === 'WikiLink') {
        const { target, heading } = parseWikiLink(state.sliceDoc(node.from, node.to));
        const path = target ? state.facet(markdownOptions).resolveLink?.(target) : undefined;
        return { kind: 'wiki', target, heading, path: typeof path === 'string' ? path : undefined };
      }
      const url = node.name === 'URL' ? node : node.name === 'Link' ? node.getChild('URL') : null;
      if (url) return { kind: 'url', target: address(state.sliceDoc(url.from, url.to)) };
    }
  }
  return null;
}

/** The link a drawn element stands for. */
function linkOf(el: HTMLElement): LinkTarget {
  const { wikilinkTarget: target, wikilinkHeading: heading, wikilinkPath: path, href } = el.dataset;
  return target === undefined ? { kind: 'url', target: address(href ?? '') } : { kind: 'wiki', target, heading, path };
}

/** `<https://…>` without its brackets, `www.…` and a bare e-mail address with their protocol. */
function address(url: string): string {
  const bare = url.replace(/^<(.*)>$/, '$1');
  if (/^www\./i.test(bare)) return `https://${bare}`;
  return /^[^\s/:@]+@[^\s/:@]+\.[^\s/:@]+$/.test(bare) ? `mailto:${bare}` : bare;
}

const drawnLink = (event: Event) => (event.target as Element | null)?.closest?.<HTMLElement>('.cm-lp-link, .cm-lp-wikilink') ?? null;

/** A click on a drawn link opens it; in a block that shows its source it places the cursor, and Ctrl or Cmd with it opens. */
export const linkClicks: Extension = EditorView.domEventHandlers({
  mousedown(event, view) {
    if (event.button !== 0 || !view.state.facet(markdownOptions).openLink) return false;
    return opens(event) ? (event.preventDefault(), true) : false;
  },
  click(event, view) {
    const { openLink } = view.state.facet(markdownOptions);
    const el = drawnLink(event);
    if (!el || !openLink || !opens(event)) return false;
    event.preventDefault();
    // In an open block a `[[link]]` is source; what it points to is read from the text.
    const link = el.dataset.href === undefined && el.dataset.wikilinkTarget === undefined ? linkAt(view.state, view.posAtDOM(el, 1)) : linkOf(el);
    if (link) openLink(link);
    return true;
  },
});

function opens(event: MouseEvent): boolean {
  const el = drawnLink(event);
  return !!el && (!el.closest('.cm-lp-source') || event.ctrlKey || event.metaKey);
}
