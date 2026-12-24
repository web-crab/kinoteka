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
  await lists.getByRole('button', { name: 'Смотрено' }).click();
  await expect(lists.getByRole('button', { name: 'Смотрено' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('status')).toHaveText('«Матрица» → Смотрено');

  await win.getByRole('button', { name: 'Тег', exact: true }).click();
  const menu = page.getByRole('group', { name: 'Теги фильма' });
  // The focus on the first chip, in no field: a TV brings up no keyboard.
  await expect(
    menu.getByRole('button', { name: 'пересмотреть' }),
  ).toBeFocused();
  await expect(win.getByRole('textbox')).toHaveCount(0);
  // Tab goes to the next chip (the TV's browser moves it by arrows); Enter puts the tag on.
  await page.keyboard.press('Tab');
  const friends = menu.getByRole('button', { name: 'с друзьями' });
  await expect(friends).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(friends).toHaveAttribute('aria-pressed', 'true');
  // The title's own chip is a link to every title with the tag.
  await expect(
    win.getByRole('link', { name: 'С друзьями', exact: true }),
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

  await page.keyboard.press('Escape');
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?st=liked$/);
});

test('the cast: up to 7 in a row, 120 px at least, two rows of them (three of two on a phone), «Все» shows the rest', async ({
  page,
}) => {
  test.skip(!wide(page), 'the test sets the widths itself');
  const win = await openMatrix(page);
  const faces = win.getByRole('region', { name: 'В ролях' }).getByRole('link');
  await expect(faces).not.toHaveCount(0);
  // Screen width, faces in a row, rows.
  for (const [width, row, rows] of [
    [390, 2, 3],
    [600, 4, 2],
    [1024, 5, 2],
    [1150, 6, 2],
    [1280, 7, 2],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect(faces, `${width} px`).toHaveCount(row * rows);
    const boxes = await faces.evaluateAll((all) =>
      all.map((f) => {
        const { top, width } = f.getBoundingClientRect();
        return { top: Math.round(top), width };
      }),
    );
    expect(new Set(boxes.map((b) => b.top)).size, `${width} px`).toBe(rows);
    for (const b of boxes) expect(b.width).toBeGreaterThanOrEqual(120);
  }
  // At 1280 px all 14 fit: no button. On a phone «Все 14» shows the rest and «Свернуть»
  // folds them again.
  const all = win.getByRole('button', { name: 'Все 14' });
  await expect(all).toBeHidden();
  await page.setViewportSize({ width: 390, height: 800 });
  await all.click();
  await expect(faces).toHaveCount(14);
  await win.getByRole('button', { name: 'Свернуть' }).click();
  await expect(faces).toHaveCount(6);
});

test('the tags sheet from the menu opens with no field in focus', async ({
  page,
}) => {
  const win = await openMatrix(page);
  await win.getByRole('button', { name: 'Тег', exact: true }).click();
  await page
    .getByRole('group', { name: 'Теги фильма' })
    .getByRole('button', { name: 'Изменить теги…' })
    .click();
  const sheet = page.getByRole('dialog', { name: 'Теги' });
  // The dialog focuses its first field, and a TV brings up the keyboard for it.
  await expect(sheet.getByRole('heading', { name: 'Теги' })).toBeFocused();
});

test('on a computer the window stands right of the left column, which still works', async ({
  page,
}) => {
  test.skip(!wide(page), 'a computer');
  const win = await openMatrix(page);
  const box = await win.boundingBox();
  expect(box).toMatchObject({ x: 248, y: 0, height: 800 });
  const poster = await win.getByTestId('window-poster').boundingBox();
  const cast = await win.getByRole('region', { name: 'В ролях' }).boundingBox();
  expect(poster!.y).toBeLessThan(cast!.y);

  await statusTab(page, 'Напотом').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?st=later$/);
  await expect(
    page.getByRole('main').getByRole('heading', { level: 2 }).first(),
  ).toHaveText(/^Напотом/);
});

