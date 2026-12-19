import type { Page } from '@playwright/test';
import { expect, login, statusTab, test } from './fixtures';

const pageScroll = (page: Page) => page.evaluate(() => Math.round(scrollY));

test('the top from the search page: a film opens from it, «Назад» brings the top back', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await page.getByRole('searchbox', { name: 'Поиск' }).click();
  await page.getByRole('link', { name: /^Топ-250 фильмов/ }).click();
  await expect(page).toHaveURL(/\?top=film$/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Топ-250' }),
  ).toBeVisible();
  const tops = page.getByRole('navigation', { name: 'Топ-250' });
  await expect(
    tops.getByRole('link', { name: 'Фильмы', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  // No list is current, and the top has no type or tags of the catalog.
  await expect(statusTab(page, 'Напотом')).not.toHaveAttribute('aria-current');
  await expect(page.getByRole('group', { name: 'Тип' })).toBeHidden();

  const forrest = page
    .getByRole('main')
    .getByRole('link', { name: /^Форрест Гамп 1994/ });
  // Scrolled down to the card, as a person scrolls: the router learns of it from the
  // scroll event, a frame later, and remembers the place for «Назад». In sight, the card
  // shows its place.
  await forrest.scrollIntoViewIfNeeded();
  await expect(forrest).toHaveAccessibleName(/№ 17 в топе/);
  const scrolled = await pageScroll(page);
  expect(scrolled).toBeGreaterThan(0);
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  await forrest.click();
  const win = page.getByRole('dialog');
  await expect(
    win.getByRole('heading', { name: 'Форрест Гамп', exact: true }),
  ).toBeVisible();
  await win.getByRole('button', { name: 'Назад' }).click();
  await expect(win).toBeHidden();
  await expect(page).toHaveURL(/\?top=film$/);
  await expect.poll(() => pageScroll(page)).toBe(scrolled);
  await expect(forrest).toBeInViewport();

  await tops.getByRole('link', { name: 'Мультсериалы', exact: true }).click();
  await expect(page).toHaveURL(/\?top=animseries$/);
  await expect(
    page.getByRole('main').getByRole('link', { name: /Аркейн 2021/ }),
  ).toBeVisible();
});

test("the window's place in the top leads to the top at that title, a step above", async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Матрица 1999/ })
    .click();
  const win = page.getByRole('dialog');
  await win
    .getByRole('link', { name: '118-е место в топ-250 IMDb' })
    .locator('visible=true')
    .click();
  await expect(win).toBeHidden();
  await expect(page).toHaveURL(/\?top=film#tmdb-603$/);
  await expect(
    page.getByRole('main').getByRole('link', { name: /Матрица 1999/ }),
  ).toBeInViewport();
  await page.goBack();
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
});

test('on a computer the left column leads to the top last opened', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'computer screens only');
  await page.goto('');
  await login(page);
  const item = page
    .getByRole('navigation', { name: 'Топы' })
    .getByRole('link', { name: 'Топ-250' });
  await item.click();
  await expect(page).toHaveURL(/\?top=film$/);
  await expect(item).toHaveAttribute('aria-current', 'page');
  await page
    .getByRole('navigation', { name: 'Топ-250' })
    .getByRole('link', { name: 'Мультфильмы', exact: true })
    .click();
  await statusTab(page, 'Напотом').click();
  await expect(item).not.toHaveAttribute('aria-current');
  await item.click();
  await expect(page).toHaveURL(/\?top=cartoon$/);
});
