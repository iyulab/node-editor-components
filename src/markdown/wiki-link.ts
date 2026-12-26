/** The parts of a `[[…]]` link. */
export interface WikiLinkParts {
  /** The note's name or path; empty for a heading of the same document (`[[#heading]]`). */
  target: string;
  /** What follows `#`. */
  heading?: string;
  /** What follows `|`. */
  alias?: string;
  /** `![[…]]`. */
  embed: boolean;
}

/** Reads the source of one link, brackets included. The alias is split off before the heading: `[[a#b|c]]`. */
export function parseWikiLink(source: string): WikiLinkParts {
  const embed = source.startsWith('!');
  const inner = source.slice(embed ? 3 : 2, -2);
  const [link, alias] = splitAt(inner, '|');
  const [target, heading] = splitAt(link, '#');
  return { target: target.trim(), heading: heading?.trim() || undefined, alias: alias?.trim() || undefined, embed };
}

function splitAt(text: string, mark: string): [string, string | undefined] {
  const at = text.indexOf(mark);
  return at < 0 ? [text, undefined] : [text.slice(0, at), text.slice(at + 1)];
}

/** The text a link shows: its alias, else the target, else `#heading`. */
export function wikiLinkLabel(link: WikiLinkParts): string {
  return link.alias ?? (link.target || (link.heading ? `#${link.heading}` : ''));
}

/**
 * Where the line a `[[note#heading]]` link points to starts, or `null`. A heading matches by its text, in any case; `^id`
 * matches the line that ends in that block mark.
 */
export function findHeading(text: string, heading: string): number | null {
  const want = heading.trim().toLowerCase();
  if (!want) return null;
  let offset = 0;
  for (const line of text.split('\n')) {
    const found = want.startsWith('^')
      ? (line.trimEnd().toLowerCase().split(/\s/).at(-1) === want)
      : /^ {0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/.exec(line)?.[1].toLowerCase() === want;
    if (found) return offset;
    offset += line.length + 1;
  }
  return null;
}
