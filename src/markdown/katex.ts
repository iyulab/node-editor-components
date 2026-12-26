import katex from 'katex';
import type { MarkdownOptions } from './options.js';

/**
 * Draws formulas with KaTeX, for `renderMath`. They are MathML, which the browser sets in type itself: no style sheet, no
 * fonts and no inline styles are needed. A formula KaTeX cannot read is shown as written. `trust` stays off, so a formula
 * can neither link nor load anything.
 */
export const katexMath: NonNullable<MarkdownOptions['renderMath']> = (tex, into, display) => {
  katex.render(tex, into, { displayMode: display, output: 'mathml', throwOnError: true, strict: 'ignore' });
};
