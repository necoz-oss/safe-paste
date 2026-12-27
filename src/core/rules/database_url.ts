import type { DetectorRule, TextRange } from '../types';

// Wrappers are recognized only when the closing delimiter is the last
// non-prose character and all same-kind delimiters inside it are balanced.
// Otherwise keep the candidate: truncating it could expose URL credentials.
function urlLength(text: string, start: number, candidate: string): number {
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const opening = text[start - 1];
  const closing = opening === undefined ? undefined : pairs[opening];
  const quoted = opening === '"' || opening === "'" || opening === '`';
  if (
    (quoted && text[start + candidate.length] === opening) ||
    (opening === '<' && text[start + candidate.length] === '>')
  )
    return candidate.length;
  if (closing) {
    let last = candidate.length;
    while (last > 0 && '.,;:!?'.includes(candidate.charAt(last - 1))) last--;
    if (candidate[last - 1] === closing) {
      let depth = 0;
      for (let i = 0; i < last - 1; i++) {
        if (candidate[i] === opening) depth++;
        else if (candidate[i] === closing && --depth < 0)
          return candidate.length;
      }
      if (depth === 0) return last - 1;
    }
    return candidate.length;
  }
  // A single final period without a query or fragment is treated as prose.
  // Other terminal punctuation is ambiguous and remains in the range.
  if (
    candidate.endsWith('.') &&
    !candidate.endsWith('..') &&
    !/[?#]/.test(candidate)
  ) {
    return candidate.length - 1;
  }
  return candidate.length;
}

export const databaseUrlRule: DetectorRule = {
  id: 'database_url',
  category: 'database_url',
  mask: 'db://••••@••••',
  replacementText: '[REDACTED_DATABASE_URL]',
  *detect(text: string): Iterable<TextRange> {
    // Consume the entire URL-shaped run, including path and query. Do not match
    // only a prefix of an overlong URL, which could leave credentials behind.
    const urls =
      /(?<![A-Za-z0-9_+.-])(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^\s"'`<>]+/gi;
    let match: RegExpExecArray | null;

    while (true) {
      match = urls.exec(text);
      if (match === null) break;

      const candidate = match[0];
      if (candidate.length > 4096) continue;
      const url = candidate.slice(0, urlLength(text, match.index, candidate));
      const authority =
        url.slice(url.indexOf('://') + 3).split(/[/?#]/, 1)[0] ?? '';
      const at = authority.indexOf('@');
      if (at <= 0 || at !== authority.lastIndexOf('@')) continue;
      const credentials = authority.slice(0, at);
      const colon = credentials.indexOf(':');
      const host = authority.slice(at + 1);
      if (
        colon <= 0 ||
        colon === credentials.length - 1 ||
        !host ||
        /%(?![0-9a-f]{2})/i.test(authority) ||
        !/[A-Za-z0-9]/.test(host)
      )
        continue;
      yield { start: match.index, end: match.index + url.length };
    }
  },
};
