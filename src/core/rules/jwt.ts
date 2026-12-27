import type { DetectorRule, TextRange } from '../types';

// Decode unpadded Base64URL and UTF-8 without DOM/Node APIs. Decoded values
// are used only for validation and never returned or retained.
function decodeJson(segment: string): unknown {
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  if (segment.length % 4 === 1) return undefined;
  let bits = 0;
  let value = 0;
  let decoded = '';
  for (const char of segment) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) return undefined;
    value = (value << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      decoded += String.fromCharCode((value >> bits) & 255);
      value &= (1 << bits) - 1;
    }
  }
  if (value !== 0) return undefined;
  try {
    const utf8 = decodeURIComponent(
      Array.from(
        decoded,
        (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`,
      ).join(''),
    );
    return JSON.parse(utf8) as unknown;
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isJwt(candidate: string): boolean {
  const parts = candidate.split('.');
  if (parts.length !== 3) return false;
  const [header, payload, signature] = parts;
  if (
    !header ||
    !payload ||
    !signature ||
    !header.startsWith('eyJ') ||
    !payload.startsWith('eyJ') ||
    header.length > 512 ||
    payload.length > 8192 ||
    signature.length < 16 ||
    signature.length > 2048
  )
    return false;
  const decodedHeader = decodeJson(header);
  if (
    !isObject(decodedHeader) ||
    typeof decodedHeader.alg !== 'string' ||
    decodedHeader.alg.trim() === '' ||
    decodedHeader.alg.toLowerCase() === 'none'
  )
    return false;
  const remainder = signature.length % 4;
  const lastCharacter = signature.at(-1);
  if (!lastCharacter) return false;
  const last =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(
      lastCharacter,
    );
  const canonicalSignature =
    remainder !== 1 &&
    (remainder === 0 || (last & (remainder === 2 ? 15 : 3)) === 0);
  return canonicalSignature && isObject(decodeJson(payload));
}

export const jwtRule: DetectorRule = {
  id: 'jwt',
  category: 'jwt',
  mask: 'JWT ••••',
  replacementText: '[REDACTED_JWT]',
  *detect(text: string): Iterable<TextRange> {
    // Scan each complete token-shaped run once, rejecting oversized runs rather
    // than matching a prefix and leaving part of a credential unredacted.
    const runs = /[A-Za-z0-9_.-]+/g;
    let match: RegExpExecArray | null;
    while (true) {
      match = runs.exec(text);
      if (match === null) break;

      let end = match[0].length;
      while (end > 0 && match[0][end - 1] === '.') end--;
      if (end <= 512 + 8192 + 2048 + 2 && isJwt(match[0].slice(0, end))) {
        yield { start: match.index, end: match.index + end };
      }
    }
  },
};
