# @iyulab/editor-components

다양한 에디터 컴포넌트를 제공하는 라이브러리입니다.

## 설치

```bash
npm install @iyulab/editor-components
```

```javascript
import '@iyulab/editor-components';

// 또는 개별 컴포넌트만 import
import { UCodeEditor, UMarkdownEditor, UTextEditor } from '@iyulab/editor-components';
```

React 래퍼는 `/react` 서브패스로 제공됩니다:

```tsx
import { UCodeEditor, UMarkdownEditor, UTextEditor } from '@iyulab/editor-components/react';
```

## Quick Start

첫 페이지 — 리치 텍스트 에디터 하나와 그 내용 읽기(Vite 기준, `index.html` 이 `src/main.ts` 를 모듈로 싣는다).
`u-text-editor` 만 쓰면 그 모듈만 불러 Monaco 를 번들에 넣지 않는다.

```bash
npm install @iyulab/editor-components @iyulab/components
```

```ts
// src/main.ts
import '@iyulab/components/styles/tokens.css';
import '@iyulab/editor-components/dist/components/text-editor/UTextEditor.js';

const editor = document.createElement('u-text-editor');
editor.label = 'Note';
editor.value = '<p>Hello <strong>editor</strong>.</p>';
editor.style.height = '320px'; // 호스트 상자가 높이를 정한다 — 아래 「크기」

const preview = document.createElement('pre');
editor.addEventListener('change', (e) => {
  preview.textContent = e.detail.text; // e.detail: { html, text, delta } — 타입이 붙는다
});

document.body.append(editor, preview);
```

## 포함된 컴포넌트

### `u-code-editor` (UCodeEditor)

Monaco Editor 기반 코드 에디터 컴포넌트입니다.

**특징:** 구문 강조 · 자동완성/IntelliSense · 다크/라이트 테마 자동 추적 · 읽기 전용 모드

```html
<u-code-editor
  label="My Code Editor"
  language="javascript"
  font-size="14"
  value="console.log('Hello World!');">
</u-code-editor>
```

**Properties:**

| Property | Type | Default | 설명 |
|----------|------|---------|------|
| `headless` | `boolean` | `false` | 헤더(라벨 영역) 숨김 |
| `label` | `string` | — | 헤더 라벨 텍스트(편집 영역의 접근 가능한 이름). 비우면 로캘 문자열 `codeEditor`("Editor") |
| `theme` | `"light" \| "dark"` | 시스템 테마 추적 | 에디터 테마 |
| `language` | `string` | `"json"` | 구문 강조 언어 |
| `fontSize` | `number` | `14` | 폰트 크기(px) |
| `value` | `string` | `""` | 에디터 내용 |
| `name` | `string` | — | 제출 이름 — 주면 내용이 `<form>` 데이터에 실리고 `u-form` 모델에 들어간다 |
| `readonly` | `boolean` | `false` | 읽기 전용(내용은 고르고 스크롤할 수 있다) |
| `disabled` | `boolean` | `false` | 편집 불가 — 조상 `<fieldset disabled>` 도 같다 |
| `required` | `boolean` | `false` | 비어 있으면 무효(`valueMissing`) — 제출 시도 때 편집기 아래에 문구 |

**크기:** **호스트 상자가 크기를 정합니다** — `:host` 가 `width: 100%; height: 100%` 이고 편집 영역은 머리글을 뺀 나머지입니다(Monaco 가 `automaticLayout` 으로 따라옵니다). `height` 프로퍼티는 없으니 요소나 부모에 CSS 로 높이를 주세요.

⚠**부모에 자기 높이가 없으면 `height: 100%` 가 무효가 되어 편집 영역이 몇 px 로 붕괴합니다** — 오류도 콘솔 경고도 없이 머리글과 빈 띠만 남습니다. 부모에 높이를 주거나 요소에 직접 주세요. `headless` 면 머리글이 없어 편집 영역이 호스트 상자 전체입니다.

`u-text-editor` 도 같은 계약입니다(0.5.0 부터) — 호스트 상자가 높이를 정하고, 그쪽의 `height` 프로퍼티는 호스트에 높이가 없을 때의 기본값입니다. 한쪽의 레이아웃을 다른 쪽에 그대로 옮길 수 있습니다.

### `u-markdown-editor` (UMarkdownEditor)

Markdown 글을 노트처럼 고치는 편집기입니다(CodeMirror 6). 제목 · 목록 · 할 일 · 표 · 콜아웃 · 코드 · 수식 · `[[노트 링크]]` 를 꾸며 보이고, 커서가 든 블록만 원문으로 펼칩니다. **값은 글 자체**라서 손대지 않은 줄은 줄바꿈까지 글자 그대로 남습니다.

