export const pullRequestTitleSelector = [
  'header[data-component="SplitPageLayout.Header"]',
  'div',
  'div',
  'form[data-component="Stack"]',
  'div[data-component="StackItem"]',
  'div[data-component="FormControl"]',
  'span[data-component="TextInput"]',
  'input[type="text"][data-component="input"]:not([name], [aria-label])',
].join(' > ');

export function createMockPullRequestTitle(id = '_r_l_') {
  return {
    tagName: 'INPUT',
    type: 'text',
    id,
    name: null,
    ariaLabel: null,
    matches: (selector: string) => selector === pullRequestTitleSelector,
  };
}
