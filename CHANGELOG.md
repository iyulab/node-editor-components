# Changelog

## [Unreleased]

### Fixed

- **`focus()` works on an element that was just added**, as it does on a native one (`u-text-editor`, `u-markdown-editor`). It waited for nothing and did nothing,
  without an error, until the first render had made the control inside. Needs `@iyulab/components` of the same release.

### Documentation

- The agent skill says to load the token sheet (`@iyulab/components/styles/tokens.css`) or to call `Theme.init()`.

## [0.11.0] - 2026-12-30

### Added

- **`u-markdown-editor` edits a Markdown text that looks like a note.** Headings, lists, tasks, tables, callouts, code,
  formulas, images and `[[links]]` are drawn as what they mean, and the block with the cursor shows its source. The value is
  the text itself: what nobody touched stays letter for letter, line breaks included. It has a `/` menu for blocks, offers
  notes after `[[`, a formatting row over a selection, and moves blocks with a handle or Alt+↑/↓. Storing stays with the
  page, which sets `savedValue`; `merge()` brings in what someone else changed without moving the cursor or entering the
  undo history, and asks about lines both sides changed. It works under a content security policy without inline styles.
- **`@iyulab/editor-components/markdown` is the same editing without the element**, as CodeMirror 6 extensions:
  `markdownEditing()` for all of it, and its parts. It does not load Lit.
- **`@iyulab/editor-components/markdown/katex` draws formulas** with [KaTeX](https://katex.org) (an optional peer,
  `>=0.17.0 <0.20.0`) as MathML, so no style sheet or fonts are needed.
- CodeMirror 6 (`@codemirror/*`, `@lezer/*`, MIT) are new dependencies. An app that imports only the other editors by their
  own modules does not load them.

### Fixed

- **`u-text-editor` keeps its `height` under a strict content security policy.** The height was written as a `style`
  attribute, which `style-src 'self'` refuses; it is set as a property now.

## [0.10.0] - 2026-12-16

### Changed — breaking

- **`@iyulab/components` 4 is required** (peer `^4.0.0`). This package imports components through the named subpaths that
  4.0 introduced, so 3.x no longer works with it; move both in the same install. The 4.0 changelog has the migration
  table for an app's own imports.

## [0.9.1] - 2026-12-09

### Changed

- **`monaco-editor` 0.58 is accepted**: the peer range is now `>=0.56.0 <0.59.0` (was `<0.58.0`). Nothing changes for an
  app that stays on 0.56 or 0.57.

### Fixed

- **The active and hovered toolbar icons of `u-text-editor` are readable in the dark theme.** They used the colour the
  theme makes for surfaces, which as text on the dark page reaches a contrast of 2.7 to 3.8; they now use the text
  step of the same role (`--u-<role>-color-strong`, 4.8 or more). In the light theme they are slightly darker.

## [0.9.0] - 2026-11-18

### Added

- **Development-mode warning for an unknown value of an enumerated attribute** (`theme`). A template attribute string is not
  type-checked, and a value outside the list matches no style rule, so the element silently rendered as if the attribute were
  unset — nothing in the console. It now logs one `console.warn` per element, attribute and value in development builds,
  naming the values that are accepted; rendering is unchanged and production builds do nothing. Built on `UElement.enumerated`
  of `@iyulab/components`.
- **`custom-elements.json` — a Custom Elements Manifest for every element.** The package ships `dist/custom-elements.json`
  (`@iyulab/editor-components/dist/custom-elements.json`, declared in the `customElements` field of `package.json`) so editors,
  documentation tools and AI agents can read each element's attributes, properties, events, slots and CSS parts without
  parsing the source. It is generated at build time (`npm run analyze`) and lists the events an element raises through
  `this.fire()` or `dispatchEvent()` with the type of their `detail`.

### Fixed

- **`u-code-editor` keeps its left-to-right order in a right-to-left page.** The editing engine lays its lines out for left-to-right
  text and does not isolate itself, so under a right-to-left page the lines were positioned far outside the view and the punctuation at
  the end of a line moved. The editing box is now pinned to left to right; the header and the validation message below it still follow
  the page. A left-to-right page is drawn as before.

