import { cards, expect, login, statusTab, test } from './fixtures';

test('movie → actor → movie → Назад → Закрыть; browser back does not reopen', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Матрица' })).toBeVisible();
  await sheet
    .getByRole('region', { name: 'В ролях' })
    .getByRole('button', { name: /^Киану Ривз/ })
    .click();
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/kinoteka\/person\/6384$/);
  await sheet
    .getByRole('region', { name: /^Актёр/ })
    .getByRole('button', { name: /^Матрица: Перезагрузка/ })
    .click();
  await expect(
    sheet.getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: '← Назад' }).click();
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/$/);
  await page.goBack();
  await expect(page).not.toHaveURL(/\/kinoteka\/(movie|tv|person)\//);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('a direct link to /kinoteka/movie/603 survives a reload', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await page.goto('movie/603');
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Матрица' })).toBeVisible();
  // The header poster keeps its 110 px (a width class conflict once stretched it).
  const poster = await sheet.locator('img').first().boundingBox();
  expect(Math.round(poster?.width ?? 0)).toBe(110);
  await page.reload();
  await expect(sheet.getByRole('heading', { name: 'Матрица' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page).toHaveURL(/\/kinoteka\/$/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(cards(page)).not.toHaveCount(0);
});

test('search page: history, closing a title returns to the search, a reload keeps the history, Back leaves the search', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  const field = page.getByRole('searchbox', { name: 'Поиск' });
  const main = page.getByRole('main');
  const clearField = page.getByRole('button', {
    name: 'Очистить',
    exact: true,
  });
  // Any click among the results remembers the query; not the centre of main, a card may be there.
  await field.fill('очень длинный запрос про матрицу и всё остальное');
  await main.getByRole('heading', { level: 2 }).first().click();
  await clearField.click();
  const row = main
    .getByRole('list', { name: 'Недавние запросы' })
    .getByRole('button', { name: /^очень длинный запрос/ });
  await expect(row).toBeVisible();
  expect((await row.boundingBox())?.height).toBe(40);

  await field.fill('форрест');
  const forrest = page
    .getByRole('region', { name: 'Найдено в TMDB' })
    .getByRole('button', { name: /^Форрест Гамп/ });
  await forrest.click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Форрест Гамп' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page).toHaveURL(/\/kinoteka\/search$/);
  await expect(field).toHaveValue('форрест');
  await expect(
    page.getByRole('region', { name: 'Найдено в TMDB' }),
  ).toBeVisible();

  // A reload keeps the history but not the query.
  await forrest.click();
  await expect(
    sheet.getByRole('heading', { name: 'Форрест Гамп' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    sheet.getByRole('heading', { name: 'Форрест Гамп' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page).toHaveURL(/\/kinoteka\/search$/);
  await expect(
    main.getByRole('heading', { level: 2, name: 'Поиск', exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Недавно открытые' })
      .getByRole('button', { name: /^Форрест Гамп/ }),
  ).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/$/);
  await expect(statusTab(page, 'Напотом')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
