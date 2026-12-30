import {
  cards,
  choice,
  expect,
  filters,
  kindTab,
  login,
  reset,
  statusTab,
  test,
} from './fixtures';

// Пульт телевизора: фокус стрелками двигает пространственная навигация самого браузера. Она
// берёт ближайшее в сторону стрелки, а экран телевизора широкий: далёкое в своём ряду
// проигрывает карточке под ним.
test.use({
  launchOptions: { args: ['--enable-spatial-navigation'] },
  viewport: { width: 1920, height: 1080 },
});

test("the remote walks a list's head by rows: along the types to the order, down to the filters' row, along it and down to the cards", async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('liked');
  await login(page);
  await expect(cards(page)).toHaveCount(3);
  const press = (key: string) => page.keyboard.press(key);
  // Что в ряду нажимается, по порядку: чип, который ничего не оставит, — не остановка.
  const stops = filters(page).locator('a:visible, button:enabled:visible');
  const focused = page.locator(':focus');
  const lastType = kindTab(page, 'Мультсериалы');

  // Типы кончаются далеко от порядка справа, третья карточка ближе.
  await lastType.focus();
  await press('ArrowRight');
  await expect(
    page.getByRole('button', { name: 'Порядок: Недавние' }),
  ).toBeFocused();
  await press('ArrowLeft');
  await expect(lastType).toBeFocused();
  // С типа ↓ — ряд фильтров, а не карточка под типом.
  await kindTab(page, 'Фильмы').focus();
  await press('Enter');
  await expect(cards(page)).toHaveCount(2);
  await press('ArrowDown');
  await expect(stops.first()).toBeFocused();
  // → идёт по чипам мимо тех, что не нажимаются, и на конце ряда останавливается: не
  // уходит в карточку далеко под ним.
  const last = (await stops.count()) - 1;
  expect(last).toBeGreaterThan(1);
  for (let i = 1; i <= last; i++) {
    await press('ArrowRight');
    await expect(stops.nth(i)).toBeFocused();
  }
  await press('ArrowRight');
  await expect(stops.nth(last)).toBeFocused();
  // Под рядом — карточки, над ними — ряд.
  await press('ArrowDown');
  await expect(cards(page).and(focused)).toHaveCount(1);
  await press('ArrowUp');
  await expect(stops.and(focused)).toHaveCount(1);
  // «Сбросить» — конец ряда; нажатое, исчезает, и фокус у первого чипа.
  await choice(page, 'Признан').focus();
  await press('Enter');
  await expect(reset(page)).toBeVisible();
  for (let i = await stops.count(); i > 0; i--) await press('ArrowRight');
  await expect(reset(page)).toBeFocused();
  await press('Enter');
  await expect(reset(page)).toBeHidden();
  await expect(stops.first()).toBeFocused();
});

test("the remote reaches «⋯» of a tag's list from the order and walks its menu and its question", async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('tag/с друзьями');
  await login(page);
  await expect(cards(page)).toHaveCount(2);
  const press = (key: string) => page.keyboard.press(key);
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const menu = button('Изменить тег');
  const order = button('Порядок: Недавние');

  // «⋯» стоит справа над порядком: с любого места ряда типов ↑ ведёт к нему, ↓ — назад в ряд.
  await page.getByRole('tab', { name: /^Всё/ }).focus();
  await press('ArrowUp');
  await expect(menu).toBeFocused();
  await press('ArrowDown');
  await expect(order).toBeFocused();
  await press('ArrowUp');
  await expect(menu).toBeFocused();
  await press('Enter');
  await press('ArrowDown');
  await expect(button('Переименовать')).toBeFocused();
  await press('ArrowDown');
  await expect(button('Удалить тег')).toBeFocused();
  await press('Enter');
  // Вопрос начинается с «Отмена»: лишнее нажатие ничего не удалит.
  await expect(button('Отмена')).toBeFocused();
  // Пока вопрос открыт, стрелки из него не уводят.
  await press('ArrowDown');
  await expect(button('Отмена')).toBeFocused();
  await press('ArrowLeft');
  await expect(button('Удалить')).toBeFocused();
  await press('ArrowRight');
  // Пока вопрос открыт, стрелки из него не выводят: под ним кнопка порядка и карточки.
  for (const key of ['ArrowDown', 'ArrowUp', 'ArrowRight']) {
    await press(key);
    await expect(button('Отмена')).toBeFocused();
  }
  await press('Enter');
  await expect(menu).toBeFocused();
});