### Changed

- **Requires `@iyulab/components` ≥ 3.2.0** (the peer range was `>=1.50.0`). The enumerated-attribute lists above use
  `enumeratedValues` from that release; with an older components the module fails to load.


## [0.8.1] - 2026-11-11

### Fixed

- **`u-code-editor`'s header title wraps instead of ending in «…».** A long `label` was cut with no way to read the rest.

- **`u-text-editor` keeps its border under a document-wide CSS reset** (Tailwind's preflight and the like): the box —
  border, rounded corners, background — is now a new `base` part inside the shadow root, where a document rule cannot
  reach it. A height given to the host still sizes the editing area. Style the box with `::part(base)`.

### Documentation

- `u-text-editor`: the README and the skill reference say how to treat the HTML value when rendering it outside the
  editor — HTML read back from storage may not come from this editor, so sanitize it where you render it.

## [0.8.0] - 2026-10-15

### Added

- **Both editors are form controls**, like the native `<textarea>` they stand in for. With a `name` the content is
  submitted with the surrounding `<form>` (`u-text-editor`: its HTML, `""` while empty · `u-code-editor`: its text),
  `form.reset()` returns to the `value` attribute, `disabled` or an ancestor `<fieldset disabled>` stops editing, and
  `required` makes an empty editor invalid — a submit attempt shows the message under the editing area
  (`::part(footer)`) and marks the editing area `aria-invalid`. Inside `u-form` they take part in `model`,
  `validate()` and `reset()`. The text editor's editing area is now a named multi-line textbox for assistive
  technology.

### Changed

- **Breaking:** `readOnly` is now `readonly` (attribute `readonly`, reflected) — the name every form control in the
  family uses. Rename the property or attribute. A read-only editor stays selectable and scrollable.
- **Breaking:** an empty `u-text-editor` has the `value` `""` (and `change` reports `html: ""`), not Quill's empty
  paragraph `<p><br></p>`. Spaces are content.
- The `@iyulab/components` peer floor is 1.50.0 (was 1.23.0) — the form control base gained fieldset-disabled
  handling there.
- `label` is unset by default instead of `""` (the header still shows the locale string). When it is unset, a wrapping
  `u-field`'s label names the editing area.

### Fixed

- Typing into an empty `u-text-editor` keeps the order of the characters — «hello» was entered as «elloh». The editor
  lives in a shadow root, where Quill read the focus and the selection from the document and found neither; when the
  first character replaced the empty paragraph it could not put the caret back. The editor now reads both through its
  shadow root (`getComposedRanges`). A toolbar format chosen while typing (Bold, then type) applies where the caret is.
- Tab leaves the editor everywhere, as documented — also inside a list, a quote or a code block, where Quill used Tab to
  indent. Indent with the toolbar buttons.

## [0.7.2] - 2026-10-09

### Changed

- Comments inside the components' `css` styles are no longer shipped. A tagged template's body is a string, so a
  consumer's bundler could not remove them; they were design notes, sent to every browser.

## [0.7.1] - 2026-10-07

### Fixed

- **Editor labels follow the locale.** `u-code-editor` and `u-text-editor` defaulted `label` to "Editor" and
  "Rich Text Editor", so the header — and the code editor's accessible name — stayed English in every language. They
  now default to empty and draw the locale strings `codeEditor` / `richTextEditor` (Korean built in), and the code
  editor's accessible name follows a runtime locale switch. A `label` you set still wins.

## [0.7.0] - 2026-10-06

### Added

- **`u-code-editor` tells a screen reader the way out.** While editable, Tab indents and `Ctrl+M` (macOS
  `Ctrl+Shift+M`) switches it to moving the focus; that method is now the editing area's accessible description,
  announced on entering — WCAG 2.1.2 allows a non-standard exit when the user is told it, and 0.6.4 left the telling
  to each page. Localized through `Locale` (`editorLocale`, English and Korean built in). Read-only has no hint (Tab
  already leaves there). `no-tab-hint` drops it for a page that states the method itself.

### Fixed

- **The editing area is named by `label`.** It was always "Editor content", whatever the header said; a label change
  now renames it too.
- **Changing `readOnly` after the editor was created takes effect.** It was only read at creation.

### Changed

- Requires `@iyulab/components` `>=1.23.0` (`Locale.namespace`).

## [0.6.4] - 2026-10-06

### Documentation

- **Keyboard exit** (WCAG 2.1.2) is now stated and tested: in `u-text-editor` Tab moves on to the next control; in `u-code-editor` Tab indents and **`Ctrl+M`** (macOS: `Ctrl+Shift+M`) switches Tab to moving the focus — the method a screen hosting a code editor should tell its users. README accessibility table and the skill references (`code-editor.md` · `text-editor.md`).

## [0.6.3] - 2026-10-06

### Documentation

- README **Quick Start** — a first page with `u-text-editor` (its module only, so Monaco stays out of the bundle) that
  reads the typed `change` detail. Checked against the published package in a clean Vite consumer: build, strict `tsc`
  and a headless render.

## [0.6.2] - 2026-10-06

### Fixed

- **`u-text-editor`'s `change` is typed for TypeScript listeners** (`UTextEditorEventMap`): a listener
  gets `CustomEvent<{ html, text, delta }>` instead of the native `Event`, so `e.detail.html` compiles.

## [0.6.1] - 2026-10-05

### Fixed

- **`@iyulab/editor-components/react` resolves.** The build has always emitted the React wrappers to
  `dist/react/` and the README documents the subpath, but `exports` did not list it, so the import
  failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`. `./react` and `./react/*` are now exported, as in
  the sibling packages.

## [0.6.0] - 2026-10-05

### Added

- **The text editor's toolbar follows `--u-target-size`** (the host's minimum target size from
  `@iyulab/components`). When it is set, toolbar buttons, pickers, picker options, colour swatches and the
  link tooltip's actions are at least that size; icons and text keep their size. Unset, nothing changes.

## [0.5.2] - 2026-09-30

### Changed

- **`monaco-editor` peer range is now `>=0.56.0 <0.58.0`** (was `^0.56.0`, which excluded 0.57).
  0.57 is additive (new editor options and APIs, a DOMPurify update) and keeps the 0.56 `exports`
  map this component depends on; the test suite now runs against 0.57. The range stays bounded so
  an untested 0.58 is not accepted silently.
- **Optional peers promise only the versions that are tested:** `@lit/react` is `^1.0.8` (was
  `>=1.0.8`) and `react` is `^18.0.0 || ^19.0.0` (was `>=18.0.0`).

## [0.5.1] - 2026-09-15

### Fixed

- **A link could not be edited or removed from the keyboard in `u-text-editor`.** The link
  tooltip's **Edit**/**Save** and **Remove** controls are anchors without `href`, drawn by Quill, so
  they took no focus. They are now exposed as buttons in the tab order, and Enter or Space activates
  them (Quill's own click handling is unchanged).

## [0.5.0] - 2026-09-13

### Changed

- **`u-text-editor`'s height is now owned by the host box, like `u-code-editor`'s.** A CSS
  `height` or `max-height` on the host keeps the header fixed and gives the editing area the
  rest; `height: 100%` fills a parent. The `height` property remains as the editing area's
  default when the host has no constraint, so a plain `<u-text-editor>` renders exactly as
  before. Previously the property was the only way to size the editor and host CSS was ignored
  — the two editors had opposite contracts, and a layout that worked on one silently broke on
  the other. Floating Quill UI (pickers, the link tooltip) still escapes the box; nothing clips.

- **`monaco-editor` peer range moves to `^0.56.0`** (was `^0.55.1`). 0.56 added an `exports` map
  that rewrites every subpath to `./esm/vs/*.js`, which broke both things this component used to
  resolve from the consumer's install: the worker entry points (`monaco-editor/esm/vs/...` now
  resolves to `esm/vs/esm/vs/...`) and the structural stylesheet
  (`monaco-editor/min/vs/editor/editor.main.css` is still on disk but can no longer be named).
  The two versions need different specifiers, so one package cannot serve both — this release
  follows the current monaco.
  - Workers are loaded through the 0.56 form (`monaco-editor/editor/editor.worker.js`,
    `monaco-editor/language/<lang>/<lang>.worker.js`).
  - **The structural CSS is now baked into this package at build time** instead of being resolved
    from the consumer's monaco. A consumer no longer resolves any monaco path on this package's
    behalf; in exchange, the baked structure belongs to the monaco this package was built with,
    which is why the peer range is one minor wide. Theme and token rules are unaffected — monaco
    injects those into the shadow root itself.
  - Nothing changes in the component's API, events or rendered contract; the eight browser
    contract tests pass unchanged against 0.56.

## [0.4.0] - 2026-09-10

### Changed

- **The rich text editor's colour swatches and link tooltip actions are now large enough to hit**
  (WCAG 2.2 SC 2.5.8, 24×24 CSS px). Quill draws them at 16×16 (swatches) and 19px tall (*Edit* and
  *Remove* in the link tooltip); the component now overrides both — swatches are 24×24, which makes
  the colour palette wider (206px), and the tooltip actions are laid out as blocks so their 26px
  line height is their real height. What you see is the editor this package ships, so its targets
  follow this package's rules even where a dependency drew them.

- **Fallback literals for `--u-txt-color-weak` follow `@iyulab/components` 1.40.0.** They are
  only used when that stylesheet is not loaded; with it, nothing changes here.

- **`monaco-editor` moved from `dependencies` to `peerDependencies`, narrowed to `^0.55.1`.**
  Install it alongside this package:

  ```
  npm install monaco-editor@^0.55.1
  ```

  Two reasons, and the second one was a live break.

  **The declared range crossed a breaking change in monaco's own `exports` map.** Up to 0.55.1
  that map was the identity `"./*": "./*"`, so a subpath resolved to the file it names. 0.56.0
  rewrites every subpath to `./esm/vs/<name>.js`, which sends
  `monaco-editor/min/vs/editor/editor.main.css?inline` to a `.js` file that does not exist and
  leaves no reachable path to the stylesheet at all — the `esm/` tree contains no `.css`. This
  package needs the stylesheet as *text*, because the editor renders into a shadow root. The old
  range `^0.55.1 || ^0.56.0` admitted both, and a fresh install picks the highest match, so any
  consumer installing today got 0.56.0 and a build that could not resolve the import. Nothing in
  this package's own build caught it: monaco is external, so the imports are passed through to
  the consumer's bundler untouched.

  **An editor engine has to be a single copy.** Monaco owns global state — its language and
  theme registries — so two copies in one application do not compose. Declaring it as a peer
  lets the consumer own the version, and makes a conflicting one an install-time error instead
  of a silent second copy. `@iyulab/components` in this package, and `@iyulab/flex-table` and
  `@iyulab/enterprise` in the same repo, already follow that convention.

  Support for 0.56 and later is not abandoned — it needs a different way to obtain the
  stylesheet text, which is tracked separately.

- **`@iyulab/components` moved from `dependencies` to `peerDependencies` (`>=1.15.0`).** Same
  reasoning as above and the same convention as the sibling packages: the component library
  registers custom elements and owns module-level singletons (theme, toasts, overlay
  stacking), so a second copy in one application does not compose — the copy that wins the
  element registry is undefined, and the singletons split in two. Consumers already installing
  `@iyulab/components` are unaffected; the declaration now says out loud that this package uses
  the one they installed rather than fetching its own.

### Fixed

- **The text editor's editing area no longer slides out of the component when the toolbar
  wraps.** The editing area was sized as `height` minus a fixed 42px for the toolbar, but the
  default toolbar wraps onto two or more rows in narrower editors (88px at 480px wide), which
  pushed the bottom of the editing area — and its scrollbar — outside the component, where it
  was cut off. The toolbar and the editing area now share `height` by layout: the editing area
  is whatever the toolbar leaves, at any width.

- **The text editor's dropdowns and link tooltip are no longer cut off at the component's
  edge.** The component clipped everything outside its box, so in a short editor the link
  tooltip (open, Edit, Remove) and the lower rows of the color pickers could be neither seen
  nor clicked. They now extend past the component like any popup. The rounded corners are kept
  by the header — or the toolbar when `headless` — rounding its own top corners.

- **The code editor now uses its full height.** The editing area was sized as the component's
  height minus a fixed 32px for the header, but the header is 24px tall, so 8px along the bottom
  was never used. The header and the editing area now divide the height by layout, so the editing
  area is whatever the header leaves — at any header size. The component's overall size is
  unchanged; only the editor inside it grows.

## [0.3.3] - 2026-08-25

### Added

- Agent-skill reference docs for both components (`skills/iyulab-editor-components/`) —
  properties, slots, events, and methods for `u-code-editor`/`u-text-editor`.

### Fixed

- 🔴**`monaco-editor` bundles a vulnerable `dompurify` (`3.4.8`) with no pin protecting it.**
  Four moderate/low DOMPurify advisories (GHSA-c2j3-45gr-mqc4, GHSA-cmwh-pvxp-8882,
  GHSA-vxr8-fq34-vvx9, GHSA-55q2-fjhq-7xh7) affect `<=3.4.12`; a fresh install of this package
  resolved the vulnerable version with nothing to stop it. Added `overrides: { dompurify:
  "^3.4.13" }` — `dompurify` is a transitive dependency here (bundled via `monaco-editor`), not
  a direct one, so this pins cleanly without touching `dependencies`. Verified with a clean
  install: `npm audit` no longer reports any dompurify advisory, typecheck/lint/test/build all
  pass. (`quill`'s own advisory, GHSA-v3m3-f69x-jf25, has no upstream fix yet and is unrelated
  to this pin — still open, tracked separately.)

## [0.3.2] - 2026-08-18

### Changed

- Widened the `monaco-editor` dependency range from `^0.55.1` to `^0.55.1 || ^0.56.0` so
  consumers can opt into 0.56.0. This is an added choice, not a forced upgrade — the pinned
  `^0.55.1` range still resolves by default. 0.56.0's only breaking surface (an internal module
  export reorganization) is caught immediately by this package's `tsc --noEmit` build gate, and
  `UCodeEditor` only uses the standard `monaco.editor.create`/`setModelLanguage` API surface plus
  official worker subpaths, so it is unaffected. Verified with 0.56.0 installed: clean typecheck,
  successful build, full test suite green.

