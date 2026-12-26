import { css } from 'lit';

/** 본문의 모양(cm-lp-*)은 markdown/theme.ts 가 정한다 — 여기는 요소의 틀(도구 줄 · 띠 · 바닥 줄)과 편집 영역의 자리다. */
export const styles = css`
  /* 높이의 주인은 호스트 상자다 — 높이를 주면 본문이 나머지를 채우고 안에서 구르고, 주지 않으면 글만큼 자란다. */
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-family: var(--u-font-base);
    color: var(--u-txt-color, #212121);
  }
  /* 읽기만이어도 글을 고르고 링크를 연다. */
  :host([readonly]) {
    pointer-events: auto;
    cursor: auto;
  }

  .base {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-xl, 8px);
    background: var(--u-panel-bg-color, #FFFFFF);
  }
  :host([invalid]) .base {
    border-color: var(--u-danger-color, #D32F2F);
  }

  .bar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 48px;
    box-sizing: border-box;
    padding: 6px 10px;
    border-bottom: 1px solid var(--u-border-color, #E0E0E0);
  }
  .space {
    flex: 1;
  }

  :is(.bar, .notice, .failed) button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-height: max(32px, var(--u-target-size, 0px));
    min-width: max(32px, var(--u-target-size, 0px));
    padding: 0 10px;
    font: inherit;
    font-size: 13px;
    color: var(--u-txt-color, #212121);
    background: none;
    border: 0;
    border-radius: var(--u-radius-lg, 6px);
    cursor: pointer;
  }
  :is(.bar, .notice, .failed) button:hover:not(:disabled) {
    background: var(--u-bg-color-hover, #F5F5F5);
  }
  :is(.bar, .notice, .failed) button:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: 1px;
  }
  :is(.bar, .notice, .failed) button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  :is(.bar, .notice, .failed) button svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .views {
    display: inline-flex;
    border: 1px solid var(--u-border-color-strong, #BDBDBD);
    border-radius: var(--u-radius-lg, 6px);
  }
  .views button {
    min-height: max(30px, var(--u-target-size, 0px));
    color: var(--u-txt-color-weak, #616161);
    border-radius: 0;
  }
  .views button:first-child {
    border-start-start-radius: calc(var(--u-radius-lg, 6px) - 1px);
    border-end-start-radius: calc(var(--u-radius-lg, 6px) - 1px);
  }
  .views button:last-child {
    border-start-end-radius: calc(var(--u-radius-lg, 6px) - 1px);
    border-end-end-radius: calc(var(--u-radius-lg, 6px) - 1px);
  }
  .views button[aria-pressed='true'] {
    color: var(--u-txt-color, #212121);
    font-weight: 600;
    background: var(--u-bg-color-hover, #F5F5F5);
  }

  /* 띠는 글만큼 자란다 — 좁으면 단추가 다음 줄로 내려간다. */
  .notice {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    padding: 6px 14px;
    font-size: 13px;
    line-height: 1.5;
    background: var(--u-info-bg-color, #E3F2FD);
    border-bottom: 1px solid var(--u-border-color, #E0E0E0);
  }
  .notice.warning {
    background: var(--u-warning-bg-color, #FFF59D);
  }
  .notice > span {
    flex: 1 1 180px;
    overflow-wrap: anywhere;
  }

  .surface {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .surface[hidden] {
    display: none;
  }
  .cm-editor {
    flex: 1 1 auto;
    min-height: 0;
  }
  .cm-editor.cm-focused {
    outline: none;
  }
  .base:has(.cm-content:focus-visible) {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -1px;
  }
  .cm-editor .cm-scroller {
    font-family: inherit;
    font-size: 16px;
    line-height: 1.7;
    overflow: auto;
  }
  .cm-editor .cm-content {
    max-width: 768px;
    min-height: 8em;
    box-sizing: border-box;
    margin: 0 auto;
    padding: 24px 40px 56px;
    caret-color: var(--u-primary-color, #1976D2);
    overflow-wrap: anywhere;
  }
  :host([mode='source']) .cm-editor .cm-content {
    font-family: var(--u-font-mono, ui-monospace, monospace);
    font-size: 14px;
  }
  .cm-editor .cm-placeholder {
    color: var(--u-txt-color-weaker, #757575);
  }

  .waiting,
  .failed {
    flex: 1 1 auto;
    padding: 24px 40px;
  }
  .waiting i {
    display: block;
    height: 14px;
    margin: 14px 0;
    border-radius: 4px;
    background: var(--u-bg-color-hover, #F5F5F5);
  }
  .failed {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 160px;
    text-align: center;
    color: var(--u-txt-color-weak, #616161);
  }
  .failed button {
    border: 1px solid var(--u-border-color-strong, #BDBDBD);
  }

  .status {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 14px;
    min-height: 34px;
    box-sizing: border-box;
    padding: 4px 14px;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--u-txt-color-weak, #616161);
    border-top: 1px solid var(--u-border-color, #E0E0E0);
  }
  .near {
    color: var(--u-warning-color-strong, #8A4A00);
  }
  .over {
    color: var(--u-danger-color-strong, #C62828);
    font-weight: 600;
  }
  .error {
    flex: none;
    padding: 6px 14px;
    font-size: 13px;
    color: var(--u-danger-color-strong, #C62828);
  }

  @media (max-width: 760px) {
    .wide {
      display: none;
    }
    .cm-editor .cm-content,
    .waiting,
    .failed {
      padding-inline: 16px;
    }
  }
`;
