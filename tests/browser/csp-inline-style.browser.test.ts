import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import '../../src/components/text-editor/UTextEditor.js';

/**
 * A page whose policy refuses inline style attributes (`style-src 'self'`) still gets the text editor at the height it was given: moving values are
 * set as the `style` property (`.style=${…}` in a template), since a `style=` attribute is refused. The policy is added by a
 * `<meta>` for attributes only, because the test runner itself adds `<style>` elements.
 */
const violations: string[] = [];
const settle = () => new Promise((r) => setTimeout(r, 150));

beforeAll(() => {
  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = "style-src-attr 'none'";
  document.head.append(meta);
  document.addEventListener('securitypolicyviolation', (e) => violations.push(`${e.effectiveDirective} ${e.sample}`));
});
afterEach(() => { document.body.replaceChildren(); violations.length = 0; });

describe('u-text-editor writes no inline style attribute', () => {
  it('⚪the policy is on: a style attribute is refused and reported', async () => {
    document.body.innerHTML = '<p style="color: red">x</p>';
    await settle();
    expect(violations.length).toBe(1);
  });

  it('🔴the box has the given height', async () => {
    document.body.innerHTML = '<u-text-editor height="260"></u-text-editor>';
    await settle();
    await settle();
    expect(violations).toEqual([]);
    expect(document.querySelector('u-text-editor')!.shadowRoot!.querySelector('.editor')!.getBoundingClientRect().height).toBe(260);
  });
});
