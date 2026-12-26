import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

const WEAK = 'var(--u-txt-color-weak, #616161)';
const LINE = 'var(--u-border-color, #E0E0E0)';
const SUNKEN = 'var(--u-bg-color-hover, #F5F5F5)';
const LINK = 'var(--u-link-txt-color, #1565C0)';
const MONO = 'var(--u-font-mono, ui-monospace, monospace)';
const RADIUS = 'var(--u-radius-xl, 8px)';

/** A press target of at least `px`, larger where the page asks for it. */
const target = (px: number) => `max(${px}px, var(--u-target-size, 0px))`;

const callout = (kind: string, role: string) => ({
  [`.cm-lp-callout-${kind}`]: { background: `var(--u-${role}-bg-color)`, borderColor: `var(--u-${role}-color-weaker)` },
  [`.cm-lp-callout-head-${kind}`]: { color: `var(--u-${role}-color-strong)` },
});

/**
 * How the drawn Markdown looks, from the design tokens of `@iyulab/components`. The class names are part of the contract.
 * Space around a line is padding: CodeMirror measures lines without their margins, and a margin would put the cursor off.
 */
export const livePreviewTheme: Extension = EditorView.baseTheme({
  '.cm-lp-source': { backgroundColor: SUNKEN },
  '.cm-line.cm-lp-h1': { fontSize: '1.875em', fontWeight: '700', lineHeight: '1.35', paddingTop: '0.35em', paddingBottom: '0.15em' },
  '.cm-line.cm-lp-h2': { fontSize: '1.4375em', fontWeight: '700', lineHeight: '1.35', paddingTop: '0.6em', paddingBottom: '0.1em' },
  '.cm-line.cm-lp-h3': { fontSize: '1.125em', fontWeight: '700', lineHeight: '1.35', paddingTop: '0.55em' },
  '.cm-line.cm-lp-h4, .cm-line.cm-lp-h5, .cm-line.cm-lp-h6': { fontWeight: '700', paddingTop: '0.4em' },
  '.cm-line.cm-lp-h5, .cm-line.cm-lp-h6': { color: WEAK },
  '.cm-lp-strong': { fontWeight: '700' },
  '.cm-lp-em': { fontStyle: 'italic' },
  '.cm-lp-strike': { textDecoration: 'line-through' },
  '.cm-lp-highlight': { background: 'color-mix(in srgb, var(--u-warning-color, #FDD835) 35%, transparent)', borderRadius: '2px' },
  '.cm-lp-code': { fontFamily: MONO, fontSize: '0.88em', background: SUNKEN, padding: '0.1em 0.35em', borderRadius: 'var(--u-radius-md, 4px)' },
  '.cm-lp-link, .cm-lp-wikilink': { color: LINK, textDecoration: 'underline', textUnderlineOffset: '3px', cursor: 'pointer' },
  '.cm-lp-wikilink-unresolved': { color: 'var(--u-danger-color-strong, #C62828)', textDecorationStyle: 'dashed' },
  '.cm-lp-footnote': { verticalAlign: 'super', fontSize: '0.75em', lineHeight: '1', color: LINK },

  '.cm-line.cm-lp-item': { paddingInlineStart: 'calc(6px + 26px * (var(--_depth, 0) + 1))', textIndent: '-26px' },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((depth) => [`.cm-lp-item-${depth}`, { '--_depth': String(depth) }])),
  '.cm-lp-marker': { display: 'inline-block', minWidth: '26px', textIndent: '0', color: WEAK, fontVariantNumeric: 'tabular-nums' },
  '.cm-lp-task': { display: 'inline-flex', alignItems: 'center', minWidth: target(26), minHeight: target(24), verticalAlign: 'middle' },
  '.cm-lp-checkbox': { width: '16px', height: '16px', margin: '0', accentColor: 'var(--u-primary-color, #1976D2)', cursor: 'pointer' },
  '.cm-lp-checkbox:disabled': { cursor: 'default' },
  '.cm-lp-done': { color: 'var(--u-txt-color-weaker, #757575)', textDecoration: 'line-through' },

  '.cm-line.cm-lp-quote': { borderInlineStart: '3px solid var(--u-border-color-strong, #BDBDBD)', paddingInlineStart: '14px', color: WEAK },
  '.cm-line.cm-lp-callout': { paddingInline: '14px', borderStyle: 'solid', borderWidth: '0 1px' },
  '.cm-line.cm-lp-callout.cm-lp-first': { paddingTop: '8px', borderTopWidth: '1px', borderStartStartRadius: RADIUS, borderStartEndRadius: RADIUS },
  '.cm-line.cm-lp-callout.cm-lp-last': { paddingBottom: '8px', borderBottomWidth: '1px', borderEndStartRadius: RADIUS, borderEndEndRadius: RADIUS },
  ...callout('note', 'info'),
  ...callout('tip', 'success'),
  ...callout('warning', 'warning'),
  ...callout('danger', 'danger'),
  '.cm-lp-callout-quote': { background: SUNKEN, borderColor: LINE },
  '.cm-lp-callout-head': { fontWeight: '700' },
  '.cm-lp-callout-title': { marginInlineEnd: '6px' },
  '.cm-lp-callout-icon, .cm-lp-icon': { width: '1.1em', height: '1.1em', marginInlineEnd: '6px', verticalAlign: '-0.15em', fill: 'none', stroke: 'currentColor', strokeWidth: '2', strokeLinecap: 'round', strokeLinejoin: 'round' },

  '.cm-line.cm-lp-mono': { fontFamily: MONO, fontSize: '0.875em' },
  '.cm-line.cm-lp-codeblock': { fontFamily: MONO, fontSize: '0.875em', background: SUNKEN, paddingInline: '14px' },
  '.cm-line.cm-lp-codeblock.cm-lp-first': { paddingTop: '6px', borderStartStartRadius: RADIUS, borderStartEndRadius: RADIUS },
  '.cm-line.cm-lp-codeblock.cm-lp-last': { paddingBottom: '6px', borderEndStartRadius: RADIUS, borderEndEndRadius: RADIUS },
  '.cm-line.cm-lp-codeblock.cm-lp-fence': { textAlign: 'end', fontSize: '0.7em', lineHeight: '1.4', color: WEAK },
  '.cm-line.cm-lp-codeblock.cm-lp-fence.cm-lp-last': { lineHeight: '0.6' },
  '.cm-line.cm-lp-raw': { fontFamily: MONO, fontSize: '0.8125em', color: WEAK, paddingInline: '8px', borderStyle: 'dashed', borderColor: 'var(--u-border-color-strong, #BDBDBD)', borderWidth: '0 1px' },
  '.cm-line.cm-lp-raw.cm-lp-first': { borderTopWidth: '1px', borderStartStartRadius: 'var(--u-radius-md, 4px)', borderStartEndRadius: 'var(--u-radius-md, 4px)' },
  '.cm-line.cm-lp-raw.cm-lp-last': { borderBottomWidth: '1px', borderEndStartRadius: 'var(--u-radius-md, 4px)', borderEndEndRadius: 'var(--u-radius-md, 4px)' },
  '.cm-lp-raw span, .cm-lp-syntax, .cm-lp-syntax span': { color: WEAK },
  '.cm-lp-raw-text span': { color: 'inherit !important', fontWeight: 'inherit !important' },
  '.cm-lp-raw-label': { float: 'inline-end', marginInlineStart: '12px', fontFamily: 'var(--u-font-base, sans-serif)', fontSize: '0.85em' },
  '.cm-lp-hr': { display: 'inline-block', width: '100%', borderTop: '1px solid var(--u-border-color-strong, #BDBDBD)', verticalAlign: 'middle' },

  '.cm-lp-frontmatter-row': { padding: '2px 6px' },
  '.cm-lp-frontmatter': { display: 'inline-flex', alignItems: 'center', maxWidth: '100%', minHeight: target(26), boxSizing: 'border-box', padding: '2px 10px', fontSize: '0.78em', lineHeight: '1.6', color: WEAK, background: 'var(--u-bg-color-raised, #FAFAFA)', border: `1px solid ${LINE}`, borderRadius: 'var(--u-radius-pill, 9999px)', cursor: 'pointer' },
  '.cm-lp-math-block': { padding: '10px 6px', textAlign: 'center', overflowX: 'auto', fontSize: '1.15em' },
  '.cm-lp-math-inline, .cm-lp-math-block': { cursor: 'text' },
  '.cm-lp-math-error': { fontFamily: MONO, color: 'var(--u-danger-color-strong, #C62828)' },
  '.cm-lp-table': { padding: '6px', overflowX: 'auto', cursor: 'text' },
  '.cm-lp-table table': { borderCollapse: 'collapse', fontSize: '0.875em' },
  '.cm-lp-table th, .cm-lp-table td': { border: `1px solid ${LINE}`, padding: '6px 10px', textAlign: 'start', verticalAlign: 'top' },
  '.cm-lp-table th': { background: 'var(--u-bg-color-raised, #FAFAFA)', fontWeight: '600' },
  '.cm-lp-table .cm-lp-align-center': { textAlign: 'center' },
  '.cm-lp-table .cm-lp-align-end': { textAlign: 'end', fontVariantNumeric: 'tabular-nums' },
  '.cm-lp-image img': { maxWidth: '100%', maxHeight: '480px', borderRadius: RADIUS, verticalAlign: 'bottom' },
  '.cm-lp-image-block': { display: 'block', padding: '6px 0' },
  '.cm-lp-image-caption': { display: 'block', paddingTop: '4px', fontSize: '0.8125em', color: WEAK },
  '.cm-lp-image-placeholder': { display: 'inline-block', maxWidth: '100%', padding: '6px 10px', fontSize: '0.8125em', color: WEAK, background: SUNKEN, borderRadius: RADIUS },

  '.cm-line.cm-lp-changed': { boxShadow: 'inset 3px 0 0 var(--u-info-color, #1976D2)' },
  '.cm-line.cm-lp-unsaved': { boxShadow: 'inset 3px 0 0 var(--u-warning-color, #FDD835)' },
  '.cm-lp-panel': { margin: '6px', padding: '10px 12px', fontSize: '0.875em', color: 'var(--u-txt-color, #212121)', background: 'var(--u-warning-bg-color, #FFF59D)', border: '1px solid var(--u-warning-color, #FDD835)', borderRadius: RADIUS },
  '.cm-lp-panel-title': { fontWeight: '700' },
  '.cm-lp-panel-sides': { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '8px', margin: '8px 0' },
  '.cm-lp-panel-side': { padding: '6px 8px', background: 'var(--u-panel-bg-color, #FFFFFF)', border: `1px solid ${LINE}`, borderRadius: 'var(--u-radius-lg, 6px)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontFamily: MONO },
  '.cm-lp-panel-label': { display: 'block', fontFamily: 'var(--u-font-base, sans-serif)', fontSize: '0.85em', color: WEAK },
  '.cm-lp-actions': { display: 'flex', flexWrap: 'wrap', gap: '6px' },
  '.cm-lp-button': { minHeight: target(28), minWidth: target(28), padding: '2px 10px', font: 'inherit', color: 'var(--u-txt-color, #212121)', background: 'var(--u-bg-color, #FFFFFF)', border: '1px solid var(--u-border-color-strong, #BDBDBD)', borderRadius: 'var(--u-radius-lg, 6px)', cursor: 'pointer' },
  '.cm-lp-button:hover': { background: 'var(--u-bg-color-hover, #F5F5F5)' },
  '.cm-lp-button:focus-visible, .cm-lp-format button:focus-visible, .cm-lp-frontmatter:focus-visible': { outline: '2px solid var(--u-focus-ring-color, #1565C0)', outlineOffset: '1px' },
  '.cm-lp-upload': { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', margin: '4px 6px', padding: '6px 10px', width: 'fit-content', maxWidth: 'calc(100% - 12px)', boxSizing: 'border-box', fontSize: '0.8125em', color: WEAK, border: `1px solid ${LINE}`, borderRadius: RADIUS },
  '.cm-lp-upload progress': { width: '120px', accentColor: 'var(--u-primary-color, #1976D2)' },
  '.cm-lp-upload-failed': { color: 'var(--u-txt-color, #212121)', background: 'var(--u-danger-bg-color, #FFEBEE)', borderColor: 'var(--u-danger-color-weak, #F44336)' },

  '.cm-lp-handle': { position: 'absolute', width: '24px', height: '24px', padding: '0', display: 'none', placeItems: 'center', color: WEAK, background: 'none', border: '0', borderRadius: 'var(--u-radius-md, 4px)', cursor: 'grab', touchAction: 'none', zIndex: '1' },
  '.cm-lp-handle .cm-lp-icon': { margin: '0', strokeWidth: '3' },
  '.cm-lp-handle:hover': { background: SUNKEN },
  '.cm-lp-handle.cm-lp-shown': { display: 'grid' },
  '.cm-lp-drop': { position: 'absolute', height: '2px', background: 'var(--u-primary-color, #1976D2)', pointerEvents: 'none', display: 'none', zIndex: '1' },
  '.cm-lp-drop.cm-lp-shown': { display: 'block' },
  '@media (hover: none)': { '.cm-lp-handle.cm-lp-shown': { display: 'none' } },

  '.cm-tooltip': { zIndex: 'var(--u-layer-floating, 1000)' },
  '.cm-tooltip.cm-lp-format': { display: 'flex', gap: '2px', padding: '4px', border: '0', borderRadius: RADIUS, background: 'var(--u-txt-color, #212121)', boxShadow: 'var(--u-shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.16), 0 2px 4px rgba(0, 0, 0, 0.06))' },
  '.cm-lp-format button': { minWidth: target(30), minHeight: target(28), padding: '0 6px', font: '600 13px var(--u-font-base, sans-serif)', color: 'var(--u-bg-color, #FFFFFF)', background: 'none', border: '0', borderRadius: 'var(--u-radius-md, 4px)', cursor: 'pointer' },
  '.cm-lp-format button:hover': { background: 'color-mix(in srgb, var(--u-bg-color, #FFFFFF) 18%, transparent)' },
  '@media (max-width: 760px)': {
    '.cm-tooltip.cm-lp-format': { position: 'fixed !important', insetInline: '8px !important', top: 'auto !important', bottom: 'calc(8px + var(--u-viewport-inset-bottom, env(safe-area-inset-bottom, 0px))) !important', justifyContent: 'space-around' },
  },
  '.cm-tooltip.cm-tooltip-autocomplete.cm-lp-menu': {
    padding: '6px', color: 'var(--u-txt-color, #212121)', background: 'var(--u-panel-bg-color, #FFFFFF)', border: `1px solid ${LINE}`, borderRadius: RADIUS, boxShadow: 'var(--u-shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.16), 0 2px 4px rgba(0, 0, 0, 0.06))',
    '& > ul': { fontFamily: 'var(--u-font-base, sans-serif)', fontSize: '14px', minWidth: 'min(260px, 90vw)', maxHeight: '320px' },
    '& > ul > li': { display: 'flex', alignItems: 'center', gap: '10px', padding: '5px 8px', minHeight: target(24), lineHeight: '1.4', borderRadius: 'var(--u-radius-lg, 6px)' },
    '& > ul > li[aria-selected]': { color: 'var(--u-primary-color-strong, #1565C0)', background: 'var(--u-primary-bg-color, #E3F2FD)' },
    '& > ul > completion-section': { padding: '4px 8px 6px', fontSize: '12px', color: WEAK, border: '0' },
  },
  '.cm-lp-menu-mark': { flex: 'none', display: 'grid', placeItems: 'center', width: '28px', height: '28px', fontSize: '12px', fontWeight: '700', color: WEAK, border: `1px solid ${LINE}`, borderRadius: 'var(--u-radius-lg, 6px)' },
  '.cm-lp-menu .cm-completionLabel': { overflowWrap: 'anywhere', whiteSpace: 'normal' },
  '.cm-lp-menu .cm-completionMatchedText': { textDecoration: 'none', fontWeight: '700' },
  '.cm-lp-menu .cm-completionDetail': { marginInlineStart: 'auto', fontStyle: 'normal', fontSize: '12px', color: WEAK },
});

/** The marks in an open block and in the source view, weakened, and the code in fences, colored. */
export const markdownHighlighting: Extension = syntaxHighlighting(HighlightStyle.define([
  { tag: [t.processingInstruction, t.contentSeparator], color: 'var(--u-txt-color-weaker, #757575)' },
  { tag: t.heading, fontWeight: '700' },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: [t.keyword, t.operatorKeyword, t.controlKeyword, t.moduleKeyword], color: 'var(--u-secondary-color-strong, #7B1FA2)' },
  { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--u-success-color-strong, #1B5E20)' },
  { tag: [t.number, t.bool, t.atom, t.null], color: 'var(--u-warning-color-strong, #8A4A00)' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.variableName)], color: 'var(--u-info-color-strong, #1565C0)' },
  { tag: [t.typeName, t.className, t.tagName, t.namespace], color: 'var(--u-danger-color-strong, #C62828)' },
  { tag: t.comment, color: 'var(--u-txt-color-weaker, #757575)', fontStyle: 'italic' },
]));
