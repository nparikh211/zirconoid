import { renderMarkdownLegalPage } from './legal.js';

export function render() {
  return renderMarkdownLegalPage({
    path: '/terms-of-sale/',
    docFile: 'TERMS_OF_SALE.md',
    fallbackTitle: 'Online Terms of Sale',
    description: 'Zirconoid Online Terms of Sale for dataset purchases on /buy. Linked from checkout; not indexed.',
  });
}
