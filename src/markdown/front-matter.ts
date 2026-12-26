import type { Text } from '@codemirror/state';

/** The number of lines of the `---` block a document opens with, fences included; 0 without one or when it is not closed. */
export function frontMatterLines(doc: Text): number {
  if (doc.lines < 2 || doc.line(1).text.trimEnd() !== '---') return 0;
  let n = 0;
  for (const line of doc.iterLines()) {
    n++;
    if (n > 1 && line.trimEnd() === '---') return n;
  }
  return 0;
}

/** The names of the top-level fields of a front matter block. */
export function frontMatterKeys(doc: Text): string[] {
  const keys: string[] = [];
  const lines = frontMatterLines(doc);
  for (let n = 2; n < lines; n++) {
    const key = /^([^\s#:-][^:]*):(?:\s|$)/.exec(doc.line(n).text)?.[1].trim();
    if (key) keys.push(key);
  }
  return keys;
}
