import { expect, test } from '@playwright/test';
import { watchConsole } from './helpers';

test.describe('Sprint 1 — social evidence feed', () => {
  test('renders stories and the seeded feed with zero console errors or warnings', async ({ page }) => {
    const consoleMessages = watchConsole(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('#JusticeForHimassTanVuu — Social Evidence Feed');
    const feed = page.getByRole('region', { name: 'Evidence feed' });
    // 4 seeded posts (other specs may have added more to the same in-memory database)
    await expect(feed.getByText(/^Round 7 recoil trace, frame-by-frame/)).toBeVisible();
    expect(await feed.getByRole('article').count()).toBeGreaterThanOrEqual(4);
    await expect(page.getByRole('region', { name: 'Incident stories' }).getByRole('listitem')).toHaveCount(6);

    // Every evidence image is served by the object store / CDN and actually decodes.
    const images = feed.getByRole('img');
    await images.first().scrollIntoViewIfNeeded();
    for (const img of await images.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    }
    expect(consoleMessages).toEqual([]);
  });

  test('every button has an accessible name; Like/Verify toggle aria-pressed from the keyboard', async ({ page }) => {
    await page.goto('/');
    const buttons = page.getByRole('button');
    await expect(buttons.first()).toBeVisible();
    // Includes <input type=file> (role button in Chromium, named by its <label>).
    for (const button of await buttons.all()) await expect(button).toHaveAccessibleName(/\S/);
    const like = page.getByRole('button', { name: /^Like evidence from/ }).first();
    await like.focus();
    await page.keyboard.press('Enter');
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await expect(like).toHaveAttribute('aria-pressed', 'false');
    // no clickable <div>: nothing but native controls carries a click role
    expect(await page.locator('div[onclick], span[onclick], [role="button"]:not(button)').count()).toBe(0);
  });

  test('skip link is the first tab stop and moves focus to main', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main-content$/);
  });

  test('375 px viewport has no horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Evidence feed' }).getByRole('article').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('loads /posts once and opens exactly one WebSocket', async ({ page }) => {
    const postGets: string[] = [];
    const sockets: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'GET' && r.url().endsWith('/api/v2/posts')) postGets.push(r.url());
    });
    page.on('websocket', (ws) => sockets.push(ws.url()));
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Evidence feed' }).getByRole('article').first()).toBeVisible();
    await page.waitForTimeout(1000);
    expect(postGets).toHaveLength(1);
    expect(sockets).toHaveLength(1);
    expect(sockets[0]).toContain('/app/lab6-local-key');
  });
});
