import { cards, expect, login, statusTab, test } from './fixtures';

test('search → add to Топчик → visible in the tab', async ({ page }) => {
  await page.goto('');
  await login(page);
  await page.getByRole('searchbox', { name: 'Поиск' }).fill('форрест');
  await page
    .getByRole('region', { name: 'Все результаты' })
    .getByRole('link', { name: /^Форрест Гамп/ })
    .click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Форрест Гамп' }),
  ).toBeVisible();
  const liked = sheet.getByRole('button', { name: 'Топчик', exact: true });
  await liked.click();
  await expect(liked).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: 'Очистить' }).click();
  await statusTab(page, 'Топчик').click();
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page).first()).toHaveAccessibleName(/^Форрест Гамп/);
});

test('a tag is a list of its own: its titles of every list; a list leaves it', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await expect(cards(page)).toHaveCount(3);
  const friends = page.getByRole('link', {
    name: 'С друзьями 2',
    exact: true,
  });
  await friends.click();
  await expect(cards(page)).toHaveCount(2);
  await expect(page).toHaveURL(/[?&]tag=/);
  await expect(friends).toHaveAttribute('aria-current', 'page');
  await expect(statusTab(page, 'Топчик')).not.toHaveAttribute('aria-current');
  await page.reload();
  await expect(cards(page)).toHaveCount(2);
  await statusTab(page, 'Напотом').click();
  await expect(cards(page)).toHaveCount(3);
  await expect(friends).not.toHaveAttribute('aria-current');
});

test("a type's filters and the order of a list live in the address and survive a reload", async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  const filters = page.getByRole('button', { name: /^Фильтры/ });
  // The filters are a type's own: every type at once has none.
  await expect(filters).toHaveCount(0);
  await page.getByRole('link', { name: /^Фильмы/ }).click();
  await filters.click();
  await page.getByRole('link', { name: 'Зрелище', exact: true }).click();
  await expect(cards(page)).toHaveCount(1);
  await page.getByRole('link', { name: 'Зрелище', exact: true }).click();
  await page.getByRole('link', { name: '1990–2014', exact: true }).click();
  await expect(cards(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Недавние' }).click();
  await page.getByRole('link', { name: 'Лучшие' }).click();
  await expect(cards(page).first()).toHaveAccessibleName(/^Бойцовский клуб/);
  await page.reload();
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).first()).toHaveAccessibleName(/^Бойцовский клуб/);
  // A choice in the address: the filters are closed, what is chosen stands under the row.
  const picked = page.getByRole('group', { name: 'Выбранные фильтры' });
  await expect(picked.getByRole('link', { name: '1990–2014' })).toBeVisible();
  await picked.getByRole('link', { name: 'Сбросить' }).click();
  await expect(picked).toHaveCount(0);
  await expect(page).toHaveURL(/kind=film/);
  await expect(page).not.toHaveURL(/year=/);
});

test('a card shows the years and genres, not the type or the country', async ({
  page,
}) => {
  await page.goto('?st=later');
  await login(page);
  await expect(
    cards(page).filter({ hasText: 'Интерстеллар' }),
  ).toHaveAccessibleName(
    /^Интерстеллар 2014, 2 ч 49 мин Фантастика рейтинг/,
  );
  await statusTab(page, 'Топчик').click();
  await expect(cards(page).filter({ hasText: 'Аркейн' })).toHaveAccessibleName(
    /^Аркейн 2021–2024/,
  );
  await expect(cards(page).filter({ hasText: 'Матрица' })).toHaveAccessibleName(
    /^Матрица 1999/,
  );
});

test('on the poster: the score and the top place at the upper left, the award at the lower left, «Напотом» at the upper right; the length under the title', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await page.getByRole('searchbox', { name: 'Поиск' }).fill('матрица');
  const card = page
    .getByRole('region', { name: 'Добавлено' })
    .getByRole('link', { name: /^Топчик Матрица 1999/ });
  const box = (text: RegExp) =>
    card.locator('span', { hasText: text }).first().boundingBox();
  const poster = (await card.locator('img').first().boundingBox())!;
  const score = (await box(/^8\.7$/))!;
  const award = (await box(/^4$/))!;
  const top = (await box(/^118$/))!;
  const near = 12;
  expect(score.x - poster.x).toBeLessThan(near);
  expect(score.y - poster.y).toBeLessThan(near);
  expect(top.x).toBeGreaterThan(score.x + score.width - 1);
  expect(Math.abs(top.y - score.y)).toBeLessThan(2);
  expect(award.x - poster.x).toBeLessThan(near);
  expect(poster.y + poster.height - (award.y + award.height)).toBeLessThan(
    near,
  );
  // No pointer needed: the length is under the title.
  await expect(card.getByText('1999, 2 ч 16 мин')).toBeVisible();

  // A title not in the catalog: «Напотом» in its poster's upper right corner.
  const found = page.getByRole('region', { name: 'Все результаты' });
  const later = found.getByRole('button', {
    name: 'Напотом: Матрица: Перезагрузка',
  });
  // Away from the cards: under the pointer a poster's picture grows.
  await page.mouse.move(0, 0);
  const corner = (await later.boundingBox())!;
  const its = (await found
    .getByRole('link', { name: /^Матрица: Перезагрузка/ })
    .boundingBox())!;
  expect(Math.abs(its.x + its.width - (corner.x + corner.width))).toBeLessThan(
    1,
  );
  expect(Math.abs(corner.y - its.y)).toBeLessThan(1);
  // A press saves the title and opens no window.
  await later.click();
  await expect(later).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