## [0.3.1] - 2026-08-07

### Fixed

- 🔴**`sideEffects` omitted this package's own entry barrel, so bundlers dropped every element
  registration.** The barrel that `exports["."]` resolves to exists solely to register the custom
  elements, but it was not in the `sideEffects` allowlist. A consumer writing
  `import '@iyulab/editor-components'` — the form this package's own documentation recommends —
  had the module elided entirely in a production build. The failure is silent: the build
  succeeds with no warning, the tags remain in the DOM, and an unregistered custom element
  renders nothing.

  Both the source-resolved and published-artifact forms of the affected entry point are now
  declared, so workspace consumers and installed consumers get the same guarantee.

## [0.3.0] - 2026-08-05

### Fixed

- 🔴**The `change` event never crossed the shadow boundary.** It was dispatched without
  `bubbles` or `composed`, so a listener attached by the consumer was never called — with
  no error to indicate why. Anyone who worked around this by reaching into the shadow root
  can now drop that workaround.

  ```ts
  editor.addEventListener('change', e => save(e.detail.value));
  ```

## [0.2.2] - 2026-08-02

### Fixed

- **토큰 폴백 리터럴 2곳이 정본 시트와 어긋나 있던 문제** —
  `--u-primary-color` 가 `#1E88E5` 로 남아 있었다(`@iyulab/components` 1.16.0 은 `#1976D2`).

  ⚠**이 결함은 개발 환경에서 절대 드러나지 않는다.** 토큰 시트가 있으면 폴백은 아예
  평가되지 않는다 — 깨지는 곳은 시트를 로드하지 않은 소비자의 화면이고, 우리가 보지
  못하는 자리다. 모노레포 루트의 `npm run tokens:sync` 가 이제 정본 시트와 대조한다.

