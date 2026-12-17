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

test('on the poster: the score and the award at the upper left, the top place at the upper right, the status at the lower left', async ({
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
  const box = (text: RegExp) =>
    card.locator('span', { hasText: text }).first().boundingBox();
  const poster = (await card.locator('img').first().boundingBox())!;
  const score = (await box(/^8\.7$/))!;
  const award = (await box(/^4$/))!;
  const top = (await box(/^№ 118$/))!;
  const status = (await card
    .locator('[aria-hidden="true"]', { hasText: /^Топчик$/ })
    .first()
    .boundingBox())!;
  const near = 12;
  expect(score.x - poster.x).toBeLessThan(near);
  expect(score.y - poster.y).toBeLessThan(near);
  expect(award.x).toBeGreaterThan(score.x + score.width - 1);
  expect(Math.abs(award.y - score.y)).toBeLessThan(2);
  expect(poster.x + poster.width - (top.x + top.width)).toBeLessThan(near);
  // A phone's card is too narrow for three in a row: the place goes to the lower right.
  if (phone) {
    expect(poster.y + poster.height - (top.y + top.height)).toBeLessThan(near);
    expect(status.x + status.width).toBeLessThan(top.x);
  } else {
    expect(top.y - poster.y).toBeLessThan(near);
    expect(award.x + award.width).toBeLessThan(top.x);
  }
  expect(status.x - poster.x).toBeLessThan(near);
  expect(poster.y + poster.height - (status.y + status.height)).toBeLessThan(
    near,
  );
  // On a phone the status is its icon alone.
  if (phone) expect(status.width).toBeLessThan(30);

  if (phone) return;
  const panel = card.locator('[aria-hidden="true"]', {
    hasText: 'Фантастика, боевик',
  });
  await expect(panel).toHaveCSS('opacity', '0');
  await card.hover();
  await expect(panel).toHaveCSS('opacity', '1');
  await expect(panel).toContainText('2 ч 16 мин');
  await expect(panel).not.toContainText('в топе');
});
