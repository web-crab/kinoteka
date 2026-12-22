import { cards, expect, login, statusTab, test } from './fixtures';

test('movie → actor → movie → Назад → Esc → Esc; browser back does not reopen', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await sheet
    .getByRole('region', { name: 'В ролях' })
    .getByRole('link', { name: /^Киану Ривз/ })
    .click();
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  // The window's address keeps the catalog's place.
  await expect(page).toHaveURL(/\/kinoteka\/person\/6384\?st=liked$/);
  await sheet
    .getByRole('tabpanel')
    .getByRole('link', { name: /^Матрица: Перезагрузка/ })
    .click();
  await expect(
    sheet.getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  // Esc is the browser's «Назад»: one window at a time.
  await page.keyboard.press('Escape');
  await expect(
    sheet.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?st=liked$/);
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
  const title = sheet.getByRole('heading', { name: 'Матрица', exact: true });
  await expect(title).toBeVisible();
  // The header's poster is a card of the grid under it: in the column of the first
  // frame, as wide.
  const poster = (await sheet.getByTestId('window-poster').boundingBox())!;
  const frame = (await sheet
    .getByRole('region', { name: 'Кадры' })
    .getByRole('button')
    .first()
    .boundingBox())!;
  expect(poster.x).toBeCloseTo(frame.x, 0);
  expect(poster.width).toBeCloseTo(frame.width, 0);
  await page.reload();
  await expect(title).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/kinoteka\/$/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(cards(page)).not.toHaveCount(0);
});

test('search page: history, a title closes back to the search, the field keeps its text under a list, a reload keeps the search', async ({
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
  // The search is in the address, but no step of the browser history.
  await expect(page).toHaveURL(/\/kinoteka\/\?q=$/);
  expect(await page.evaluate(() => history.state?.__TSR_index)).toBe(0);

  await field.fill('форрест');
  const found = page.getByRole('region', { name: 'В каталоге' });
  const forrest = found.getByRole('link', { name: /^Форрест Гамп/ });
  await forrest.click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Форрест Гамп' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(field).toHaveValue('форрест');
  await expect(found).toBeVisible();

  // A list keeps the query waiting; the search shows it again.
  await statusTab(page, 'Топчик').click();
  await expect(found).toBeHidden();
  await expect(field).toHaveValue('форрест');
  await field.click();
  await expect(forrest).toBeVisible();

  // A reload keeps the history and, from the address, the search with its query.
  await page.reload();
  await expect(field).toHaveValue('форрест');
  await expect(forrest).toBeVisible();
  await clearField.click();
  await expect(
    main.getByRole('heading', { level: 2, name: 'Поиск', exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Недавно открытые' })
      .getByRole('link', { name: /^Форрест Гамп/ }),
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
    .getByRole('link', { name: 'Киану Ривз Актёр' });
  await expect(keanu).toBeVisible();
  await expect(main.getByRole('heading', { level: 2 })).toHaveText([
    /^В кинотеке/,
    /^Люди/,
    /^В каталоге/,
  ]);
  // A person's photo is 2:3, at least 120 px wide; name and job 14 px. The photo's
  // frame: the picture in it grows under the pointer.
  const face = await keanu.getByTestId('person-photo').boundingBox();
  expect(face?.width).toBeGreaterThanOrEqual(120);
  expect(face?.height).toBeCloseTo((face?.width ?? 0) * 1.5, 0);
  await expect(keanu.getByText('Киану Ривз')).toHaveCSS('font-size', '14px');
  await expect(keanu.getByText('Актёр')).toHaveCSS('font-size', '14px');
  await keanu.click();
  const sheet = page.getByRole('dialog');
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/kinoteka\/person\/6384\?q=%D1%80%D0%B8$/);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/\?q=%D1%80%D0%B8$/);
  await expect(field).toHaveValue('ри');
  await expect(keanu).toBeVisible();
});

test('the site opens on the home page: shelves in rows; a card’s window and «Назад» return to them, a shelf’s name leads to its list', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await expect(page.getByRole('link', { name: 'Главная' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const best = page.getByRole('region', { name: 'Лучшее в Напотом' });
  // The fixture's three titles of «Напотом», and the shelf's name.
  await expect(best.getByRole('link')).toHaveCount(4);
  // A shelf is one row of five cards: on a computer they fit as the list's grid does,
  // on a phone the row scrolls sideways.
  const top = page.getByRole('region', { name: /^Топ-250/ });
  const row = await top.getByRole('link').evaluateAll((links) => {
    const posters = links.slice(1).map((l) => l.getBoundingClientRect());
    const scroller = links[1]!.closest('.overflow-x-auto')!;
    return {
      cards: posters.length,
      tops: new Set(posters.map((r) => Math.round(r.top))).size,
      wider: scroller.scrollWidth > scroller.clientWidth,
    };
  });
  const phone = page.viewportSize()!.width < 640;
  expect(row).toEqual({ cards: 5, tops: 1, wider: phone });
  await best.getByRole('link', { name: /^Интерстеллар/ }).click();
  await expect(
    page.getByRole('dialog').getByRole('heading', { name: 'Интерстеллар' }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/kinoteka\/$/);
  await expect(best).toBeVisible();
  await best.getByRole('link', { name: /^Лучшее в Напотом/ }).click();
  await expect(statusTab(page, 'Напотом')).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(cards(page)).toHaveCount(3);
});
