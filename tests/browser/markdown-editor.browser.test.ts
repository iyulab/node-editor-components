import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../../src/components/markdown-editor/UMarkdownEditor.js';
import type { UMarkdownEditor } from '../../src/index.js';
import { katexMath } from '../../src/markdown/katex.js';
import { axFirst } from './ax.js';
import { commit, compose } from './ime.js';
import { MOD } from './modifier.js';

const violations: string[] = [];
const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));

beforeAll(() => {
  // The runner itself adds <style> elements, so only style attributes are refused here.
  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = "style-src-attr 'none'";
  document.head.append(meta);
  document.addEventListener('securitypolicyviolation', (e) => violations.push(e.effectiveDirective));
});
beforeEach(() => page.viewport(1000, 800));
afterEach(() => { document.body.replaceChildren(); violations.length = 0; });

async function mount(value: string, props: Partial<UMarkdownEditor> = {}) {
  const el = Object.assign(document.createElement('u-markdown-editor'), { value }, props);
  el.style.height = '600px';
  document.body.append(el);
  await el.updateComplete;
  await wait();
  const view = el.editorView!, all = (selector: string) => [...el.shadowRoot!.querySelectorAll<HTMLElement>(selector)];
  const changes: string[] = [];
  el.addEventListener('change', (e) => changes.push(e.detail.value));
  return {
    el, view, changes, all,
    one: (selector: string) => all(selector)[0],
    line: (text: string) => all('.cm-line').find((l) => l.textContent!.includes(text))!,
    /** Puts the cursor at the end of the first `find`, with the focus, as a click there does. */
    at: async (find: string) => {
      view.focus();
      view.dispatch({ selection: { anchor: view.state.doc.toString().indexOf(find) + find.length } });
      await wait();
    },
    status: () => el.shadowRoot!.querySelector('.status')!.textContent!.replace(/\s+/g, ' ').trim(),
  };
}

