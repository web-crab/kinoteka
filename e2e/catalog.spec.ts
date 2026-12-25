import {
  cards,
  choice,
  expect,
  kindTab,
  login,
  reset,
  statusTab,
  test,
} from './fixtures';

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

test('tags: a new one from the navigation, put on a title in its window, renamed and deleted; the title stays', async ({
  page,
}) => {
  await page.goto('?st=liked');
  await login(page);
  const own = (name: string) => page.getByRole('link', { name, exact: true });
  const press = (name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  const field = page.getByRole('textbox', { name: 'Название тега' });
  /**
   * Поле названия тега одно на три места, и кнопка сохранения стоит внутри него: так просил
   * пользователь. Возвращает высоту поля.
   */
  const fieldWith = async (save: string) => {
    const box = (await field.boundingBox())!;
    const button = (await page
      .getByRole('button', { name: save, exact: true })
      .boundingBox())!;
    expect(button.x).toBeGreaterThan(box.x);
    expect(button.y).toBeGreaterThan(box.y);
    expect(button.x + button.width).toBeLessThan(box.x + box.width);
    expect(button.y + button.height).toBeLessThan(box.y + box.height);
    return box.height;
  };

  await press('Новый тег');
  const inColumn = await fieldWith('Создать');
  await field.fill('Под ёлку');
  await field.press('Enter');
  await expect(own('Под ёлку 0')).toHaveAttribute('aria-current', 'page');
  // Новый — последний в ряду телефона: ряд сам долистал до него.
  await expect(own('Под ёлку 0')).toBeInViewport({ ratio: 1 });

  await statusTab(page, 'Топчик').click();
  await cards(page).first().click();
  await press('Тег');
  const menu = page.getByRole('group', { name: 'Теги фильма' });
  await menu.getByRole('button', { name: 'Новый тег' }).click();
  expect(await fieldWith('Добавить')).toBe(inColumn);
  // Esc убирает только поле: меню остаётся.
  await page.keyboard.press('Escape');
  await press('Под ёлку');
  await page.keyboard.press('Escape');
  await page
    .getByRole('dialog')
    .getByRole('link', { name: 'Под ёлку', exact: true })
    .click();
  await expect(cards(page)).toHaveCount(1);

  await press('Изменить тег');
  await press('Переименовать');
  // Имя в поле выделено: набранное встаёт на его место.
  await expect(field).toBeFocused();
  expect(await fieldWith('Сохранить')).toBe(inColumn);
  await page.keyboard.type('Праздники');
  await press('Сохранить');
  await expect(own('Праздники 1')).toHaveAttribute('aria-current', 'page');
  await page.reload();
  await expect(cards(page)).toHaveCount(1);

  await press('Изменить тег');
  await press('Удалить тег');
  await press('Удалить');
  await expect(own('Праздники 1')).toHaveCount(0);
  await statusTab(page, 'Топчик').click();
  await expect(cards(page)).toHaveCount(3);
});

test('the tags of the left column are put in order with the mouse; a drag opens nothing, the order is kept', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'the phone has a row, no column');
  await page.goto('?st=liked');
  await login(page);
  const rows = page.getByRole('navigation', { name: 'Теги' });
  const names = async () =>
    (await rows.getByRole('link').allTextContents()).map((t) =>
      t.replace(/\s*\d+$/, ''),
    );
  const row = (name: string) => rows.getByRole('link', { name });
  /**
   * Берёт строку за середину и отпускает на высоте верхнего или нижнего края другой; `x` —
   * где по горизонтали: строка идёт за мышью и тогда, когда та ушла из колонки.
   */
  const drag = async (
    from: string,
    to: string,
    edge: 'top' | 'bottom',
    x?: number,
  ) => {
    const a = (await row(from).boundingBox())!;
    const b = (await row(to).boundingBox())!;
    await page.mouse.move(a.x + 40, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      x ?? b.x + 40,
      edge === 'top' ? b.y + 2 : b.y + b.height - 2,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  await expect(rows.getByRole('link')).toHaveCount(3);
  expect(await names()).toEqual(['Пересмотреть', 'С друзьями', 'Однажды']);

  await drag('Однажды', 'Пересмотреть', 'top');
  await expect.poll(names).toEqual(['Однажды', 'Пересмотреть', 'С друзьями']);
  await drag('Однажды', 'С друзьями', 'bottom');
  await expect.poll(names).toEqual(['Пересмотреть', 'С друзьями', 'Однажды']);
  // Мышь ушла из колонки и отпущена над карточкой: строка шла за ней, карточка не открыта.
  const card = (await cards(page).nth(1).boundingBox())!;
  await drag('С друзьями', 'Пересмотреть', 'top', card.x + card.width / 2);
  const last = ['С друзьями', 'Пересмотреть', 'Однажды'];
  await expect.poll(names).toEqual(last);
  // Перенос — не щелчок: открыт тот же список, а щелчок по строке по-прежнему открывает тег.
  await expect(page).toHaveURL(/st=liked/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(cards(page)).toHaveCount(3);
  await page.reload();
  await expect(cards(page)).toHaveCount(3);
  expect(await names()).toEqual(last);
  await row('С друзьями').click();
  await expect(row('С друзьями')).toHaveAttribute('aria-current', 'page');
});

test("a type's filters and the order of a list live in the address and survive a reload", async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await statusTab(page, 'Топчик').click();
  // Их ничто не открывает: они уже есть. У всех типов сразу — два, что подходят любой записи.
  await choice(page, 'Напряжённый').click();
  await expect(cards(page)).toHaveCount(2);
  // Другой тип открывается без них, у него свои.
  await kindTab(page, 'Фильмы').click();
  await choice(page, '1990–2014').click();
  await expect(cards(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Недавние' }).click();
  await page.getByRole('link', { name: 'Лучшие' }).click();
  await expect(cards(page).first()).toHaveAccessibleName(/^Бойцовский клуб/);
  await page.reload();
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).first()).toHaveAccessibleName(/^Бойцовский клуб/);
  await expect(choice(page, '1990–2014')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await reset(page).click();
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
  ).toHaveAccessibleName(/^Интерстеллар 2014, 2 ч 49 мин Фантастика рейтинг/);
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
  // Наводить не нужно: длина стоит под названием.
  await expect(card.getByText('1999, 2 ч 16 мин')).toBeVisible();

  // Записи нет в каталоге: «Напотом» в правом верхнем углу её постера.
  const found = page.getByRole('region', { name: 'Все результаты' });
  const later = found.getByRole('button', {
    name: 'Напотом: Матрица: Перезагрузка',
  });
  // Прочь от карточек: под указателем картинка постера растёт.
  await page.mouse.move(0, 0);
  const corner = (await later.boundingBox())!;
  const its = (await found
    .getByRole('link', { name: /^Матрица: Перезагрузка/ })
    .boundingBox())!;
  expect(Math.abs(its.x + its.width - (corner.x + corner.width))).toBeLessThan(
    1,
  );
  expect(Math.abs(corner.y - its.y)).toBeLessThan(1);
  // Нажатие сохраняет запись и не открывает окна.
  await later.click();
  await expect(later).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
