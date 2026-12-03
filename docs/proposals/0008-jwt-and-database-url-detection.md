# JWT and database URL detection

Related: issue #30. Both rules report **potential** credentials; neither can determine whether a value is private, active, or real. Examples and public tokens may trigger warnings. Detection and redaction remain local and never verify credentials.

## JWT

Detect compact, unpadded three-segment Base64URL tokens whose header and payload are JSON objects starting with `{"`, whose header has a nonempty string `alg` other than `none`, and whose signature is 16–2048 characters. Header and payload are limited to 512 and 8192 encoded characters. Use a fixed `JWT ••••` mask and `[REDACTED_JWT]` replacement for the entire token. This intentionally misses encrypted JWTs, unsigned tokens, padded or unusually large tokens, JSON beginning with whitespace, and tokens with short signatures. It does not validate the signature, claims, expiry, or secrecy. Public, expired, fabricated and example tokens may match.

## Database URL

Detect `postgres`, `postgresql`, `mysql`, `mongodb`, `mongodb+srv`, `redis`, and `rediss` URLs with a nonempty explicit `user:password@host` authority, including percent-encoded credentials and MongoDB host lists. Use a fixed `db://••••@••••` mask and `[REDACTED_DATABASE_URL]` replacement for the entire URL, including its path and query, because they may also contain credentials. URLs longer than 4096 characters, username-only authorities, empty credentials, raw `@` in credentials, and credentials only in query parameters are excluded. URL parsing is deliberately conservative; malformed or unsupported forms may be missed. Example URLs with placeholder credentials may match. When a URL is followed immediately by punctuation that is legal in a URL, the punctuation may be included in the replacement.

Both rules return UTF-16 ranges only, use fixed source-independent metadata, respect the shared input and finding budgets, and use existing deterministic overlap resolution. Synthetic fixtures cover matching, rejection, boundaries, and redaction. No network, external verification, or persistent storage is added.
