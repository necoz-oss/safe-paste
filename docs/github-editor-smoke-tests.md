# Authenticated GitHub editor smoke tests

Use this matrix for [issue #51](https://github.com/necoz-oss/safe-paste/issues/51).
Each field or control below is a separate case. Paths are relative to
`https://github.com/:owner/:repo` unless they start with `/orgs/`.

## Prepare a run

1. From a clean checkout run `git rev-parse HEAD`, `npm ci` and `npm run check`.
   Record the full SHA. Load `dist/` as an unpacked extension in Chrome or Edge.
   Reload the extension and refresh the authenticated tab after rebuilding.
2. Record the browser version, OS and shortcut. Use native Ctrl+V on Windows or
   Linux. Record Command+V separately on macOS. Synthetic events cannot prove
   native paste behaviour.
3. Use only disposable test surfaces with permission to exercise the editor.
   Do not modify existing repository content, save drafts, submit forms, publish
   Releases or send test strings to search, autocomplete or preview endpoints.
   Check for autosave first. If typing could persist content or send the test
   string, skip that action and record UNAVAILABLE with the reason.
4. Locally construct a fabricated classic PAT from the literal prefix `ghp_`
   followed by 36 lowercase `a` characters. Surround it with `left ` and ` right`.
   Never use real, expired or revoked credentials. Keep clipboard history and
   sync off. Clear the test clipboard and discard unsaved input after each case.

## Procedure for each eligible field

Use a fresh paste for each action. Complete each action within the 60-second
session lifetime. Record each check separately.

1. **Paste and warning.** Type `before OLD after`, select only `OLD` and paste
   the prepared text. Verify a single native insertion, intact surrounding
   text, continued typing focus and a masked warning without the raw token.
2. **Redact.** Click Redact. Expect exactly
   `before left [REDACTED_GITHUB_PAT] right after`. Check the caret just
   before ` after`, the focused element and the absence of changes in adjacent
   editors. Record any focus change.
3. **Form state.** Blur and refocus. Where available, switch from Write to
   Preview only after confirming redaction, then return to Write. Verify both
   views retain the replacement and surrounding text. Check category, draft,
   tag and unrelated controls retain their initial state without submitting.
4. **Dismiss.** Repeat the paste, click Dismiss and compare the entire field
   with its post-paste value. The banner should disappear without any edit.
5. **Stale warning.** Paste again, append harmless text and click the old
   Redact if available. Expect no write and no loss of edits. For inline
   editors, also cancel and reopen. An old warning must never edit the new field.
6. **History.** After a fresh redaction, try native undo and redo. Record whether
   history resets, the token returns or selection changes. Clear restored input
   immediately. Do not preview or submit it. See [#29](https://github.com/necoz-oss/safe-paste/issues/29)
   for previously observed Chromium history resets.

## Live run matrix

All live results below refer to a new run. Historical observations are separate.
Expand grouped rows into one result per field and check.

| ID | Path | Editor or setup | Live result |
| --- | --- | --- | --- |
| D1 | `/discussions/new` | Select a standard category if required. Confirm the title input and Markdown body appear and category persists | NOT TESTED |
| D2 | `/discussions/new` | Title and body separately after selection | NOT TESTED |
| D3 | `/discussions/:number` | Top-level comment and nested reply, checking isolation | NOT TESTED |
| D4 | `/discussions/:number` | Inline body edit and inline comment edit, checking textarea references | NOT TESTED |
| R1 | `/releases/new` | Description, including Preview and Write. Leave creation unsaved | NOT TESTED |
| R2 | `/releases/edit/:tag` | Description on a disposable edit surface only. Record actual tag path shape | NOT TESTED |
| R3 | Observed draft path | Check draft indicator and description state before and after mode changes. Never create or save a draft for testing | NOT TESTED |
| G1 | `/issues/new`, `/issues/:number` | New and edit titles, bodies and issue comment | NOT TESTED |
| G2 | `/pull/:number` | Title edit, body edit and PR comment | NOT TESTED |
| G3 | `/compare/:base...:head` | PR creation title and description | NOT TESTED |
| O1 | `/orgs/:org/discussions/new` | Standard category, title and body | NOT TESTED |
| O2 | `/orgs/:org/discussions/:number` | Title edit, body edit, comment and nested reply | NOT TESTED |

### Negative controls

These targets are **unsupported**. Where safe, paste the same synthetic input
after confirming the extension works in an eligible control. Expect ordinary
native behaviour, no SafePaste warning and no extension edit. Never activate a
search result or change a label, tag or category using the test string.
For non-editable controls check that interacting with them raises no warning.

| ID | Path or context | Controls | Live result |
| --- | --- | --- | --- |
| N1 | Issue and PR pages | Global search, repository search and label filter | NOT TESTED |
| N2 | Release forms | Release title, tag input and tag search | NOT TESTED |
| N3 | Discussion creation and `/discussions/new/choose` | Category chooser, custom questions and poll options | NOT TESTED |
| N4 | Discussion thread | Repository title edit, unrelated textarea and mismatched inline ID | NOT TESTED |
| N5 | `/settings`, `/discussions`, `/releases`, `/releases/tag/:tag` | Unrelated routes, lists and published views | NOT TESTED |
| N6 | Any supported route | Rich-text or contenteditable variants outside the allowlist | NOT TESTED |

## Result log

Copy this row per observation. Use a sanitized path, omitting private names,
query values and fragments. Record only structural DOM evidence such as tag,
type, stable ID, name, class, nearest form and whether the inline ID matches.
Never include field values, raw HTML, screenshots of content or clipboard data.

| Date | Browser/version, OS, shortcut | Full build SHA | ID, sanitized path, editor type | Check | Evidence | Result | Expected vs observed, limitation or DOM evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| — | — | — | — | — | — | NOT TESTED | — |

- **PASS** means the specific expected behaviour was observed.
- **FAIL** means the result differed. Reproduce safely and track a focused
  follow-up with sanitized evidence before changing any selector.
- **UNAVAILABLE** means a prerequisite, safe surface or feature was missing.
  Record why. A missing warning on a supported field is a failure.
- **NOT TESTED** means no attempt was made.

Label evidence **live**, **fixture-only** or **historical**. Unsupported describes
scope. A successful exclusion is a negative PASS. Keep missing historical
metadata unknown and never count a fixture result as a live pass.

## Existing evidence

- [PR #49](https://github.com/necoz-oss/safe-paste/pull/49#issuecomment-7646793267)
  confirmed native paste warnings on the New Issue title and existing PR title only.
- [PR #50](https://github.com/necoz-oss/safe-paste/pull/50#issuecomment-7657495592)
  confirmed warnings and redaction for Organization Discussion title edits,
  body edits and top-level comments. This does not cover repository Discussions.
- [Adapter tests](../tests/adapter/discussion-release.test.ts) use reconstructed
  DOM and simulated insertion for repository Discussions and Release descriptions.
  GitHub state, browser history and native clipboard delivery require live checks.
