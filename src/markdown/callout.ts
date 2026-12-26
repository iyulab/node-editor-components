/** The five looks a callout has. */
export type CalloutKind = 'note' | 'tip' | 'warning' | 'danger' | 'quote';

const KINDS: Record<CalloutKind, string> = {
  note: 'note info abstract summary tldr todo example',
  tip: 'tip hint important',
  warning: 'warning caution attention question help faq',
  danger: 'danger error failure fail missing bug',
  quote: 'quote cite',
};
const KIND_OF = new Map(Object.entries(KINDS).flatMap(([kind, names]) => names.split(' ').map((name) => [name, kind as CalloutKind])));

export interface CalloutHeader {
  kind: CalloutKind;
  /** The word as written (`[!Note]` → `Note`). */
  type: string;
  /** The title written after the marker, if any. */
  title?: string;
  /** Length of `[!type]` with its fold sign. */
  markerLength: number;
}

/** Reads a quote's first line without its `> `: `[!type]`, an optional `-` or `+`, and a title. An unknown type looks like a note. */
export function parseCallout(text: string): CalloutHeader | null {
  const match = /^(\[!([A-Za-z]+)\][-+]?)(?:[ \t]+(.*))?$/.exec(text);
  if (!match) return null;
  return {
    kind: KIND_OF.get(match[2].toLowerCase()) ?? 'note',
    type: match[2],
    title: match[3]?.trim() || undefined,
    markerLength: match[1].length,
  };
}
