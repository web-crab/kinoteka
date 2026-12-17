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

test('on the poster: the score at the upper left, the status at the upper right, the top place and the award below', async ({
  page,
}, info) => {
  const phone = info.project.name === 'mobile';
  await page.goto('');
  await login(page);
  await page.getByRole('searchbox', { name: 'Поиск' }).fill('мат');
  const card = page
    .getByRole('region', { name: 'В каталоге' })
    .getByRole('button', { name: /^Топчик Матрица 1999/ });
  await expect(card).toHaveAccessibleName(
    'Топчик Матрица 1999 · США рейтинг 8.7 № 118 в топе TMDB 4 «Оскара»',
  );
  const poster = (await card.locator('img').first().boundingBox())!;
  const score = (await card
    .locator('span', { hasText: /^рейтинг\s*8\.7$/ })
    .boundingBox())!;
  const status = (await card
    .locator('span', { hasText: /^Топчик$/ })
    .first()
    .boundingBox())!;
  expect(score.x - poster.x).toBeLessThan(12);
  expect(score.y - poster.y).toBeLessThan(12);
  expect(poster.x + poster.width - (status.x + status.width)).toBeLessThan(12);
  expect(status.y - poster.y).toBeLessThan(12);
  // Side by side, never on top of each other; on a phone the status is its icon alone.
  expect(score.x + score.width).toBeLessThan(status.x);
  if (phone) expect(status.width).toBeLessThan(30);
  const chips = (await card
    .locator('[aria-hidden="true"]', { hasText: '№ 118' })
    .first()
    .boundingBox())!;
  expect(poster.y + poster.height - (chips.y + chips.height)).toBeLessThan(12);

  if (phone) return;
  const panel = card.locator('[aria-hidden="true"]', {
    hasText: 'Фантастика, боевик',
  });
  await expect(panel).toHaveCSS('opacity', '0');
  await card.hover();
  await expect(panel).toHaveCSS('opacity', '1');
  await expect(panel).toContainText('№ 118 в топе TMDB');
  await expect(panel).toContainText('4 «Оскара»');
});
