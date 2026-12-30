import { redo, undo, undoDepth } from '@codemirror/commands';
import { languages } from '@codemirror/language-data';
import { Compartment, EditorState, type Extension, Prec, Text, Transaction } from '@codemirror/state';
import { EditorView, keymap, placeholder as placeholderText } from '@codemirror/view';
import { html, nothing, type PropertyValues, svg } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';

import { UFormControlElement } from '@iyulab/components/base';
import { Locale } from '@iyulab/components/utilities/locale';
import { enumeratedValues } from '@iyulab/components/utilities/enumerated';
import { editorLocale } from '../../locale.js';
import {
  abortUploads, type BlockMenuItem, clearChangeMarks, type ConflictChoice, conflictListener, findHeading, frontMatterLines, type ImageUploadContext,
  type LinkCandidate, type LinkTarget, lineEndingOf, type MarkdownConflict, markdownEditingParts, markdownOptions, mergeExternal, nextChange,
  openBlockMenu, readingMode, resolveConflict, setSaved, showUnsaved, textOf, unsavedLines,
} from '../../markdown/index.js';
import { styles } from './UMarkdownEditor.styles.js';
import { markdownWords } from './words.js';

export type MarkdownEditorMode = 'live' | 'source';

/** What {@link UMarkdownEditor.merge} did. */
export interface MarkdownMerge {
  /** Lines the other change brought in. */
  changed: number;
  /** How many places both sides changed; each asks the person. */
  conflicts: number;
  /** The text now. It differs from the merged-in one while there is something to save. */
  value: string;
}

const icons = {
  undo: 'M4 9h11a5 5 0 0 1 0 10H9M4 9l4-4M4 9l4 4',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
};
const icon = (name: keyof typeof icons) => html`<svg viewBox="0 0 24 24" aria-hidden="true">${svg`<path d=${icons[name]}></path>`}</svg>`;
const BREAK_NAMES: Record<string, string> = { '\n': 'LF', '\r\n': 'CRLF', '\r': 'CR' };
const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform);
/** From this share of `maxBytes` the size is drawn as close to the limit. */
const NEAR = 0.9;

/**
 * Edits a Markdown text that looks like a note: headings, lists, tables, formulas and links are drawn as what they mean, and
 * the block with the cursor shows its source. The value is the text itself — what nobody touched stays letter for letter,
 * line breaks included.
 *
 * Storing is the page's: it listens to `change`, stores, and sets `savedValue`. When the stored text was changed by someone
 * else, `merge()` brings the change in without moving the cursor.
 *
 * A form control: with a `name` it submits its text with the surrounding form, resets to its `value` attribute, and with
 * `required` is invalid while empty.
 *
 * @slot save-state - What the page says about storing, in the header.
 * @slot header-actions - Actions at the end of the header.
 * @event change - The person changed the text (not `value` set by code, nor `merge()`).
 * @event link-open - A link was activated. Unless cancelled, a web or mail address opens in a new tab; a `[[note]]` does nothing by itself.
 * @event external-change - `merge()` met lines that were changed here too. Cancel it to ask the person yourself, then call `resolve`.
 * @event conflict-resolve - The person chose what stays.
 * @event size-limit - The text came close to `maxBytes`, or went over it; once each time it does.
 * @event retry - The person asked to read the text again after `loadError`.
 * @csspart base - The box (border, rounded corners, background).
 * @csspart header - The row with the views and actions.
 * @csspart status - The row under the text.
 */
