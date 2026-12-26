import { Facet } from '@codemirror/state';

/** A note offered after `[[`. */
export interface LinkCandidate {
  /** Shown, and written between the brackets unless `target` says otherwise. */
  name: string;
  /** Shown under the name. */
  path?: string;
  /** Written between the brackets instead of `name`, for a name more than one note has. */
  target?: string;
}

/** An entry of the `/` menu. */
export interface BlockMenuItem {
  id: string;
  label: string;
  /** Typing its start after `/` finds the entry too; shown at the end of its row. */
  hint?: string;
  /** One or two characters drawn before the label. */
  mark?: string;
  /** The Markdown it puts in place of the line. `|` marks where the cursor goes (`\|` is a bar). */
  insert: string;
}

export interface LinkTarget {
  kind: 'wiki' | 'url';
  /** The note's name as written, or the address. */
  target: string;
  /** What follows `#` in a `[[note#heading]]` link. */
  heading?: string;
  /** What {@link MarkdownOptions.resolveLink} answered for a `[[link]]`. */
  path?: string;
}

/** What {@link MarkdownOptions.uploadImage} can report while it runs. */
export interface ImageUploadContext {
  /** 0 to 1. */
  progress(ratio: number): void;
  /** Aborts when the person removes the image before it is stored. */
  signal: AbortSignal;
}

/** The words the extensions draw. */
export interface MarkdownWords {
  properties(count: number): string;
  unknownNote(name: string): string;
  taskDone: string;
  asWritten: string;
  blockedImage: string;
  blocks: string;
  notes: string;
  newNote(name: string): string;
  moveBlock: string;
  formatting: string;
  bold: string;
  italic: string;
  strikethrough: string;
  code: string;
  highlight: string;
  link: string;
  noteLink: string;
  uploading(name: string): string;
  uploadFailed(name: string, reason: string): string;
  retry: string;
  dismiss: string;
  conflict(by: string): string;
  mine: string;
  theirs(by: string): string;
  removed: string;
  keepMine: string;
  takeTheirs(by: string): string;
  keepBoth: string;
  someone: string;
  callouts: Record<string, string>;
  items: Record<BuiltInBlock, string>;
}

export type BuiltInBlock =
  | 'heading-1' | 'heading-2' | 'heading-3' | 'task' | 'list' | 'numbered' | 'quote' | 'callout' | 'code' | 'table' | 'math' | 'divider';

/** What the page tells the editor, and what the editor asks it. */
export interface MarkdownOptions {
  /**
   * Whether a `[[note]]` exists: its path, `undefined` or `false` when there is none, `true` when there is no path to give.
   * Without it every link looks like an existing note.
   */
  resolveLink?: (target: string) => string | boolean | undefined;
  /** The notes to offer after `[[`. */
  linkCandidates?: (query: string) => readonly LinkCandidate[] | Promise<readonly LinkCandidate[]>;
  /**
   * The address an image is loaded from. Without it only images of the page's own origin and `data:` and `blob:` images are
   * loaded: a document someone else wrote could otherwise tell a server of theirs that it was opened. Return the address to
   * allow it, `undefined` to show a placeholder.
   */
  resolveUrl?: (url: string) => string | undefined;
  /**
   * Stores a pasted or dropped image and resolves to its address. Rejecting shows the error's message with a way to try
   * again. Without it images are not taken.
   */
  uploadImage?: (file: File, context: ImageUploadContext) => Promise<string>;
  /** Draws TeX into `into`. Without it formulas are shown as written. See `katexMath`. */
  renderMath?: (tex: string, into: HTMLElement, display: boolean) => void;
  /** Entries added to the `/` menu, after the built-in ones. */
  blockItems?: readonly BlockMenuItem[];
  /** A link was activated: a click, or Ctrl+Enter (macOS Cmd+Enter) with the cursor in it. */
  openLink?: (link: LinkTarget) => void;
  words?: Partial<MarkdownWords>;
}

const ENGLISH: MarkdownWords = {
  properties: (count) => (count === 1 ? '1 property' : `${count} properties`),
  unknownNote: (name) => `No note named “${name}” yet`,
  taskDone: 'Done',
  asWritten: 'as written',
  blockedImage: 'Image not loaded',
  blocks: 'Blocks — type to narrow',
  notes: 'Link to a note',
  newNote: (name) => `Link to a new note “${name}”`,
  moveBlock: 'Drag to move this block (Alt+↑ or Alt+↓)',
  formatting: 'Formatting',
  bold: 'Bold',
  italic: 'Italic',
  strikethrough: 'Strikethrough',
  code: 'Code',
  highlight: 'Highlight',
  link: 'Link',
  noteLink: 'Link to a note',
  uploading: (name) => `Uploading ${name}`,
  uploadFailed: (name, reason) => (reason ? `Could not upload ${name} — ${reason}` : `Could not upload ${name}`),
  retry: 'Try again',
  dismiss: 'Remove',
  conflict: (by) => `${by} changed these lines too — what you wrote is still here`,
  mine: 'Yours (not saved)',
  theirs: (by) => `${by} (saved)`,
  removed: '(removed)',
  keepMine: 'Keep mine',
  takeTheirs: (by) => `Take ${by}’s`,
  keepBoth: 'Keep both',
  someone: 'Someone else',
  callouts: {},
  items: {
    'heading-1': 'Heading 1',
    'heading-2': 'Heading 2',
    'heading-3': 'Heading 3',
    task: 'To-do',
    list: 'List',
    numbered: 'Numbered list',
    quote: 'Quote',
    callout: 'Callout',
    code: 'Code',
    table: 'Table',
    math: 'Formula',
    divider: 'Divider',
  },
};

export type ResolvedMarkdownOptions = Omit<MarkdownOptions, 'words'> & { words: MarkdownWords };

/** The options in force. Give it more than once and the first given (highest precedence) wins, name by name. */
export const markdownOptions = Facet.define<MarkdownOptions, ResolvedMarkdownOptions>({
  combine(values) {
    const merged: MarkdownOptions = Object.assign({}, ...values.toReversed());
    return { ...merged, words: Object.assign({}, ENGLISH, ...values.toReversed().map((v) => v.words)) };
  },
});

/** Reading: nothing shows its source, whatever the selection is. */
export const readingMode = Facet.define<boolean, boolean>({ combine: (values) => values[0] ?? false });
