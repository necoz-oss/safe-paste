import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PasteSessionCoordinator } from '../../src/adapter/coordinator';
import { getSupportedGitHubPage, isSupportedGitHubEditor } from '../../src/adapter/editor';

const fixtures = {
  newDiscussion: 'discussion-new.html',
  discussionThread: 'discussion-thread.html',
  releaseEditor: 'release-editor.html',
};

function loadFixture(fixture: keyof typeof fixtures): Document {
  const html = readFileSync(new URL(`./fixtures/${fixtures[fixture]}`, import.meta.url), 'utf8');
  return parseHTML(html).document;
}

const newDiscussionPath = '/org/repo/discussions/new';
const discussionPath = '/org/repo/discussions/42';
const newReleasePath = '/org/repo/releases/new';
const editReleasePath = '/org/repo/releases/edit/v1.2.3';

describe('Discussion and Release editor allowlist', () => {
  it.each([
    [newDiscussionPath, 'new-discussion'],
    [discussionPath, 'discussion-thread'],
    [newReleasePath, 'release-editor'],
    [editReleasePath, 'release-editor'],
    ['/org/repo/releases/edit/pkg%2Fv1.2.3', 'release-editor'],
  ])('recognizes the exact pathname %s', (pathname, page) => {
    expect(getSupportedGitHubPage(pathname)).toBe(page);
    expect(getSupportedGitHubPage(`${pathname}/`)).toBe(page);
  });

  it.each([
    '/org/repo/discussions',
    '/org/repo/discussions/new/choose',
    '/org/repo/discussions/42/edit',
    '/org/repo/discussions/42/comments/172',
    '/org/repo/discussions/categories/help',
    '/org/repo/discussions/42abc',
    '/orgs/community/discussions/42',
    '/orgs/community/discussions/new',
    '/org/repo/releases',
    '/org/repo/releases/tag/v1.2.3',
    '/org/repo/releases/latest',
    '/org/repo/releases/new/extra',
    '/org/repo/releases/editor/v1.2.3',
    '/org/repo/releases/edit/',
    '/org/repo/releases/edit/v1.2.3/extra',
    '/org/repo/settings',
    '/org/repo/tree/main/releases/new',
  ])('ignores %s even with editor markup present', (pathname) => {
    const doc = loadFixture('releaseEditor');
    expect(getSupportedGitHubPage(pathname)).toBeNull();
    expect(isSupportedGitHubEditor(doc.getElementById('release_body'), pathname)).toBe(false);
  });

  const editorCases = [
    { fixture: 'newDiscussion', pathname: newDiscussionPath, selectors: ['#js-discussion-title', '#js-discussion-body'] },
    { fixture: 'discussionThread', pathname: discussionPath, selectors: ['[data-editor="edit-discussion"]', '[data-editor="reply"]', '[data-editor="edit-comment"]', '[data-editor="comment"]'] },
    { fixture: 'releaseEditor', pathname: newReleasePath, selectors: ['#release_body'] },
    { fixture: 'releaseEditor', pathname: editReleasePath, selectors: ['#release_body'] },
  ] as const;

  it.each(editorCases)('recognizes only its writing fields on $pathname', ({ fixture, pathname, selectors }) => {
    const doc = loadFixture(fixture);
    const accepted = Array.from(doc.querySelectorAll('input, textarea, [contenteditable]'))
      .filter((target) => isSupportedGitHubEditor(target, pathname));
    expect(accepted).toEqual(selectors.map((selector) => doc.querySelector(selector)));

    for (const otherPath of [newDiscussionPath, discussionPath, newReleasePath, '/org/repo/settings']) {
      if (getSupportedGitHubPage(otherPath) === getSupportedGitHubPage(pathname)) continue;
      for (const target of accepted) {
        expect(isSupportedGitHubEditor(target, otherPath), otherPath).toBe(false);
      }
    }
  });

  it('matches inline edit IDs by reference across different IDs and wrappers', () => {
    const doc = loadFixture('discussionThread');
    const editor = doc.querySelector<HTMLTextAreaElement>('[data-editor="edit-discussion"]')!;
    const container = editor.parentElement!;
    const wrapper = doc.createElement('div');
    container.append(wrapper);
    wrapper.append(editor);
    editor.id = '_R_other_';

    expect(isSupportedGitHubEditor(editor, discussionPath)).toBe(false);
    container.setAttribute('data-textarea-id', editor.id);
    expect(isSupportedGitHubEditor(editor, discussionPath)).toBe(true);
    container.removeAttribute('data-textarea-id');
    expect(isSupportedGitHubEditor(editor, discussionPath)).toBe(false);
  });

  it('requires the form context for new Discussion and Release fields', () => {
    for (const { fixture, pathname, selectors } of editorCases) {
      if (fixture === 'discussionThread') continue;
      const doc = loadFixture(fixture);
      for (const selector of selectors) {
        const editor = doc.querySelector(selector)!;
        doc.querySelector('main')!.append(editor);
        expect(isSupportedGitHubEditor(editor, pathname), selector).toBe(false);
      }
    }
  });
});

