import { afterEach, describe, expect, it } from 'vitest';
import '../../src/components/text-editor/UTextEditor';
import '../../src/components/markdown-editor/UMarkdownEditor';

/** `focus()` on an element added a line ago reaches the control inside it, as on a native element. */
const now = () => new Promise((r) => setTimeout(r, 60));
afterEach(() => { document.body.replaceChildren(); });

describe('focus() before the first render', () => {
  for (const name of ['u-text-editor', 'u-markdown-editor']) {
    it(name, async () => {
      const el = document.createElement(name);
      document.body.append(el);
      el.focus();
      await now();
      expect(document.activeElement).toBe(el);
    });
  }
});
