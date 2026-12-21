import type { Locator } from '@playwright/test';
import { expect, login, test } from './fixtures';

/** Every photo box shown in `scope` is 2:3 on screen: what jsdom cannot see. A grid of
 * people hides those past its two rows. */
async function expectTwoByThree(scope: Locator) {
  const photos = scope.getByTestId('person-photo').filter({ visible: true });
  await expect(photos.first()).toBeVisible();
  for (const photo of await photos.all()) {
    const box = await photo.boundingBox();
    if (!box) throw new Error('no photo box');
    expect(box.width / box.height).toBeCloseTo(2 / 3, 2);
  }
}

test('person photos are 2:3 in the search, the title window and the person page', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  const search = page.getByRole('searchbox', { name: 'Поиск' });
  await search.fill('ки');
  await expectTwoByThree(page.getByRole('region', { name: 'Люди' }));

  await search.fill('матрица');
  await page
    .getByRole('region', { name: 'В кинотеке' })
    .getByRole('link', { name: /Матрица 1999/ })
    .click();
  const sheet = page.getByRole('dialog');
  await expectTwoByThree(sheet.getByRole('region', { name: 'В ролях' }));

  await sheet.getByRole('link', { name: /^Киану Ривз/ }).click();
  await expect(
    sheet.getByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  await expectTwoByThree(sheet);
});
