import type { Page } from '@playwright/test';
import { cards, expect, login, test } from './fixtures';

// A long list draws only the rows near the screen. The top of 250 is the e2e's long list.

// The TV's remote: the browser's own spatial navigation moves the focus with the arrows.
test.use({ launchOptions: { args: ['--enable-spatial-navigation'] } });

const pageScroll = (page: Page) => page.evaluate(() => Math.round(scrollY));

/** The focused element: a card of the list, or what else has the focus. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    const card = el?.closest('main a[href]');
    return card
      ? (card.getAttribute('aria-label') ?? card.textContent)
      : `не карточка: ${el?.tagName}`;
  });

async function openTop(page: Page) {
  await page.goto('?top=film');
  await login(page);
  await expect(cards(page).first()).toBeVisible();
}

test('the top of 250 draws only the rows near the screen', async ({ page }) => {
  await openTop(page);
  const drawn = await cards(page).count();
  expect(drawn).toBeGreaterThan(0);
  expect(drawn).toBeLessThan(100);
  // At the bottom, the last title is there.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(
    page.getByRole('main').getByRole('link', { name: /№ 250 в топе/ }),
  ).toBeInViewport();
  expect(await cards(page).count()).toBeLessThan(100);
});

test('the remote walks the top down and up row by row: the focus is always on a card', async ({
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
  // Sixty presses go a long way down: past the rows drawn at the start.
  expect(down).toBeGreaterThan(3000);
  await expect(page.locator(':focus')).toBeInViewport();
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('ArrowUp');
    expect(await focused(page)).not.toMatch(/^не карточка/);
  }
  expect(await pageScroll(page)).toBeLessThan(down);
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
  // The next card of the row, not the start of the page.
  expect(await focused(page)).not.toMatch(/^не карточка/);
  expect(await focused(page)).not.toBe(name);
});

test('a list of the left column over a window, then «Назад» twice: the top is back where it was scrolled', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'the left column is a computer’s');
  await openTop(page);
  // Deep enough that the first rows are no longer drawn; the first card wholly in sight.
  await page.evaluate(() => scrollTo(0, 2500));
  const firstInSight = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll('main a[href]')]
          .find((a) => a.getBoundingClientRect().top >= 0)
          ?.getAttribute('href') ?? '',
    );
  // The rows there are drawn a frame after the scroll.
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
  const win = page.getByRole('dialog');
  await expect(win.getByRole('heading', { level: 2 })).toBeVisible();
  await page
    .getByRole('link', { name: /^Напотом \d+$/ })
    .first()
    .click();
  await expect(win).toBeHidden();
  await expect(page).toHaveURL(/\?st=later/);
  await page.goBack();
  await expect(win.getByRole('heading', { level: 2 })).toBeVisible();
  await page.goBack();
  await expect(win).toBeHidden();
  await expect(page).toHaveURL(/\?top=film$/);
  await expect.poll(() => pageScroll(page)).toBe(scrolled);
  await expect(deep).toBeInViewport();
});
