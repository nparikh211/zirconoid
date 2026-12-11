// Static checks on dist/: every internal link and asset resolves, every page has the basics.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageList } from './build.mjs';
import { POSTS } from '../src/pages/blog.js';
import { CATALOG } from '../src/pages/samples.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const htmlFiles = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') && htmlFiles.push(p); } })(DIST);

const HASH_QUERY = /\?v=[0-9a-f]{10}$/;
const VERSIONED_PATH = /(?:^|\/)assets\/(?:css|js|img\/samples|video\/samples)\//;

function resolveTarget(file, url) {
  const clean = url.split(/[?#]/)[0];
  let target = clean.startsWith('/') ? join(DIST, clean) : resolve(dirname(file), clean);
  if (clean.endsWith('/')) target = join(target, 'index.html');
  return target;
}

const errors = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const rel = file.slice(DIST.length);
  for (const [name, re] of [['<title>', /<title>[^<]+<\/title>/], ['lang', /<html lang="en">/], ['description', /<meta name="description" content="[^"]+"/], ['canonical', /<link rel="canonical"/], ['h1', /<h1[\s>]/]]) {
    if (!re.test(html)) errors.push(`${rel}: missing ${name}`);
  }
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) errors.push(`${rel}: expected exactly one <h1>`);
  for (const m of html.matchAll(/<img\b[^>]*>/g)) if (!/\salt=/.test(m[0])) errors.push(`${rel}: <img> without alt`);
  for (const m of html.matchAll(/\b(?:href|src|data-video-src|data-poster-src)="([^"]+)"/g)) {
    const url = m[1];
    if (/^(https?:|mailto:|#|data:)/.test(url)) continue;
    if (!existsSync(resolveTarget(file, url))) errors.push(`${rel}: broken link ${url}`);
    if (VERSIONED_PATH.test(url) && !HASH_QUERY.test(url)) {
      errors.push(`${rel}: unhashed asset ${url} (use assetUrl() from src/assets.js instead of manual ?v=N)`);
    }
  }
  for (const m of html.matchAll(/<article\b[^>]*\bdata-sample-card\b[^>]*>/g)) {
    for (const attr of ['data-video-src', 'data-poster-src']) {
      if (!new RegExp(`\\b${attr}="[^"]+\\?v=[0-9a-f]{10}"`).test(m[0])) {
        errors.push(`${rel}: sample card missing content-hashed ${attr} (render via renderSampleCard() in src/sample-card.js)`);
      }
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

// First-party JS must never hardcode manual ?v=N cache-busters; pass versioned URLs from templates.
const jsDir = join(DIST, 'assets', 'js');
if (existsSync(jsDir)) {
  for (const f of readdirSync(jsDir)) {
    if (!f.endsWith('.js')) continue;
    const js = readFileSync(join(jsDir, f), 'utf8');
    for (const m of js.matchAll(/\?v=([0-9a-zA-Z_-]+)/g)) {
      if (!/^[0-9a-f]{10}$/.test(m[1])) {
        errors.push(`/assets/js/${f}: manual cache-buster ?v=${m[1]} (pass content-hashed URLs via data-* attributes from templates)`);
      }
    }
  }
}

for (const f of ['CNAME', 'sitemap.xml', 'robots.txt', 'feed.xml', 'llms.txt', 'llms-full.txt', '404.html', '.nojekyll']) if (!existsSync(join(DIST, f))) errors.push(`missing ${f}`);

// Validate content catalogs and their parity with built outputs.
const seenSampleIds = new Set();
for (const s of CATALOG) {
  if (!s.id || seenSampleIds.has(s.id)) errors.push(`CATALOG: missing or duplicate id "${s.id}"`);
  seenSampleIds.add(s.id);
  for (const k of ['title', 'duration', 'fps', 'streams', 'task', 'environment', 'inventory', 'desc', 'video', 'posterA', 'posterB']) {
    if (typeof s[k] !== 'string' || !s[k].trim()) errors.push(`CATALOG[${s.id}]: missing required field "${k}"`);
  }
  if (!/^\d{2}:\d{2}$/.test(s.duration || '')) errors.push(`CATALOG[${s.id}]: duration "${s.duration}" must match MM:SS`);
  if (!['portrait', 'landscape'].includes(s.orientation)) errors.push(`CATALOG[${s.id}]: orientation "${s.orientation}" must be portrait or landscape`);
  for (const [label, sub] of [['video', `assets/video/samples/${s.video}`], ['posterA', `assets/img/samples/${s.posterA}`], ['posterB', `assets/img/samples/${s.posterB}`]]) {
    if (!existsSync(join(DIST, sub))) errors.push(`CATALOG[${s.id}]: missing ${label} file in dist/${sub}`);
  }
}
const samplesHtml = existsSync(join(DIST, 'samples/index.html')) ? readFileSync(join(DIST, 'samples/index.html'), 'utf8') : '';
const renderedSampleCards = (samplesHtml.match(/data-sample-card\b/g) || []).length;
if (renderedSampleCards !== CATALOG.length) {
  errors.push(`/samples/index.html: rendered ${renderedSampleCards} sample cards, expected CATALOG.length (${CATALOG.length})`);
}

const sitemapXml = existsSync(join(DIST, 'sitemap.xml')) ? readFileSync(join(DIST, 'sitemap.xml'), 'utf8') : '';
const feedXml = existsSync(join(DIST, 'feed.xml')) ? readFileSync(join(DIST, 'feed.xml'), 'utf8') : '';
const llmsTxt = existsSync(join(DIST, 'llms.txt')) ? readFileSync(join(DIST, 'llms.txt'), 'utf8') : '';

const seenPostSlugs = new Set();
for (const p of POSTS) {
  if (!p.slug || seenPostSlugs.has(p.slug)) errors.push(`POSTS: missing or duplicate slug "${p.slug}"`);
  seenPostSlugs.add(p.slug);
  for (const k of ['title', 'tag', 'date', 'isoDate', 'updatedIso', 'excerpt']) {
    if (typeof p[k] !== 'string' || !p[k].trim()) errors.push(`POSTS[${p.slug}]: missing required field "${k}"`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.isoDate || '')) errors.push(`POSTS[${p.slug}]: isoDate "${p.isoDate}" must match YYYY-MM-DD`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.updatedIso || '')) errors.push(`POSTS[${p.slug}]: updatedIso "${p.updatedIso}" must match YYYY-MM-DD`);
  if (!Array.isArray(p.body) || !p.body.length) errors.push(`POSTS[${p.slug}]: body must be a non-empty array`);
  const postPath = `/blog/${p.slug}/`;
  if (!existsSync(join(DIST, 'blog', p.slug, 'index.html'))) errors.push(`POSTS[${p.slug}]: missing built page dist${postPath}index.html`);
  if (!sitemapXml.includes(postPath)) errors.push(`sitemap.xml: missing post ${postPath}`);
  if (!feedXml.includes(postPath)) errors.push(`feed.xml: missing post ${postPath}`);
  if (!llmsTxt.includes(postPath)) errors.push(`llms.txt: missing post ${postPath}`);
}
const expectedPages = pageList();
const sitemapCount = (sitemapXml.match(/<loc>/g) || []).length;
if (sitemapCount !== expectedPages.length) errors.push(`sitemap.xml: has ${sitemapCount} URLs, expected pageList().length (${expectedPages.length})`);
const feedCount = (feedXml.match(/<item>/g) || []).length;
if (feedCount !== POSTS.length) errors.push(`feed.xml: has ${feedCount} items, expected POSTS.length (${POSTS.length})`);

// Tests must derive content lists and counts from src/ / scripts/build.mjs instead of duplicating snapshots.
const readTest = name => readFileSync(join(ROOT, 'tests', name), 'utf8');
const helpersSrc = readTest('helpers.mjs');
if (/\/blog\/[a-z0-9-]+\//.test(helpersSrc) || !/pageList/.test(helpersSrc)) {
  errors.push('tests/helpers.mjs: derive PAGES from pageList() in scripts/build.mjs instead of hardcoding routes');
}
const blogSpecSrc = readTest('blog.spec.mjs');
if (/const\s+POSTS\s*=\s*\[/.test(blogSpecSrc) || !/from\s+['"]\.\.\/src\/pages\/blog\.js['"]/.test(blogSpecSrc)) {
  errors.push('tests/blog.spec.mjs: import POSTS from ../src/pages/blog.js instead of hardcoding a post snapshot');
}
if (/\.post-list__item[\s\S]{0,60}toHaveCount\(\s*\d+\s*\)/.test(blogSpecSrc)) {
  errors.push('tests/blog.spec.mjs: use POSTS.length instead of a hardcoded .post-list__item count');
}
if (/toHaveCSS\(\s*['"]background-color['"]\s*,\s*['"]rgb\(255,\s*\d+,\s*\d+\)['"]\s*\)/.test(blogSpecSrc)) {
  errors.push('tests/blog.spec.mjs: check paper sheet luminance/opacity instead of hardcoding a brittle cream RGB literal');
}
const samplesSpecSrc = readTest('samples.spec.mjs');
if (!/from\s+['"]\.\.\/src\/pages\/samples\.js['"]/.test(samplesSpecSrc)) {
  errors.push('tests/samples.spec.mjs: import CATALOG from ../src/pages/samples.js instead of hardcoding sample IDs or counts');
}
if (/toHaveCount\(\s*\d+\s*\)/.test(samplesSpecSrc)) {
  errors.push('tests/samples.spec.mjs: derive card/thumb/play counts from CATALOG.length instead of hardcoding numbers');
}
const seoSpecSrc = readTest('seo.spec.mjs');
if (/blogPost\)\s*\.toHaveLength\(\s*\d+\s*\)/.test(seoSpecSrc)) {
  errors.push('tests/seo.spec.mjs: use POSTS.length instead of a hardcoded blogPost count');
}
if (/<item>\/g\)\]\)\s*\.toHaveLength\(\s*\d+\s*\)/.test(seoSpecSrc)) {
  errors.push('tests/seo.spec.mjs: use POSTS.length instead of a hardcoded RSS <item> count');
}
if (/for\s*\(\s*const\s+slug\s+of\s*\[/.test(seoSpecSrc)) {
  errors.push('tests/seo.spec.mjs: iterate over POSTS instead of a hardcoded blog slug array');
}

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`checked ${htmlFiles.length} pages: ok`);
