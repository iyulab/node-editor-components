import { css } from "lit";

/**
 * 색은 전부 **역할 토큰**으로 읽는다.
 *
 * 종전에는 팔레트(`--u-neutral-*`)를 읽고 다크 테마를 `:host([theme="dark"])` 블록
 * 8쌍으로 따로 구현했다. ★**그 블록들은 한 번도 매치되지 않는 죽은 코드였다** — 세 겹으로:
 *
 * ⑴ `theme` 프로퍼티가 `reflect` 되지 않아 **속성이 생기지 않았다**(작성자가 마크업에
 *    직접 적은 경우에만 매치됐다).
 * ⑵ 그마저도 `connectedCallback` 이 프로퍼티를 덮어써 소비자 지정이 무시됐다.
 * ⑶ `Theme.get()` 은 선호를 돌려주므로 기본값 `'system'` 에서 `theme="system"` 이 됐다.
 *
 * ⚠**매치되지 않은 것이 다행이었다.** 그 블록들은 팔레트가 테마에 따라 뒤집히지
 * **않는다**고 가정하고 쓰였다 — 다크 배경으로 `--u-neutral-900` 을 지정하는데, 그 토큰은
 * 다크 시트에서 **#D4D4D4(밝은 회색)** 다. 매치됐다면 다크 모드가 깨졌을 것이다.
 * 기반 규칙(`--u-neutral-0` 등)은 팔레트 반전 덕에 이미 테마를 따라가고 있었다.
 *
 * ⇒ 이 변경으로 실제로 달라지는 것은 **⒜ 강조색이 `--u-primary-color` 를 따라와
 * 재브랜딩이 가능해진 것**(종전에는 `--u-blue-600` 하드와이어)과 **⒝ 기계적으로 뒤집힌
 * 팔레트 단 대신 테마별로 조율된 시맨틱 단을 쓰는 것**이다. 죽은 코드 제거는 부수 효과다.
 * 색 선언 수 25 → 9.
 */