```ts
import '@iyulab/editor-components/dist/components/markdown-editor/UMarkdownEditor.js';
import { katexMath } from '@iyulab/editor-components/markdown/katex'; // 수식을 그릴 때만 — npm install katex

const editor = document.createElement('u-markdown-editor');
editor.label = 'minutes.md';
editor.value = await load();
editor.renderMath = katexMath;
editor.linkCandidates = (typed) => notes.filter((n) => n.name.includes(typed)); // [[ 뒤의 후보
editor.resolveLink = (name) => notes.find((n) => n.name === name)?.path;        // 없으면 점선으로
editor.addEventListener('change', async (e) => {
  const text = e.detail.value;
  editor.saveFailed = !(await store(text));
  if (!editor.saveFailed) editor.savedValue = text;
});
// 다른 사람이나 프로그램이 저장된 글을 고쳤을 때
const { value } = await editor.merge(theirText, { by: 'Agent' });
if (value !== theirText) await store(value); // 아직 저장하지 않은 내 글이 섞여 있다
```

저장은 페이지가 합니다. `merge()` 는 상대가 고친 줄만 제자리에서 바꾸고(커서 · 되돌리기 기록은 그대로), 양쪽이 함께 고친 줄은 쓰던 글을 남긴 채 고르게 합니다. 다른 서버의 그림은 `resolveUrl` 이 주소를 허락할 때만 불러옵니다 — 글이 열렸다는 사실을 그 서버에 알리지 않기 위해서입니다. 전체 속성 · 이벤트는 [`references/components/markdown-editor.md`](./skills/iyulab-editor-components/references/components/markdown-editor.md)에 있습니다.

**요소 없이** 같은 편집을 CodeMirror 확장으로 쓸 수 있습니다(Lit 을 싣지 않습니다):

```ts
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { markdownEditing, textOf } from '@iyulab/editor-components/markdown';

const view = new EditorView({ parent, state: EditorState.create({ doc: text, extensions: markdownEditing(text, { resolveLink }) }) });
const now = textOf(view.state); // 줄바꿈(CRLF/LF)까지 원래대로
```

### `u-text-editor` (UTextEditor)

Quill.js 기반 리치 텍스트(WYSIWYG) 에디터 컴포넌트입니다.

**특징:** 텍스트 포맷팅 · 목록/헤더/인용구 · 링크/이미지 · 커스텀 툴바 · 다크/라이트 테마 자동 추적

```html
<u-text-editor
  label="My Rich Text Editor"
  height="300"
  placeholder="Start writing..."
  value="<h2>Hello World!</h2><p>This is <strong>rich text</strong>.</p>">
</u-text-editor>
```

**Properties:**

| Property | Type | Default | 설명 |
|----------|------|---------|------|
| `headless` | `boolean` | `false` | 헤더(라벨 영역) 숨김 |
| `label` | `string` | — | 헤더 라벨 텍스트(편집 영역의 접근 가능한 이름). 비우면 로캘 문자열 `richTextEditor`("Rich Text Editor") |
| `placeholder` | `string` | `"Start writing..."` | 플레이스홀더 텍스트 |
| `value` | `string` | `""` | 에디터 HTML 내용 — 비었으면 `""` |
| `name` | `string` | — | 제출 이름 — 주면 내용이 `<form>` 데이터에 실리고 `u-form` 모델에 들어간다 |
| `readonly` | `boolean` | `false` | 읽기 전용(내용은 고르고 스크롤할 수 있다) |
| `disabled` | `boolean` | `false` | 편집 불가 — 조상 `<fieldset disabled>` 도 같다 |
| `required` | `boolean` | `false` | 비어 있으면 무효(`valueMissing`) — 제출 시도 때 편집기 아래에 문구 |
| `height` | `number` | `300` | 호스트에 높이 제약이 **없을 때의** 편집 영역 높이(px) — 아래 「크기」 참조 |
| `toolbar` | `string[][]` | 기본 툴바 | 커스텀 툴바 설정 |

**크기:** **호스트 상자가 높이를 정합니다**(0.5.0 부터 — `u-code-editor` 와 같은 계약). 호스트에 CSS `height`/`max-height` 를 주면 머리글은 그대로이고 편집 영역이 나머지를 채웁니다 — 부모를 채우려면 `height: 100%` 로 주세요. 호스트에 높이가 없으면 편집 영역은 `height` 프로퍼티(기본 300px)로 서고 호스트는 그 합만큼 자랍니다(`height="300"` → 약 349px = 헤더 48 + 300 + 테두리 · `headless` 면 헤더 없음).

