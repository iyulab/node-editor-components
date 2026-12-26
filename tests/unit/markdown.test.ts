import { describe, expect, it } from 'vitest';
import { ensureSyntaxTree } from '@codemirror/language';
import { EditorState, Text } from '@codemirror/state';
import { diffLines, mergeLines } from '../../src/markdown/diff.js';
import { frontMatterKeys, frontMatterLines } from '../../src/markdown/front-matter.js';
import { keepLineEndings, textOf } from '../../src/markdown/line-ending.js';
import { parseCallout } from '../../src/markdown/callout.js';
import { markdownSupport } from '../../src/markdown/syntax.js';
import { parseTable } from '../../src/markdown/table.js';
import { findHeading, parseWikiLink } from '../../src/markdown/wiki-link.js';

/** A small repeatable random source, so a failure can be run again. */
function random(seed: number) {
  return (below: number) => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return Math.floor((seed / 0x7fffffff) * below) % below;
  };
}
const apply = (a: string[], b: string[]) => {
  const out: string[] = [];
  let at = 0;
  for (const c of diffLines(a, b)) {
    out.push(...a.slice(at, c.fromA), ...b.slice(c.fromB, c.toB));
    at = c.toA;
  }
  return [...out, ...a.slice(at)];
};

describe('diffLines', () => {
  it('turns the first text into the second', () => {
    const pick = random(7);
    for (let round = 0; round < 500; round++) {
      const lines = () => Array.from({ length: pick(9) }, () => 'abc'[pick(3)]);
      const a = lines(), b = lines();
      expect(apply(a, b), `${a} → ${b}`).toEqual(b);
    }
  });
  it('names only the lines that differ', () => {
    expect(diffLines(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'd', 'e'])).toEqual([
      { fromA: 1, toA: 2, fromB: 1, toB: 2 }, { fromA: 4, toA: 4, fromB: 4, toB: 5 },
    ]);
    expect(diffLines(['a'], ['a'])).toEqual([]);
  });
  it('stays quick when everything differs', () => {
    const start = performance.now();
    diffLines(Array.from({ length: 20000 }, (_, i) => `a${i}`), Array.from({ length: 20000 }, (_, i) => `b${i}`));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('mergeLines', () => {
  const merge = (base: string, mine: string, theirs: string) => {
    const own = mine.split(''), result = mergeLines(base.split(''), own, theirs.split(''));
    const out: string[] = [];
    let at = 0;
    for (const c of result.changes) {
      out.push(...own.slice(at, c.from), ...c.lines);
      at = c.to;
    }
    return { text: [...out, ...own.slice(at)].join(''), conflicts: result.conflicts.map((c) => [own.slice(c.from, c.to).join(''), c.theirs.join('')]) };
  };
  it('brings in what only the other side changed', () => {
    expect(merge('abcd', 'Abcd', 'abcD')).toEqual({ text: 'AbcD', conflicts: [] });
    expect(merge('abcd', 'xabcd', 'abd')).toEqual({ text: 'xabd', conflicts: [] });
  });
  it('keeps the own lines where both changed them, and says what the other side has', () => {
    expect(merge('abcd', 'aXcd', 'aYcd')).toEqual({ text: 'aXcd', conflicts: [['X', 'Y']] });
    expect(merge('abcd', 'aXd', 'abYd')).toEqual({ text: 'aXd', conflicts: [['X', 'bY']] });
    expect(merge('ab', 'aXb', 'aYb')).toEqual({ text: 'aXb', conflicts: [['X', 'Y']] });
    expect(merge('abc', 'ac', 'aBc')).toEqual({ text: 'ac', conflicts: [['', 'B']] });
  });
  it('sees no conflict in a change both made alike', () => {
    expect(merge('abcd', 'aXcd', 'aXcD')).toEqual({ text: 'aXcD', conflicts: [] });
  });
  it('is the other text when nothing was changed here, and the own one when nothing was changed there', () => {
    const pick = random(3), word = () => Array.from({ length: pick(8) }, () => 'abc'[pick(3)]).join('');
    for (let round = 0; round < 500; round++) {
      const base = word(), other = word();
      expect(merge(base, base, other)).toEqual({ text: other, conflicts: [] });
      expect(merge(base, other, base)).toEqual({ text: other, conflicts: [] });
      expect(merge(base, other, other)).toEqual({ text: other, conflicts: [] });
    }
  });
});

describe('line endings', () => {
  const state = (text: string) => EditorState.create({ doc: Text.of(text.split(/\r\n?|\n/)), extensions: keepLineEndings(text) });
  it.each(['a\r\nb\r\n', 'a\nb\n', 'a\rb', 'a\r\nb\nc\r\n', '', '\n\r\n\r'])('gives %j back letter for letter', (text) => {
    expect(textOf(state(text))).toBe(text);
  });
  it('keeps the breaks of untouched lines and gives a new line the usual one', () => {
    const before = state('a\r\nb\nc\r\nd\r\n');
    const { state: after } = before.update({ changes: { from: 1, insert: before.toText('!\nnew') } });
    expect(textOf(after)).toBe('a!\r\nnew\r\nb\nc\r\nd\r\n');
  });
});

describe('grammar', () => {
  const names = (doc: string) => {
    const state = EditorState.create({ doc, extensions: markdownSupport() });
    const found: string[] = [];
    ensureSyntaxTree(state, doc.length, 1000)!.iterate({ enter: (n) => { if (/Highlight$|WikiLink|Math$|Footnote/.test(n.name)) found.push(`${n.name} ${doc.slice(n.from, n.to)}`); } });
    return found;
  };
  it('knows wiki links, highlights, footnotes and formulas', () => {
    expect(names('see [[a#b|c]] ==hot== x[^1] $e=mc^2$')).toEqual(['WikiLink [[a#b|c]]', 'Highlight ==hot==', 'FootnoteReference [^1]', 'InlineMath $e=mc^2$']);
    expect(names('$$\nx\n$$')).toEqual(['BlockMath $$\nx\n$$']);
  });
  it('leaves prices, comparisons and code alone', () => {
    expect(names('it costs $5 and $6')).toEqual([]);
    expect(names('a == b, c == d')).toEqual([]);
    expect(names('`[[a]] $x$`')).toEqual([]);
    expect(names('[[]]')).toEqual([]);
  });
});

describe('parts of a text', () => {
  it('reads a callout head', () => {
    expect(parseCallout('[!Warning]- Mind the gap')).toMatchObject({ kind: 'warning', type: 'Warning', title: 'Mind the gap', markerLength: 11 });
    expect(parseCallout('[!anything]')).toMatchObject({ kind: 'note', title: undefined });
    expect(parseCallout('[link](a)')).toBeNull();
  });
  it('reads a wiki link', () => {
    expect(parseWikiLink('[[note#part|shown]]')).toMatchObject({ target: 'note', heading: 'part', alias: 'shown' });
  });
  it('finds a heading and a marked line', () => {
    const text = '# One\ntext ^mark\n## Two ##\n';
    expect(findHeading(text, 'two')).toBe(text.indexOf('## Two'));
    expect(findHeading(text, '^mark')).toBe(text.indexOf('text'));
    expect(findHeading(text, 'three')).toBeNull();
  });
  it('reads a table with escaped bars and where its cells start', () => {
    const source = '| a \\| b | n |\n|---|--:|\n| x | 1 |';
    const table = parseTable(source)!;
    expect(table.header.map((c) => c.text)).toEqual(['a | b', 'n']);
    expect(table.align).toEqual([undefined, 'end']);
    expect(source.slice(table.rows[0][1].from)[0]).toBe('1');
  });
  it('reads front matter only at the start and only when it is closed', () => {
    const text = (s: string) => Text.of(s.split('\n'));
    expect(frontMatterLines(text('---\na: 1\nb:\n  c: 2\n---\nx'))).toBe(5);
    expect(frontMatterKeys(text('---\na: 1\nb:\n  c: 2\n---\nx'))).toEqual(['a', 'b']);
    expect(frontMatterLines(text('---\na: 1'))).toBe(0);
    expect(frontMatterLines(text('x\n---\na: 1\n---'))).toBe(0);
  });
});
