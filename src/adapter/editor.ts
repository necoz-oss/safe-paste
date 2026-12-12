export const SUPPORTED_GITHUB_EDITOR_SELECTORS = [
  'textarea#issue_body',
  'textarea[name="issue[body]"]',
  'textarea#new_comment_field',
  'textarea[name="comment[body]"]',
  'textarea.js-comment-field',
] as const;

export const SUPPORTED_GITHUB_TITLE_SELECTORS = [
  'input[name="issue[title]"]',
  'input[name="pull_request[title]"]',
  'input#issue_title',
  'input#pull_request_title',
] as const;

const NEW_ISSUE_TITLE_SELECTOR = 'input[type="text"][aria-label="Add a title"][data-component="input"]';
// Match the CSS module and local class names across build-specific hash changes.
const NEW_ISSUE_TITLE_CONTAINER_SELECTOR = 'div[class*="CreateIssueFormTitle"][class*="TitleInputContainer"]';
const NEW_ISSUE_PATH = /^\/[^/]+\/[^/]+\/issues\/new\/?$/;
const PULL_REQUEST_DETAIL_PATH = /^\/[^/]+\/[^/]+\/pull\/[0-9]+\/?$/;
const ISSUE_OR_PULL_REQUEST_PATH = /^\/[^/]+\/[^/]+\/(?:issues|pull)(?:\/|\?|#|$)/i;
const NEW_DISCUSSION_PATH = /^\/[^/]+\/[^/]+\/discussions\/new\/?$/;
const DISCUSSION_THREAD_PATH = /^\/[^/]+\/[^/]+\/discussions\/[0-9]+\/?$/;
const RELEASE_EDITOR_PATH = /^\/[^/]+\/[^/]+\/releases\/(?:new|edit\/[^/?#]+)\/?$/;
const PULL_REQUEST_TITLE_SELECTOR = [
  'header[data-component="SplitPageLayout.Header"] form[data-component="Stack"]',
  'div[data-component="StackItem"]',
  'div[data-component="FormControl"]',
  'span[data-component="TextInput"]',
  'input[type="text"][data-component="input"]:not([name], [aria-label])',
].join(' > ');

export type GitHubEditor = HTMLTextAreaElement | HTMLInputElement;

export const MODERN_GITHUB_EDITOR_CONTAINER_SELECTORS = [
  '[class*="CommentBox"]',
  '[data-component="CommentBox"]',
  '.timeline-comment',
  '.js-comment-form',
] as const;

type GitHubPage = 'issue-or-pull-request' | 'new-discussion' | 'discussion-thread' | 'release-editor';

export function getSupportedGitHubPage(
  pathname = globalThis.window?.location?.pathname ?? ''
): GitHubPage | null {
  if (ISSUE_OR_PULL_REQUEST_PATH.test(pathname)) return 'issue-or-pull-request';
  // Organization Discussions share the first two segments with repository routes.
  if (pathname.startsWith('/orgs/')) return null;
  if (NEW_DISCUSSION_PATH.test(pathname)) return 'new-discussion';
  if (DISCUSSION_THREAD_PATH.test(pathname)) return 'discussion-thread';
  if (RELEASE_EDITOR_PATH.test(pathname)) return 'release-editor';
  return null;
}

function isDiscussionThreadEditor(el: Partial<HTMLElement>): boolean {
  if (el.tagName !== 'TEXTAREA') return false;
  if (el.matches?.(
    'form:is(.js-new-comment-form, .js-discussion-comment-form) textarea.js-comment-field'
  )) {
    return true;
  }

  // The inline edit template receives its textarea ID from the edit container.
  const editContainer = el.closest?.('.js-edit-comment-form-container[data-textarea-id]');
  return Boolean(el.id && el.id === editContainer?.getAttribute('data-textarea-id'));
}

function isIssueOrPullRequestEditor(el: Partial<HTMLInputElement>, pathname: string): boolean {
  if (el.tagName === 'INPUT') {
    if (el.type !== 'text') return false;
    if (typeof el.matches === 'function') {
      return (
        SUPPORTED_GITHUB_TITLE_SELECTORS.some((selector) => el.matches!(selector)) ||
        (NEW_ISSUE_PATH.test(pathname) &&
          el.matches(NEW_ISSUE_TITLE_SELECTOR) &&
          Boolean(el.closest?.(NEW_ISSUE_TITLE_CONTAINER_SELECTOR))) ||
        (PULL_REQUEST_DETAIL_PATH.test(pathname) && el.matches(PULL_REQUEST_TITLE_SELECTOR))
      );
    }
    return el.id === 'issue_title' || el.id === 'pull_request_title' ||
      el.name === 'issue[title]' || el.name === 'pull_request[title]';
  }

  if (el.tagName !== 'TEXTAREA') return false;

  // 1. Check classic GitHub issue/comment textarea selectors
  if (typeof el.matches === 'function') {
    for (const selector of SUPPORTED_GITHUB_EDITOR_SELECTORS) {
      if (el.matches(selector)) {
        return true;
      }
    }
  } else {
    const id = el.id ?? '';
    const name = el.name ?? '';
    const className = el.className ?? '';

    if (
      id === 'issue_body' ||
      name === 'issue[body]' ||
      id === 'new_comment_field' ||
      name === 'comment[body]' ||
      className.split(/\s+/).includes('js-comment-field')
    ) {
      return true;
    }
  }

  // 2. Check modern React/Primer CommentBox containers
  if (typeof el.closest === 'function') {
    for (const containerSelector of MODERN_GITHUB_EDITOR_CONTAINER_SELECTORS) {
      if (el.closest(containerSelector)) {
        return true;
      }
    }
  }

  return false;
}

/** Checks the pasted-into field against the allowlist for its GitHub page. */
export function isSupportedGitHubEditor(
  target: unknown,
  pathname = globalThis.window?.location?.pathname ?? ''
): target is GitHubEditor {
  if (!target || typeof target !== 'object') return false;
  const el = target as Partial<HTMLInputElement>;

  switch (getSupportedGitHubPage(pathname)) {
    case 'issue-or-pull-request':
      return isIssueOrPullRequestEditor(el, pathname);
    case 'new-discussion':
      return el.matches?.(
        'form :is(input[type="text"]#js-discussion-title, textarea#js-discussion-body)'
      ) === true;
    case 'discussion-thread':
      return isDiscussionThreadEditor(el);
    case 'release-editor':
      return el.matches?.('form.js-release-form textarea#release_body') === true;
    default:
      return false;
  }
}

/**
 * Extracts plaintext from a paste ClipboardEvent safely without modifying or blocking it.
 */
export function extractPastedPlaintext(event: ClipboardEvent): string | null {
  const data = event.clipboardData?.getData('text/plain');
  if (!data || data.length === 0) {
    return null;
  }
  return data;
}

/**
 * Validates that an event was initiated directly by user interaction (not synthetic dispatch).
 */
export function isTrustedEvent(event: Event): boolean {
  return event.isTrusted === true;
}
