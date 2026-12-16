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

test('search page: history, a title closes back to the search, a list keeps the query, a reload keeps the history', async ({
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
  // The search is no step of the browser history.
  await expect(page).toHaveURL(/\/kinoteka\/$/);

  await field.fill('форрест');
  const found = page.getByRole('region', { name: 'Найдено в TMDB' });
  const forrest = found.getByRole('button', { name: /^Форрест Гамп/ });
  await forrest.click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Форрест Гамп' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Закрыть' }).click();
  await expect(sheet).toBeHidden();
  await expect(field).toHaveValue('форрест');
  await expect(found).toBeVisible();

  // A list keeps the query waiting; the search shows it again.
  await statusTab(page, 'Топчик').click();
  await expect(found).toBeHidden();
  await expect(field).toHaveValue('форрест');
  await field.click();
  await expect(forrest).toBeVisible();

  // A reload keeps the history but not the query.
  await page.reload();
  await field.click();
  await expect(
    main.getByRole('heading', { level: 2, name: 'Поиск', exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Недавно открытые' })
      .getByRole('button', { name: /^Форрест Гамп/ }),
  ).toBeVisible();
});

test('search shows people between own and TMDB titles; a person closes back to the query', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  const field = page.getByRole('searchbox', { name: 'Поиск' });
  const main = page.getByRole('main');
  // «ри» finds own titles, a person and TMDB titles.
  await field.fill('ри');
  const keanu = main
    .getByRole('region', { name: 'Люди' })
    .getByRole('button', { name: 'Киану Ривз Актёр' });
  await expect(keanu).toBeVisible();
  await expect(main.getByRole('heading', { level: 2 })).toHaveText([
    /^В каталоге/,
    /^Люди/,
    /^Найдено в TMDB/,
  ]);
  // A person is as wide as a title card, the photo square; name and job 14 px.
  const card = await main
    .getByRole('region', { name: 'Найдено в TMDB' })
    .getByRole('button')
    .first()
    .boundingBox();
  const face = await keanu.locator('img').boundingBox();
  expect(Math.round(face?.width ?? 0)).toBe(Math.round(card?.width ?? -1));
  expect(Math.round(face?.height ?? 0)).toBe(Math.round(face?.width ?? -1));
  await expect(keanu.getByText('Киану Ривз')).toHaveCSS('font-size', '14px');
  await expect(keanu.getByText('Актёр')).toHaveCSS('font-size', '14px');
  await keanu.click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/kinoteka\/person\/6384$/);
  await sheet.getByRole('button', { name: 'Закрыть' }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/$/);
  await expect(field).toHaveValue('ри');
  await expect(keanu).toBeVisible();
});
