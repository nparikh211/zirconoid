import { readFileSync } from 'node:fs';
import { SITE, ORGANIZATION, WEBSITE, ORG_ID, SITE_ID, breadcrumbs } from '../site.js';
import { layout } from '../layout.js';
import { assetUrl } from '../assets.js';
import { renderSampleCard, renderVideoLightbox } from '../sample-card.js';

const CATALOG = JSON.parse(
  readFileSync(new URL('../../public/assets/video/samples/CATALOG.json', import.meta.url), 'utf8'),
);

export { CATALOG };

function isoDuration(mmss) {
  const [m, s] = String(mmss).split(':').map(Number);
  return `PT${m || 0}M${s || 0}S`;
}

const card = s => renderSampleCard(s, { rel: '../', headingTag: 'h2' });

export function render() {
  const jsonLd = [
    ORGANIZATION,
    WEBSITE,
    {
      '@type': 'CollectionPage',
      '@id': `${SITE.origin}/samples/#webpage`,
      url: `${SITE.origin}/samples/`,
      name: 'Sample Datasets — Zirconoid',
      description: 'Playable sample clips from Zirconoid capture programs: electronics bench work, confectionery portioning, garment ironing, and more.',
      isPartOf: { '@id': SITE_ID },
      about: { '@id': ORG_ID },
      inLanguage: 'en',
      dateModified: SITE.updated,
      hasPart: CATALOG.map(s => ({
        '@type': 'VideoObject',
        name: s.title,
        description: s.desc,
        thumbnailUrl: `${SITE.origin}/assets/img/samples/${s.posterA}`,
        contentUrl: `${SITE.origin}/assets/video/samples/${s.video}`,
        uploadDate: SITE.updated,
        duration: isoDuration(s.duration),
      })),
    },
    breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Sample Datasets', path: '/samples/' }]),
  ];

  const body = `
<main class="page samples-page">
  <div class="page__inner page__inner--wide">
    <p class="eyebrow">Samples</p>
    <h1 class="page__title">Sample Datasets</h1>
    <p class="page__lede samples-page__lede">Egocentric clips from real benches and plant floors.</p>
    <p class="samples-page__capabilities"><a class="samples-capabilities-link" href="https://docs.google.com/spreadsheets/d/1XuO_Ly5oH8kc5g_wih8yzXPXXQuBgo-wMriOms9aLTw/view" target="_blank" rel="noopener">Data Capture Capabilities by Industry &amp; Task <span aria-hidden="true">&#8599;</span></a></p>
    <div class="samples-grid">
${CATALOG.map(card).join('')}
    </div>
    <aside class="samples-collect" data-reveal aria-label="More samples">
      <div class="samples-collect__copy">
        <p class="samples-collect__status"><span class="samples-collect__pulse" aria-hidden="true"></span><span>Actively collecting</span></p>
        <h2 class="samples-collect__title">More egocentric captures are in progress</h2>
        <p class="samples-collect__lede">New benches and plant floors land here as programs finish. Request more samples if you want volume, another domain, or a capture plan.</p>
      </div>
      <button type="button" class="btn btn--lg samples-collect__btn" data-sample-open>Request more samples</button>
    </aside>
  </div>
</main>${renderVideoLightbox()}`;

  return layout({
    path: '/samples/',
    title: 'Sample Datasets — Zirconoid',
    description: 'Playable sample clips from Zirconoid capture programs: electronics bench work, confectionery portioning, garment ironing, and more for physical AI.',
    body,
    current: 'samples',
    jsonLd,
    extraHead: `\n<link rel="stylesheet" href="${assetUrl('assets/css/samples.css', '../')}">`,
    extraScripts: `\n<script src="${assetUrl('assets/js/samples.js', '../')}" defer></script>`,
  });
}
