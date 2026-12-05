// Sample Datasets video lightbox
(() => {
  const box = document.querySelector('[data-video-lightbox]');
  if (!box) return;

  const panel = box.querySelector('[data-video-panel]');
  const player = box.querySelector('[data-video-player]');
  const titleEl = box.querySelector('[data-video-title]');
  let lastFocus = null;

  const open = card => {
    lastFocus = document.activeElement;
    const videoSrc = card.getAttribute('data-video-src') || '';
    const posterSrc = card.getAttribute('data-poster-src') || '';
    const title = card.getAttribute('data-title') || '';
    const orient = card.getAttribute('data-orientation') || 'portrait';
    titleEl.textContent = title;
    panel.dataset.orientation = orient;
    player.dataset.orientation = orient;
    player.poster = posterSrc;
    player.src = videoSrc;
    box.hidden = false;
    document.documentElement.classList.add('video-lightbox-open');
    panel.focus();
    player.play().catch(() => {});
  };

  const close = () => {
    player.pause();
    player.removeAttribute('src');
    player.load();
    box.hidden = true;
    document.documentElement.classList.remove('video-lightbox-open');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
  };

  document.addEventListener('click', e => {
    const card = e.target.closest('[data-sample-card]');
    if (card) {
      e.preventDefault();
      open(card);
      return;
    }
    if (e.target.closest('[data-video-close]') && box.contains(e.target)) {
      e.preventDefault();
      close();
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest?.('[data-sample-card]');
      if (card && document.activeElement === card) {
        e.preventDefault();
        open(card);
        return;
      }
    }
    if (box.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });
})();
