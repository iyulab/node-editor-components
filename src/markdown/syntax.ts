import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import type { LanguageDescription, LanguageSupport } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import type { MarkdownConfig } from '@lezer/markdown';

/** `==text==` — highlighted text. */
const Highlight: MarkdownConfig = {
  defineNodes: [{ name: 'Highlight' }, { name: 'HighlightMark', style: tags.processingInstruction }],
  parseInline: [{
    name: 'Highlight',
    after: 'Emphasis',
    parse(cx, next, pos) {
      if (next !== 61 || cx.char(pos + 1) !== 61 || cx.char(pos + 2) === 61 || cx.char(pos - 1) === 61) return -1;
      const before = cx.slice(pos - 1, pos), after = cx.slice(pos + 2, pos + 3);
      return cx.addDelimiter(HighlightDelimiter, pos, pos + 2, /\S/.test(after), /\S/.test(before));
    },
  }],
};
const HighlightDelimiter = { resolve: 'Highlight', mark: 'HighlightMark' };

/** `[[target]]`, `[[target|alias]]`, `[[target#heading]]` and the embed `![[target]]` — one node; the text is read with `parseWikiLink`. */
const WikiLink: MarkdownConfig = {
  defineNodes: [{ name: 'WikiLink', style: tags.link }],
  parseInline: [{
    name: 'WikiLink',
    before: 'Link',
    parse(cx, next, pos) {
      const embed = next === 33;
      if ((!embed && next !== 91) || cx.char(pos + (embed ? 1 : 0)) !== 91 || cx.char(pos + (embed ? 2 : 1)) !== 91) return -1;
      const match = /^!?\[\[[^[\]\n]*[^[\]\s][^[\]\n]*\]\]/.exec(cx.slice(pos, cx.end));
      return match ? cx.addElement(cx.elt('WikiLink', pos, pos + match[0].length)) : -1;
    },
  }],
};

/** `[^id]` in the text. Its definition (`[^id]: …`) stays a paragraph, recognized by `isFootnoteDefinition`. */
const Footnote: MarkdownConfig = {
  defineNodes: [{ name: 'FootnoteReference', style: tags.link }],
  parseInline: [{
    name: 'FootnoteReference',
    before: 'Link',
    parse(cx, next, pos) {
      if (next !== 91 || cx.char(pos + 1) !== 94) return -1;
      const match = /^\[\^[^\s[\]]+\]/.exec(cx.slice(pos, cx.end));
      return match ? cx.addElement(cx.elt('FootnoteReference', pos, pos + match[0].length)) : -1;
    },
  }],
};

/**
 * `$…$` in a line and `$$ … $$` on lines of its own.
 *
 * Inline, no space may stand inside the dollars and no digit after the closing one, so that «$5 and $10» stays text; an
 * escaped `\$` never opens. A `$$` block left open runs to the end of its parent, as a code fence does.
 */
const Math: MarkdownConfig = {
  defineNodes: [
    { name: 'InlineMath', style: tags.special(tags.string) },
    { name: 'BlockMath', block: true, style: tags.special(tags.string) },
    { name: 'MathMark', style: tags.processingInstruction },
  ],
  parseInline: [{
    name: 'InlineMath',
    before: 'InlineCode',
    parse(cx, next, pos) {
      if (next !== 36 || cx.char(pos + 1) === 36 || cx.char(pos - 1) === 36) return -1;
      const match = /^\$(?!\s)(?:\\.|[^$\\\n])+\$(?!\d)/.exec(cx.slice(pos, cx.end));
      if (!match || /\s\$$/.test(match[0])) return -1;
      const end = pos + match[0].length;
      return cx.addElement(cx.elt('InlineMath', pos, end, [cx.elt('MathMark', pos, pos + 1), cx.elt('MathMark', end - 1, end)]));
    },
  }],
  parseBlock: [{
    name: 'BlockMath',
    before: 'FencedCode',
    parse(cx, line) {
      const text = line.text.slice(line.pos);
      if (!opensMathBlock(text)) return false;
      const from = cx.lineStart + line.pos;
      const marks = [cx.elt('MathMark', from, from + 2)];
      const depth = cx.depth;
      let end = cx.lineStart + line.text.length;
      const closing = (value: string, at: number, start: number) => {
        const close = /\$\$[ \t]*$/.exec(value.slice(start));
        if (!close || value[start + close.index - 1] === '\\') return false;
        marks.push(cx.elt('MathMark', at + start + close.index, at + start + close.index + 2));
        return true;
      };
      if (closing(text, from, 2)) {
        cx.nextLine();
      } else {
        while (cx.nextLine() && cx.depth >= depth) {
          end = cx.lineStart + line.text.length;
          if (closing(line.text, cx.lineStart, line.basePos)) {
            cx.nextLine();
            break;
          }
        }
      }
      cx.addElement(cx.elt('BlockMath', from, end, marks));
      return true;
    },
    endLeaf: (_cx, line) => opensMathBlock(line.text.slice(line.pos)),
  }],
};

/** A line that opens with `$$` and does not go on after a second `$$` («$$x$$ is …» is text). */
function opensMathBlock(text: string): boolean {
  if (!text.startsWith('$$')) return false;
  const second = text.indexOf('$$', 2);
  return second < 0 || /^\$\$[ \t]*$/.test(text.slice(second)) && second > 2;
}

/** Whether a line is a footnote's definition (`[^id]: …`). */
export function isFootnoteDefinition(line: string): boolean {
  return /^\[\^[^\s[\]]+\]:/.test(line);
}

/** The syntax this package reads beyond GitHub-flavored Markdown: `==highlight==`, `[[links]]`, footnotes and math. */
export const markdownSyntax: readonly MarkdownConfig[] = [Highlight, WikiLink, Footnote, Math];

/** The Markdown language with {@link markdownSyntax}. `codeLanguages` colors fenced code (for instance `languages` of `@codemirror/language-data`). */
export function markdownSupport(options: { codeLanguages?: readonly LanguageDescription[]; extensions?: MarkdownConfig[] } = {}): LanguageSupport {
  return markdown({
    base: markdownLanguage,
    codeLanguages: options.codeLanguages,
    extensions: [...markdownSyntax, ...(options.extensions ?? [])],
    completeHTMLTags: false,
    addKeymap: false,
  });
}
