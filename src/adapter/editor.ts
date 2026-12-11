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
const PULL_REQUEST_TITLE_SELECTOR = [
  'header[data-component="SplitPageLayout.Header"]',
  'div',
  'div',
  'form[data-component="Stack"]',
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

/**
 * Checks whether a URL pathname matches a GitHub issue or pull request page.
 * Path pattern: /<owner>/<repo>/(issues|pull)(/.*)?
 */
export function isGitHubIssuePage(pathname?: string): boolean {
  const path =
    pathname ??
    (typeof window !== 'undefined' && window.location ? window.location.pathname : '');

  return /^\/[^/]+\/[^/]+\/(?:issues|pull)(?:\/|\?|#|$)/i.test(path);
}

/**
 * Validates if a target element is a supported GitHub editor
 * restricted to issue and pull request pages.
 */
export function isSupportedGitHubEditor(
  target: unknown,
  pathname = globalThis.window?.location?.pathname ?? ''
): target is GitHubEditor {
  if (!target || typeof target !== 'object') {
    return false;
  }

  const el = target as Partial<HTMLInputElement>;
  if (!isGitHubIssuePage(pathname)) {
    return false;
  }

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
