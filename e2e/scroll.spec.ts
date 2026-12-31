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
  await expect(win.getByRole('heading', { level: 1 })).toBeVisible();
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
  // По адресу, а не «последняя»: сетка дорисовывает ряды, и последней стала бы карточка ниже.
  const href = await win
    .getByRole('tabpanel')
    .getByRole('link')
    .last()
    .getAttribute('href');
  const film = win.getByRole('tabpanel').locator(`a[href="${href}"]`);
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

test("a film's page keeps its scroll: a title from «Похожие» at its bottom, «Назад», the film where it was", async ({
  page,
}) => {
  // Экран низкий: «Похожие» далеко под шапкой.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 400 });
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const win = page.getByRole('main');
  const title = win.getByRole('heading', { name: 'Матрица', exact: true });
  const similar = win
    .getByRole('region', { name: 'Похожие' })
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

test('a person opened by a link starts from the first award, «Назад» gives the place in them back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('person/2975');
  await login(page);
  const awards = page.getByRole('region', { name: 'Награды' }).locator('ul');
  const left = () => awards.evaluate((row) => row.scrollLeft);
  await awards.evaluate((row) => row.scrollTo(200, 0));
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await left()).toBe(200);
  await page.locator('a[href$="/movie/603"]:visible').first().click();
  await page.getByRole('link', { name: /^Лоренс Фишбёрн/ }).click();
  await expect(awards).toBeVisible();
  await expect.poll(left).toBe(0);
  await page.goBack();
  await page.goBack();
  await expect(awards).toBeVisible();
  await expect.poll(left).toBe(200);
});

test('what stays on the page keeps its scroll: another order of the filmography, own titles unfolded in the search', async ({
  page,
}) => {
  // Экран низкий: прокручивается любая страница.
  const width = page.viewportSize()!.width;
  await page.setViewportSize({ width, height: 400 });
  await page.goto('person/6384');
  await login(page);
  const order = page.getByRole('button', { name: 'Порядок: Лучшие' });
  await order.scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy(0, 120));
  const person = await pageScroll(page);
  expect(person).toBeGreaterThan(100);
  await order.dispatchEvent('click');
  await page.getByRole('link', { name: 'По году' }).dispatchEvent('click');
  await expect(page).toHaveURL(/by=year/);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await pageScroll(page)).toBe(person);
  await page.getByRole('tab', { name: /^Режиссёр/ }).dispatchEvent('click');
  await expect(page).toHaveURL(/tab=Directing/);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  // Работ режиссёра может не хватить на прежнюю высоту: тогда браузер ставит на самый низ.
  const end = await page.evaluate(
    () => document.documentElement.scrollHeight - innerHeight,
  );
  expect(await pageScroll(page)).toBe(Math.min(person, end));

  await page.goto('search?q=а');
  const all = page.getByRole('button', { name: /^Все \d+/ });
  await all.scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy(0, 40));
  const found = await pageScroll(page);
  expect(found).toBeGreaterThan(20);
  await all.dispatchEvent('click');
  await expect(page).toHaveURL(/all=true/);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await pageScroll(page)).toBe(found);
});

// Над выдачей появляется «В коллекции»: карточка не должна уйти из-под пальца.
test('a title saved from the scrolled search stays where it was', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 500 });
  await page.goto('search?q=дюна');
  await login(page);
  const found = page.getByRole('region', { name: 'В каталоге' });
  const save = found.getByRole('button', { name: /^Напотом/ }).first();
  await expect(save).toBeVisible();
  await page.evaluate(() => scrollTo(0, 250));
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const link = found.getByRole('link').first();
  const top = async () => (await link.boundingBox())!.y;
  const before = await top();
  await save.dispatchEvent('click');
  await expect(
    page.getByRole('region', { name: 'В коллекции' }),
  ).toBeAttached();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(Math.abs((await top()) - before)).toBeLessThan(3);
});

test('a row of the search results scrolled sideways: at its start under another query, where it was after «Назад»', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'the row scrolls on a phone only');
  await page.goto('');
  await login(page);
  const field = page.getByRole('searchbox', { name: 'Поиск' });
  const row = page
    .getByRole('region', { name: 'В коллекции' })
    .locator('[data-scroll-restoration-id]');
  const shift = () => row.evaluate((el) => Math.round(el.scrollLeft));
  const toEnd = async () => {
    await row.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await expect.poll(shift).toBeGreaterThan(100);
    return shift();
  };
  await field.fill('и');
  await expect(row.getByRole('link')).toHaveCount(5);
  await toEnd();
  await field.fill('а');
  await expect(row.getByRole('link').first()).toHaveAccessibleName(/Аркейн/);
  await expect.poll(shift).toBe(0);
  const end = await toEnd();
  await row.getByRole('link').last().click();
  await expect(page).toHaveURL(/\/(movie|tv)\//);
  await page.goBack();
  await expect(page).toHaveURL(/\/search\?/);
  await expect.poll(shift).toBe(end);
});

test("«Назад» to a tag shows it in the phone's row, though the row was scrolled to another one", async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile', "the row is the phone's");
  // Узкий экран: три тега в ряд не помещаются.
  await page.setViewportSize({ width: 260, height: 700 });
  await page.goto('');
  await login(page);
  const row = page.getByRole('navigation', { name: 'Теги' });
  const first = row.getByRole('link').first();
  const last = row.getByRole('link').last();
  await first.click();
  await expect(first).toHaveAttribute('aria-current', 'page');
  await last.click();
  await expect(last).toHaveAttribute('aria-current', 'page');
  await expect(first).not.toBeInViewport({ ratio: 0.5 });
  await page.goBack();
  await expect(first).toHaveAttribute('aria-current', 'page');
  await expect(first).toBeInViewport({ ratio: 0.9 });
});
