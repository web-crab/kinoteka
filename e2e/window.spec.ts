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

test("a person's awards: on a computer down to the photo's bottom, on a phone a strip under the photo", async ({
  page,
}) => {
  await page.goto('person/2975');
  await login(page);
  const win = page.getByRole('dialog');
  const cards = win
    .getByRole('region', { name: 'Награды' })
    .getByRole('listitem');
  await expect(cards.first()).toBeVisible();
  const photo = (await win.getByTestId('person-photo').boundingBox())!;
  const card = (await cards.first().boundingBox())!;
  const poster = (await cards.first().locator('img').boundingBox())!;
  if (wide(page)) {
    // Taller cards, the bottom on the photo's; the poster as tall as the card lets it.
    expect(card.y + card.height).toBeCloseTo(photo.y + photo.height, 0);
    expect(card.y).toBeGreaterThan(photo.y);
    expect(poster.height).toBeGreaterThan(card.height - 30);
    expect(poster.width / poster.height).toBeCloseTo(2 / 3, 1);
  } else {
    expect(card.y).toBeGreaterThan(photo.y + photo.height);
    expect(poster.width).toBeCloseTo(56, 0);
  }
});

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

test('the frames: a row at the bottom, the whole screen on a click, ← → and the sides (a swipe on a phone), Esc back to the window', async ({
  page,
}) => {
  const win = await openMatrix(page);
  const frames = win.getByRole('region', { name: 'Кадры' });
  await frames.scrollIntoViewIfNeeded();
  // One row: four on a computer, three on a phone.
  const tiles = frames.getByRole('button');
  await expect(tiles).toHaveCount(wide(page) ? 4 : 3);
  const tops = await tiles.evaluateAll((all) =>
    all.map((t) => t.getBoundingClientRect().top),
  );
  expect(new Set(tops).size).toBe(1);
  await expect(tiles.last()).toHaveText(wide(page) ? '+15' : '+16');
  // The last part of the window, after «Похожее».
  const similar = (await win
    .getByRole('region', { name: 'Похожее' })
    .boundingBox())!;
  expect((await frames.boundingBox())!.y).toBeGreaterThan(
    similar.y + similar.height,
  );

  await tiles.nth(1).click();
  const viewer = page.getByRole('dialog', { name: 'Кадры' });
  await expect(viewer).toBeVisible();
  await expect(page).toHaveURL(/\/movie\/603\/stills\?(.*&)?n=2/);
  await expect(viewer.getByText('2 / 19')).toBeVisible();
  // Each frame has the whole screen; the one opened is in it.
  const slide = (n: number) => viewer.locator('img').nth(n).locator('..');
  const size = page.viewportSize()!;
  await expect(slide(1)).toBeInViewport({ ratio: 1 });
  expect((await slide(1).boundingBox())!.width).toBeCloseTo(size.width, 0);

  await page.keyboard.press('ArrowRight');
  await expect(viewer.getByText('3 / 19')).toBeVisible();
  await expect(slide(2)).toBeInViewport({ ratio: 1 });
  const next = viewer.getByRole('button', { name: 'Следующий кадр' });
  if (wide(page)) {
    // 30 % of the screen at each side turns the frame.
    expect((await next.boundingBox())!.width).toBeCloseTo(size.width * 0.3, 0);
    await next.click({ position: { x: 20, y: size.height / 2 } });
    await expect(viewer.getByText('4 / 19')).toBeVisible();
    await viewer.getByRole('button', { name: 'Предыдущий кадр' }).click();
    await page.keyboard.press('ArrowLeft');
    await expect(viewer.getByText('2 / 19')).toBeVisible();
  } else {
    // A phone swipes: no sides over the frame, and where the frames come to rest is the number.
    await expect(next).toBeHidden();
    await page.mouse.move(size.width / 2, size.height / 2);
    await page.mouse.wheel(size.width, 0);
    await expect(viewer.getByText('4 / 19')).toBeVisible();
    await expect(slide(3)).toBeInViewport({ ratio: 1 });
  }

  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(page).toHaveURL(/\/movie\/603(\?|$)/);
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
});