@customElement('u-markdown-editor')
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export class UMarkdownEditor extends UFormControlElement<string> {
  static styles = [super.styles, styles];
  static override enumerated = {
    ...super.enumerated,
    mode: enumeratedValues<MarkdownEditorMode>()(['live', 'source']),
  };

  /**
   * The Markdown text. Setting it to another text replaces the document and its undo history; for a change someone else
   * made to the same document use `merge()`. @default ""
   */
  @property({ type: String }) override value: string = '';
  /** `live` draws the text, `source` shows all of it as written (Ctrl+/, macOS Cmd+/ switches). @default "live" */
  @property({ type: String, reflect: true }) mode: MarkdownEditorMode = 'live';
  /** Shown while the text is empty. Without it a hint about the `/` menu is shown. */
  @property({ type: String }) placeholder?: string;
  /** Hides the row above the text. @default false */
  @property({ type: Boolean, reflect: true }) headless: boolean = false;
  /** Hides the row under the text. @default false */
  @property({ type: Boolean, reflect: true, attribute: 'hide-status' }) hideStatus: boolean = false;
  /**
   * The text as it is stored. Set it whenever storing succeeded: lines that differ from it are the unsaved ones, and `merge()`
   * tells by it what the person changed. Until it is set, the last `value` given counts as stored.
   */
  @property({ attribute: false }) savedValue?: string;
  /** Storing failed: lines that are not stored are marked until it is taken off. @default false */
  @property({ type: Boolean, reflect: true, attribute: 'save-failed' }) saveFailed: boolean = false;
  /** Why the text is `readonly`, for the row under it and for the notice when it happens with unsaved lines. */
  @property({ type: String, attribute: 'readonly-reason' }) readonlyReason?: string;
  /** The largest size the page can store, in bytes of UTF-8. Going over it is shown, not prevented. */
  @property({ type: Number, attribute: 'max-bytes' }) maxBytes?: number;
  /** The text is being read: a skeleton stands in its place. @default false */
  @property({ type: Boolean, reflect: true }) loading: boolean = false;
  /** The text could not be read: the reason, shown with a way to try again (`retry`). */
  @property({ type: String, attribute: 'load-error' }) loadError?: string;

  /** Whether a `[[note]]` exists — its path, or `undefined` when there is none. Without it every link looks like an existing note. */
  @property({ attribute: false }) resolveLink?: (target: string) => string | boolean | undefined;
  /** The notes to offer after `[[`. Without it nothing is offered. */
  @property({ attribute: false }) linkCandidates?: (query: string) => readonly LinkCandidate[] | Promise<readonly LinkCandidate[]>;
  /**
   * The address an image is loaded from; `undefined` shows a placeholder. Without it only images of the page's own origin and
   * `data:` and `blob:` images are loaded, so that a text cannot tell another server that it was opened.
   */
  @property({ attribute: false }) resolveUrl?: (url: string) => string | undefined;
  /** Stores a pasted or dropped image and resolves to its address; rejecting offers to try again. Without it images are not taken. */
  @property({ attribute: false }) uploadImage?: (file: File, context: ImageUploadContext) => Promise<string>;
  /** Draws a formula. `katexMath` of `@iyulab/editor-components/markdown/katex` does; without it formulas are shown as written. */
  @property({ attribute: false }) renderMath?: (tex: string, into: HTMLElement, display: boolean) => void;
  /** Entries added to the `/` menu. */
  @property({ attribute: false }) blockItems?: readonly BlockMenuItem[];
  /** CodeMirror extensions to add. */
  @property({ attribute: false }) extensions?: Extension;

  @query('.surface') private surface!: HTMLElement;
  @state() private notice: { by: string; count: number } | null = null;
  @state() private copied = false;
  /** Counts up with the text, for the rows drawn from it. */
  @state() private revision = 0;

  private editor?: EditorView;
  /** The state while the element is out of the document. */
  private parked?: EditorState;
  private shown = '';
  private lastShown = -1;
  private sizeLevel = 0;
  private lockedDirty = false;
  private readonly slotted = {
    options: new Compartment(), drawing: new Compartment(), editable: new Compartment(),
    unsaved: new Compartment(), placeholder: new Compartment(), attributes: new Compartment(), extensions: new Compartment(),
  };

  /** The CodeMirror view, once the element has rendered. */
  get editorView(): EditorView | undefined {
    return this.editor;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.parked) this.open(this.parked);
  }

  override disconnectedCallback(): void {
    if (this.editor) {
      abortUploads(this.editor);
      this.parked = this.editor.state;
      this.editor.destroy();
      this.editor = undefined;
    }
    super.disconnectedCallback();
  }

  protected override firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    this.open(this.createState());
  }

  private open(editorState: EditorState): void {
    this.parked = undefined;
    this.editor = new EditorView({ state: editorState, parent: this.surface, root: this.renderRoot as ShadowRoot });
    this.revision++;
  }

  private createState(): EditorState {
    this.shown = this.value ?? '';
    const { text, drawing } = markdownEditingParts(this.shown, languages);
    this.drawing = drawing;
    const { slotted } = this, doc = Text.of(this.shown.split(/\r\n?|\n/)), front = frontMatterLines(doc);
    return EditorState.create({
      doc,
      // The properties stay folded when the text gets the focus.
      selection: { anchor: front && front < doc.lines ? doc.line(front + 1).from : 0 },
      extensions: [
        Prec.highest(keymap.of([{ key: 'Mod-/', run: () => (this.switchMode(), true) }])),
        slotted.extensions.of(this.extensions ?? []),
        slotted.options.of(this.optionsNow()),
        slotted.editable.of(this.editableNow()),
        slotted.drawing.of(this.mode === 'source' ? [] : drawing),
        slotted.unsaved.of(this.marksUnsaved ? showUnsaved : []),
        slotted.placeholder.of(this.placeholderNow()),
        slotted.attributes.of(this.attributesNow()),
        text,
        conflictListener.of((_conflict, choice) => this.fire('conflict-resolve', { detail: { choice, value: this.value }, cancelable: false })),
        EditorView.updateListener.of((update) => {
          if (!update.docChanged) return;
          this.shown = textOf(update.state);
          this.value = this.shown;
          this.revision++;
          if (update.transactions.every((tr) => !tr.docChanged || tr.annotation(Transaction.remote))) return;
          if (this.invalid && !this.novalidate) this.validate();
          this.fire('change', { detail: { value: this.shown }, cancelable: false });
          this.checkSize();
        }),
      ],
    });
  }
  private drawing: Extension = [];

  private optionsNow(): Extension {
    const { resolveLink, linkCandidates, resolveUrl, uploadImage, renderMath, blockItems } = this;
    return markdownOptions.of({
      resolveLink, linkCandidates, resolveUrl, uploadImage, renderMath, blockItems,
      openLink: (link) => this.openLink(link),
      words: markdownWords(),
    });
  }

  private get editable(): boolean {
    return !this.readonly && !this.effectivelyDisabled;
  }

  private editableNow(): Extension {
    const { editable } = this;
    return [
      EditorState.readOnly.of(!editable),
      EditorView.editable.of(editable),
      readingMode.of(!editable),
    ];
  }

  private placeholderNow(): Extension {
    return placeholderText(this.placeholder ?? editorLocale.text('markdownPlaceholder'));
  }

  private get accessibleName(): string {
    return this.resolvedAriaLabel || editorLocale.text('markdownEditor');
  }

  private attributesNow(): Extension {
    const attributes: Record<string, string> = { role: 'textbox', 'aria-multiline': 'true', 'aria-label': this.accessibleName };
    // Not editable, the text is no tab stop of its own; it can still be read and scrolled with the keyboard.
    if (this.readonly && !this.effectivelyDisabled) attributes.tabindex = '0';
    if (this.readonly) attributes['aria-readonly'] = 'true';
    if (this.effectivelyDisabled) attributes['aria-disabled'] = 'true';
    if (this.required) attributes['aria-required'] = 'true';
    if (this.invalid) attributes['aria-invalid'] = 'true';
    if (this.invalid && this.validationMessage) attributes['aria-describedby'] = 'error';
    if (this.resolvedAriaDescription) attributes['aria-description'] = this.resolvedAriaDescription;
    return EditorView.contentAttributes.of(attributes);
  }

  /** Unsaved lines are marked while storing fails, and when the text was locked before they were stored. */
  private get marksUnsaved(): boolean {
    return this.saveFailed || this.lockedDirty;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // The rows around the text are drawn from the document, so it is brought up to date before them.
    if (this.editor) {
      if (changed.has('value') && (this.value ?? '') !== this.shown) this.replaceText(this.editor);
      else if (changed.has('savedValue') && this.savedValue !== undefined) setSaved(this.editor, this.savedValue);
    }
    if (changed.has('mode') && this.editor) this.place = this.firstVisible(this.editor);
    if (changed.has('readonly') || changed.has('savedValue')) {
      this.lockedDirty = this.readonly && !!this.editor && this.unsavedCount() > 0;
      this.copied = false;
    }
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('value')) this.internals?.setFormValue(this.value ?? '');
    const { editor: view, slotted } = this;
    if (!view) return;
    const has = (...names: string[]) => names.some((name) => changed.has(name));

    const effects = [];
    if (this.localeMoved || has('resolveLink', 'linkCandidates', 'resolveUrl', 'uploadImage', 'renderMath', 'blockItems')) effects.push(slotted.options.reconfigure(this.optionsNow()));
    if (has('extensions')) effects.push(slotted.extensions.reconfigure(this.extensions ?? []));
    if (has('readonly', 'disabled', 'formDisabled')) effects.push(slotted.editable.reconfigure(this.editableNow()));
    if (has('readonly', 'saveFailed', 'savedValue')) effects.push(slotted.unsaved.reconfigure(this.marksUnsaved ? showUnsaved : []));
    if (this.localeMoved || has('placeholder')) effects.push(slotted.placeholder.reconfigure(this.placeholderNow()));
    const attributes = JSON.stringify([this.accessibleName, this.readonly, this.effectivelyDisabled, this.required, this.invalid, this.validationMessage, this.resolvedAriaDescription]);
    if (attributes !== this.lastAttributes) effects.push(slotted.attributes.reconfigure(this.attributesNow()));
    this.lastAttributes = attributes;
    this.localeMoved = false;
    if (effects.length) view.dispatch({ effects });
    if (has('mode')) this.applyMode(view);
    if (has('loading', 'loadError')) view.requestMeasure();
    if (has('maxBytes')) this.checkSize();
  }
  private lastAttributes = '';
  private localeMoved = false;

  protected override localeChanged(): void {
    this.localeMoved = true;
    super.localeChanged();
  }

  private replaceText(view: EditorView): void {
    abortUploads(view);
    view.setState(this.createState());
    // What was stored before belongs to the text before, unless it was given together with this one.
    if (this.savedValue !== undefined) setSaved(view, this.savedValue);
    this.notice = null;
    this.sizeLevel = 0;
  }

  /** The line at the top of a scrolled text, read before the other view changes the lines' heights. */
  private place: number | null = null;
  private firstVisible(view: EditorView): number | null {
    const { scrollDOM } = view;
    return scrollDOM.scrollTop > 0 ? view.lineBlockAtHeight(scrollDOM.getBoundingClientRect().top - view.documentTop).from : null;
  }

  private applyMode(view: EditorView): void {
    view.dispatch({ effects: this.slotted.drawing.reconfigure(this.mode === 'source' ? [] : this.drawing) });
    // After the new lines were measured: the place of a line far down is an estimate before that.
    if (this.place !== null) view.dispatch({ effects: EditorView.scrollIntoView(this.place, { y: 'start', yMargin: 0 }) });
  }

  private switchMode(): void {
    this.mode = this.mode === 'source' ? 'live' : 'source';
  }

  private openLink(link: LinkTarget): void {
    if (!this.fire('link-open', { detail: link }) || link.kind !== 'url') return;
    if (/^(https?|mailto):/i.test(link.target)) window.open(link.target, '_blank', 'noopener,noreferrer');
  }

  private checkSize(): void {
    if (!this.maxBytes) return;
    const bytes = byteLength(this.shown), level = bytes > this.maxBytes ? 2 : bytes >= this.maxBytes * NEAR ? 1 : 0;
    if (level > this.sizeLevel) this.fire('size-limit', { detail: { bytes, limit: this.maxBytes, over: level === 2 }, cancelable: false });
    this.sizeLevel = level;
  }

  private unsavedCount(): number {
    return this.editor ? unsavedLines(this.editor.state).count : 0;
  }

  protected setValidity(): void {
    if (this.required && !this.value) this.commit({ valueMissing: true }, Locale.getValue('valueMissing'), this.surface);
    else this.commit({}, '');
  }

  /** Empties the text and clears the validation state. Resetting the form puts the `value` attribute back after it. */
  public reset(): void {
    this.value = '';
    this.invalid = false;
  }

  /** Puts the cursor into the text. */
  override focus(): void {
    super.focus(); // 대기 중인 렌더(방금 붙었으면 첫 렌더)를 끝낸다 — 편집기가 그때 생긴다.
    this.editor?.focus();
  }

  /**
   * Brings in the stored text after someone else changed it. Lines only they changed are replaced where they stand and marked;
   * the cursor, the selection and the undo history stay the person's. Lines changed on both sides keep what was typed here and
   * ask (`external-change`). `text` counts as stored from then on. While a word is being composed it waits for its end.
   *
   * @param options.by - who changed it, for the notice.
   */
  async merge(text: string, options: { by?: string } = {}): Promise<MarkdownMerge> {
    await this.updateComplete;
    const view = this.editor;
    if (!view) {
      this.value = text;
      return { changed: 0, conflicts: 0, value: text };
    }
    const by = options.by ?? editorLocale.text('mdSomeone');
    const claim = (conflict: MarkdownConflict) => !this.fire('external-change', {
      detail: {
        from: conflict.from, to: conflict.to, mine: conflict.mine, theirs: conflict.theirs, by,
        resolve: (choice: ConflictChoice) => { resolveConflict(view, conflict.id, choice); },
      } satisfies UMarkdownEditorEventMap['external-change']['detail'],
    });
    const result = await mergeExternal(view, text, { by, claim });
    this.savedValue = text;
    this.notice = result.changed ? { by, count: result.changed } : null;
    this.lastShown = -1;
    this.revision++;
    return { changed: result.changed, conflicts: result.conflicts.length, value: this.shown };
  }

  /** Scrolls to a heading by its text, as in `[[note#heading]]`. Returns whether there is one. */
  showHeading(heading: string): boolean {
    const view = this.editor, at = view && findHeading(view.state.doc.toString(), heading);
    if (!view || at === null || at === undefined) return false;
    view.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: 'start', yMargin: 8 }) });
    return true;
  }

  /** Takes the last edit back. */
  undo(): void {
    if (this.editor && this.editable) undo(this.editor);
  }

  /** Makes the edit that was taken back again. */
  redo(): void {
    if (this.editor && this.editable) redo(this.editor);
  }

  private showNextChange(): void {
    const view = this.editor, at = view && nextChange(view.state, this.lastShown);
    if (!view || typeof at !== 'number') return;
    this.lastShown = at;
    view.dispatch({ effects: EditorView.scrollIntoView(at, { y: 'center' }) });
  }

  private closeNotice(): void {
    this.notice = null;
    if (this.editor) clearChangeMarks(this.editor);
  }

  private async copyUnsaved(): Promise<void> {
    if (!this.editor) return;
    await navigator.clipboard.writeText(unsavedLines(this.editor.state).text);
    this.copied = true;
  }

  render() {
    const t = editorLocale.text, waiting = this.loading || this.loadError !== undefined;
    const message = this.invalid ? this.validationMessage : '';
    return html`<div class="base" part="base" aria-busy=${this.loading ? 'true' : nothing}>
      <div class="bar" part="header" ?hidden=${this.headless}>
        <div class="views" role="group" aria-label=${t('viewLabel')}>
          <button type="button" aria-pressed=${this.mode !== 'source'} ?disabled=${waiting} @click=${() => { this.mode = 'live'; }}>${t('viewLive')}</button>
          <button type="button" aria-pressed=${this.mode === 'source'} ?disabled=${waiting} @click=${() => { this.mode = 'source'; }}>${t('viewSource')}</button>
        </div>
        <slot name="save-state"></slot>
        <span class="space"></span>
        ${this.editable ? html`
          <button type="button" class="wide" aria-label=${t('undo')} title=${t('undo')} ?disabled=${waiting || !this.canUndo} @click=${this.undo}>${icon('undo')}</button>
          <button type="button" ?disabled=${waiting} @mousedown=${(e: Event) => e.preventDefault()} @click=${() => this.editor && openBlockMenu(this.editor)}>${icon('plus')}${t('addBlock')}</button>` : nothing}
        <slot name="header-actions"></slot>
      </div>
      <div role="status">${waiting ? nothing : this.renderNotice()}</div>
      ${this.loadError !== undefined && !this.loading ? html`<div class="failed" role="alert">
        <strong>${t('loadFailed')}</strong>
        ${this.loadError ? html`<span>${this.loadError}</span>` : nothing}
        <button type="button" @click=${() => this.fire('retry', { cancelable: false })}>${t('reload')}</button>
      </div>` : nothing}
      ${this.loading ? html`<div class="waiting" role="img" aria-label=${t('loadingText')}>${[60, 90, 82, 40, 95, 70, 88, 30, 76].map((width) => html`<i .style=${`width: ${width}%`}></i>`)}</div>` : nothing}
      <div class="surface" ?hidden=${waiting}></div>
      <div id="error" class="error" ?hidden=${!message}>${message}</div>
      ${this.hideStatus || waiting ? nothing : this.renderStatus()}
    </div>`;
  }

  private get canUndo(): boolean {
    return !!this.editor && undoDepth(this.editor.state) > 0;
  }

  private renderNotice() {
    const t = editorLocale.text;
    if (this.lockedDirty) {
      return html`<div class="notice warning">
        <span>${this.readonlyReason || t('readOnly')} — ${t('unsavedLines', { count: this.unsavedCount() })}</span>
        <button type="button" @click=${this.copyUnsaved}>${this.copied ? t('copied') : t('copyUnsaved')}</button>
      </div>`;
    }
    if (!this.notice) return nothing;
    return html`<div class="notice">
      <span>${t('changedBy', { ...this.notice })}</span>
      <button type="button" @click=${this.showNextChange}>${t('showChange')}</button>
      <button type="button" aria-label=${t('closeNotice')} title=${t('closeNotice')} @click=${this.closeNotice}>${icon('close')}</button>
    </div>`;
  }

  private renderStatus() {
    const t = editorLocale.text, text = this.editor ? this.shown : (this.value ?? '');
    const number = (n: number) => n.toLocaleString(Locale.get());
    const lines = this.editor?.state.doc.lines ?? text.split(/\r\n?|\n/).length;
    const unsaved = this.unsavedCount(), bytes = this.maxBytes ? byteLength(text) : 0;
    const kilobytes = (n: number) => (n / 1024).toLocaleString(Locale.get(), { maximumFractionDigits: 1 });
    const over = !!this.maxBytes && bytes > this.maxBytes, near = !!this.maxBytes && bytes >= this.maxBytes * NEAR;
    return html`<div class="status" part="status">
      <span>${t('lineCount', { count: number(lines) })} · ${t('characterCount', { count: number([...text.replace(/[\r\n]/g, '')].length) })}</span>
      ${this.maxBytes ? html`<span class=${over ? 'over' : near ? 'near' : ''}>${kilobytes(bytes)} KB / ${kilobytes(this.maxBytes)} KB${over ? ` — ${t('overLimit')}` : ''}</span>` : nothing}
      <span class="wide">${t('lineBreaks', { name: BREAK_NAMES[this.editor ? lineEndingOf(this.editor.state) : '\n'] })}</span>
      ${unsaved ? html`<span>${t('changedLineCount', { count: number(unsaved) })}</span>` : nothing}
      ${this.readonly ? html`<span>${[t('readOnly'), this.readonlyReason].filter(Boolean).join(' — ')}</span>` : nothing}
      <span class="space"></span>
      <span class="wide">${t('sourceKey', { key: isMac ? '⌘/' : 'Ctrl+/' })}</span>
    </div>`;
  }
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Events `<u-markdown-editor>` dispatches — bubbling and composed. `change` is a CustomEvent here, not the native one. */
export interface UMarkdownEditorEventMap {
  'change': CustomEvent<{ value: string }>;
  'link-open': CustomEvent<LinkTarget>;
  'external-change': CustomEvent<{
    /** The first and the last line here, from 1. */
    from: number;
    to: number;
    mine: string;
    theirs: string;
    by: string;
    /** Settles it, after the event was cancelled. */
    resolve: (choice: ConflictChoice) => void;
  }>;
  'conflict-resolve': CustomEvent<{ choice: ConflictChoice; value: string }>;
  'size-limit': CustomEvent<{ bytes: number; limit: number; over: boolean }>;
  'retry': CustomEvent<null>;
}

/** Typed listeners for {@link UMarkdownEditorEventMap} — element-scoped, the DOM's own pattern (`HTMLMediaElementEventMap`). */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export interface UMarkdownEditor {
  addEventListener<K extends keyof UMarkdownEditorEventMap>(type: K, listener: (this: UMarkdownEditor, ev: UMarkdownEditorEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UMarkdownEditor, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof UMarkdownEditorEventMap>(type: K, listener: (this: UMarkdownEditor, ev: UMarkdownEditorEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UMarkdownEditor, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'u-markdown-editor': UMarkdownEditor;
  }
}