test('the remote goes down the left column: from the lists to «Ждётся» and on to «Топ-250»', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('liked');
  await login(page);
  await statusTab(page, 'Брошено').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('link', { name: /^Ждётся/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('link', { name: 'Топ-250' })).toBeFocused();
});

test("the remote goes up a scrolled film past its thin bar, back to the page's top", async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('movie/603');
  await login(page);
  const main = page.getByRole('main');
  const bar = main.getByRole('toolbar', { name: 'Шапка фильма' });
  // Под кнопками полосы, справа: над левыми карточками ↑ берёт левую колонку.
  await main.getByRole('link', { name: /^Джо Пантолиано/ }).focus();
  await expect(bar).toBeVisible();
  // У шапки полоса исчезает: фокус пропал бы вместе с ней, и страницу бросило бы вниз.
  const scrolled = () => page.evaluate(() => scrollY);
  for (let i = 0; i < 80 && (await scrolled()) > 0; i++) {
    await page.keyboard.press('ArrowUp');
    await expect(bar.locator(':focus')).toHaveCount(0, { timeout: 1000 });
  }
  expect(await scrolled()).toBe(0);
});

test('the remote goes from the opened reviews down into them and reads one without losing its place', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('movie/603');
  await login(page);
  await page.goto('settings');
  await page.getByLabel('Ключ Кинопоиска').fill('key');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await page.goto('movie/603');
  await page.getByRole('button', { name: 'Рецензии' }).focus();
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Рецензии' });
  const cross = panel.getByRole('button', { name: 'Закрыть' });
  await expect(cross).toBeFocused();
  // Прокрученный к «Закрыть» лист показывал бы рывок вместо выезда.
  expect(await panel.evaluate((sheet) => sheet.scrollLeft)).toBe(0);
  await expect(panel.getByRole('article').first()).toBeVisible();
  // Выехала целиком: пока едет, под стрелкой ничего нет.
  await expect(cross).toBeInViewport({ ratio: 1 });

  await page.keyboard.press('ArrowDown');
  const first = panel.getByRole('article').first();
  await expect(first.getByRole('button', { name: 'Дальше' })).toBeFocused();
  await page.keyboard.press('Enter');
  const collapse = first.getByRole('button', { name: 'Свернуть' });
  await expect(collapse).toBeFocused();
  await expect(collapse).toBeInViewport({ ratio: 1 });
  // Второй раз рецензии уже есть, и панель длиннее экрана с первого кадра.
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(cross).toBeFocused();
  await expect(cross).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('ArrowDown');
  // Дальше — остальные, и короткие без кнопки, до конца списка; на крестик не возвращает.
  const more = panel.getByRole('button', { name: 'Ещё' });
  for (
    let i = 0;
    i < 60 && !(await more.and(page.locator(':focus')).count());
    i++
  ) {
    await page.keyboard.press('ArrowDown');
    await expect(cross).not.toBeFocused();
  }
  await expect(more).toBeFocused();
});

test('the remote starts the home page at the carousel and turns its titles with ← and →', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('');
  await login(page);
  const press = (key: string) => page.keyboard.press(key);
  const carousel = page.getByRole('region', { name: 'Что посмотреть' });
  const shown = carousel.locator('div:not([inert]) > a');
  await expect(shown).toHaveCount(1);
  const names = await carousel.locator('div > a').allTextContents();

  await press('ArrowDown');
  await expect(shown).toBeFocused();
  // Фокус едет вместе со слайдом и не пропадает с ушедшим.
  await press('ArrowRight');
  await expect(shown).toHaveText(names[1]!);
  await expect(shown).toBeFocused();
  await press('ArrowRight');
  await expect(shown).toHaveText(names[2]!);
  await expect(shown).toBeFocused();
  await press('ArrowLeft');
  await expect(shown).toHaveText(names[1]!);
  await press('ArrowLeft');
  await expect(shown).toHaveText(names[0]!);
  await expect(shown).toBeFocused();
  // С первого ← уводит в левую колонку, а не к последнему.
  await press('ArrowLeft');
  await expect(page.getByRole('main').locator(':focus')).toHaveCount(0);
  await expect(page.locator('a:focus, button:focus')).toHaveCount(1);
  await expect(shown).toHaveText(names[0]!);
});

