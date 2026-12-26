# u-markdown-editor

```ts
import '@iyulab/editor-components/dist/components/markdown-editor/UMarkdownEditor.js';
```

**Tag:** `u-markdown-editor`

Edits a Markdown text that looks like a note ([CodeMirror 6](https://codemirror.net/)). Headings, lists, tasks, tables,
callouts (`> [!note]`), fenced code, formulas, images, `[[note links]]`, `==highlights==` and footnotes are drawn as what
they mean; the block with the cursor shows its source. **The value is the text itself**: what nobody touched stays letter for
letter, line breaks included, and what the editor has no drawing for is shown as written.

```html
<u-markdown-editor label="minutes.md" .value=${text} .savedValue=${stored} @change=${onChange}></u-markdown-editor>
```

---

## Storing

The page stores the text; the editor never does.

```ts
editor.value = await load();
editor.addEventListener('change', async (e) => {
  const text = e.detail.value;
  editor.saveFailed = !(await store(text));       // marks the lines that are not stored
  if (!editor.saveFailed) editor.savedValue = text; // what `merge()` compares with
});
```

Setting `value` to another text replaces the document and its undo history (use it to open another document). When someone
else changed the **same** document, call `merge()`:

```ts
const { value, conflicts } = await editor.merge(theirText, { by: 'Agent' });
if (value !== theirText) await store(value); // it still has something of the person's
```

- Lines only they changed are replaced where they stand and marked. The cursor and the selection stay, and undo takes back the
  person's own edits only.
- Lines both sides changed keep what was typed here, with a question under them: keep mine · take theirs · keep both. The
  answer is an ordinary edit (undo brings the question back). To ask in your own way, cancel `external-change` and call its
  `resolve('mine' | 'theirs' | 'both')`.
- While a word is being composed (Korean, Japanese, Chinese input) the merge waits for its end.

When `readonly` is switched on with unsaved lines, the text stays as typed, the lines are marked, and a notice with
`readonlyReason` offers to copy them.

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `value` | `string` | `''` | — | The Markdown text |
| `mode` | `'live' \| 'source'` | `'live'` | ✓ | Drawn, or all of it as written (Ctrl+/, macOS Cmd+/ switches) |
| `label` | `string` | `undefined` | — | The text's accessible name; unset uses the locale string `markdownEditor` |
| `placeholder` | `string` | `undefined` | — | Shown while the text is empty; unset gives a hint about the `/` menu |
| `name` | `string` | `undefined` | — | Submit name, as in a native form control |
| `readonly` | `boolean` | `false` | ✓ | Nothing can be edited; the text can be selected and links opened |
| `disabled` | `boolean` | `false` | ✓ | Prevents editing; an ancestor `<fieldset disabled>` does the same |
| `required` | `boolean` | `false` | ✓ | An empty text is invalid (`valueMissing`) |
| `headless` | `boolean` | `false` | ✓ | Hides the row above the text |
| `hideStatus` | `boolean` | `false` | ✓ | Attribute `hide-status`. Hides the row under the text |
| `savedValue` | `string` | `undefined` | — | The text as it is stored; until set, the last `value` given counts as stored |
| `saveFailed` | `boolean` | `false` | ✓ | Attribute `save-failed`. Marks the lines that are not stored |
| `readonlyReason` | `string` | `undefined` | — | Attribute `readonly-reason`. Why it is read only, shown under the text and in the notice |
| `maxBytes` | `number` | `undefined` | — | Attribute `max-bytes`. The largest size the page can store (UTF-8). Going over it is shown, not prevented |
| `loading` | `boolean` | `false` | ✓ | A skeleton in place of the text |
| `loadError` | `string` | `undefined` | — | Attribute `load-error`. The reason the text could not be read, with a button that fires `retry` |
| `resolveLink` | `(target) => string \| boolean \| undefined` | `undefined` | — | Whether a `[[note]]` exists (its path). A missing one is dashed |
| `linkCandidates` | `(query) => LinkCandidate[] \| Promise<LinkCandidate[]>` | `undefined` | — | Notes offered after `[[`: `{ name, path?, target? }` — `target` is written instead of `name` when several notes share it |
| `resolveUrl` | `(url) => string \| undefined` | `undefined` | — | The address an image is loaded from — see [Images](#images) |
| `uploadImage` | `(file, { progress, signal }) => Promise<string>` | `undefined` | — | Stores a pasted or dropped image and resolves to its address |
| `renderMath` | `(tex, into, display) => void` | `undefined` | — | Draws a formula — see [Formulas](#formulas) |
| `blockItems` | `BlockMenuItem[]` | `undefined` | — | Entries added to the `/` menu: `{ id, label, hint?, mark?, insert }`; a bar in `insert` marks the cursor (`\|` escaped is a bar) |
| `extensions` | `Extension` | `undefined` | — | CodeMirror extensions to add |

Give the functions a stable identity (a field or a method, not an arrow in the template): a new function draws the text anew.

## Images

A document someone else wrote could tell a server of theirs that it was opened. Without `resolveUrl` only images of the
page's own origin and `data:` and `blob:` images are loaded; the others show their address. Return the address to allow it:

```ts
editor.resolveUrl = (url) => (/^https?:/.test(url) ? undefined : `/files/${encodeURI(url)}`);
```

A pasted or dropped image shows its progress under the line; nothing is written into the text before `uploadImage` resolves.
Rejecting shows the error's message with a way to try again; `signal` aborts when the person removes it.

## Formulas

`$…$` and `$$…$$` are shown as written until `renderMath` is given. `katexMath` draws them with KaTeX (an optional peer, `npm
install katex`) as MathML — no style sheet, fonts or inline styles.

```ts
import { katexMath } from '@iyulab/editor-components/markdown/katex';
editor.renderMath = katexMath;
```

## Sizing

The host box owns the height: with a CSS `height` the text scrolls inside, without one the element grows with its text.

## Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `merge(text, { by })` | `Promise<{ changed, conflicts, value }>` | Brings in the stored text after someone else changed it |
| `showHeading(heading)` | `boolean` | Scrolls to a heading by its text |
| `undo()` · `redo()` | `void` | The person's own edits |
| `focus()` | `void` | Puts the cursor into the text |
| `editorView` (getter) | `EditorView \| undefined` | The CodeMirror view, after the first render |

## Slots

| Name | Description |
|------|-------------|
| `save-state` | What the page says about storing, in the header |
| `header-actions` | Actions at the end of the header |

## Events

| Event | Detail | Description |
|-------|--------|-------------|
| `change` | `{ value }` | The person changed the text — not `value` set by code, nor `merge()` |
| `link-open` | `{ kind: 'wiki' \| 'url', target, heading?, path? }` | A link was clicked, or Ctrl+Enter (macOS Cmd+Enter) pressed in it. Unless cancelled, a web or mail address opens in a new tab; a `[[note]]` does nothing by itself |
| `external-change` | `{ from, to, mine, theirs, by, resolve }` | Lines changed on both sides; cancel it to ask yourself |
| `conflict-resolve` | `{ choice: 'mine' \| 'theirs' \| 'both', value }` | The person chose |
| `size-limit` | `{ bytes, limit, over }` | From 90% of `maxBytes`, and over it; once each time |
| `retry` | none | The button of the `loadError` state |

## Keyboard

| Key | Does |
|-----|------|
| `/` in an empty line | Block menu; type to narrow, ↑ ↓ Enter Esc |
| `[[` | Notes to link to |
| `Enter` | Next item in a list; in an empty item, ends the list |
| `Alt+↑` · `Alt+↓` | Moves the block |
| `Ctrl+B` · `Ctrl+I` | Bold · italic (macOS Cmd) |
| `Ctrl+Enter` | Opens the link at the cursor |
| `Ctrl+/` | Source and back |

`Tab` moves on to the next control, so the keyboard is never trapped.

## CSS Parts

| Part | Description |
|------|-------------|
| `base` | The box (border, rounded corners, background) |
| `header` | The row with the views and actions |
| `status` | The row under the text |

## Without the element

`@iyulab/editor-components/markdown` gives the same editing as CodeMirror extensions and pure functions, without Lit:

```ts
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { languages } from '@codemirror/language-data'; // colors in fenced code — optional
import { markdownEditing, mergeExternal, setSaved, textOf } from '@iyulab/editor-components/markdown';

const view = new EditorView({
  parent,
  state: EditorState.create({ doc: text, extensions: markdownEditing(text, { resolveLink, openLink }, languages) }),
});
textOf(view.state);                              // with the line breaks it came with
setSaved(view, text);                            // after storing
await mergeExternal(view, theirText, { by: 'Agent' });
```

`markdownEditingParts()` gives the drawing apart from the rest, for a source view in a compartment. The words come from
`words` in the options (English by default). The drawn parts have the classes `cm-lp-*` and read the design tokens
(`--u-*`) with fallbacks.