## [0.2.1] - 2026-08-02

### Fixed

- **`--u-txt-color-weak` 폴백 리터럴을 시트 값에 맞췄다** (`#9E9E9E` → `#757575`, 2곳).
  업스트림이 이 토큰의 라이트 매핑을 WCAG AA 미달(2.68)에서 neutral-600(4.61)으로
  고쳤다. 폴백은 **토큰 시트가 없을 때만** 쓰이므로 시트를 로드하는 환경에서는 변화가
  없지만, 어긋난 채로 두면 시트 유무에 따라 색이 갈린다.

## [0.2.0] - 2026-08-01

### Added

- **툴바 강조색이 브랜드를 따라온다** — 종전에는 `--u-blue-600` 에 하드와이어돼 있어
  소비자가 브랜드를 다른 색으로 잡아도 편집기 툴바만 파랑으로 남았다. 이제 역할 토큰
  (`--u-primary-color`)을 읽으므로 재브랜딩이 한 줄로 끝난다.

### Fixed

- ★**코드 편집기가 시스템 테마에서 항상 밝은 테마로 렌더되던 문제 수정** —
  테마 판정에 `Theme.get()`(사용자 **선호**)을 써서 기본값 `'system'` 이 `'dark'` 와 같지
  않다는 이유로 밝은 테마를 골랐다. **OS 가 다크여도 마찬가지였고, 이 설정이 기본이다.**
  `Theme.resolved()`(실효 테마)로 고쳤다.