describe('drawing', () => {
  const TEXT = [
    '---', 'title: t', 'tags: x', '---', '# Head', '', '> [!note] Decided', '> to do **it**', '', '- [x] done', '- [ ] open', '  - deeper', '',
    '| a | n |', '|---|--:|', '| x | 12 |', '', 'so $e=1$ and ==hot== [[here]] [[gone]] [site](https://example.org) x[^1]', '', '$$', 'x^2', '$$', '', '```js', 'const a = 1', '```', '',
    '![pic](https://example.org/p.png)', '', '<div>raw</div>', '', '[^1]: foot', '', '---', '', 'end',
  ].join('\n');
  const options = { renderMath: katexMath, resolveLink: (name: string) => (name === 'here' ? 'x/here.md' : undefined) };

  it('draws what the marks mean and changes nothing', async () => {
    const { el, one, all, line, changes } = await mount(TEXT, options);
    expect(one('.cm-lp-frontmatter').textContent).toBe('2 properties · title · tags');
    expect(line('Head').textContent).toBe('Head');
    expect(parseFloat(getComputedStyle(line('Head')).fontSize)).toBeGreaterThan(25);
    expect(line('Decided').textContent).toBe('Decided');
    expect(line('to do').textContent).toBe('to do it');
    expect(all('.cm-lp-checkbox').map((b) => (b as HTMLInputElement).checked)).toEqual([true, false]);
    expect(getComputedStyle(one('.cm-lp-done')).textDecorationLine).toBe('line-through');
    expect(all('table td').map((c) => c.textContent)).toEqual(['x', '12']);
    expect(getComputedStyle(all('table td')[1]).textAlign).toBe('end');
    expect(all('math')).toHaveLength(2);
    expect(all('.cm-lp-highlight').map((e) => e.textContent)).toEqual(['hot']);
    expect(all('.cm-lp-wikilink-unresolved').map((e) => e.textContent)).toEqual(['gone']);
    expect(all('.cm-lp-raw').map((e) => e.textContent)).toEqual(['as written<div>raw</div>', 'as written[^1]: foot']);
    expect(all('.cm-lp-hr')).toHaveLength(1);
    expect(all('.cm-line').some((l) => l.textContent!.includes('```'))).toBe(false);
    expect(el.value).toBe(TEXT);
    expect(changes).toEqual([]);
  });

  it('loads no image from elsewhere unless the page allows its address', async () => {
    const asked: string[] = [];
    const { one, el } = await mount(TEXT, options);
    expect(one('.cm-lp-image img')).toBeUndefined();
    expect(one('.cm-lp-image-placeholder').textContent).toContain('https://example.org/p.png');
    el.resolveUrl = (url) => { asked.push(url); return 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA='; };
    await wait();
    expect(asked).toContain('https://example.org/p.png');
    expect((one('.cm-lp-image img') as HTMLImageElement).alt).toBe('pic');
  });

  it('puts what a document contains into the page as text', async () => {
    const { all } = await mount('| <img src=x onerror=alert(1)> |\n|---|\n| <script>1</script> |\n\n[[<i>a</i>]] [x](javascript:alert(1))\n\nend');
    expect(all('table img, table script, .cm-content i')).toEqual([]);
    expect(all('table td')[0].textContent).toBe('<script>1</script>');
  });

  it('shows the source of the block with the cursor, and of all of it', async () => {
    const { at, all, line, one } = await mount(TEXT, options);
    await at('x | 1');
    expect(all('.cm-lp-source').map((l) => l.textContent)).toEqual(['| a | n |', '|---|--:|', '| x | 12 |']);
    await at('to do');
    expect(one('table')).toBeTruthy();
    expect(all('.cm-lp-source').map((l) => l.textContent)).toEqual(['> [!note] Decided', '> to do **it**']);
    await at('title');
    expect(all('.cm-lp-source')).toHaveLength(4);
    await at('hot');
    expect(line('hot').textContent).toContain('==hot== [[here]]');
    (document.activeElement as HTMLElement).blur();
    await wait();
    expect(all('.cm-lp-source')).toEqual([]);
  });

  it('opens a drawn table where it was pressed', async () => {
    const { all, view } = await mount(TEXT, options);
    await userEvent.click(all('table td')[1]);
    await wait();
    expect(view.state.sliceDoc(view.state.selection.main.head, view.state.selection.main.head + 2)).toBe('12');
    expect(all('table')).toEqual([]);
  });

  it('lets the arrow keys walk into a drawn block', async () => {
    const { at, view, all } = await mount('above\n\n| a |\n|---|\n| b |\n\nbelow');
    await at('above');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await wait();
    expect(all('table')).toEqual([]);
    expect(view.state.doc.lineAt(view.state.selection.main.head).number).toBeGreaterThan(2);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    await wait();
    expect(all('table')).toHaveLength(1);
  });

  it('writes no inline style attribute', async () => {
    await mount(TEXT, options);
    expect(violations).toEqual([]);
  });

  it('switches to the source and back in the same place', async () => {
    const { el, view, all } = await mount(Array.from({ length: 300 }, (_, i) => `**${i}**`).join('\n\n'));
    view.scrollDOM.scrollTop = 6000;
    await wait(150);
    const top = () => view.state.doc.lineAt(view.lineBlockAtHeight(view.scrollDOM.getBoundingClientRect().top - view.documentTop).from).number;
    const before = top();
    el.shadowRoot!.querySelectorAll<HTMLElement>('.views button')[1].click();
    await wait(150);
    expect(el.mode).toBe('source');
    expect(all('.cm-line').some((l) => l.textContent!.startsWith('**'))).toBe(true);
    expect(Math.abs(top() - before)).toBeLessThan(3);
    view.focus();
    await userEvent.keyboard(`{${MOD}>}/{/${MOD}}`);
    await wait(150);
    expect(el.mode).toBe('live');
    expect(Math.abs(top() - before)).toBeLessThan(3);
  });
});

describe('editing', () => {
  it('checks a task by its one letter, and keeps every line break', async () => {
    const { el, one, changes } = await mount('a\r\n- [ ] one\r\nb\nc\r\n');
    await userEvent.click(one('.cm-lp-checkbox'));
    expect(el.value).toBe('a\r\n- [x] one\r\nb\nc\r\n');
    expect(changes).toEqual([el.value]);
  });

  it('carries a list on and ends it on an empty item', async () => {
    const { at, view } = await mount('- [x] one');
    await at('one');
    await userEvent.keyboard('{Enter}two{Enter}{Enter}end');
    expect(view.state.doc.toString()).toBe('- [x] one\n- [ ] two\nend');
  });

  it('puts a block in with / and the cursor where one writes', async () => {
    const { at, view, all, el } = await mount('a\n', { blockItems: [{ id: 'agenda', label: 'Agenda', insert: '## Agenda\n1. |' }] });
    await at('a\n');
    await userEvent.keyboard('/');
    await expect.poll(() => all('.cm-lp-menu li').length).toBe(13);
    await userEvent.keyboard('tab');
    await expect.poll(() => all('.cm-lp-menu li').map((l) => l.querySelector('.cm-completionLabel')!.textContent)).toEqual(['Table']);
    await wait(100);
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('x');
    expect(view.state.doc.toString()).toBe('a\n| x |  |\n|---|---|\n|  |  |');
    expect(el.value).toBe(view.state.doc.toString());
  });

  it('offers nothing for a / inside a text, and Escape leaves what was typed', async () => {
    const { at, view, all } = await mount('and');
    await at('and');
    await userEvent.keyboard('/or');
    await wait(200);
    expect(all('.cm-lp-menu')).toEqual([]);
    await userEvent.keyboard('{Enter}/');
    await expect.poll(() => all('.cm-lp-menu').length).toBe(1);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(all('.cm-lp-menu')).toEqual([]);
    expect(view.state.doc.toString()).toBe('and/or\n/');
  });

  it('opens the menu from the button, on a line of its own', async () => {
    const { at, el, view, all } = await mount('text\nmore');
    await at('text');
    await userEvent.click([...el.shadowRoot!.querySelectorAll<HTMLElement>('.bar button')].at(-1)!);
    await expect.poll(() => all('.cm-lp-menu').length).toBe(1);
    expect(view.state.doc.toString()).toBe('text\n/\nmore');
  });

  it('offers the notes of the page after [[, and a new one', async () => {
    const { at, view, all } = await mount('see ', {
      linkCandidates: async (typed) => [{ name: 'Plan', path: 'a/Plan.md' }, { name: 'Plan', path: 'b/Plan.md', target: 'b/Plan' }].filter((n) => n.name.toLowerCase().startsWith(typed)),
    });
    await at('see ');
    await userEvent.keyboard('[[[[pl'); // «[[» is a bracket in the key syntax
    await expect.poll(() => all('.cm-lp-menu li').map((l) => l.textContent)).toEqual(['¶Plana/Plan.md', '¶Planb/Plan.md', '+Link to a new note “pl”']);
    await wait(100);
    await userEvent.keyboard('{ArrowDown}{Enter}!');
    expect(view.state.doc.toString()).toBe('see [[b/Plan]]!');
  });

  it('wraps the selected text only, and takes the marks off again', async () => {
    const { view, all } = await mount('one two three');
    view.focus();
    view.dispatch({ selection: { anchor: 4, head: 7 } });
    await expect.poll(() => all('.cm-lp-format button').length).toBe(7);
    await userEvent.click(all('.cm-lp-format button')[0]);
    expect(view.state.doc.toString()).toBe('one **two** three');
    await userEvent.keyboard(`{${MOD}>}i{/${MOD}}`);
    expect(view.state.doc.toString()).toBe('one ***two*** three');
    await userEvent.keyboard(`{${MOD}>}b{/${MOD}}{${MOD}>}i{/${MOD}}`);
    expect(view.state.doc.toString()).toBe('one two three');
  });

  it('moves a block letter for letter, with the keyboard and with the handle', async () => {
    const { at, view, line, one } = await mount('first\n| a |\n|---|\n| b |\n\nlast');
    const text = () => view.state.doc.toString();
    await at('| b');
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(text()).toBe('| a |\n|---|\n| b |\n\nfirst\n\nlast'); // «first» right under the table would be a row of it
    expect(text().slice(0, view.state.selection.main.head)).toBe('| a |\n|---|\n| b');
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(text()).toBe('first\n\n| a |\n|---|\n| b |\n\nlast');
    expect(text().slice(0, view.state.selection.main.head)).toBe('first\n\n| a |\n|---|\n| b');
    await userEvent.keyboard('{Alt>}{ArrowDown}{ArrowDown}{/Alt}');
    expect(text()).toBe('first\n\nlast\n\n| a |\n|---|\n| b |');

    await userEvent.hover(line('first'));
    await wait();
    const handle = one('.cm-lp-handle'), box = handle.getBoundingClientRect(), target = line('last').getBoundingClientRect();
    expect(getComputedStyle(handle).display).toBe('grid');
    const send = (type: string, y: number) => handle.dispatchEvent(new PointerEvent(type, { clientX: box.x + 5, clientY: y, button: 0, bubbles: true, pointerId: 1 }));
    handle.setPointerCapture = () => {};
    send('pointerdown', box.y + 5);
    send('pointermove', target.bottom - 2);
    expect(getComputedStyle(one('.cm-lp-drop')).display).toBe('block');
    send('pointerup', target.bottom - 2);
    expect(text()).toBe('\nlast\nfirst\n\n| a |\n|---|\n| b |');
  });

  it('opens links through the page', async () => {
    const { el, all, at } = await mount('[[note#part]] [web](https://example.org)\n\nend', { resolveLink: () => 'p/note.md' });
    const opened: unknown[] = [];
    el.addEventListener('link-open', (e) => { opened.push(e.detail); e.preventDefault(); });
    await userEvent.click(all('.cm-lp-wikilink')[0]);
    await userEvent.click(all('.cm-lp-link')[0]);
    expect(opened).toEqual([
      { kind: 'wiki', target: 'note', heading: 'part', path: 'p/note.md' },
      { kind: 'url', target: 'https://example.org' },
    ]);
    await at('web');
    await userEvent.keyboard(`{${MOD}>}{Enter}{/${MOD}}`);
    expect(opened).toHaveLength(3);
  });

  it('looks a word up while it is composed, and redraws nothing of the text for it', async () => {
    const { at, view, line, all } = await mount('see ', { linkCandidates: (typed) => [{ name: '한글' }].filter((n) => n.name.startsWith(typed)) });
    await at('see ');
    await userEvent.keyboard('[[[[');
    await compose(['ㅎ', '하', '한']);
    const drawn = line('see'), redrawn: MutationRecord[] = [];
    const observer = new MutationObserver((records) => redrawn.push(...records));
    observer.observe(drawn, { childList: true, subtree: true });
    await expect.poll(() => all('.cm-lp-menu .cm-completionLabel').map((l) => l.textContent)).toEqual(['한글', 'Link to a new note “한”']);
    await wait(150);
    observer.disconnect();
    expect(redrawn).toEqual([]);
    await commit('한');
    await wait(200);
    await userEvent.keyboard('{Enter}');
    expect(view.state.doc.toString()).toBe('see [[한글]]');
  });
});

describe('images', () => {
  const paste = (target: HTMLElement) => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File(['x'], 'my view.png', { type: 'image/png' }));
    const event = new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it('writes nothing until the page has stored the image, and offers another try when it could not', async () => {
    let calls = 0, finish!: (url: string) => void;
    const { at, view, changes, one, all } = await mount('above\n\nbelow', {
      uploadImage: (_file, { progress }) => new Promise((done, fail) => {
        if (++calls === 1) return fail(new Error('too large'));
        progress(0.5);
        finish = done;
      }),
    });
    await at('above\n');
    expect(paste(view.contentDOM)).toBe(true);
    await expect.poll(() => one('.cm-lp-upload-failed')?.textContent).toContain('too large');
    await userEvent.click(all('.cm-lp-upload button')[0]);
    await expect.poll(() => (one('.cm-lp-upload progress') as HTMLProgressElement)?.value).toBe(0.5);
    expect(changes).toEqual([]);
    view.dispatch({ changes: { from: 0, insert: 'x' } });
    finish('files/my view.png');
    await expect.poll(() => view.state.doc.toString()).toBe('xabove\n![my view](<files/my view.png>)\nbelow');
    expect(one('.cm-lp-upload')).toBeUndefined();
  });

  it('gives one up when it is removed, and takes none without a place to store it', async () => {
    let signal!: AbortSignal;
    const { view, one, el } = await mount('a', { uploadImage: (_file, context) => { signal = context.signal; return new Promise(() => {}); } });
    paste(view.contentDOM);
    await wait();
    await userEvent.click(one('.cm-lp-upload button'));
    expect(signal.aborted).toBe(true);
    expect(one('.cm-lp-upload')).toBeUndefined();
    el.uploadImage = undefined;
    await wait();
    paste(view.contentDOM);
    await wait();
    expect(one('.cm-lp-upload')).toBeUndefined();
  });
});