describe('Paste and redaction on the new editor surfaces', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    { fixture: 'newDiscussion', pathname: newDiscussionPath, selector: '#js-discussion-title', separator: '' },
    { fixture: 'newDiscussion', pathname: newDiscussionPath, selector: '#js-discussion-body', separator: '\n' },
    { fixture: 'discussionThread', pathname: discussionPath, selector: '[data-editor="comment"]', separator: '\n' },
    { fixture: 'releaseEditor', pathname: editReleasePath, selector: '#release_body', separator: '\n' },
  ] as const)('verifies native insertion and authorizes one redaction for $selector', ({
    fixture, pathname, selector, separator,
  }) => {
    vi.useFakeTimers();
    const doc = loadFixture(fixture);
    const editor = doc.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    vi.stubGlobal('window', { location: { pathname } });
    vi.stubGlobal('Event', doc.defaultView!.Event);
    const onFindings = vi.fn();
    const coordinator = new PasteSessionCoordinator({ onFindings });
    const secret = `ghp_${'a'.repeat(36)}`;
    const readClipboard = vi.fn(() => `line \n${secret}`);
    const preventDefault = vi.fn();
    const paste = {
      target: editor,
      isTrusted: true,
      clipboardData: { getData: readClipboard },
      preventDefault,
    };

    try {
      editor.value = 'before OLD after';
      editor.selectionStart = 7;
      editor.selectionEnd = 10;
      coordinator.handlePasteEvent({ ...paste, isTrusted: false } as unknown as ClipboardEvent);
      expect(readClipboard).not.toHaveBeenCalled();

      coordinator.handlePasteEvent(paste as unknown as ClipboardEvent);
      expect(preventDefault).not.toHaveBeenCalled();
      expect(editor.value).toBe('before OLD after');
      editor.value = `before line ${separator}${secret} extra after`;
      vi.advanceTimersByTime(0);
      expect(onFindings).not.toHaveBeenCalled();

      editor.value = 'before OLD after';
      coordinator.handlePasteEvent(paste as unknown as ClipboardEvent);
      editor.value = `before line ${separator}${secret} after`;
      vi.advanceTimersByTime(0);
      expect(onFindings).toHaveBeenCalledOnce();
      expect(onFindings.mock.calls[0]?.[0].findings[0].mask).toBe('ghp_••••••••');
      const firstSession = coordinator.getActiveSession(editor)!;
      editor.value += ' edited';
      expect(coordinator.executeRedaction(firstSession)).toMatchObject({ success: false, reason: 'stale' });
      expect(editor.value).toBe(`before line ${separator}${secret} after edited`);

      editor.value = 'before OLD after';
      coordinator.handlePasteEvent(paste as unknown as ClipboardEvent);
      editor.value = `before line ${separator}${secret} after`;
      vi.advanceTimersByTime(0);
      const inputListener = vi.fn();
      editor.addEventListener('input', inputListener);
      expect(coordinator.executeRedaction(editor).success).toBe(true);
      expect(editor.value).toBe(`before line ${separator}[REDACTED_GITHUB_PAT] after`);
      expect(inputListener).toHaveBeenCalledOnce();
      expect(coordinator.executeRedaction(editor).success).toBe(false);
    } finally {
      coordinator.disposeAll();
    }
  });
});