- **시스템 테마에서 OS 테마를 바꿔도 코드 편집기가 반응하지 않던 문제 수정** — 감시
  대상이 `data-theme` 뿐이었다. system 선호에서는 그 값이 `"system"` 그대로이고 실효
  테마는 `theme` 속성에만 반영되므로 관찰자가 발화하지 않았다.

### Changed

- **텍스트 편집기의 색 선언이 팔레트에서 시맨틱 토큰으로 바뀌었다**(25 → 9).
  기계적으로 뒤집히는 팔레트 단 대신 테마별로 조율된 단을 쓴다.
- ⚠**`u-text-editor` 의 `theme` 프로퍼티가 제거됐다.** 지정해도 동작한 적이 없다 —
  값이 연결 시점에 덮어써졌고, 그 값이 구동하던 CSS 규칙은 속성이 반영되지 않아
  **한 번도 매치되지 않았다**. 편집기는 종전과 같이 문서 테마를 따라간다(그 동작은
  팔레트 반전이 담당하고 있었고, 이제 시맨틱 토큰이 담당한다).
- **`@iyulab/components` 최소 버전이 `^1.14.0`** — `Theme.resolved()` 를 쓴다.

## [0.1.1] - 2026-07-19

### Added
- **테스트 인프라 도입** — 이 패키지에는 자동 테스트가 없었다(`tests/` 는 수동 preview 앱). 모노레포의 다른 컴포넌트 패키지와 동일한 vitest + playwright 브라우저 스택을 붙이고 `UTextEditor` 생명주기 계약 테스트 5건을 추가했다(mount → 편집 → detach → re-attach, 공개 접근자의 teardown 후 안전성). 기존 `npm test`(preview 앱 실행)는 `npm run preview` 로 이름을 옮겼다.

