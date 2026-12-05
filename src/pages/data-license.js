import { renderMarkdownLegalPage } from './legal.js';

export function render() {
  return renderMarkdownLegalPage({
    path: '/data-license/',
    docFile: 'DATA_LICENSE.md',
    fallbackTitle: 'Dataset License Agreement',
    description: 'Zirconoid Dataset License Agreement (Train and Commercial SKUs). Linked from /buy checkout; not indexed.',
  });
}