export const styles = css`
  /* 호스트는 자르지 않는다 — Quill 의 떠 있는 UI(선택기 목록 · 링크 툴팁)는 편집기 상자 밖으로 나갈 수 있어야 한다.
     종전 overflow: hidden 은 짧은 편집기에서 그것들을 잘라 누를 수 없게 만들었다. 둥근 모서리는 배경을 칠하는
     머리글(과 머리글이 없을 때의 툴바)이 자기 위 모서리를 둥글게 해서 지킨다. */
  /* 세로 flex 인 이유 — 호스트 상자가 높이의 주인이다(형제 u-code-editor 와 같은 계약).
     소비자가 호스트에 CSS 높이를 주면 머리글은 고정이고 편집 영역이 나머지를 채운다. 주지 않으면
     편집 영역은 자기 기본 높이(height 프로퍼티)로 서고 호스트는 그 합만큼 자란다 — 종전과 같은 모습이다. */
  :host {
    display: flex;
    flex-direction: column;
  }
  /* 상자(테두리 · 둥근 모서리 · 면)는 섀도 안 .base 가 그린다 — 호스트에 두면 문서의 전역 리셋(Tailwind preflight 류)이 이긴다.
     세로 flex 사슬(호스트 높이 제약 → 표 영역)은 .base 가 잇는다. */
  .base {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-md, 4px);
    background: var(--u-panel-bg-color, #FFFFFF);
  }

  .header {
    flex: none;
    display: flex;
    align-items: center;
    padding: 12px 20px;
    border-bottom: 1px solid var(--u-border-color-weak, #EEEEEE);
    background: var(--u-bg-color-hover, #F5F5F5);
    min-height: 48px;
    gap: 12px;
    border-radius: calc(var(--u-radius-md, 4px) - 1px) calc(var(--u-radius-md, 4px) - 1px) 0 0;
  }

  :host([headless]) .ql-toolbar {
    border-radius: calc(var(--u-radius-md, 4px) - 1px) calc(var(--u-radius-md, 4px) - 1px) 0 0;
  }

  .title {
    font-weight: 600;
    color: var(--u-txt-color, #212121);
  }

  .flex {
    flex: 1;
  }

  .editor {
    position: relative;
    /* 렌더의 인라인 style 이 height 프로퍼티 값으로 덮는 폴백이다. flex-basis 가 auto 라 그 값은
       «제약이 없을 때의 기본 높이» 가 된다 — 호스트에 높이가 있으면 아래 flex 규칙이 이 값을 이긴다.
       (주석에도 백틱을 쓰지 않는다 — css 템플릿이 그 자리에서 끝난다.) */
    height: 300px;
    flex: 1 1 auto;
    min-height: 0;
  }

  .quill-container {
    height: 100%;
  }

  /* 편집 영역은 «높이에서 툴바를 뺀 나머지» 다 — 툴바 높이를 숫자로 가정하지 않는다(좁으면 툴바가 여러 줄로 접힌다).
     종전에는 편집 영역을 height - 42px 로 줘, 툴바가 접히면 편집 영역이 상자 밖으로 밀려나 아래가 잘렸다.
     ⚠Quill 은 넘겨받은 요소(.quill-container)를 .ql-container 로 만들고, 툴바를 그 «앞 형제» 로 .editor 안에 넣는다 —
     그래서 세로 배치의 주인은 .editor 다. */
  .editor {
    display: flex;
    flex-direction: column;
  }

  .editor > .ql-toolbar {
    flex: none;
  }

  .editor > .ql-container {
    flex: 1 1 auto;
    min-height: 0;
    height: auto;
    display: flex;
    flex-direction: column;
  }

  .ql-container > .ql-editor {
    flex: 1 1 auto;
    min-height: 0;
    height: auto;
  }

  .ql-editor {
    font-family: var(--u-font-base);
    font-size: 24px;
    line-height: 1.6;
  }

  .ql-toolbar {
    border: none !important;
    border-bottom: 1px solid var(--u-border-color-weak, #EEEEEE) !important;
    background: var(--u-bg-color-hover, #F5F5F5);
  }

  .ql-container {
    border: none !important;
    font-family: var(--u-font-base);
  }

  .ql-editor {
    padding: 20px;
    color: var(--u-txt-color, #212121);
  }

  /* 🔴Quill 이 그리는 타깃의 치수 — 우리가 덮어쓴다. 소비자가 보는 것은 우리 컴포넌트이고,
     WCAG 2.2 SC 2.5.8 은 «누가 그렸는가» 를 묻지 않는다.
     ⑴ 색 견본 16×16(붙어 있어 간격 예외도 서지 않는다) → 24×24 · 한 줄 일곱 칸이라 목록 폭도 함께(7×(24+4)+10).
     ⑵ 링크 툴팁의 Edit·Remove 는 줄 높이가 26 인데 인라인이라 실제 높이가 19 였다 → inline-block 으로 26. */
  /* 호스트 하한(--u-target-size)이 있으면 견본이 그 값 — 목록 폭은 같은 식(일곱 칸)을 따른다. 미설정이면 24 · 206. */
  .ql-snow .ql-color-picker .ql-picker-item {
    width: max(24px, var(--u-target-size, 0px));
    height: max(24px, var(--u-target-size, 0px));
  }
  .ql-snow .ql-color-picker .ql-picker-options {
    width: calc(7 * (max(24px, var(--u-target-size, 0px)) + 4px) + 10px);
  }
  .ql-snow .ql-tooltip a.ql-action,
  .ql-snow .ql-tooltip a.ql-remove {
    display: inline-block;
  }

  /* 호스트 하한(--u-target-size) — 미설정이면 아래 식은 전부 Quill 의 기본값(24·28·3px·5px …)으로 떨어진다.
     아이콘·글자 크기는 그대로 두고 상자만 키운다: 버튼의 그림은 높이 100% 라 상자를 키우면 함께 커지므로
     늘어난 만큼을 여백으로 받는다(그림 18×18 고정). */
  .ql-snow.ql-toolbar button,
  .ql-snow .ql-toolbar button {
    height: max(24px, var(--u-target-size, 0px));
    width: max(28px, var(--u-target-size, 0px));
    padding: max(3px, calc((var(--u-target-size, 0px) - 18px) / 2)) max(5px, calc((var(--u-target-size, 0px) - 18px) / 2));
  }
  .ql-snow .ql-picker {
    height: max(24px, var(--u-target-size, 0px));
  }
  .ql-snow .ql-picker-label::before {
    line-height: calc(max(24px, var(--u-target-size, 0px)) - 2px);
  }
  .ql-snow .ql-color-picker,
  .ql-snow .ql-icon-picker {
    width: max(28px, var(--u-target-size, 0px));
  }
  /* 글자 항목은 한 줄(1lh)을 뺀 나머지를 위아래 여백으로 — 미설정이면 Quill 의 5px. (flex 로 가운데 맞추면 항목 자신의
     줄 높이가 빠져 작은 글자 항목이 24px 아래로 내려간다 — 기본 게이트가 잡았다.) */
  .ql-snow .ql-picker:not(.ql-color-picker):not(.ql-icon-picker) .ql-picker-item {
    padding-block: max(5px, calc((var(--u-target-size, 0px) - 1lh) / 2));
  }
  .ql-snow .ql-icon-picker .ql-picker-item {
    width: max(24px, var(--u-target-size, 0px));
    height: max(24px, var(--u-target-size, 0px));
    padding: max(2px, calc((var(--u-target-size, 0px) - 20px) / 2)) max(4px, calc((var(--u-target-size, 0px) - 16px) / 2));
  }
  .ql-snow .ql-tooltip a {
    line-height: max(26px, var(--u-target-size, 0px));
  }

  .ql-toolbar .ql-stroke {
    stroke: var(--u-txt-color-weak, #616161);
  }

  .ql-toolbar .ql-fill {
    fill: var(--u-txt-color-weak, #616161);
  }

  /* 강조는 역할 토큰 경유 — 소비자가 브랜드를 바꾸면 함께 따라온다. */
  .ql-toolbar button:hover .ql-stroke,
  .ql-toolbar button.ql-active .ql-stroke {
    stroke: var(--u-primary-color-strong, #1565C0);
  }

  .ql-toolbar button:hover .ql-fill,
  .ql-toolbar button.ql-active .ql-fill {
    fill: var(--u-primary-color-strong, #1565C0);
  }
  /* 폼 컨트롤 기반은 읽기 전용 컨트롤의 포인터를 막는다 — 편집기는 읽기 전용에서도 스크롤하고 글을 골라 복사한다. */
  :host([readonly]) {
    pointer-events: auto;
  }

  /* 검증 문구 — 형제 폼 컨트롤(u-field)의 바닥 줄과 같은 색 · 크기. */
  .footer {
    flex: none;
    padding: 6px 20px;
    font-size: 0.75em;
    line-height: 1.2;
    color: var(--u-danger-color-strong, #C62828);
    border-top: 1px solid var(--u-border-color-weak, #EEEEEE);
  }
  .footer[hidden] {
    display: none;
  }
`;
