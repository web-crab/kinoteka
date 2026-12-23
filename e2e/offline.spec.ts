import { cards, expect, login, statusTab, test } from './fixtures';

test.use({ serviceWorkers: 'allow' });

test('a second launch offline shows the catalog and a direct link', async ({
  page,
  context,
}) => {
  await page.goto('?st=later');
  await login(page);
  await expect(cards(page)).toHaveCount(3);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await statusTab(page, 'Топчик').click();
  await expect(cards(page).first()).toHaveAccessibleName(/^Матрица/);
  await page.goto('movie/603');
  await expect(
    page
      .getByRole('dialog')
      .getByRole('heading', { name: 'Матрица', exact: true }),
  ).toBeVisible();
});
