/** Lines `fromA…toA` of the first text stand where lines `fromB…toB` stand in the second (0-based, the end excluded). */
export interface LineChange { fromA: number; toA: number; fromB: number; toB: number }

/** More differing lines than this are one change: finding the least one would take longer than a person waits. */
const MOST_EDITS = 1500;

/** The changed stretches between two texts given as lines (Myers' algorithm between their common start and end). */
export function diffLines(a: readonly string[], b: readonly string[]): LineChange[] {
  let start = 0, endA = a.length, endB = b.length;
  while (start < endA && start < endB && a[start] === b[start]) start++;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  if (start === endA && start === endB) return [];
  const whole = [{ fromA: start, toA: endA, fromB: start, toB: endB }];
  const n = endA - start, m = endB - start;
  if (!n || !m) return whole;

  // reach[k]: how far into `a` an edit script gets on diagonal k. The trace lets the way back be read off.
  const offset = MOST_EDITS + 1;
  const reach = new Int32Array(2 * offset + 1);
  const trace: Int32Array[] = [];
  for (let d = 0; d <= Math.min(n + m, MOST_EDITS); d++) {
    trace.push(reach.slice(offset - d - 1, offset + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && reach[offset + k - 1] < reach[offset + k + 1]) ? reach[offset + k + 1] : reach[offset + k - 1] + 1;
      while (x < n && x - k < m && a[start + x] === b[start + x - k]) x++;
      reach[offset + k] = x;
      if (x >= n && x - k >= m) return walkBack(trace, n, m).map((c) => ({ fromA: c.fromA + start, toA: c.toA + start, fromB: c.fromB + start, toB: c.toB + start }));
    }
  }
  return whole;
}

function walkBack(trace: Int32Array[], n: number, m: number): LineChange[] {
  const out: LineChange[] = [];
  let x = n, y = m;
  for (let d = trace.length - 1; d > 0; d--) {
    const reach = trace[d], mid = d + 1, k = x - y;
    const down = k === -d || (k !== d && reach[mid + k - 1] < reach[mid + k + 1]);
    const fromX = down ? reach[mid + k + 1] : reach[mid + k - 1];
    const fromY = fromX - (down ? k + 1 : k - 1);
    const toX = down ? fromX : fromX + 1, toY = down ? fromY + 1 : fromY;
    const last = out[0];
    if (last && last.fromA === toX && last.fromB === toY) { last.fromA = fromX; last.fromB = fromY; }
    else out.unshift({ fromA: fromX, toA: toX, fromB: fromY, toB: toY });
    x = fromX;
    y = fromY;
  }
  return out;
}

/** One stretch both sides changed, each in its own way. `from…to` are lines of `mine`. */
export interface LineConflict { from: number; to: number; theirs: string[] }

export interface LineMerge {
  /** What only the other side changed, as replacements of lines of `mine`. */
  changes: { from: number; to: number; lines: string[] }[];
  conflicts: LineConflict[];
}

/** Brings the changes between `base` and `theirs` into `mine`. A change both sides made alike is no change. */
export function mergeLines(base: readonly string[], mine: readonly string[], theirs: readonly string[]): LineMerge {
  const ours = diffLines(base, mine), others = diffLines(base, theirs);
  const out: LineMerge = { changes: [], conflicts: [] };
  let i = 0, j = 0, shift = 0; // shift: line of `mine` minus line of `base`, before ours[i]
  // An insertion at the edge of a replacement stands beside it; two insertions at one place do not.
  const touches = (a: LineChange, b: LineChange) =>
    (a.fromA < b.toA && b.fromA < a.toA) || (a.fromA === a.toA && b.fromA === b.toA && a.fromA === b.fromA);
  while (j < others.length) {
    const theirChange = others[j];
    if (i < ours.length && !touches(ours[i], theirChange) && ours[i].toA <= theirChange.fromA) {
      shift = ours[i].toB - ours[i].toA;
      i++;
      continue;
    }
    if (i >= ours.length || !touches(ours[i], theirChange)) {
      out.changes.push({ from: theirChange.fromA + shift, to: theirChange.toA + shift, lines: theirs.slice(theirChange.fromB, theirChange.toB) });
      j++;
      continue;
    }
    // Everything that overlaps, on either side, is one stretch.
    const from = Math.min(ours[i].fromA, theirChange.fromA);
    let to = Math.max(ours[i].toA, theirChange.toA);
    const firstOurs = ours[i], firstTheirs = theirChange;
    let lastOurs = ours[i++], lastTheirs = others[j++];
    for (;;) {
      if (i < ours.length && ours[i].fromA < to) { lastOurs = ours[i++]; to = Math.max(to, lastOurs.toA); }
      else if (j < others.length && others[j].fromA < to) { lastTheirs = others[j++]; to = Math.max(to, lastTheirs.toA); }
      else break;
    }
    const mineFrom = firstOurs.fromB - (firstOurs.fromA - from), mineTo = lastOurs.toB + (to - lastOurs.toA);
    const theirsFrom = firstTheirs.fromB - (firstTheirs.fromA - from), theirsTo = lastTheirs.toB + (to - lastTheirs.toA);
    const mineLines = mine.slice(mineFrom, mineTo), theirLines = theirs.slice(theirsFrom, theirsTo);
    if (mineLines.join('\n') !== theirLines.join('\n')) out.conflicts.push({ from: mineFrom, to: mineTo, theirs: theirLines });
    shift = lastOurs.toB - lastOurs.toA;
  }
  return out;
}
