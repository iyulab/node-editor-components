---
name: iyulab-editor-components
description: Editor web components — a Monaco-based code editor, a Quill-based rich text editor, and a CodeMirror-based Markdown editor that draws the text as a note. They follow the surrounding document theme (code editor) or the shared @iyulab/components design tokens (the other two). Use when working with @iyulab/editor-components package.
license: MIT
metadata:
  author: iyulab
---

# @iyulab/editor-components

Editor web components built on [Lit](https://lit.dev/). Custom elements (`u-*` tags) that work in any framework or vanilla HTML.

## Quick Start

```bash
npm install @iyulab/editor-components @iyulab/components
```

Import all components at once, and the token sheet once in the app (or call `Theme.init()` from
`@iyulab/components/utilities/theme`) — colours, borders and type come from it:

```ts
import '@iyulab/components/styles/tokens.css';
import '@iyulab/editor-components';
```

Import individual components (tree-shakable):

```ts
import '@iyulab/editor-components/dist/components/code-editor/UCodeEditor.js';
import '@iyulab/editor-components/dist/components/markdown-editor/UMarkdownEditor.js';
import '@iyulab/editor-components/dist/components/text-editor/UTextEditor.js';
```

---

## Components

- [`u-code-editor`](./references/components/code-editor.md) — Monaco-based code editor. Language-aware syntax highlighting, automatic light/dark theme sync
- [`u-markdown-editor`](./references/components/markdown-editor.md) — Markdown editor (live preview). The value is the text letter for letter; `merge()` brings in changes from elsewhere. Also as CodeMirror extensions without the element: `@iyulab/editor-components/markdown`
- [`u-text-editor`](./references/components/text-editor.md) — Quill-based rich text editor. HTML/plain-text/Delta content access, customizable toolbar

---

## Events

| Event | Source | Detail | Description |
|-------|--------|--------|--------------|
| `change` | `u-code-editor` | none (plain `Event`) | User edit in the Monaco editor |
| `change` | `u-markdown-editor` | `{ value }` | User edit of the Markdown text |
| `link-open` | `u-markdown-editor` | `{ kind, target, heading?, path? }` | A link was activated; cancelable |
| `external-change` | `u-markdown-editor` | `{ from, to, mine, theirs, by, resolve }` | `merge()` met lines changed on both sides; cancelable |
| `conflict-resolve` | `u-markdown-editor` | `{ choice, value }` | The person chose what stays |
| `size-limit` | `u-markdown-editor` | `{ bytes, limit, over }` | The text came close to `maxBytes` or went over it |
| `retry` | `u-markdown-editor` | none | The person asked to read the text again after `loadError` |
| `change` | `u-text-editor` | `{ html, text, delta }` | User edit in the Quill editor |

## Machine-readable reference

The element surface is also published as a Custom Elements Manifest: the file named by the `customElements` field of this package's `package.json` (`dist/custom-elements.json`). It lists every element's attributes, properties, events (with the type of their `detail`), slots, CSS parts and CSS custom properties, generated from the source at build time. Read it instead of parsing the source when you need the exact surface of an element.
