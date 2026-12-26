import { type Extension, RangeSet, RangeSetBuilder, RangeValue, StateField, type EditorState } from '@codemirror/state';

const BREAK = /\r\n?|\n/g;

class Ending extends RangeValue {
  constructor(readonly text: string) { super(); }
  override eq(other: Ending) { return other.text === this.text; }
}

/** What a text's line breaks are: the usual one, and the breaks that differ from it. */
interface Endings { usual: string; others: RangeSet<Ending> }

function readEndings(text: string): Endings {
  const breaks = [...text.matchAll(BREAK)].map((m) => m[0]);
  const count = (ending: string) => breaks.filter((b) => b === ending).length;
  const usual = ['\n', '\r\n', '\r'].reduce((best, ending) => (count(ending) > count(best) ? ending : best));
  const others = new RangeSetBuilder<Ending>();
  let shrunk = 0;
  for (const m of text.matchAll(BREAK)) {
    const at = m.index - shrunk;
    if (m[0] !== usual) others.add(at, at + 1, new Ending(m[0]));
    shrunk += m[0].length - 1;
  }
  return { usual, others: others.finish() };
}

const endings = StateField.define<Endings>({
  create: () => ({ usual: '\n', others: RangeSet.empty }),
  update: (value, tr) => (tr.docChanged && value.others.size ? { ...value, others: value.others.map(tr.changes) } : value),
});

/**
 * Remembers the line breaks of `text`. CodeMirror counts every break as one character and joins lines with `\n`; with this,
 * {@link textOf} gives each untouched line back with the break it came with, and new lines get the text's usual one.
 */
export function keepLineEndings(text: string): Extension {
  return endings.init(() => readEndings(text));
}

/** The document as a string, with the line breaks {@link keepLineEndings} remembers. */
export function textOf(state: EditorState): string {
  const kept = state.field(endings, false);
  const text = state.doc.toString();
  if (!kept || (kept.usual === '\n' && !kept.others.size)) return text;
  if (!kept.others.size) return text.replaceAll('\n', kept.usual);
  let out = '', at = 0;
  for (const cursor = kept.others.iter(); cursor.value; cursor.next()) {
    out += text.slice(at, cursor.from).replaceAll('\n', kept.usual) + cursor.value.text;
    at = cursor.to;
  }
  return out + text.slice(at).replaceAll('\n', kept.usual);
}

/** The line break new lines of this document get. */
export function lineEndingOf(state: EditorState): string {
  return state.field(endings, false)?.usual ?? '\n';
}
