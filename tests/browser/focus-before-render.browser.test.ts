import { afterEach, describe, expect, it } from 'vitest';
import { UElement } from '@iyulab/components/base';
import '../../src/components/text-editor/UTextEditor';
import '../../src/components/markdown-editor/UMarkdownEditor';

/** `focus()` on an element added a line ago reaches the control inside it, as on a native element. */
/** The base class that finishes the pending render came after components 4.2.0. TODO: drop the condition once the range starts above it. */
const waits = !('renderForFocus' in UElement.prototype);
const now = () => new Promise((r) => setTimeout(r, 60));
afterEach(() => { document.body.replaceChildren(); });

describe.skipIf(waits)('focus() before the first render', () => {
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
