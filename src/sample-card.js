import { esc } from './site.js';
import { assetUrl } from './assets.js';

const pill = (label, value) => `
            <div class="sample-card__field">
              <span class="sample-card__field-k">${esc(label)}</span>
              <span class="sample-card__field-v">${esc(value)}</span>
            </div>`;

export function renderSampleCard(s, { rel = '', headingTag = 'h2' } = {}) {
  const posterA = assetUrl(`assets/img/samples/${s.posterA}`, rel);
  const posterB = assetUrl(`assets/img/samples/${s.posterB}`, rel);
  const video = assetUrl(`assets/video/samples/${s.video}`, rel);
  return `
      <article class="sample-card" data-reveal data-sample-card
        data-video="${esc(s.video)}"
        data-video-src="${esc(video)}"
        data-title="${esc(s.title)}"
        data-poster="${esc(s.posterA)}"
        data-poster-src="${esc(posterA)}"
        data-orientation="${esc(s.orientation || 'portrait')}"
        tabindex="0"
        role="button"
        aria-label="Play ${esc(s.title)}">
        <div class="sample-card__thumbs" aria-hidden="true">
          <img src="${esc(posterA)}" alt="" width="320" height="180" loading="lazy" decoding="async">
          <img src="${esc(posterB)}" alt="" width="320" height="180" loading="lazy" decoding="async">
          <span class="sample-card__play" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>
        </div>
        <${headingTag} class="sample-card__title">${esc(s.title)}</${headingTag}>
        <p class="sample-card__meta">${esc(s.duration)} · ${esc(s.fps)} · ${esc(s.streams)}</p>
        <div class="sample-card__fields">
${pill('Task', s.task)}
${pill('Environment', s.environment)}
${pill('Inventory', s.inventory)}
        </div>
      </article>`;
}

export function renderVideoLightbox() {
  return `
<div class="video-lightbox" data-video-lightbox hidden>
  <div class="video-lightbox__backdrop" data-video-close tabindex="-1" aria-hidden="true"></div>
  <div class="video-lightbox__panel" role="dialog" aria-modal="true" aria-labelledby="video-lightbox-title" data-video-panel tabindex="-1">
    <button type="button" class="video-lightbox__x" data-video-close aria-label="Close">&times;</button>
    <h2 class="video-lightbox__title" id="video-lightbox-title" data-video-title></h2>
    <video class="video-lightbox__player" data-video-player controls playsinline preload="metadata"></video>
  </div>
</div>`;
}
