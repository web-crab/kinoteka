import type { Page } from '@playwright/test';
import { cards, expect, login, statusTab, test } from './fixtures';

const pageScroll = (page: Page) => page.evaluate(() => Math.round(scrollY));

test('the catalog stays where it was scrolled: a film opens at its top and «Назад» brings the list back', async ({
  page,
}) => {
  // Экран низкий: список прокручивается на любом.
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
  // Щелчок там, где карточка стоит: свой щелчок Playwright сперва прокручивает её на экран
  // целиком, а она бывает выше этого экрана.
  await cards(page).last().dispatchEvent('click');
  const win = page.getByRole('main');
  await expect(page).toHaveURL(/\/(movie|tv)\//);
  await expect(win.getByRole('heading', { level: 2 }).first()).toBeVisible();
  await expect.poll(() => pageScroll(page)).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/liked$/);
  await expect.poll(() => pageScroll(page)).toBe(half);
});

test("another part of the collection takes the place of the page, at its top: the browser's «Назад» goes to the catalog", async ({
  page,
}) => {
  // Экран низкий: части ниже его края.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 500 });
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const win = page.getByRole('main');
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  const step = () => page.evaluate(() => history.state?.__TSR_index);
  expect(await step()).toBe(2);
  const part = win
    .getByRole('region', { name: 'Все части' })
    .getByRole('link', { name: /^Матрица: Перезагрузка/ });
  await part.scrollIntoViewIfNeeded();
  expect(await pageScroll(page)).toBeGreaterThan(100);
  await part.click();
  await expect(
    win.getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/kinoteka\/movie\/604$/);
  expect(await pageScroll(page)).toBe(0);
  expect(await step()).toBe(2);
  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/liked$/);
});

test('a page keeps its own scroll: a film from the filmography, «Назад», the person where it was', async ({
  page,
}) => {
  // Экран низкий: страница человека прокручивается.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 400 });
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const win = page.getByRole('main');
  await win
    .getByRole('region', { name: 'В ролях' })
    .getByRole('link', { name: /^Киану Ривз/ })
    .click();
  await expect(win.getByRole('heading', { name: 'Киану Ривз' })).toBeVisible();
  const film = win.getByRole('tabpanel').getByRole('link').last();
  await film.scrollIntoViewIfNeeded();
  const scrolled = await pageScroll(page);
  expect(scrolled).toBeGreaterThan(100);
  await film.click();
  await expect(win.getByRole('heading', { name: 'Киану Ривз' })).toBeHidden();
  // Новая страница открывается сверху.
  expect(await pageScroll(page)).toBe(0);
  await page.goBack();
  await expect(win.getByRole('heading', { name: 'Киану Ривз' })).toBeVisible();
  await expect.poll(() => pageScroll(page)).toBe(scrolled);
});

test("a film's page keeps its scroll: a title from «Похожее» at its bottom, «Назад», the film where it was", async ({
  page,
}) => {
  // Экран низкий: «Похожее» далеко под шапкой.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 400 });
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const win = page.getByRole('main');
  const title = win.getByRole('heading', { name: 'Матрица', exact: true });
  const similar = win
    .getByRole('region', { name: 'Похожее' })
    .getByRole('link')
    .last();
  await similar.scrollIntoViewIfNeeded();
  // Роутер помнит прокрутку того, что прислало событие `scroll`, а оно приходит со следующим
  // кадром: щелчок в том же кадре, какого человек не сделает, потерял бы её.
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const scrolled = await pageScroll(page);
  expect(scrolled).toBeGreaterThan(300);
  // Щелчок там, где карточка стоит: свой щелчок Playwright снова прокрутил бы карточку выше
  // этого экрана, и страница осталась бы не там, где измерено.
  await similar.dispatchEvent('click');
  await expect(title).toBeHidden();
  await page.goBack();
  await expect(title).toBeVisible();
  await expect.poll(() => pageScroll(page)).toBe(scrolled);
});
