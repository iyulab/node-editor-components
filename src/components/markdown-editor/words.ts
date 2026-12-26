import { editorLocale, type EditorMessageKey } from '../../locale.js';
import type { MarkdownWords } from '../../markdown/options.js';

const text = (key: EditorMessageKey, params?: Record<string, string | number>) => editorLocale.text(key, params);

/** The words of the Markdown extensions in the active locale. */
export function markdownWords(): MarkdownWords {
  return {
    properties: (count) => text('mdProperties', { count }),
    unknownNote: (name) => text('mdUnknownNote', { name }),
    taskDone: text('mdTaskDone'),
    asWritten: text('mdAsWritten'),
    blockedImage: text('mdBlockedImage'),
    blocks: text('mdBlocks'),
    notes: text('mdNotes'),
    newNote: (name) => text('mdNewNote', { name }),
    moveBlock: text('mdMoveBlock'),
    formatting: text('mdFormatting'),
    bold: text('mdBold'),
    italic: text('mdItalic'),
    strikethrough: text('mdStrikethrough'),
    code: text('mdCode'),
    highlight: text('mdHighlight'),
    link: text('mdLink'),
    noteLink: text('mdNoteLink'),
    uploading: (name) => text('mdUploading', { name }),
    uploadFailed: (name, reason) => [text('mdUploadFailed', { name }), reason].filter(Boolean).join(' — '),
    retry: text('mdRetry'),
    dismiss: text('mdDismiss'),
    conflict: (by) => text('mdConflict', { by }),
    mine: text('mdMine'),
    theirs: (by) => text('mdTheirs', { by }),
    removed: text('mdRemoved'),
    keepMine: text('mdKeepMine'),
    takeTheirs: (by) => text('mdTakeTheirs', { by }),
    keepBoth: text('mdKeepBoth'),
    someone: text('mdSomeone'),
    callouts: { note: text('mdNote'), tip: text('mdTip'), warning: text('mdWarning'), danger: text('mdDanger'), quote: text('mdQuote') },
    items: {
      'heading-1': text('mdHeading1'),
      'heading-2': text('mdHeading2'),
      'heading-3': text('mdHeading3'),
      task: text('mdTask'),
      list: text('mdList'),
      numbered: text('mdNumbered'),
      quote: text('mdQuote'),
      callout: text('mdCallout'),
      code: text('mdCodeBlock'),
      table: text('mdTable'),
      math: text('mdMath'),
      divider: text('mdDivider'),
    },
  };
}