describe('changes from elsewhere', () => {
  const TEXT = 'one\ntwo\nthree\nfour';

  it('brings in the lines that were changed and leaves the cursor, the selection and the undo history', async () => {
    const { el, at, view, changes, all, line } = await mount(TEXT);
    await at('three');
    await userEvent.keyboard('!');
    const result = await el.merge('ONE more\ntwo\nthree\nfour', { by: 'Bot' });
    expect(result).toEqual({ changed: 1, conflicts: 0, value: 'ONE more\ntwo\nthree!\nfour' });
    expect(el.value).toBe(result.value);
    expect(changes).toEqual(['one\ntwo\nthree!\nfour']);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.notice')!.textContent).toContain('Bot: 1 lines changed');
    expect(all('.cm-lp-changed').map((l) => l.textContent)).toEqual(['ONE more']);
    await userEvent.keyboard('?');
    expect(line('three').textContent).toBe('three!?');
    await userEvent.keyboard(`{${MOD}>}zz{/${MOD}}`);
    expect(view.state.doc.toString()).toBe('ONE more\ntwo\nthree\nfour');
  });

  it('asks about lines both changed, and takes the answer as one edit', async () => {
    const { el, at, view, one, all } = await mount(TEXT);
    const resolved: string[] = [];
    el.addEventListener('conflict-resolve', (e) => resolved.push(`${e.detail.choice} ${e.detail.value.split('\n')[1]}`));
    await at('two');
    await userEvent.keyboard(' mine');
    const { conflicts, value } = await el.merge('one\ntwo theirs\nthree\nfour', { by: 'Bot' });
    expect(conflicts).toBe(1);
    expect(value).toBe('one\ntwo mine\nthree\nfour');
    expect(one('.cm-lp-panel').textContent).toContain('Bot changed these lines too');
    expect(all('.cm-lp-panel-side').map((s) => s.lastChild!.textContent)).toEqual(['two mine', 'two theirs']);
    await userEvent.click(all('.cm-lp-panel button')[1]);
    expect(el.value).toBe('one\ntwo theirs\nthree\nfour');
    expect(one('.cm-lp-panel')).toBeUndefined();
    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await wait();
    expect(el.value).toBe('one\ntwo mine\nthree\nfour');
    expect(one('.cm-lp-panel')).toBeTruthy();
    await userEvent.click(all('.cm-lp-panel button')[2]);
    expect(el.value).toBe('one\ntwo mine\ntwo theirs\nthree\nfour');
    expect(resolved).toEqual(['theirs two theirs', 'both two mine']);
    expect(view.hasFocus).toBe(true);
  });

  it('lets the page ask instead', async () => {
    const { el, at, one } = await mount(TEXT);
    await at('two');
    await userEvent.keyboard('!');
    let settle!: (choice: 'mine' | 'theirs' | 'both') => void;
    el.addEventListener('external-change', (e) => {
      e.preventDefault();
      expect(e.detail).toMatchObject({ from: 2, to: 2, mine: 'two!', theirs: 'TWO', by: 'Bot' });
      settle = e.detail.resolve;
    });
    await el.merge('one\nTWO\nthree\nfour', { by: 'Bot' });
    expect(one('.cm-lp-panel')).toBeUndefined();
    settle('theirs');
    expect(el.value).toBe('one\nTWO\nthree\nfour');
  });

  it('tells by the stored text what the person changed', async () => {
    const { el, at, one, status } = await mount(TEXT);
    await at('two');
    await userEvent.keyboard('!');
    await el.updateComplete;
    expect(status()).toContain('1 lines changed');
    el.savedValue = el.value;
    await el.updateComplete;
    expect(status()).not.toContain('changed');
    await el.merge('one\ntwo?\nthree\nfour');
    expect(el.value).toBe('one\ntwo?\nthree\nfour');
    expect(one('.cm-lp-panel')).toBeUndefined();
  });

  it('waits for a word that is being composed', async () => {
    const { el, at, view } = await mount(TEXT);
    await at('two');
    await compose(['ㅎ', '하', '한']);
    const merged = el.merge('ONE\ntwo\nthree\nfour');
    await wait(150);
    expect(view.state.doc.line(1).text).toBe('one');
    await commit('한');
    await merged;
    expect(el.value).toBe('ONE\ntwo한\nthree\nfour');
  });
});