test('a frame under the pointer, as a card: it lifts in a ring and grows inside it; pressed, it gives', async ({
  page,
}) => {
  test.skip(!wide(page), 'a computer: a phone has no pointer');
  const win = await openMatrix(page);
  const tile = win
    .getByRole('region', { name: 'Кадры' })
    .getByRole('button', { name: 'Кадр 1 из 19' });
  await tile.scrollIntoViewIfNeeded();
  const frame = tile.locator(':scope > span');
  const ring = frame.locator(':scope > :nth-child(2)');
  await expect(ring).toHaveCSS('opacity', '0');
  await tile.hover();
  await expect(frame).toHaveCSS('translate', '0px -2.5px');
  await expect(ring).toHaveCSS('opacity', '1');
  await expect(tile.locator('img')).toHaveCSS('scale', '1.05');
  await page.mouse.down();
  await expect(frame).toHaveCSS('scale', '0.99');
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Кадры' })).toBeVisible();
});

test('the open frames: a strip of all of them under the frame, as in Telegram; the buttons answer the pointer', async ({
  page,
}) => {
  await openMatrix(page);
  await page.goto('movie/603/stills?n=3');
  const viewer = page.getByRole('dialog', { name: 'Кадры' });
  const strip = viewer.getByRole('group', { name: 'Все кадры' });
  const current = strip.locator('[aria-current]');
  await expect(current).toHaveAccessibleName('Кадр 3 из 19');
  // Under the frame, not over it.
  const slide = viewer.locator('img').nth(2).locator('..');
  const frameBox = (await slide.boundingBox())!;
  const stripBox = (await strip.boundingBox())!;
  expect(stripBox.y).toBeGreaterThanOrEqual(frameBox.y + frameBox.height);
  // As in Telegram: the open one whole and bright, the others narrow and dim until the
  // pointer comes.
  const width = async (l: typeof current) => (await l.boundingBox())!.width;
  await expect(current.locator('img')).toHaveCSS('opacity', '1');
  const other = strip.getByRole('button', { name: 'Кадр 15 из 19' });
  await other.scrollIntoViewIfNeeded();
  expect(await width(other)).toBeLessThan((await width(current)) * 0.6);
  await expect(other.locator('img')).toHaveCSS('opacity', '0.6');
  if (wide(page)) {
    await other.hover();
    await expect(other.locator('img')).toHaveCSS('opacity', '1');
  }
  await other.click();
  await expect(viewer.getByText('15 / 19')).toBeVisible();
  await expect(current).toHaveAccessibleName('Кадр 15 из 19');
  // The strip keeps the open one in sight.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(current).toHaveAccessibleName('Кадр 17 из 19');
  await expect(current).toBeInViewport({ ratio: 1 });

  if (!wide(page)) return;
  const close = viewer.getByRole('button', { name: 'Закрыть' });
  const idle = await close.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  await close.hover();
  await expect(close).not.toHaveCSS('background-color', idle);
  const side = viewer.getByRole('button', { name: 'Следующий кадр' });
  const shade = side.locator(':scope > :first-child');
  const arrow = side.locator(':scope > :last-child');
  const icon = arrow.locator('svg');
  // A bare arrow, half seen: no ring, no ground; whole under the pointer.
  await expect(arrow).toHaveCSS('border-top-width', '0px');
  await expect(arrow).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(arrow).toHaveCSS('opacity', '0.6');
  await expect(shade).toHaveCSS('opacity', '0');
  await side.hover();
  await expect(shade).toHaveCSS('opacity', '1');
  await expect(arrow).toHaveCSS('opacity', '1');
  await expect(icon).toHaveCSS('scale', '1.05');
  await page.mouse.down();
  await expect(icon).toHaveCSS('scale', '0.95');
  await page.mouse.up();
  await expect(viewer.getByText('18 / 19')).toBeVisible();
});
