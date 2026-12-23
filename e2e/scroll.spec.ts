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
  // A click where the card is: Playwright's own first scrolls the whole card into view,
  // and a card can be taller than this screen.
  await cards(page).last().dispatchEvent('click');
  const win = page.getByRole('dialog');
  await expect(win.getByRole('heading', { level: 2 })).toBeVisible();
  expect(await pageScroll(page)).toBe(half);
  await page.keyboard.press('Escape');
  await expect(win).toBeHidden();
  expect(await pageScroll(page)).toBe(half);
});

test("another part of the collection takes the place of the window, at its top: the browser's «Назад» goes to the catalog", async ({
  page,
}) => {
  // Short enough for the parts to be below the fold.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 500 });
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const win = page.getByRole('dialog');
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  const step = () => page.evaluate(() => history.state?.__TSR_index);
  expect(await step()).toBe(1);
  const part = win
    .getByRole('region', { name: 'Все части' })
    .getByRole('link', { name: /^Матрица: Перезагрузка/ });
  await part.scrollIntoViewIfNeeded();
  expect(await win.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  await part.click();
  await expect(
    win.getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/kinoteka\/movie\/604\?st=liked$/);
  expect(await win.evaluate((el) => el.scrollTop)).toBe(0);
  expect(await step()).toBe(1);
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?st=liked$/);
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
  await page.keyboard.press('Escape');
  await expect(win.getByRole('heading', { name: 'Киану Ривз' })).toBeVisible();
  await expect.poll(() => win.evaluate((el) => el.scrollTop)).toBe(scrolled);
});

test("a film's window keeps its scroll: a title from «Похожее» at its bottom, «Назад», the film where it was", async ({
  page,
}) => {
  // Short enough for «Похожее» to be far below the header.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 400 });
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const win = page.getByRole('dialog');
  const title = win.getByRole('heading', { name: 'Матрица', exact: true });
  const similar = win
    .getByRole('region', { name: 'Похожее' })
    .getByRole('link')
    .last();
  await similar.scrollIntoViewIfNeeded();
  // The router remembers the scroll of what has sent a `scroll` event, and the event comes
  // with the next frame: a click in the same frame, as no person can make, would lose it.
  const scrolled = await win.evaluate(async (el) => {
    await new Promise(requestAnimationFrame);
    return el.scrollTop;
  });
  expect(scrolled).toBeGreaterThan(300);
  // A click where the card is: Playwright's own would scroll again a card taller than this
  // screen, and the window would be left elsewhere than measured.
  await similar.dispatchEvent('click');
  await expect(title).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(title).toBeVisible();
  await expect.poll(() => win.evaluate((el) => el.scrollTop)).toBe(scrolled);
});