### Documentation
- 0.1.0 의 `UTextEditor` 항목 서술을 정정 — "해제 후 접근에서 깨질 수 있던" 이라 썼으나 **실제로는 런타임에 도달하지 않는 경로**였다(호출부가 이미 `if (this.quill)` 로 감싸여 있었다). 타입 정직성 개선의 값은 예방에 있지 live-bug 수정이 아니다. 테스트로 확인한 사실에 맞게 문구를 바로잡았다.

## [0.1.0] - 2026-07-19

### Fixed
- **`UTextEditor` 의 타입 거짓말 제거(예방적)** — `quill` 필드가 `Quill`(non-null 단언)로 선언돼 있는데 `disconnectedCallback` 은 `null as any` 로 null 을 대입하고 있었다. 두 거짓말이 상쇄되어 null 가드 없는 역참조 5곳이 타입 검사를 통과하고 있었다. 필드를 `Quill | null` 로 정직하게 선언하고, `text-change` 핸들러는 생성 시점 지역 참조를 캡처하도록, `setQuillContents` 는 방어 가드를 갖도록 고쳤다. **다만 이는 런타임 버그 수정이 아니다** — 해당 호출부는 모두 `updated()` 의 `if (this.quill)` 안에 있어 실제로는 도달하지 않았다. 값은 앞으로 가드 없는 호출이 추가될 때 tsc 가 즉시 잡아준다는 데 있다.