describe('states', () => {
  it('marks what is not saved when the text is locked, and gives it to copy', async () => {
    const { el, at, view, all } = await mount('one\ntwo');
    await at('two');
    await userEvent.keyboard('{Enter}new');
    Object.assign(el, { readonly: true, readonlyReason: 'Archived' });
    await el.updateComplete;
    await wait();
    const notice = el.shadowRoot!.querySelector('.notice')!;
    expect(notice.textContent).toContain('Archived — 1 lines are not saved');
    expect(all('.cm-lp-unsaved').map((l) => l.textContent)).toEqual(['new']);
    let copied = '';
    const clipboard = navigator.clipboard.writeText;
    navigator.clipboard.writeText = async (text) => { copied = text; };
    await userEvent.click(notice.querySelector('button')!);
    navigator.clipboard.writeText = clipboard;
    expect(copied).toBe('new');
    view.contentDOM.focus();
    await userEvent.keyboard('x');
    expect(el.value).toBe('one\ntwo\nnew');
    el.savedValue = el.value;
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.notice')).toBeNull();
  });

  it('marks unsaved lines while storing fails', async () => {
    const { el, at, all } = await mount('one\ntwo');
    await at('one');
    await userEvent.keyboard('!');
    expect(all('.cm-lp-unsaved')).toEqual([]);
    el.saveFailed = true;
    await wait();
    expect(all('.cm-lp-unsaved')).toHaveLength(1);
    el.savedValue = el.value;
    el.saveFailed = false;
    await wait();
    expect(all('.cm-lp-unsaved')).toEqual([]);
  });

  it('is read only without a trace of editing', async () => {
    const { all, el, at } = await mount('- [ ] a\n\n**b**', { readonly: true, readonlyReason: 'No permission' });
    await at('b');
    expect(all('.cm-lp-source')).toEqual([]);
    expect((all('.cm-lp-checkbox')[0] as HTMLInputElement).disabled).toBe(true);
    expect(el.shadowRoot!.querySelectorAll('.bar button')).toHaveLength(2);
    expect(el.shadowRoot!.querySelector('.status')!.textContent).toContain('Read only — No permission');
  });

  it('tells when the text comes close to the limit and when it goes over, once each', async () => {
    const { el, at, one } = await mount('가'.repeat(29), { maxBytes: 100 });
    const told: unknown[] = [];
    el.addEventListener('size-limit', (e) => told.push(e.detail));
    await at('가'.repeat(29));
    await userEvent.keyboard('abcde');
    expect(told).toEqual([{ bytes: 90, limit: 100, over: false }]);
    await userEvent.keyboard('abcdefghijkl');
    expect(told).toEqual([{ bytes: 90, limit: 100, over: false }, { bytes: 101, limit: 100, over: true }]);
    await el.updateComplete;
    expect(one('.over').textContent).toContain('over the limit');
  });

  it('shows the loading and the failed state in place of the text', async () => {
    const { el, one } = await mount('a', { loading: true });
    expect(one('.waiting')).toBeTruthy();
    expect(getComputedStyle(one('.surface')).display).toBe('none');
    Object.assign(el, { loading: false, loadError: 'offline' });
    await el.updateComplete;
    let again = 0;
    el.addEventListener('retry', () => again++);
    await userEvent.click(one('.failed button'));
    expect(again).toBe(1);
    el.loadError = undefined;
    await el.updateComplete;
    expect(one('.surface').getBoundingClientRect().height).toBeGreaterThan(300);
  });

  it('lets the notice grow with its text in a narrow place', async () => {
    const { el, all } = await mount('one', {});
    el.style.width = '500px';
    await el.merge('two', { by: 'Someone with a rather long name from another department' });
    await el.updateComplete;
    const notice = all('.notice')[0], box = notice.getBoundingClientRect();
    for (const child of notice.children) {
      const inner = child.getBoundingClientRect();
      expect(inner.bottom).toBeLessThanOrEqual(box.bottom);
      expect(inner.right).toBeLessThanOrEqual(box.right);
    }
  });

  it('is a form control', async () => {
    document.body.innerHTML = '<form><u-markdown-editor name="body" value="start" required></u-markdown-editor></form>';
    const el = document.querySelector('u-markdown-editor')!, form = document.querySelector('form')!;
    await el.updateComplete;
    el.focus();
    await userEvent.keyboard('x');
    await el.updateComplete;
    expect(new FormData(form).get('body')).toBe('xstart');
    form.reset();
    await el.updateComplete;
    expect(el.value).toBe('start');
    expect(el.editorView!.state.doc.toString()).toBe('start');
    el.value = '';
    await el.updateComplete;
    expect(el.validate()).toBe(false);
  });

  it('names its text to assistive technology', async () => {
    const { el } = await mount('hello', { label: 'Minutes' });
    expect(await axFirst('textbox')).toMatchObject({ name: 'Minutes' });
    el.label = undefined;
    el.setAttribute('aria-label', 'Notes');
    await wait();
    expect(await axFirst('textbox')).toMatchObject({ name: 'Notes', props: { multiline: true } });
  });

  it('keeps the text, the cursor and the history when it is moved in the page', async () => {
    const { el, at } = await mount('one');
    await at('one');
    await userEvent.keyboard('!');
    const place = document.createElement('div');
    document.body.append(place);
    place.append(el);
    await wait();
    expect(el.editorView!.state.selection.main.head).toBe(4);
    el.undo();
    expect(el.value).toBe('one');
  });

  it('grows with its text when the page gives it no height, and scrolls inside when it does', async () => {
    const { el, view } = await mount(Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n'));
    expect(el.getBoundingClientRect().height).toBe(600);
    expect(view.scrollDOM.scrollHeight).toBeGreaterThan(view.scrollDOM.clientHeight + 500);
    el.style.height = '';
    await wait();
    expect(el.getBoundingClientRect().height).toBeGreaterThan(2000);
  });

  it('types into a text of 5,000 lines without a wait', async () => {
    const { at, view, all } = await mount(Array.from({ length: 5000 }, (_, i) => (i % 40 ? `- [ ] ${i} **b** \`c\` [[n]]` : `## ${i}`)).join('\n'));
    expect(all('.cm-line').length).toBeLessThan(200);
    await at('4321 **b**');
    const start = performance.now();
    for (let i = 0; i < 50; i++) view.dispatch({ changes: { from: view.state.selection.main.head, insert: 'x' }, selection: { anchor: view.state.selection.main.head + 1 } });
    expect((performance.now() - start) / 50).toBeLessThan(16);
  });

  it('puts the formatting row at the foot of a narrow screen', async () => {
    await page.viewport(400, 700);
    const { view, all } = await mount('one two');
    view.focus();
    view.dispatch({ selection: { anchor: 0, head: 3 } });
    await expect.poll(() => all('.cm-lp-format').length).toBe(1);
    await wait(100);
    const box = all('.cm-lp-format')[0].getBoundingClientRect();
    expect(Math.round(innerHeight - box.bottom)).toBe(8);
    await page.viewport(1000, 800);
  });
});
