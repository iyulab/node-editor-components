import { type Extension, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, WidgetType } from '@codemirror/view';
import { markdownOptions, type MarkdownWords } from './options.js';
import { element, icon } from './widgets.js';

interface Upload { id: number; pos: number; file: File; progress: number; error?: string; abort: AbortController }

const put = StateEffect.define<Upload>({ map: (value, changes) => ({ ...value, pos: changes.mapPos(value.pos, -1) }) });
const drop = StateEffect.define<number>();
let last = 0;

class UploadWidget extends WidgetType {
  constructor(readonly upload: Upload, readonly words: MarkdownWords) { super(); }
  override eq(other: UploadWidget) {
    return other.upload.id === this.upload.id && other.upload.progress === this.upload.progress && other.upload.error === this.upload.error;
  }
  toDOM(view: EditorView) {
    const { upload, words } = this, failed = upload.error !== undefined;
    const button = (label: string, act: () => void) => {
      const el = element('button', 'cm-lp-button', label) as HTMLButtonElement;
      el.type = 'button';
      el.addEventListener('click', act);
      return el;
    };
    const remove = button(words.dismiss, () => {
      upload.abort.abort();
      view.dispatch({ effects: drop.of(upload.id) });
      view.focus();
    });
    const el = element('div', failed ? 'cm-lp-upload cm-lp-upload-failed' : 'cm-lp-upload', icon('image'),
      element('span', '', failed ? words.uploadFailed(upload.file.name, upload.error!) : words.uploading(upload.file.name)));
    el.setAttribute('role', failed ? 'alert' : 'status');
    if (failed) {
      el.append(button(words.retry, () => run(view, { ...upload, error: undefined, progress: 0 })));
    } else {
      const bar = document.createElement('progress');
      bar.setAttribute('aria-label', words.uploading(upload.file.name));
      if (upload.progress > 0) bar.value = upload.progress;
      el.append(bar);
    }
    el.append(remove);
    return el;
  }
}

const uploads = StateField.define<readonly Upload[]>({
  create: () => [],
  update(value, tr) {
    let next = tr.docChanged && value.length ? value.map((u) => ({ ...u, pos: tr.changes.mapPos(u.pos, -1) })) : value;
    for (const effect of tr.effects) {
      if (effect.is(drop)) next = next.filter((u) => u.id !== effect.value);
      if (effect.is(put)) next = [...next.filter((u) => u.id !== effect.value.id), effect.value];
    }
    return next;
  },
  provide: (field) => EditorView.decorations.compute([field, markdownOptions], (state) => {
    const { words } = state.facet(markdownOptions);
    return Decoration.set(state.field(field).map((upload) =>
      Decoration.widget({ widget: new UploadWidget(upload, words), block: true, side: 1 }).range(state.doc.lineAt(upload.pos).to)), true);
  }),
});

const current = (view: EditorView, id: number) => view.state.field(uploads, false)?.find((u) => u.id === id);

/** Stores one image through the page. Nothing is written into the document before its address is there. */
async function run(view: EditorView, start: Upload): Promise<void> {
  const { uploadImage } = view.state.facet(markdownOptions);
  if (!uploadImage) return;
  const upload: Upload = { ...start, abort: new AbortController() };
  view.dispatch({ effects: put.of(upload) });
  const { signal } = upload.abort;
  const update = (change: Partial<Upload>) => {
    const now = current(view, upload.id);
    if (now && !signal.aborted) view.dispatch({ effects: put.of({ ...now, ...change }) });
  };
  try {
    const url = await uploadImage(upload.file, { signal, progress: (ratio) => update({ progress: Math.min(1, Math.max(0, ratio)) }) });
    const now = current(view, upload.id);
    if (!now || signal.aborted) return;
    const { state } = view, line = state.doc.lineAt(now.pos), empty = !line.text.trim();
    const alt = upload.file.name.replace(/\.[^.]+$/, '').replace(/[[\]\\]/g, '\\$&');
    const image = `![${alt}](${/[\s()<>]/.test(url) ? `<${url.replace(/[<>]/g, encodeURIComponent)}>` : url})`;
    view.dispatch({
      changes: { from: empty ? line.from : line.to, to: line.to, insert: state.toText(empty ? image : `\n${image}`) },
      effects: drop.of(upload.id),
      userEvent: 'input.image',
    });
  } catch (error) {
    update({ error: error instanceof Error ? error.message : typeof error === 'string' ? error : '' });
  }
}

function take(view: EditorView, files: FileList | undefined, pos: number): boolean {
  if (view.state.readOnly || !view.state.facet(markdownOptions).uploadImage) return false;
  const images = [...(files ?? [])].filter((file) => file.type.startsWith('image/'));
  for (const file of images) void run(view, { id: ++last, pos, file, progress: 0, abort: new AbortController() });
  return images.length > 0;
}

/** Takes pasted and dropped images when the page can store them ({@link MarkdownOptions.uploadImage}). */
export const imageUploads: Extension = [
  uploads,
  EditorView.domEventHandlers({
    paste: (event, view) => {
      // A copied piece of a document carries a picture of itself along with its text; the text is what was meant.
      if (event.clipboardData?.getData('text/plain')) return false;
      return take(view, event.clipboardData?.files, view.state.selection.main.head) && (event.preventDefault(), true);
    },
    drop: (event, view) => take(view, event.dataTransfer?.files, view.posAtCoords({ x: event.clientX, y: event.clientY }, false)) && (event.preventDefault(), true),
  }),
];

/** Gives up the uploads that are running, for instance before the view goes away. */
export function abortUploads(view: EditorView): void {
  const running = view.state.field(uploads, false) ?? [];
  for (const upload of running) upload.abort.abort();
  if (running.length) view.dispatch({ effects: running.map((upload) => drop.of(upload.id)) });
}
