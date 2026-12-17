import { cards, expect, login, statusTab, test } from './fixtures';

test('search → add to Топчик → visible in the tab', async ({ page }) => {
  await page.goto('');
  await login(page);
  await page.getByRole('searchbox', { name: 'Поиск' }).fill('форрест');
  await page
    .getByRole('region', { name: 'Найдено в TMDB' })
    .getByRole('button', { name: /^Форрест Гамп/ })
    .click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Форрест Гамп' }),
  ).toBeVisible();
  const liked = sheet.getByRole('button', { name: 'Топчик', exact: true });
  await liked.click();
  await expect(liked).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('button', { name: 'Закрыть' }).click();
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: 'Очистить' }).click();
  await statusTab(page, 'Топчик').click();
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page).first()).toHaveAccessibleName(/^Форрест Гамп/);
});

test('the tag filter shows only tagged titles; switching status resets it', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await expect(cards(page)).toHaveCount(3);
  const friends = page.getByRole('button', {
    name: 'с друзьями 1',
    exact: true,
  });
  await friends.click();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).first()).toHaveAccessibleName(/^Бойцовский клуб/);
  await statusTab(page, 'Напотом').click();
  await expect(cards(page)).toHaveCount(3);
  await statusTab(page, 'Топчик').click();
  await expect(cards(page)).toHaveCount(3);
  await expect(friends).toHaveAttribute('aria-pressed', 'false');
});

test('a card shows the years and the country, not the type', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await expect(
    cards(page).filter({ hasText: 'Интерстеллар' }),
  ).toHaveAccessibleName(/^Интерстеллар 2014 · Великобритания/);
  await statusTab(page, 'Топчик').click();
  await expect(cards(page).filter({ hasText: 'Аркейн' })).toHaveAccessibleName(
    /^Аркейн 2021–2024 · США/,
  );
  await expect(cards(page).filter({ hasText: 'Матрица' })).toHaveAccessibleName(
    /^Матрица 1999 · США/,
  );
});
