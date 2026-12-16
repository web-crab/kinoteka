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
