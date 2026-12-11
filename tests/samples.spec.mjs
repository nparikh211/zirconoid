import { test, expect } from '@playwright/test';
import { open, watch } from './helpers.mjs';
import { CATALOG } from '../src/pages/samples.js';

test.describe('samples gallery', () => {
  test('samples page shows playable cards', async ({ page }) => {
    const errors = watch(page);
    await open(page, '/samples/', { galaxy: false });
    await expect(page.locator('h1')).toHaveText('Sample Datasets');
    await expect(page.locator('.nav__link[aria-current="page"]')).toHaveText('Sample Datasets');
    const cards = page.locator('[data-sample-card]');
    await expect(cards).toHaveCount(CATALOG.length);
    const first = CATALOG[0];
    await expect(cards.nth(0)).toContainText(first.title.toUpperCase());
    await expect(cards.nth(0)).toContainText('Task');
    await expect(cards.nth(0)).toContainText('Environment');
    await expect(cards.nth(0)).toContainText('Inventory');
    await expect(page.locator('.sample-card__thumbs img')).toHaveCount(CATALOG.length * 2);
    await expect(page.locator('.sample-card__play')).toHaveCount(CATALOG.length);
    await expect(page.locator('.samples-collect__status')).toContainText('Actively collecting');
    await expect(page.locator('.samples-collect__btn')).toHaveText('Request more samples');

    await expect(page.locator('.sample-card__field-k').first()).toHaveText('Task');

    await cards.nth(0).click();
    const lightbox = page.locator('[data-video-lightbox]');
    await expect(lightbox).toBeVisible();
    await expect(page.locator('[data-video-title]')).toContainText(first.title.toUpperCase());
    const player = page.locator('[data-video-player]');
    await expect(player).toHaveAttribute('src', new RegExp(first.video.replace('.', '\\.')));
    await page.keyboard.press('Escape');
    await expect(lightbox).toBeHidden();

    await page.waitForLoadState('networkidle');
    expect(errors.filter(e => !/play\(\)|AbortError|NotAllowedError/i.test(e))).toEqual([]);
  });

  test('sample videos and posters resolve', async ({ request }) => {
    for (const s of CATALOG) {
      expect((await request.get(`/assets/video/samples/${s.video}`)).status(), s.video).toBe(200);
      expect((await request.get(`/assets/img/samples/${s.posterA}`)).status(), s.posterA).toBe(200);
      expect((await request.get(`/assets/img/samples/${s.posterB}`)).status(), s.posterB).toBe(200);
    }
  });
});
