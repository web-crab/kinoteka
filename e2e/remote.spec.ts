import { expect, login, statusTab, test } from './fixtures';

// Пульт телевизора: фокус стрелками двигает пространственная навигация самого браузера. Она
// берёт ближайшее в сторону стрелки, а экран телевизора широкий: далёкое в своём ряду
// проигрывает карточке под ним.
test.use({
  launchOptions: { args: ['--enable-spatial-navigation'] },
  viewport: { width: 1920, height: 1080 },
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

test('the arrows ← and → turn the titles of the carousel, and the focus goes with them', async ({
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

  await press('Tab');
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
});
