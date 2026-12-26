/** A cell of a table's source: its text without the padding, and where that starts in the table. */
export interface TableCell { text: string; from: number }
export interface MarkdownTable {
  header: TableCell[];
  align: ('start' | 'center' | 'end' | undefined)[];
  rows: TableCell[][];
}

/** Splits a row at the bars that are not escaped; the bars at its ends are optional. */
function cells(line: string, offset: number): TableCell[] {
  const out: TableCell[] = [];
  let from = 0;
  const push = (to: number) => {
    const raw = line.slice(from, to);
    out.push({ text: raw.trim().replaceAll('\\|', '|'), from: offset + from + (raw.length - raw.trimStart().length) });
    from = to + 1;
  };
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\\') i++;
    else if (line[i] === '|') push(i);
  }
  push(line.length);
  if (out.length > 1 && !out[0].text && line.trimStart().startsWith('|')) out.shift();
  if (out.length > 1 && !out.at(-1)!.text) out.pop();
  return out;
}

/** Reads a table's lines; `null` when they are not one (its first rows do not match). */
export function parseTable(source: string): MarkdownTable | null {
  const lines = source.split('\n');
  if (lines.length < 2) return null;
  const header = cells(lines[0], 0);
  const rule = cells(lines[1], 0);
  if (rule.length !== header.length || !rule.every((c) => /^:?-+:?$/.test(c.text))) return null;
  const rows: TableCell[][] = [];
  let offset = lines[0].length + lines[1].length + 2;
  for (const line of lines.slice(2)) {
    const row = cells(line, offset).slice(0, header.length);
    while (row.length < header.length) row.push({ text: '', from: offset + line.length });
    rows.push(row);
    offset += line.length + 1;
  }
  return {
    header,
    align: rule.map(({ text }) => (text.endsWith(':') ? (text.startsWith(':') ? 'center' : 'end') : text.startsWith(':') ? 'start' : undefined)),
    rows,
  };
}
