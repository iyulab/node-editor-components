import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { monacoStructureCss } from './tooling/monaco-structure-css.js';

// 테스트 전용 설정. vite.config.ts의 빌드 플러그인(dts 등)을 로드하지 않도록
// vitest 전용 config를 분리한다 — 테스트 실행이 dist/를 건드리는 부작용을
// 막기 위함. (packages/components·chat-components와 동일한 관례)
//
// Monaco/Quill 은 실제 DOM·워커에 의존하므로 브라우저 프로젝트만 둔다.
export default defineConfig({
  // 소스가 monaco 의 구조 CSS 를 가상 모듈로 받는다 — 빌드와 같은 플러그인이 여기서도 그것을 낸다.
  plugins: [monacoStructureCss()],
  test: {
    projects: [
      {
        // Node 에서 도는 것 — 소스 검사(매니페스트가 소스와 같은 말을 하는가)와 Markdown 의 순수 함수. 요소 자체의 시험은 아래 브라우저 프로젝트다.
        test: { name: 'unit', include: ['tests/manifest/**/*.test.ts', 'tests/unit/**/*.test.ts'], environment: 'node' },
      },
      {
        // 인라인 프로젝트는 루트 설정을 상속하지 않는다 — 위 plugins 가 이 프로젝트의 dev 서버에도
        // 실리도록 명시한다(없으면 `virtual:monaco-structure-css` 를 해석하지 못한다, 실측).
        extends: true,
        test: {
          name: 'browser',
          // 직렬 — 파일마다 브라우저 페이지가 함께 뜨면 여유 메모리가 바닥나 시험이 «timed out waiting for click»·
          // «Failed to fetch dynamically imported module» 로 비결정적으로 죽는다(메모리가 적은 기계에서 병렬은 여유를 바닥까지 끌어내렸다).
          fileParallelism: false,
          include: ['tests/browser/**/*.test.ts'],
          browser: {
            enabled: true,
            // 실제 스크롤바로 — headless 기본(`--hide-scrollbars`)은 스크롤바 폭이 0 이라 «스크롤바가 폭을 먹는» 결함을 못 본다.
            provider: playwright({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } }),
            // headless 고정 — 헤드 있는 창은 OS 표시 배율에 물려 얇은 테두리가 장치 픽셀로 스냅된다(components 설정 주석 참조).
            instances: [{ browser: 'chromium', headless: true }],
          },
          // 고정 포트 이유는 packages/components/vitest.config.ts 참조 —
          // 이 머신의 Windows 동적 포트 제외 범위와 vitest 기본 포트가
          // 충돌해 EACCES 로 실패하던 것을 실측으로 확인했다.
          api: { host: '127.0.0.1', port: 41504 },
        },
      },
    ],
  },
});
