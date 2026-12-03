import type { DetectorRule, TextRange } from '../types';

export const databaseUrlRule: DetectorRule = {
  id: 'database_url',
  category: 'database_url',
  mask: 'db://••••@••••',
  replacementText: '[REDACTED_DATABASE_URL]',
  *detect(text: string): Iterable<TextRange> {
    // Consume the entire URL-shaped run, including path and query. Do not match
    // only a prefix of an overlong URL, which could leave credentials behind.
    const urls = /(?<![A-Za-z0-9_+.-])(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^\s"'`<>]+/gi;
    let match: RegExpExecArray | null;
    while ((match = urls.exec(text)) !== null) {
      const url = match[0];
      if (url.length > 4096) continue;
      const authority = url.slice(url.indexOf('://') + 3).split(/[/?#]/, 1)[0] ?? '';
      const at = authority.indexOf('@');
      if (at <= 0 || at !== authority.lastIndexOf('@')) continue;
      const credentials = authority.slice(0, at);
      const colon = credentials.indexOf(':');
      const host = authority.slice(at + 1);
      if (colon <= 0 || colon === credentials.length - 1 || !host ||
          /%(?![0-9a-f]{2})/i.test(authority) || !/[A-Za-z0-9]/.test(host)) continue;
      yield { start: match.index, end: match.index + url.length };
    }
  },
};
