import type { Page } from '@playwright/test';
import { cards, expect, login, test } from './fixtures';

// Длинный список рисует только строки у экрана. Здесь это топ-250.

// Пульт телевизора: фокус стрелками двигает пространственная навигация самого браузера.
test.use({ launchOptions: { args: ['--enable-spatial-navigation'] } });

const pageScroll = (page: Page) => page.evaluate(() => Math.round(scrollY));

/** Что в фокусе: карточка списка или что-то другое. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    const card = el?.closest('main a[href]');
    return card
      ? (card.getAttribute('aria-label') ?? card.textContent)
      : `не карточка: ${el?.tagName}`;
  });

async function openTop(page: Page) {
  await page.goto('top?kind=film');
  await login(page);
  await expect(cards(page).first()).toBeVisible();
}

test('the top of 250 draws only the rows near the screen', async ({ page }) => {
  await openTop(page);
  const drawn = await cards(page).count();
  expect(drawn).toBeGreaterThan(0);
  expect(drawn).toBeLessThan(100);
  // Внизу — последняя запись.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(
    page.getByRole('main').getByRole('link', { name: /№ 250 в топе/ }),
  ).toBeInViewport();
  expect(await cards(page).count()).toBeLessThan(100);
});

test('the remote walks the top down and up row by row: the focus is always on a card, above the first row on a filter', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await openTop(page);
  await cards(page).first().focus();
  const first = await focused(page);
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('ArrowDown');
    expect(await focused(page)).not.toMatch(/^не карточка/);
  }
  const down = await pageScroll(page);
  // Шестьдесят нажатий уводят далеко: за строки, нарисованные вначале.
  expect(down).toBeGreaterThan(3000);
  await expect(page.locator(':focus')).toBeInViewport();
  // Вверх — по карточкам до первой строки, над ней чипы фильтров.
  const chip = page.locator('[aria-label="Фильтры"] button:focus');
  let last = '';
  for (let i = 0; i < 80 && !(await chip.count()); i++) {
    last = await focused(page);
    expect(last).not.toMatch(/^не карточка/);
    await page.keyboard.press('ArrowUp');
  }
  await expect(chip).toHaveCount(1);
  expect(last).toBe(first);
  await expect(page.locator(':focus')).toBeInViewport();
  expect(first).not.toMatch(/^не карточка/);
});

test('a focused card scrolled far away keeps the focus: Tab goes on from it', async ({
  page,
}) => {
  await openTop(page);
  const card = cards(page).nth(1);
  const name =
    (await card.getAttribute('aria-label')) ?? (await card.textContent());
  await card.focus();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => pageScroll(page)).toBeGreaterThan(3000);
  expect(await focused(page)).toBe(name);
  await page.keyboard.press('Tab');
  // Следующая карточка ряда, а не начало страницы.
  expect(await focused(page)).not.toMatch(/^не карточка/);
  expect(await focused(page)).not.toBe(name);
});

test('a film, a list of the left column, then «Назад» twice: the top is back where it was scrolled', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'the left column is a computer’s');
  await openTop(page);
  // Так глубоко, что первых строк уже нет; берётся первая карточка, видная целиком.
  await page.evaluate(() => scrollTo(0, 2500));
  const firstInSight = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll('main a[href]')]
          .find((a) => a.getBoundingClientRect().top >= 0)
          ?.getAttribute('href') ?? '',
    );
  // Строки там рисуются кадром позже прокрутки.
  await expect.poll(firstInSight).not.toBe('');
  const href = await firstInSight();
  const deep = page.locator(`main a[href="${href}"]`);
  await expect(deep).toBeInViewport();
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  const scrolled = await pageScroll(page);
  await deep.click();
  const win = page.getByRole('main');
  await expect(win.getByRole('heading', { level: 2 })).toBeVisible();
  await page
    .getByRole('link', { name: /^Напотом \d+$/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/later$/);
  await page.goBack();
  await expect(win.getByRole('heading', { level: 2 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/top\?kind=film$/);
  await expect.poll(() => pageScroll(page)).toBe(scrolled);
  await expect(deep).toBeInViewport();
});