test('the remote walks the shelves of the home page card to card; a shelf’s name is above its first card', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('');
  await login(page);
  const press = (key: string) => page.keyboard.press(key);
  const shelves = page.getByRole('main').locator('section:has(h2)');
  const card = (shelf: number, at: number) =>
    shelves.nth(shelf).locator('h2 ~ div a').nth(at);
  const slide = page
    .getByRole('region', { name: 'Что посмотреть' })
    .locator('div:not([inert]) > a');
  await expect(card(1, 2)).toBeVisible();
  const name = shelves.nth(0).locator('h2 a');

  await card(0, 2).focus();
  await press('ArrowDown');
  await expect(card(1, 2)).toBeFocused();
  await press('ArrowUp');
  await expect(card(0, 2)).toBeFocused();
  await press('ArrowUp');
  await expect(slide).toBeFocused();
  await press('ArrowDown');
  await expect(card(0, 0)).toBeFocused();
  await press('ArrowUp');
  await expect(name).toBeFocused();
  await press('ArrowDown');
  await expect(card(0, 0)).toBeFocused();
  await press('ArrowUp');
  await press('ArrowUp');
  await expect(slide).toBeFocused();
  // Под последней полкой ничего нет: браузер увёл бы вбок, к «Настройкам» внизу колонки.
  const last = shelves.last().locator('h2 ~ div a').nth(1);
  await last.focus();
  await press('ArrowDown');
  await expect(last).toBeFocused();
});

test("the remote walks a person's awards card by card, each in full sight, and goes down to the open profession and along to the order", async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  // Узкий экран: лента наград длиннее его.
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto('person/2975?tab=Directing');
  await login(page);
  const press = (key: string) => page.keyboard.press(key);
  const awards = page.getByRole('region', { name: 'Награды' });
  // У последней ссылки нет: TMDB её работы не знает. Стрелка доходит и до неё.
  const cards = awards.locator('li > *');
  await expect(cards.last()).not.toHaveAttribute('href');
  const count = await cards.count();
  expect(count).toBeGreaterThan(2);
  await cards.first().focus();
  for (let i = 1; i < count; i++) {
    await press('ArrowRight');
    await expect(cards.nth(i)).toBeFocused();
    await expect(cards.nth(i)).toBeInViewport({ ratio: 1 });
  }
  await press('ArrowDown');
  const open = page.getByRole('tab', { name: /^Режиссёр/ });
  await expect(open).toBeFocused();
  await page.getByRole('tab').last().focus();
  await press('ArrowRight');
  await expect(
    page.getByRole('button', { name: 'Порядок: Лучшие' }),
  ).toBeFocused();
  await press('ArrowLeft');
  await expect(page.getByRole('tab').last()).toBeFocused();
  await press('ArrowUp');
  await expect(cards.and(page.locator(':focus'))).toHaveCount(1);
  // Для Tab лента — одна остановка.
  await cards.first().focus();
  await press('Tab');
  await expect(page.getByRole('tab').first()).toBeFocused();
});

test('the remote walks the rows over a filmography: the profession, the types with the order, the filters', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'a TV is a big screen');
  await page.goto('person/6384');
  await login(page);
  const press = (key: string) => page.keyboard.press(key);
  const job = page.getByRole('tab', { name: /^Актёр/ });
  const order = page.getByRole('button', { name: 'Порядок: Лучшие' });
  const filters = page.getByRole('group', { name: 'Фильтры' });
  const inFilters = filters.locator('button:focus');
  await job.focus();
  await press('ArrowDown');
  await expect(page.getByRole('tab', { name: /^Всё/ })).toBeFocused();
  await page.getByRole('tab', { name: /^Сериалы/ }).focus();
  await press('ArrowRight');
  await expect(order).toBeFocused();
  await press('ArrowDown');
  await expect(inFilters).toHaveCount(1);
  await press('ArrowUp');
  await press('ArrowUp');
  await expect(job).toBeFocused();
});
