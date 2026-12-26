import '../src';
import '@iyulab/components';
import { Theme } from '@iyulab/components/utilities/theme';
import { Locale } from '@iyulab/components/utilities/locale';
import { katexMath } from '../src/markdown/katex';

/** Development page: `?state=merge&mode=source&theme=dark&locale=ko`. */
const query = new URLSearchParams(location.search);
const state = query.get('state') ?? 'ready';

const SAMPLE = [
  '---', 'title: 주간 회의', 'date: 2030-01-07', 'tags: [회의록, 구조]', '---',
  '# 주간 회의', '참석: 가 · 나 · **Agent**(기록)', '',
  '> [!note] 이번 주 결정', '> 계단 위치는 **안 B** 로 간다. 근거는 [[구조 검토]].', '',
  '## 할 일', '- [x] 평면도 배포 — [[평면도]]', '- [ ] 샤프트 크기 확정 (1/9)', '  - [ ] 단면 `600×400` 이 들어가는지', '- [ ] 투시도 수정본 받기', '',
  '## 면적', '| 실 | 기존(㎡) | 증축(㎡) |', '|---|---:|---:|', '| 로비 | 1,240 | 380 |', '| 사무 | 2,860 | 1,120 |', '| 합계 | 4,100 | 1,500 |', '',
  '하중 증가는 대략 $\\Delta w = 1.2 \\times 3.5$ kN/㎡ 로 본다.', '', '$$', 'M_{max} = \\frac{w L^2}{8}', '$$', '',
  '```js', 'const ratio = added / existing // 0.37', '```', '', '![투시도 초안](assets/view.jpg)', '',
  '<details><summary>메모</summary>옮겨 둠</details>', '', '다음 회의는 ==1월 14일== 10시[^1].', '', '[^1]: 장소는 3층.',
].join('\r\n');
const LINE = '- [ ] 투시도 수정본 받기';

Theme.init();
Theme.set(query.get('theme') === 'dark' ? 'dark' : 'light');
Locale.set(query.get('locale') ?? 'ko');

const editor = document.createElement('u-markdown-editor');
editor.label = '주간 회의.md 본문';
editor.renderMath = katexMath;
const notes = [{ name: '평면도', path: 'drawings/평면도.md' }, { name: '구조 검토', path: 'notes/구조 검토.md' }];
editor.linkCandidates = (typed) => notes.filter((n) => n.name.includes(typed.trim()));
editor.resolveLink = (name) => notes.find((n) => n.name === name && name !== '구조 검토')?.path;
editor.blockItems = [{ id: 'agenda', label: '회의 안건', mark: '≡', insert: '## 안건\n1. |' }];
editor.uploadImage = (_file, { progress }) => new Promise((_done, fail) => {
  progress(0.4);
  if (state === 'upload-failed') setTimeout(() => fail(new Error('8 MB 를 넘습니다')), 50);
});
editor.maxBytes = state === 'size' ? 1024 : 256 * 1024;
if (query.get('mode') === 'source') editor.mode = 'source';
editor.value = state === 'empty' ? '' : state === 'large' ? Array.from({ length: 5000 }, (_, i) => (i % 40 ? `- [ ] ${i} **할 일** \`코드\` [[평면도]]` : `## ${i}`)).join('\n') : SAMPLE;
if (state === 'readonly') Object.assign(editor, { readonly: true, readonlyReason: '쓰기 권한이 없습니다' });
if (state === 'loading') editor.loading = true;
if (state === 'error') editor.loadError = '연결이 끊겼습니다';
document.getElementById('host')!.append(editor);
await editor.updateComplete;
const view = editor.editorView!;
const typeAt = (find: string, text: string) => {
  const at = view.state.doc.toString().indexOf(find) + find.length;
  view.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + text.length } });
};
if (state === 'merge' || state === 'conflict') {
  view.focus();
  typeAt(LINE, state === 'conflict' ? ' — 금요일까지' : '');
  const theirs = SAMPLE.replace('확정 (1/9)', '확정 (1/8)').replace('- [x] 평면도', '- [x] 1층 평면도').replace('가 · 나', '가 · 나 · 다');
  await editor.merge(state === 'conflict' ? theirs.replace(LINE, '- [x] 투시도 수정본 받기') : theirs, { by: 'Agent' });
}
if (state === 'locked') {
  typeAt(LINE, ' — 금요일까지\n- [ ] 조경 도면 요청');
  Object.assign(editor, { readonly: true, readonlyReason: '보관되어 읽기만 됩니다' });
}
if (state === 'save-failed') {
  typeAt(LINE, ' — 금요일까지');
  editor.saveFailed = true;
}
if (state.startsWith('upload')) {
  const data = new DataTransfer();
  data.items.add(new File(['x'], 'view.png', { type: 'image/png' }));
  view.dispatch({ selection: { anchor: view.state.doc.toString().indexOf('![') - 1 } });
  view.contentDOM.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
}
