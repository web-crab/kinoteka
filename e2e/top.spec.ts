import type { Locator, Page } from '@playwright/test';
import { expect, login, statusTab, test } from './fixtures';

const pageScroll = (page: Page) => page.evaluate(() => Math.round(scrollY));

/**
 * Scrolls the page down as a person does till the card is drawn, then brings it in sight:
 * a long list draws only the rows near the screen.
 */
async function scrollToCard(page: Page, card: Locator) {
  for (let i = 0; i < 40 && !(await card.count()); i++) {
    await page.evaluate(() => scrollBy(0, 300));
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  await card.scrollIntoViewIfNeeded();
}

test('the top: from the left column on a computer, the search page on a phone; its type in «Тип»; a film opens, «Назад» brings the top back', async ({
  page,
}, info) => {
  const phone = info.project.name === 'mobile';
  await page.goto('');
  await login(page);
  await page.getByRole('searchbox', { name: 'Поиск' }).click();
  const tile = page.getByRole('link', { name: 'Топ-250 IMDb' });
  if (phone) await tile.click();
  else {
    // A computer's search page has no tops: the left column has them.
    await expect(tile).toBeHidden();
    await page
      .getByRole('navigation', { name: 'Топы' })
      .getByRole('link', { name: 'Топ-250' })
      .click();
  }
  // The type chosen: «Всё».
  await expect(page).toHaveURL(/\?top=all$/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Топ-250' }),
  ).toBeVisible();
  const types = page.getByRole('group', { name: 'Тип' });
  const type = (name: string) =>
    types.getByRole('link', { name: new RegExp(`^${name} \\d+$`) });
  await expect(type('Всё')).toHaveAttribute('aria-current', 'page');
  await expect(type('Всё')).toHaveText('Всё 250');
  await type('Фильмы').click();
  await expect(page).toHaveURL(/\?top=film$/);
  await expect(type('Фильмы')).toHaveAttribute('aria-current', 'page');
  // No list is current, a tag's list neither.
  await expect(statusTab(page, 'Напотом')).not.toHaveAttribute('aria-current');
  await expect(
    page.getByRole('navigation', { name: 'Списки' }).locator('[aria-current]'),
  ).toHaveCount(0);

  const forrest = page
    .getByRole('main')
    .getByRole('link', { name: /^Форрест Гамп 1994/ });
  // Scrolled down to the card, as a person scrolls: the router learns of it from the
  // scroll event, a frame later, and remembers the place for «Назад». In sight, the card
  // shows its place.
  await scrollToCard(page, forrest);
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
  await page.keyboard.press('Escape');
  await expect(win).toBeHidden();
  await expect(page).toHaveURL(/\?top=film$/);
  await expect.poll(() => pageScroll(page)).toBe(scrolled);
  await expect(forrest).toBeInViewport();
  // The card that opened the window has the focus back: the remote goes on from it.
  await expect(forrest).toBeFocused();

  await type('Мультсериалы').click();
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

test('on a computer the left column leads to the top of the type chosen; the type stays in the list', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'computer screens only');
  await page.goto('');
  await login(page);
  const item = page
    .getByRole('navigation', { name: 'Топы' })
    .getByRole('link', { name: 'Топ-250' });
  await item.click();
  await expect(page).toHaveURL(/\?top=all$/);
  await expect(item).toHaveAttribute('aria-current', 'page');
  await page
    .getByRole('group', { name: 'Тип' })
    .getByRole('link', { name: /^Мультфильмы \d+$/ })
    .click();
  await statusTab(page, 'Напотом').click();
  await expect(page).toHaveURL(/\?st=later&kind=cartoon$/);
  await expect(item).not.toHaveAttribute('aria-current');
  await item.click();
  await expect(page).toHaveURL(/\?top=cartoon$/);
});
