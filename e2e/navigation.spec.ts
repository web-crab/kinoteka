import { cards, expect, login, statusTab, test } from './fixtures';

test('list → movie → actor → movie, and «Назад» all the way to the home page', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  const sheet = page.getByRole('main');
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
  await expect(page).toHaveURL(/\/kinoteka\/person\/6384$/);
  await sheet
    .getByRole('tabpanel')
    .getByRole('link', { name: /^Матрица: Перезагрузка/ })
    .click();
  await expect(
    sheet.getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    sheet.getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/liked$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/$/);
});

test('a direct link to /kinoteka/movie/603 survives a reload', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await page.goto('movie/603');
  const sheet = page.getByRole('main');
  const title = sheet.getByRole('heading', { name: 'Матрица', exact: true });
  await expect(title).toBeVisible();
  // Постер в шапке — как карточка сетки под ним: в столбце первого кадра
  // и той же ширины.
  const poster = (await sheet.getByTestId('title-poster').boundingBox())!;
  const frame = (await sheet
    .getByRole('region', { name: 'Кадры' })
    .getByRole('button')
    .first()
    .boundingBox())!;
  expect(poster.x).toBeCloseTo(frame.x, 0);
  expect(poster.width).toBeCloseTo(frame.width, 0);
  await page.reload();
  await expect(title).toBeVisible();
  // Домой с прямой ссылки ведёт логотип колонки.
  if (page.viewportSize()!.width < 1024) return;
  await page.getByRole('link', { name: 'Кинотека' }).click();
  await expect(page).toHaveURL(/\/kinoteka\/$/);
  await expect(cards(page)).not.toHaveCount(0);
});

test('search page: history, «Назад» from a title and from a list returns to the query, a reload keeps the search', async ({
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
  // Открытая из результатов карточка запоминает запрос.
  await field.fill('матрица');
  await main
    .getByRole('region', { name: 'Добавлено' })
    .getByRole('link')
    .first()
    .click();
  await expect(page).toHaveURL(/\/movie\//);
  await page.goBack();
  await clearField.click();
  const row = main
    .getByRole('list', { name: 'Недавние запросы' })
    .getByRole('button', { name: 'матрица', exact: true });
  await expect(row).toBeVisible();
  expect((await row.boundingBox())?.height).toBe(40);
  // Поиск — один шаг истории, сколько в нём ни набирали.
  await expect(page).toHaveURL(/\/kinoteka\/search$/);
  expect(await page.evaluate(() => history.state?.__TSR_index)).toBe(1);

  await field.fill('форрест');
  const found = page.getByRole('region', { name: 'Все результаты' });
  const forrest = found.getByRole('link', { name: /^Форрест Гамп/ });
  await forrest.click();
  const sheet = page.getByRole('main');
  await expect(
    sheet.getByRole('heading', { name: 'Форрест Гамп' }),
  ).toBeVisible();
  await page.goBack();
  await expect(field).toHaveValue('форрест');
  await expect(found).toBeVisible();

  // Запрос живёт в своём шаге истории: на списке поле пустое.
  await statusTab(page, 'Топчик').click();
  await expect(found).toBeHidden();
  await expect(field).toHaveValue('');
  await page.goBack();
  await expect(field).toHaveValue('форрест');
  await expect(forrest).toBeVisible();

  // Перезагрузка сохраняет историю, а из адреса — поиск с его запросом.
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

test('search shows own titles first, then people and TMDB titles; «Назад» from a person returns to the query', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  const field = page.getByRole('searchbox', { name: 'Поиск' });
  const main = page.getByRole('main');
  // «ри» находит свои записи, человека и записи TMDB.
  await field.fill('ри');
  const keanu = main
    .getByRole('region', { name: 'Люди' })
    .getByRole('link', { name: 'Киану Ривз Актёр' });
  await expect(keanu).toBeVisible();
  await expect(main.getByRole('heading', { level: 2 })).toHaveText([
    /^Добавлено/,
    /^Люди/,
    /^Все результаты/,
  ]);
  await keanu.click();
  const sheet = page.getByRole('main');
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/kinoteka\/person\/6384$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/search\?q=%D1%80%D0%B8$/);
  await expect(field).toHaveValue('ри');
  await expect(keanu).toBeVisible();
});

test('the site opens on the home page: shelves in rows; a card’s page and «Назад» return to them', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await expect(page.getByRole('link', { name: 'Кинотека' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  // Карусель: случайные записи, показана первая.
  const carousel = page.getByRole('region', { name: 'Наугад' });
  await expect(carousel.getByRole('link').first()).toBeVisible();
  // «Недавние»: три записи «Напотом» из фикстуры, новые первыми.
  const latest = page.getByRole('region', { name: 'Недавние' });
  // Название полки — тоже ссылка: считаются только карточки.
  await expect(latest.locator('a[href*="/movie/"]')).toHaveCount(3);
  // Полка — один ряд из пяти карточек: на компьютере они стоят как в сетке списка,
  // на телефоне ряд листается вбок.
  const top = page.getByRole('region', { name: 'Из топ-250' });
  const row = await top.getByRole('link').evaluateAll((links) => {
    const posters = links.map((l) => l.getBoundingClientRect());
    const scroller = links[0]!.closest('.overflow-x-auto')!;
    return {
      cards: posters.length,
      tops: new Set(posters.map((r) => Math.round(r.top))).size,
      wider: scroller.scrollWidth > scroller.clientWidth,
    };
  });
  const phone = page.viewportSize()!.width < 640;
  expect(row).toEqual({ cards: 5, tops: 1, wider: phone });
  await latest.getByRole('link', { name: /Ходячий замок/ }).click();
  await expect(
    page.getByRole('main').getByRole('heading', { name: 'Ходячий замок' }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/kinoteka\/$/);
  await expect(latest).toBeVisible();
});
