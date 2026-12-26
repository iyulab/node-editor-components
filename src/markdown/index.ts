import { history, defaultKeymap, historyKeymap } from '@codemirror/commands';
import type { LanguageDescription } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { blockHandle } from './block-handle.js';
import { markdownBlocks, openBlocks, pointerWatch } from './blocks.js';
import { markdownEditingKeymap } from './commands.js';
import { externalChanges } from './external.js';
import { formatBar } from './format-bar.js';
import { keepLineEndings } from './line-ending.js';
import { linkClicks } from './links.js';
import { livePreview } from './live-preview.js';
import { markdownMenus } from './menus.js';
import { type MarkdownOptions, markdownOptions } from './options.js';
import { markdownSupport } from './syntax.js';
import { livePreviewTheme, markdownHighlighting } from './theme.js';
import { imageUploads } from './uploads.js';

export * from './block-handle.js';
export { blockAt, type MarkdownBlock, markdownBlocks, type MarkdownBlockKind } from './blocks.js';
export * from './callout.js';
export { insertLink, markdownEditingKeymap, moveBlockDown, moveBlockUp, openLinkAtCursor, wrapSelection } from './commands.js';
export * from './diff.js';
export * from './external.js';
export * from './format-bar.js';
export * from './front-matter.js';
export * from './line-ending.js';
export { linkAt, linkClicks } from './links.js';
export * from './live-preview.js';
export { markdownMenus, openBlockMenu } from './menus.js';
export * from './options.js';
export * from './syntax.js';
export * from './table.js';
export * from './theme.js';
export { abortUploads, imageUploads } from './uploads.js';
export * from './wiki-link.js';

/** What {@link markdownEditing} is made of, for a page that puts the parts into compartments of its own. */
export interface MarkdownEditingParts {
  /** The text: its grammar, keys, menus, images, undo history and changes from elsewhere. Shows the source by itself. */
  text: Extension;
  /** Draws the source as what it means: {@link livePreview}, links to click and the handle beside a block. */
  drawing: Extension;
}

/**
 * The extensions for editing a Markdown text, for `EditorState.create({ doc: text, extensions })`.
 *
 * @param text - the text the state is created with.
 * @param codeLanguages - what colors fenced code, for instance `languages` of `@codemirror/language-data`.
 */
export function markdownEditingParts(text: string, codeLanguages?: readonly LanguageDescription[]): MarkdownEditingParts {
  return {
    text: [
      keepLineEndings(text),
      history(),
      markdownMenus,
      keymap.of([...markdownEditingKeymap, ...historyKeymap, ...defaultKeymap]),
      markdownSupport({ codeLanguages }),
      markdownHighlighting,
      livePreviewTheme,
      markdownBlocks,
      openBlocks,
      pointerWatch,
      imageUploads,
      formatBar,
      externalChanges(text),
      EditorView.lineWrapping,
    ],
    drawing: [livePreview, linkClicks, blockHandle],
  };
}

/**
 * Everything for editing a Markdown text that is drawn as it is written. Read the text back with `textOf(state)`: the lines
 * nobody touched come back letter for letter, line breaks included.
 */
export function markdownEditing(text: string, options: MarkdownOptions = {}, codeLanguages?: readonly LanguageDescription[]): Extension {
  const parts = markdownEditingParts(text, codeLanguages);
  return [markdownOptions.of(options), parts.text, parts.drawing];
}
