// Static checks on dist/: every internal link and asset resolves, every page has the basics.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OBSCURED_PATHS } from './build.mjs';
import { SITE } from '../src/site.js';
import { EFFECTIVE } from '../src/pages/legal.js';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const obscuredSet = new Set(OBSCURED_PATHS);
const pagePathOf = rel => (rel === '/index.html' ? '/' : rel.replace(/\/index\.html$/, '/'));
const htmlFiles = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') && htmlFiles.push(p); } })(DIST);

const errors = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const rel = file.slice(DIST.length);
  for (const [name, re] of [['<title>', /<title>[^<]+<\/title>/], ['lang', /<html lang="en">/], ['description', /<meta name="description" content="[^"]+"/], ['canonical', /<link rel="canonical"/], ['h1', /<h1[\s>]/]]) {
    if (!re.test(html)) errors.push(`${rel}: missing ${name}`);
  }
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) errors.push(`${rel}: expected exactly one <h1>`);
  for (const m of html.matchAll(/<img\b[^>]*>/g)) if (!/\salt=/.test(m[0])) errors.push(`${rel}: <img> without alt`);
  const pagePath = pagePathOf(rel);
  const isObscured = obscuredSet.has(pagePath);
  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const url = m[1];
    if (/^(https?:|mailto:|#|data:)/.test(url)) continue;
    const clean = url.split(/[?#]/)[0];
    let target = clean.startsWith('/') ? join(DIST, clean) : resolve(dirname(file), clean);
    if (clean.endsWith('/')) target = join(target, 'index.html');
    if (!existsSync(target)) errors.push(`${rel}: broken link ${url}`);
    if (!isObscured && m[0].startsWith('href=')) {
      const targetPath = pagePathOf(target.slice(DIST.length));
      if (obscuredSet.has(targetPath)) {
        errors.push(`${rel}: public page must not link to obscured page ${targetPath}`);
      }
    }
  }
  if (isObscured) {
    if (!/<meta name="robots" content="noindex,nofollow">/.test(html)) {
      errors.push(`${rel}: obscured page must set robots="noindex,nofollow"`);
    }
    if (/aria-current="page"/.test(html)) {
      errors.push(`${rel}: obscured page must not set current nav/footer state (aria-current="page")`);
    }
  }
  // Structured data must parse and name a type on every page.
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1]);
      const nodes = data['@graph'] || [data];
      if (!nodes.length || nodes.some(n => !n['@type'])) errors.push(`${rel}: JSON-LD node without @type`);
    } catch (e) { errors.push(`${rel}: JSON-LD does not parse (${e.message})`); }
  }
  if (!/ld\+json/.test(html) && !rel.includes('404')) errors.push(`${rel}: no structured data`);
  if (!/<meta name="robots"/.test(html)) errors.push(`${rel}: missing robots meta`);
}

for (const f of ['CNAME', 'sitemap.xml', 'robots.txt', 'feed.xml', 'llms.txt', 'llms-full.txt', '404.html', '.nojekyll']) if (!existsSync(join(DIST, f))) errors.push(`missing ${f}`);

for (const p of OBSCURED_PATHS) {
  if (!existsSync(join(DIST, p, 'index.html'))) errors.push(`missing obscured page dist${p}index.html`);
}
for (const f of ['sitemap.xml', 'feed.xml', 'llms.txt', 'llms-full.txt']) {
  const fp = join(DIST, f);
  if (!existsSync(fp)) continue;
  const text = readFileSync(fp, 'utf8');
  for (const p of OBSCURED_PATHS) {
    if (text.includes(p)) errors.push(`${f}: obscured path ${p} must not appear in discovery files`);
  }
}

const llmsFull = existsSync(join(DIST, 'llms-full.txt')) ? readFileSync(join(DIST, 'llms-full.txt'), 'utf8') : '';
const legalEffectiveLine = `${SITE.legalName} · ${EFFECTIVE}`;
if ((llmsFull.match(new RegExp(legalEffectiveLine.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length < 2) {
  errors.push(`llms-full.txt: legal effective date drifted; expected "${legalEffectiveLine}" from src/pages/legal.js for Privacy Policy and Terms of Service`);
}

const jsDir = join(DIST, 'assets', 'js');
if (existsSync(jsDir)) {
  for (const f of readdirSync(jsDir)) {
    if (!f.endsWith('.js')) continue;
    const src = readFileSync(join(jsDir, f), 'utf8');
    if (/(?:sk|rk)_(?:live|test)_/.test(src)) {
      errors.push(`/assets/js/${f}: Stripe secret/restricted key must never ship in client JS (use a server-side Checkout Session endpoint)`);
    }
  }
}

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`checked ${htmlFiles.length} pages: ok`);
