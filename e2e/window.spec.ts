import type { Page } from '@playwright/test';
import { expect, login, statusTab, test } from './fixtures';

const wide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

/** «Матрица» из списка «Топчик». */
async function openMatrix(page: Page) {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Матрица 1999/ })
    .click();
  const win = page.getByRole('main');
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
  const win = page.getByRole('main');
  const cards = win
    .getByRole('region', { name: 'Награды' })
    .getByRole('listitem');
  await expect(cards.first()).toBeVisible();
  const photo = (await win.getByTestId('person-photo').boundingBox())!;
  const card = (await cards.first().boundingBox())!;
  const poster = (await cards.first().locator('img').boundingBox())!;
  if (wide(page)) {
    // Карточки выше, низ — у низа фото; постер такой высоты, какую даёт карточка.
    expect(card.y + card.height).toBeCloseTo(photo.y + photo.height, 0);
    expect(card.y).toBeGreaterThan(photo.y);
    expect(poster.height).toBeGreaterThan(card.height - 30);
    expect(poster.width / poster.height).toBeCloseTo(2 / 3, 1);
  } else {
    expect(card.y).toBeGreaterThan(photo.y + photo.height);
    expect(poster.width).toBeCloseTo(56, 0);
  }
});

test("a film's page: a list, a tag, a person with awards, «Назад» twice", async ({
  page,
}) => {
  const win = await openMatrix(page);

  const lists = win.getByRole('group', { name: 'Список' });
  await lists.getByRole('button', { name: 'Смотрено' }).click();
  await expect(lists.getByRole('button', { name: 'Смотрено' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await win.getByRole('button', { name: 'Тег', exact: true }).click();
  const menu = page.getByRole('group', { name: 'Теги фильма' });
  // Фокус на первом чипе, а не в поле: на телевизоре клавиатура не выезжает.
  await expect(
    menu.getByRole('button', { name: 'пересмотреть' }),
  ).toBeFocused();
  await expect(win.getByRole('textbox')).toHaveCount(0);
  // Tab ведёт к следующему чипу (браузер телевизора — стрелками), Enter ставит тег.
  await page.keyboard.press('Tab');
  const friends = menu.getByRole('button', { name: 'с друзьями' });
  await expect(friends).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(friends).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  // Чип самой записи — ссылка на все записи с этим тегом; под открытым меню его не видно.
  await expect(
    win.getByRole('link', { name: 'С друзьями', exact: true }),
  ).toBeVisible();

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
      .getByRole('link', { name: /Дети мисс Эверс/ }),
  ).toBeVisible();

  await page.goBack();
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/liked$/);
});

test('the cast: up to 7 in a row, 120 px at least, two rows of them, «Все» shows the rest; on a phone one row to swipe', async ({
  page,
}) => {
  test.skip(!wide(page), 'the test sets the widths itself');
  const win = await openMatrix(page);
  const faces = win.getByRole('region', { name: 'В ролях' }).getByRole('link');
  await expect(faces).not.toHaveCount(0);
  // Ширина экрана, лиц в ряду, рядов.
  for (const [width, row, rows] of [
    [700, 5, 2],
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
  // На 1280 px помещаются все 14: кнопки нет. Уже «Все 14» показывает остальных, а «Свернуть»
  // снова их прячет.
  const all = win.getByRole('button', { name: 'Все 14' });
  await expect(all).toBeHidden();
  await page.setViewportSize({ width: 700, height: 800 });
  await all.click();
  await expect(faces).toHaveCount(14);
  await win.getByRole('button', { name: 'Свернуть' }).click();
  await expect(faces).toHaveCount(10);
  // На телефоне все в одном ряду, и последний за его краем.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(faces).toHaveCount(14);
  await expect(all).toBeHidden();
  const [first, last] = await Promise.all([
    faces.first().boundingBox(),
    faces.last().boundingBox(),
  ]);
  expect(last!.y).toBe(first!.y);
  expect(last!.x).toBeGreaterThan(390);
});

test('on a computer the page stands right of the left column, which still works', async ({
  page,
}) => {
  test.skip(!wide(page), 'a computer');
  const win = await openMatrix(page);
  const box = await win.boundingBox();
  expect(box).toMatchObject({ x: 248, y: 0 });
  const poster = await win.getByTestId('title-poster').boundingBox();
  const cast = await win.getByRole('region', { name: 'В ролях' }).boundingBox();
  expect(poster!.y).toBeLessThan(cast!.y);

  await statusTab(page, 'Напотом').click();
  await expect(page).toHaveURL(/\/kinoteka\/later$/);
  await expect(
    page.getByRole('main').getByRole('heading', { level: 2 }).first(),
  ).toHaveText(/^Напотом/);
});

test('on a phone the page has the whole screen; «Назад» is a step back', async ({
  page,
}) => {
  test.skip(wide(page), 'a phone');
  const win = await openMatrix(page);
  const box = await win.boundingBox();
  expect(box).toMatchObject({ x: 0, y: 0, width: 390 });
  // Полосы списков внизу на ней нет.
  await expect(page.getByRole('navigation', { name: 'Списки' })).toBeHidden();

  await win.getByRole('link', { name: 'Лана Вачовски' }).click();
  await expect(
    win.getByRole('heading', { name: 'Лана Вачовски' }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/liked$/);
});

test('a remote: Enter on a card opens its page, «Назад» brings the focus back to the card', async ({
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
  const win = page.getByRole('main');
  await expect(
    win.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeFocused();
  await page.goBack();
  await expect(card).toBeFocused();
});

test('a click past an open menu only closes it: the button under it is not pressed', async ({
  page,
}) => {
  const win = await openMatrix(page);
  const lists = win.getByRole('group', { name: 'Список' });
  const dropped = lists.getByRole('button', { name: 'Брошено' });
  await win.getByRole('button', { name: 'Тег', exact: true }).click();
  const menu = page.getByRole('group', { name: 'Теги фильма' });
  await expect(menu).toBeVisible();
  const box = (await dropped.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(menu).toBeHidden();
  await expect(dropped).toHaveAttribute('aria-pressed', 'false');
  await dropped.click();
  await expect(dropped).toHaveAttribute('aria-pressed', 'true');
});

test('the frames: the whole screen on a click, ← → and the sides (a swipe on a phone), Esc back to the page', async ({
  page,
}) => {
  const win = await openMatrix(page);
  const frames = win.getByRole('region', { name: 'Кадры' });
  await frames.scrollIntoViewIfNeeded();
  const tiles = frames.getByRole('button');
  await tiles.nth(1).click();
  const viewer = page.getByRole('dialog', { name: 'Кадры' });
  await expect(viewer).toBeVisible();
  await expect(page).toHaveURL(/\/movie\/603\/stills\?(.*&)?n=2/);
  await expect(viewer.getByText('2 / 19')).toBeVisible();
  // У каждого кадра весь экран; на виду — открытый.
  const slide = (n: number) =>
    viewer.locator('img:not([sizes="72px"])').nth(n).locator('..');
  const size = page.viewportSize()!;
  await expect(slide(1)).toBeInViewport({ ratio: 1 });

  await page.keyboard.press('ArrowRight');
  await expect(viewer.getByText('3 / 19')).toBeVisible();
  await expect(slide(2)).toBeInViewport({ ratio: 1 });
  const next = viewer.getByRole('button', { name: 'Следующий кадр' });
  if (wide(page)) {
    await next.click({ position: { x: 20, y: size.height / 2 } });
    await expect(viewer.getByText('4 / 19')).toBeVisible();
    await viewer.getByRole('button', { name: 'Предыдущий кадр' }).click();
    await page.keyboard.press('ArrowLeft');
    await expect(viewer.getByText('2 / 19')).toBeVisible();
  } else {
    // На телефоне листают пальцем: боков над кадром нет, а номер — у кадра, на котором встали.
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
  // Под кадром, а не поверх него.
  const slide = viewer.locator('img:not([sizes="72px"])').nth(2).locator('..');
  const frameBox = (await slide.boundingBox())!;
  const stripBox = (await strip.boundingBox())!;
  expect(stripBox.y).toBeGreaterThanOrEqual(frameBox.y + frameBox.height);
  const other = strip.getByRole('button', { name: 'Кадр 15 из 19' });
  await other.scrollIntoViewIfNeeded();
  await other.click();
  await expect(viewer.getByText('15 / 19')).toBeVisible();
  await expect(current).toHaveAccessibleName('Кадр 15 из 19');
  // Лента держит открытый на виду.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(current).toHaveAccessibleName('Кадр 17 из 19');
  await expect(current).toBeInViewport({ ratio: 1 });
});

test('the header scrolled away leaves a thin bar at the top: the title and the lists, which still work', async ({
  page,
}) => {
  const win = await openMatrix(page);
  const bar = win.getByRole('toolbar', { name: 'Шапка фильма' });
  await expect(bar).toHaveCount(0);
  await win.getByRole('region', { name: 'Похожие' }).scrollIntoViewIfNeeded();
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Матрица');
  const panel = (await win.boundingBox())!;
  // Когда она уже выехала.
  await expect(async () => {
    const box = (await bar.boundingBox())!;
    expect(box.y).toBeCloseTo(0, 0);
    expect(box.width).toBeCloseTo(panel.width, 0);
    expect(box.height).toBeLessThan(70);
  }).toPass();
  await bar.getByRole('button', { name: 'Смотрено' }).click();
  await expect(bar.getByRole('button', { name: 'Смотрено' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // Снова у шапки — полосы нет.
  await win
    .getByRole('heading', { name: 'Матрица', exact: true })
    .scrollIntoViewIfNeeded();
  await expect(bar).toHaveCount(0);
});

test('the arrows walk the list the page was opened from; «Назад» still returns to the list', async ({
  page,
}) => {
  await page.goto('liked');
  await login(page);
  await expect(
    page.getByRole('main').getByRole('link', { name: /^Матрица 1999/ }),
  ).toBeVisible();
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
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Матрица 1999/ })
    .click();
  const arrow = page.getByRole('link', {
    name: next ? 'Следующая в списке' : 'Предыдущая в списке',
  });
  await arrow.click();
  await expect(page).toHaveURL(new RegExp(`${next ?? hrefs[at - 1]}$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/liked$/);
});

test('the seasons of a series: one row of posters under the header, «Все» for the rest; a season shows its cast, «Назад» leaves the page', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Брошено').click();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Игра престолов/ })
    .click();
  const win = page.getByRole('main');
  const seasons = win.getByRole('region', { name: 'Сезоны' });
  const posters = seasons.getByRole('button', { name: /^\d+ сезон/ });
  // Восемь сезонов: на компьютере семь в ряд, на телефоне четыре, остальные по кнопке.
  await expect(posters).toHaveCount(wide(page) ? 7 : 4);
  const boxes = await posters.evaluateAll((all) =>
    all.map((b) => Math.round(b.getBoundingClientRect().top)),
  );
  expect(new Set(boxes).size).toBe(1);
  const about = win.getByRole('region', { name: 'О чём', exact: true });
  expect((await about.boundingBox())!.y).toBeLessThan(
    (await seasons.boundingBox())!.y,
  );
  await seasons.getByRole('button', { name: /^Все 8/ }).click();
  await expect(posters).toHaveCount(8);

  await posters.first().click();
  await expect(page).toHaveURL(/season=1/);
  await expect(
    win.getByRole('region', { name: 'В ролях' }).getByText('Шон Бин'),
  ).toBeVisible();
  await page.goBack();
  await expect(page).not.toHaveURL(/season=/);
});

test('a season past the first row, opened by a link: the rows stay open when another is chosen', async ({
  page,
}) => {
  await page.goto('tv/1399?season=8');
  await login(page);
  const seasons = page
    .getByRole('main')
    .getByRole('region', { name: 'Сезоны' });
  const posters = seasons.getByRole('button', { name: /^\d+ сезон/ });
  await expect(posters).toHaveCount(8);
  await expect(posters.last()).toHaveAttribute('aria-pressed', 'true');
  await expect(seasons.getByRole('button', { name: 'Свернуть' })).toBeVisible();
  await posters.nth(1).click();
  await expect(posters.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(posters).toHaveCount(8);
  // Ряды сворачивает только кнопка.
  await seasons.getByRole('button', { name: 'Свернуть' }).click();
  await expect(posters).not.toHaveCount(8);
});
