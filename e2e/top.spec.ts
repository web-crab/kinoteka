import type { Locator, Page } from '@playwright/test';
import { expect, kindTab, login, statusTab, test } from './fixtures';

const pageScroll = (page: Page) => page.evaluate(() => Math.round(scrollY));

/**
 * Листает страницу вниз, как человек, пока карточка не нарисована, и ставит её на экран:
 * длинный список рисует только строки у экрана.
 */
async function scrollToCard(page: Page, card: Locator) {
  for (let i = 0; i < 40 && !(await card.count()); i++) {
    await page.evaluate(() => scrollBy(0, 300));
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  await card.scrollIntoViewIfNeeded();
}

test('the top: from the left column on a computer, the search page on a phone; its type in the tabs; a film opens, «Назад» brings the top back', async ({
  page,
}, info) => {
  const phone = info.project.name === 'mobile';
  await page.goto('');
  await login(page);
  await page.getByRole('searchbox', { name: 'Поиск' }).click();
  const tile = page.getByRole('link', { name: 'Топ-250 IMDb' });
  if (phone) await tile.click();
  else {
    // На компьютере топа на странице поиска нет: он в левой колонке.
    await expect(tile).toBeHidden();
    await page
      .getByRole('navigation', { name: 'Топы' })
      .getByRole('link', { name: 'Топ-250' })
      .click();
  }
  // Выбранный тип: «Всё».
  await expect(page).toHaveURL(/\/top$/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Топ-250' }),
  ).toBeVisible();
  await expect(kindTab(page, 'Всё')).toHaveAttribute('aria-selected', 'true');
  await kindTab(page, 'Фильмы').click();
  await expect(page).toHaveURL(/\/top\?kind=film$/);
  await expect(kindTab(page, 'Фильмы')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  // Не выбран ни список, ни тег.
  await expect(statusTab(page, 'Напотом')).not.toHaveAttribute('aria-current');
  await expect(
    page.getByRole('navigation', { name: 'Теги' }).locator('[aria-current]'),
  ).toHaveCount(0);

  const forrest = page
    .getByRole('main')
    .getByRole('link', { name: /^Форрест Гамп 1994/ });
  // Прокручено до карточки, как листает человек: роутер узнаёт об этом из события `scroll`,
  // кадром позже, и помнит место для «Назад». На виду карточка показывает место в топе.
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
  const win = page.getByRole('main');
  await expect(
    win.getByRole('heading', { name: 'Форрест Гамп', exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/top\?kind=film$/);
  await expect.poll(() => pageScroll(page)).toBe(scrolled);
  await expect(forrest).toBeInViewport();
  // Фокус снова у карточки, с которой ушли: пульт идёт дальше от неё.
  await expect(forrest).toBeFocused();

  await kindTab(page, 'Мультсериалы').click();
  await expect(page).toHaveURL(/\/top\?kind=animseries$/);
  await expect(
    page.getByRole('main').getByRole('link', { name: /Аркейн 2021/ }),
  ).toBeVisible();
});

test("the page's place in the top leads to the top at that title, a step above", async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Матрица 1999/ })
    .click();
  const win = page.getByRole('main');
  await win
    .getByRole('link', { name: '118-е место в топе фильмов IMDb' })
    .locator('visible=true')
    .click();
  await expect(page).toHaveURL(/\/top\?kind=film#tmdb-603$/);
  const card = page
    .getByRole('main')
    .getByRole('link', { name: /Матрица 1999/ });
  await expect(card).toBeInViewport();
  // Пульт идёт дальше от этой карточки, а не с верха страницы.
  await expect(card).toBeFocused();
  await page.goBack();
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
});

test('the same when that top is already open beneath, at its beginning', async ({
  page,
}) => {
  await page.goto('top?kind=film');
  await login(page);
  await statusTab(page, 'Топчик').click();
  const main = page.getByRole('main');
  await main.getByRole('link', { name: /^Матрица 1999/ }).click();
  await main
    .getByRole('link', { name: '118-е место в топе фильмов IMDb' })
    .locator('visible=true')
    .click();
  await expect(page).toHaveURL(/\/top\?kind=film#tmdb-603$/);
  const card = main.getByRole('link', { name: /Матрица 1999/ });
  await expect(card).toBeInViewport();
  await expect(card).toBeFocused();
});

test('a direct link to a title of the top shows it, after a reload too; «Назад» brings back the place left', async ({
  page,
}) => {
  await page.goto('top?kind=film#tmdb-603');
  await login(page);
  const main = page.getByRole('main');
  const card = main.getByRole('link', { name: /Матрица 1999/ });
  await expect(card).toBeInViewport();
  await expect(card).toBeFocused();
  await page.reload();
  await expect(card).toBeInViewport();
  await expect(card).toBeFocused();

  // Ушли с другой карточки — «Назад» ведёт к ней, а не к названной в адресе.
  const forrest = main.getByRole('link', { name: /^Форрест Гамп 1994/ });
  await page.evaluate(() => scrollTo(0, 0));
  await scrollToCard(page, forrest);
  await forrest.click();
  await expect(
    main.getByRole('heading', { name: 'Форрест Гамп', exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(forrest).toBeInViewport();
  await expect(forrest).toBeFocused();
  await expect(card).not.toBeInViewport();
});

test('a film marked as watched leaves «Не видел»: «Назад» gives the focus to the card in its place', async ({
  page,
}) => {
  await page.goto('top?kind=film&unseen=true');
  await login(page);
  const links = page.getByRole('main').locator('[id^="tmdb-"] a');
  const [gone, next] = [links.nth(1), links.nth(2)];
  const [film, after] = [
    await gone.getAttribute('href'),
    await next.getAttribute('href'),
  ];
  await gone.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${film}$`));
  await page
    .getByRole('button', { name: 'Смотрено' })
    .filter({ visible: true })
    .first()
    .click();
  await page.goBack();
  await expect(links.nth(1)).toHaveAttribute('href', after!);
  await expect(links.nth(1)).toBeFocused();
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
  await expect(page).toHaveURL(/\/top$/);
  await expect(item).toHaveAttribute('aria-current', 'page');
  await kindTab(page, 'Мультфильмы').click();
  await statusTab(page, 'Напотом').click();
  await expect(page).toHaveURL(/\/later\?kind=cartoon$/);
  await expect(item).not.toHaveAttribute('aria-current');
  await item.click();
  await expect(page).toHaveURL(/\/top\?kind=cartoon$/);
});

test('on a phone the chosen type is in sight: from the search to the top, after a reload, in a list', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'on a computer all types fit');
  await page.goto('');
  await login(page);
  await page.goto('search');
  await page.getByRole('button', { name: 'Всё', exact: true }).click();
  await page
    .getByRole('group', { name: 'Тип' })
    .getByRole('link', { name: 'Мультсериалы' })
    .click();
  await page.getByRole('link', { name: 'Топ-250 IMDb' }).click();
  await expect(page).toHaveURL(/\/top\?kind=animseries$/);
  const type = kindTab(page, 'Мультсериалы');
  await expect(type).toBeInViewport({ ratio: 0.95 });
  await page.reload();
  await expect(type).toBeInViewport({ ratio: 0.95 });
  await statusTab(page, 'Напотом').click();
  await expect(page).toHaveURL(/\/later\?kind=animseries$/);
  await expect(type).toBeInViewport({ ratio: 0.95 });
});
