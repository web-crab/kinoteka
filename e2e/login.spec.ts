import { cards, expect, login, test } from './fixtures';

test('a wrong password, then the test password', async ({ page }) => {
  await page.goto('?st=later');
  const dialog = page.getByRole('dialog', { name: 'Вход' });
  await expect(
    dialog.getByText('Тестовый режим — пароль: kinoteka-test'),
  ).toBeVisible();
  await dialog.getByLabel('Пароль').fill('не тот пароль');
  await dialog.getByRole('button', { name: 'Войти' }).click();
  await expect(dialog.getByText('Неверный пароль')).toBeVisible();
  await login(page);
  await expect(page.getByText('Вход выполнен')).toBeVisible();
  await expect(cards(page)).toHaveCount(3);
});
