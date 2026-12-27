import { cards, expect, login, test } from './fixtures';

test('a wrong password, then the test password', async ({ page }) => {
  await page.goto('later');
  const form = page.getByRole('form', { name: 'Вход' });
  await expect(form.getByText('Тестовый режим — пароль: test')).toBeVisible();
  await form.getByLabel('Пароль').fill('не тот пароль');
  await form.getByRole('button', { name: 'Войти' }).click();
  await expect(form.getByText('Неверный пароль')).toBeVisible();
  await login(page);
  await expect(cards(page)).toHaveCount(3);
});

test('the loader stays until the pictures on screen are there', async ({
  page,
}) => {
  let send = () => {};
  const held = new Promise<void>((resolve) => (send = resolve));
  await page.route('**/placeholder-poster.svg', async (route) => {
    await held;
    await route.continue();
  });
  await page.addInitScript(() => sessionStorage.setItem('loader', 'on'));
  await page.goto('later');
  await login(page);
  const loader = page.locator('#loader');
  await expect(cards(page)).toHaveCount(3);
  // Логотип после входа едет меньше секунды: дальше ждут только картинки.
  await page.waitForTimeout(2000);
  await expect(loader).toBeVisible();
  send();
  await expect(loader).toHaveCount(0);
});
