import type { Page } from '@playwright/test';
import { cards, expect, login, statusTab, test } from './fixtures';

const pageScroll = (page: Page) => page.evaluate(() => Math.round(scrollY));

test('the catalog stays where it was scrolled: a window opens over it and «Назад» brings it back', async ({
  page,
}) => {
  // Short enough for the list to scroll on any screen.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 300 });
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  const half = await page.evaluate(() =>
    Math.floor((document.documentElement.scrollHeight - innerHeight) / 2),
  );
  expect(half).toBeGreaterThan(40);
  await page.evaluate((y) => scrollTo(0, y), half);
  await expect.poll(() => pageScroll(page)).toBe(half);
  await cards(page).last().click();
  const win = page.getByRole('dialog');
  await expect(win.getByRole('heading', { level: 2 })).toBeVisible();
  expect(await pageScroll(page)).toBe(half);
  await win.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(win).toBeHidden();
  expect(await pageScroll(page)).toBe(half);
});

test('a window keeps its own scroll: a film from the filmography, «Назад», the person where it was', async ({
  page,
}) => {
  // Short enough for the person's window to scroll.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 400 });
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const win = page.getByRole('dialog');
  await win
    .getByRole('region', { name: 'В ролях' })
    .getByRole('link', { name: /^Киану Ривз/ })
    .click();
  await expect(win.getByRole('heading', { name: 'Киану Ривз' })).toBeVisible();
  const film = win.getByRole('tabpanel').getByRole('link').last();
  await film.scrollIntoViewIfNeeded();
  const scrolled = await win.evaluate((el) => el.scrollTop);
  expect(scrolled).toBeGreaterThan(100);
  await film.click();
  await expect(win.getByRole('heading', { name: 'Киану Ривз' })).toBeHidden();
  // A new window starts at its top.
  expect(await win.evaluate((el) => el.scrollTop)).toBe(0);
  await win.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(win.getByRole('heading', { name: 'Киану Ривз' })).toBeVisible();
  await expect.poll(() => win.evaluate((el) => el.scrollTop)).toBe(scrolled);
});
