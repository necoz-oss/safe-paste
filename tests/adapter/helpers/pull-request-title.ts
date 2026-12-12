const pullRequestTitleSelector = [
  'header[data-component="SplitPageLayout.Header"] form[data-component="Stack"]',
  'div[data-component="StackItem"]',
  'div[data-component="FormControl"]',
  'span[data-component="TextInput"]',
  'input[type="text"][data-component="input"]:not([name], [aria-label])',
].join(' > ');

export function createMockPullRequestTitle() {
  return {
    tagName: 'INPUT',
    type: 'text',
    id: '_r_l_',
    name: null,
    ariaLabel: null,
    matches: (selector: string) => selector === pullRequestTitleSelector,
  };
}