test('on a phone the window covers the screen; Esc is a step back', async ({
  page,
}) => {
  test.skip(wide(page), 'a phone');
  const win = await openMatrix(page);
  const box = await win.boundingBox();
  expect(box).toMatchObject({ x: 0, y: 0, width: 390 });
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

  await win.getByRole('link', { name: 'Лана Вачовски' }).click();
  await expect(
    win.getByRole('heading', { name: 'Лана Вачовски' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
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
  // One row, as many as the grid has columns: five at 1280 px, two on a phone.
  const tiles = frames.getByRole('button');
  await expect(tiles).toHaveCount(wide(page) ? 5 : 2);
  const tops = await tiles.evaluateAll((all) =>
    all.map((t) => t.getBoundingClientRect().top),
  );
  expect(new Set(tops).size).toBe(1);
  await expect(tiles.last()).toHaveText(wide(page) ? '+14' : '+17');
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

test('the open frames: a strip of all of them under the frame, as in Telegram; a click opens another, the open one stays in sight', async ({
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
  const other = strip.getByRole('button', { name: 'Кадр 15 из 19' });
  await other.scrollIntoViewIfNeeded();
  await other.click();
  await expect(viewer.getByText('15 / 19')).toBeVisible();
  await expect(current).toHaveAccessibleName('Кадр 15 из 19');
  // The strip keeps the open one in sight.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(current).toHaveAccessibleName('Кадр 17 из 19');
  await expect(current).toBeInViewport({ ratio: 1 });
});

test('the header scrolled away leaves a thin bar at the top: the title and the lists, which still work', async ({
  page,
}) => {
  const win = await openMatrix(page);
  const bar = win.getByRole('toolbar', { name: 'Шапка окна' });
  await expect(bar).toHaveCount(0);
  await win.getByRole('region', { name: 'Кадры' }).scrollIntoViewIfNeeded();
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Матрица');
  const panel = (await win.boundingBox())!;
  // Once it has slid in.
  await expect(async () => {
    const box = (await bar.boundingBox())!;
    expect(box.y).toBeCloseTo(panel.y, 0);
    expect(box.width).toBeCloseTo(panel.width, 0);
    expect(box.height).toBeLessThan(70);
  }).toPass();
  await bar.getByRole('button', { name: 'Смотрено' }).click();
  await expect(bar.getByRole('button', { name: 'Смотрено' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // Back at the header, the bar goes.
  await win
    .getByRole('heading', { name: 'Матрица', exact: true })
    .scrollIntoViewIfNeeded();
  await expect(bar).toHaveCount(0);
});

test('the arrows walk the list the window was opened from; Esc still closes the window', async ({
  page,
}) => {
  const win = await openMatrix(page);
  const hrefs = await page
    .getByRole('main')
    .getByRole('link')
    .evaluateAll((links) =>
      links
        .map((a) => a.getAttribute('href') ?? '')
        .filter((href) => /\/(movie|tv)\/\d+/.test(href))
        .map((href) => /\/(?:movie|tv)\/\d+/.exec(href)![0]),
    );
  const at = hrefs.findIndex((href) => href === '/movie/603');
  expect(at).toBeGreaterThanOrEqual(0);
  const next = hrefs[at + 1] ?? null;
  const arrow = win.getByRole('button', {
    name: next ? 'Следующая в списке' : 'Предыдущая в списке',
  });
  await arrow.click();
  await expect(page).toHaveURL(
    new RegExp(`${next ?? hrefs[at - 1]}\\?st=liked$`),
  );
  await page.keyboard.press('Escape');
  await expect(win).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?st=liked$/);
});

test('the seasons of a series: one row of posters under the header, «Все» for the rest; a season shows its cast, «Назад» leaves the window', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Брошено').click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Игра престолов/ })
    .click();
  const win = page.getByRole('dialog');
  const seasons = win.getByRole('region', { name: 'Сезоны' });
  const posters = seasons.getByRole('button', { name: /^\d+ сезон/ });
  // Eight seasons: seven in a row on a computer, four on a phone, the rest by the button.
  await expect(posters).toHaveCount(wide(page) ? 7 : 4);
  const boxes = await posters.evaluateAll((all) =>
    all.map((b) => Math.round(b.getBoundingClientRect().top)),
  );
  expect(new Set(boxes).size).toBe(1);
  const about = win.getByRole('region', { name: 'О чём' });
  expect((await seasons.boundingBox())!.y).toBeLessThan(
    (await about.boundingBox())!.y,
  );
  await seasons.getByRole('button', { name: /^Все 8/ }).click();
  await expect(posters).toHaveCount(8);

  await posters.first().click();
  await expect(page).toHaveURL(/season=1/);
  await expect(
    win.getByRole('region', { name: 'В ролях' }).getByText('Шон Бин'),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).not.toHaveURL(/season=/);
});

test('a season past the first row, opened by a link: the rows stay open when another is chosen', async ({
  page,
}) => {
  await page.goto('tv/1399?season=8');
  await login(page);
  const seasons = page
    .getByRole('dialog')
    .getByRole('region', { name: 'Сезоны' });
  const posters = seasons.getByRole('button', { name: /^\d+ сезон/ });
  await expect(posters).toHaveCount(8);
  await expect(posters.last()).toHaveAttribute('aria-pressed', 'true');
  await expect(seasons.getByRole('button', { name: 'Свернуть' })).toBeVisible();
  await posters.nth(1).click();
  await expect(posters.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(posters).toHaveCount(8);
  // Only the button folds the rows.
  await seasons.getByRole('button', { name: 'Свернуть' }).click();
  await expect(posters).not.toHaveCount(8);
});