### Changed
- **이 패키지의 eslint 가 실제로 동작하기 시작했다.** `files` 패턴의 확장자 누락과 배열 프리셋 객체 스프레드 결함을 수정했다. `build` 스크립트의 `eslint &&` 게이트는 매칭 파일이 0개라 항상 통과하고 있었다. 위 null 결함은 이 복구로 처음 드러났다.
- `npm run lint` / `npm run lint:fix` 스크립트 추가.
- **Delta 타입 정밀화(소비자 영향 가능)**: `getDelta()` 가 `any` → `QuillDelta | null`, `setDelta()` 파라미터가 `any` → `QuillDeltaInput` 으로 좁혀졌다. 두 타입은 `quill-delta` 를 새 의존성으로 들이지 않고 Quill 자체 시그니처(`ReturnType<Quill['getContents']>` 등)에서 유도하므로 Quill 버전 변화를 자동으로 따라간다. `getDelta()` 가 `null` 을 반환할 수 있음이 이제 타입에 드러난다.
- Lit 생명주기 파라미터(`firstUpdated`/`updated`)의 `any` 를 `PropertyValues` 로, Monaco worker 의 `(self as any)` 를 명시적 인터페이스로 교체.

## [0.0.2] - 2026-07-17

### Fixed
- `u-code-editor`: 프로그램적 `value` 세팅 시 Monaco `onDidChangeModelContent`가 그대로 `change` 이벤트로 노출되어, controlled 래퍼(React 등)에서 에코 루프·state 오염을 유발하던 문제 수정. 이제 `change`는 사용자 편집에서만 발화한다.
- `u-text-editor`: 프로그램적 `value` 세팅·초기 콘텐츠 주입이 `quill.root.innerHTML` 직접 변이로 이뤄져 Quill MutationObserver가 이를 사용자 편집(`source='user'`)으로 오인해 `change`가 발화되던 문제 수정. 콘텐츠 주입을 `clipboard.convert()` + `setContents(delta, 'silent')`로 전환하고, `text-change` 리스너는 `source='user'`만 `change`로 노출한다. 사용자 편집 시 `value` 프로퍼티도 동기화된다.
- `u-text-editor`: 명령형 API도 동일 규약으로 정리 — `setHTML()`이 innerHTML 직접 변이로 change를 위장 발화하던 문제 수정(이제 `value` 프로퍼티 경로 위임), `setDelta()`/`clear()`는 silent source 전환 + `value` 프로퍼티 동기화.
- README를 실제 구현에 맞게 재작성 — 잘못된 태그명(`<code-editor>`/`<rich-text-editor>` → `u-code-editor`/`u-text-editor`), 잘못된 prop(`noHeader` → `headless`), 존재하지 않는 `copy` 이벤트·`demo.html` 서술 제거, change 의미론·`/react` 서브패스 문서화.
- 위 수정은 `@iyulab/components` 1.7.0의 "change = 사용자 상호작용 전용" 규약 정합 작업의 일환.

## [0.0.1] - 2026-05-16

- Initial library version release