호스트는 넘치는 것을 자르지 않습니다 — Quill 의 떠 있는 UI(선택기 목록·링크 툴팁)는 상자를 벗어날 수 있어야 하기 때문입니다. ⚠0.4.x 까지는 반대였습니다(`height` 프로퍼티가 주인이고 호스트 CSS 높이는 상자만 바꿨습니다) — 호스트 CSS 로 편집 영역을 «못 바꾸던» 것에 기대던 레이아웃이 있다면 CHANGELOG 0.5.0 을 보세요.

`u-code-editor` 도 같은 계약입니다 — 호스트 상자를 채우며, `height` 프로퍼티만 없습니다(기본 높이가 필요하면 CSS 로).

**Methods:**

- `getHTML()` / `getText()` / `getDelta()`: HTML / 플레인 텍스트 / Quill Delta 형식으로 내용 반환
- `setHTML(html)` / `setDelta(delta)`: 내용 설정 (프로그램적 — `change` 미발화)
- `clear()`: 모든 내용 삭제 (프로그램적 — `change` 미발화)
- `focus()`: 에디터에 포커스

**HTML 값을 다른 곳에 그릴 때:** `value`·`getHTML()` 은 HTML 입니다. 에디터는 불러오는 내용을 자기 서식으로 정리하지만, 저장했다가 다시 읽어 온 HTML 은 이 에디터가 만든 것이라는 보장이 없습니다 — 누구든 API 로 HTML 을 직접 보낼 수 있습니다. 그 HTML 을 에디터 밖(보기 화면 · 메일 · 다른 페이지)에 `innerHTML` 로 그릴 때는 서버 또는 그리는 자리에서 소독(sanitize)하세요(예: 허용 태그·속성 목록을 둔 HTML 소독기).

## 접근성

기준판은 **WCAG 2.2** 입니다. 아래는 이 패키지가 **테스트로 확인하는 것**이고, 그 밖의
성공 기준까지 포함한 전체 준수 선언이 아닙니다.

| 성공 기준 | 확인한 것 | 어디서 재는가 |
|---|---|---|
| SC 2.5.8 타깃 크기(최소) | `u-text-editor` 의 포인터 타깃이 24×24 CSS px 이상이거나 간격 예외(중심 간 24px)를 충족하고, 그 좌표에서 실제로 눌린다 — Quill 이 그리는 툴바(선택기가 열린 상태·색 견본·링크 툴팁 포함)도 잰다 | `tests/browser/target-size.browser.test.ts`(실제 크로미움) |
| SC 2.1.2 키보드 함정 없음 | `u-text-editor` 안의 `Tab` 은 다음 컨트롤로 나간다(탭 문자를 넣지 않는다). `u-code-editor` 안의 `Tab` 은 들여쓰기이고, **`Ctrl+M`(macOS: `Ctrl+Shift+M`)** 이 Monaco 의 «Tab 으로 포커스 이동» 을 켜고 끈다 — 그 뒤의 `Tab` 은 편집기를 떠난다. 편집 가능한 동안 편집 영역의 접근성 설명이 이 방법을 말한다(로캘 · 읽기 전용에서는 Tab 이 이미 나가므로 없음 · `no-tab-hint` 로 끔). 편집 영역의 이름은 `label` | `tests/browser/keyboard-exit.browser.test.ts` |
| SC 2.1.1 키보드(포인터 커서 검사) | 포인터 커서를 보이면서 상호작용 요소가 아닌 것이 없다 — Quill 이 `href` 없는 앵커로 그리는 링크 툴팁의 편집·제거도 버튼 역할로 포커스를 받고 Enter/Space 로 눌린다 | `tests/browser/target-size.browser.test.ts` · `tests/browser/text-editor-link-tooltip-keyboard.browser.test.ts` |

`u-code-editor` 는 스스로 렌더하는 조작부가 없어(액션은 소비자가 `header-actions` 슬롯으로 넣는다) 이 게이트의 대상이 아닙니다 — 슬롯에 넣는 버튼의 크기는 넣는 쪽이 정합니다.

## 이벤트

`change`는 네이티브 폼 컨트롤 규약을 따라 **사용자 편집에서만** 발화합니다. 프로그램적 `value` 세팅·`setHTML()`/`setDelta()`/`clear()`는 발화하지 않으므로, React 등 controlled 래퍼에서 에코 루프 없이 안전하게 바인딩할 수 있습니다.

### `u-code-editor`
- `change`: 사용자 편집으로 내용이 변경될 때 발생. 현재 값은 `event.target.value`로 읽습니다.

### `u-text-editor`
- `change`: 사용자 편집으로 내용이 변경될 때 발생 (`detail: { html, text, delta }`)

## 개발

```bash
npm run preview  # Vite 개발 서버 (컴포넌트 프리뷰)
npm test         # 테스트 (vitest — 브라우저 프로젝트, Chromium)
npm run build    # 프로덕션 빌드 (typecheck + eslint + vite)
```
