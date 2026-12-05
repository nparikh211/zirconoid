// Static checks on dist/: every internal link and asset resolves, every page has the basics.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PUBLIC = join(ROOT, 'public');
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
  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const url = m[1];
    if (/^(https?:|mailto:|#|data:)/.test(url)) continue;
    const clean = url.split(/[?#]/)[0];
    let target = clean.startsWith('/') ? join(DIST, clean) : resolve(dirname(file), clean);
    if (clean.endsWith('/')) target = join(target, 'index.html');
    if (!existsSync(target)) errors.push(`${rel}: broken link ${url}`);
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

// Reject legacy .b64 sidecars, orphaned published assets, and hardcoded FormSubmit URLs in client JS.
const walkFiles = dir => {
  const out = [];
  (function walk(d) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      statSync(p).isDirectory() ? walk(p) : out.push(p.slice(dir.length + 1));
    }
  })(dir);
  return out;
};

for (const [label, dir] of [['public', PUBLIC], ['dist', DIST]]) {
  for (const f of walkFiles(dir)) {
    if (/\.b64(?:\.\d{2})?$/.test(f)) {
      errors.push(`${label}/${f}: commit binary assets directly under public/ instead of .b64 sidecars`);
    }
  }
}

const distFiles = walkFiles(DIST);
const referenceCorpus = distFiles
  .filter(f => /\.(html|css|js|xml|txt|webmanifest)$/.test(f))
  .map(f => readFileSync(join(DIST, f), 'utf8'))
  .join('\n');
const STANDALONE_ASSETS = new Set([
  'assets/img/mark-black.png',
  'assets/img/mark-white.png',
  'assets/img/mark-cream-2x.png',
  'assets/video/samples/CATALOG.json',
  'assets/fonts/LICENSE.txt',
]);
for (const f of distFiles) {
  if (!/^assets\/(css|js|img|video|fonts)\//.test(f) || STANDALONE_ASSETS.has(f)) continue;
  const key = f.startsWith('assets/fonts/') ? f.replace(/^assets\//, '') : f;
  if (!referenceCorpus.includes(key)) {
    errors.push(`dist/${f}: orphaned published asset not referenced by any built page, stylesheet, script, or feed (remove from public/ or reference it)`);
  }
}

for (const f of distFiles) {
  if (!/^assets\/js\/[^/]+\.js$/.test(f)) continue;
  if (/formsubmit\.co/i.test(readFileSync(join(DIST, f), 'utf8'))) {
    errors.push(`dist/${f}: do not hardcode a FormSubmit URL in client JS; read form.getAttribute('action') rendered from SITE.email`);
  }
}

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`checked ${htmlFiles.length} pages: ok`);
