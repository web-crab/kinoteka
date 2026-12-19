import type { Page } from '@playwright/test';
import { expect, login, statusTab, test } from './fixtures';

const wide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

/** The Matrix from the Топчик list. */
async function openMatrix(page: Page) {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Матрица 1999/ })
    .click();
  const win = page.getByRole('dialog');
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  return win;
}

test('a window and a sheet appear at once: nothing slides or fades in', async ({
  page,
}) => {
  const win = await openMatrix(page);
  await expect(win).toHaveCSS('transition-duration', '0s');
  await page.goto('settings');
  const sheet = page.locator('dialog[open]');
  await expect(sheet.locator('[data-sheet-panel]')).toHaveCSS(
    'transition-duration',
    '0s',
  );
  expect(
    await sheet.evaluate(
      (el) => getComputedStyle(el, '::backdrop').transitionDuration,
    ),
  ).toBe('0s');
});

test('a film window: a list, a tag, a person with awards, back, Esc', async ({
  page,
}) => {
  const win = await openMatrix(page);

  const lists = win.getByRole('group', { name: 'Список' });
  await lists.getByRole('button', { name: 'Пойдет' }).click();
  await expect(lists.getByRole('button', { name: 'Пойдет' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('status')).toHaveText('«Матрица» → Пойдет');

  await win.getByRole('button', { name: 'Тег', exact: true }).click();
  const menu = page.getByRole('group', { name: 'Теги фильма' });
  // The box is drawn; a person clicks the row's text.
  await menu.getByText('с друзьями', { exact: true }).click();
  await expect(
    menu.getByRole('checkbox', { name: 'с друзьями' }),
  ).toBeChecked();
  await expect(
    win.getByRole('button', { name: 'с друзьями', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(win).toBeVisible();

  await win
    .getByRole('region', { name: 'В ролях' })
    .getByRole('link', { name: /^Лоренс Фишбёрн/ })
    .click();
  await expect(
    win.getByRole('heading', { name: 'Лоренс Фишбёрн' }),
  ).toBeVisible();
  await expect(
    win
      .getByRole('region', { name: 'Награды' })
      .getByRole('link', { name: /Дети Мисс Эверс/ }),
  ).toBeVisible();

  await win.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?st=liked$/);
});

test('the lists of a film and the jobs of a person: one switch 40 px high, lit under the pointer, pressed in', async ({
  page,
}) => {
  test.skip(
    !wide(page),
    'a computer: on a phone the lists are five cells, the icon over the name',
  );
  const win = await openMatrix(page);
  const lists = win.getByRole('group', { name: 'Список' });
  expect((await lists.boundingBox())?.height).toBe(40);
  const miss = lists.getByRole('button', { name: 'Мимо' });
  await expect(miss).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await miss.hover();
  await expect(miss).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  await win
    .getByRole('region', { name: 'В ролях' })
    .getByRole('link', { name: /^Киану Ривз/ })
    .click();
  const jobs = win.getByRole('tablist', { name: 'Профессии' });
  expect((await jobs.boundingBox())?.height).toBe(40);
  const name = await jobs
    .getByRole('tab', { selected: false })
    .first()
    .textContent();
  const other = jobs.getByRole('tab', { name: name ?? '', exact: true });
  await expect(other).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await other.hover();
  await expect(other).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.mouse.down();
  await expect(other).toHaveCSS('scale', '0.97');
  await page.mouse.up();
  await expect(other).toHaveAttribute('aria-selected', 'true');
});

test('a person card under the pointer, as a title card: the photo lifts in a ring and grows inside it', async ({
  page,
}) => {
  const win = await openMatrix(page);
  const card = win
    .getByRole('region', { name: 'В ролях' })
    .getByRole('link', { name: /^Киану Ривз/ });
  const photo = card.getByTestId('person-photo');
  const frame = photo.locator('..');
  const ring = frame.locator(':scope > :last-child');
  await expect(ring).toHaveCSS('opacity', '0');
  await card.hover();
  await expect(frame).toHaveCSS('translate', '0px -2.5px');
  await expect(ring).toHaveCSS('opacity', '1');
  await expect(photo.locator('img')).toHaveCSS('scale', '1.05');
  await page.mouse.down();
  await expect(frame).toHaveCSS('scale', '0.99');
});

test('on a computer the window stands right of the left column, which still works', async ({
  page,
}) => {
  test.skip(!wide(page), 'a computer');
  const win = await openMatrix(page);
  const box = await win.boundingBox();
  expect(box).toMatchObject({ x: 248, y: 0, height: 800 });
  const poster = await win.getByTestId('window-poster').boundingBox();
  expect(poster?.width).toBeCloseTo(181, -0.5);
  expect(poster?.height).toBeCloseTo(271, -0.5);
  const cast = await win.getByRole('region', { name: 'В ролях' }).boundingBox();
  expect(poster!.y).toBeLessThan(cast!.y);

  await statusTab(page, 'Напотом').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?st=later$/);
  await expect(
    page.getByRole('main').getByRole('heading', { level: 2 }).first(),
  ).toHaveText(/^Напотом/);
});

test('on a phone the window covers the screen; «←» is a step back', async ({
  page,
}) => {
  test.skip(wide(page), 'a phone');
  const win = await openMatrix(page);
  const box = await win.boundingBox();
  expect(box).toMatchObject({ x: 0, y: 0, width: 390 });
  const poster = await win.getByTestId('window-poster').boundingBox();
  expect(poster?.width).toBeCloseTo(113, -0.5);
  // The bar of lists at the bottom is under the window.
  expect(
    await page.evaluate(() =>
      Boolean(
        document
          .elementFromPoint(195, innerHeight - 20)
          ?.closest('[data-window]'),
      ),
    ),
  ).toBe(true);

  await win.getByRole('link', { name: 'Режиссёр Лана Вачовски' }).click();
  await expect(
    win.getByRole('heading', { name: 'Лана Вачовски' }),
  ).toBeVisible();
  await win.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await win.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?st=liked$/);
});

test('a remote: Enter on a card opens its window, Esc brings the focus back to the card', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  const card = page
    .getByRole('main')
    .getByRole('link', { name: /^Матрица 1999/ });
  await card.focus();
  await page.keyboard.press('Enter');
  const win = page.getByRole('dialog');
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(win).toBeHidden();
  await expect(card).toBeFocused();
});
