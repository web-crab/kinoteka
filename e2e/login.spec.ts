import { cards, expect, login, loginForm, test } from './fixtures';

test('a wrong password, then the test password', async ({ page }) => {
  await page.goto('later');
  const form = loginForm(page);
  await expect(form.getByText('Тестовый режим — пароль: test')).toBeVisible();
  await form.getByLabel('Пароль').fill('не тот пароль');
  await form.getByRole('button', { name: 'Войти' }).click();
  await expect(form.getByText('Неверный пароль')).toBeVisible();
  await login(page);
  await expect(cards(page)).toHaveCount(3);
});

test.describe('the loader', () => {
  test.use({ loader: true });

  test('stays until the pictures on screen are there', async ({ page }) => {
    let send = () => {};
    const held = new Promise<void>((resolve) => (send = resolve));
    await page.route('**/placeholder-poster.svg', async (route) => {
      await held;
      await route.continue();
    });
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

  test('the login opened while the loader is fading keeps the logo', async ({
    page,
  }) => {
    // Щелчок по логотипу страницы в те доли секунды, пока загрузка тает.
    await page.addInitScript(() => {
      const watch = new MutationObserver(() => {
        if (!document.querySelector('#loader.out')) return;
        watch.disconnect();
        document.querySelector<HTMLElement>('header a')!.click();
      });
      watch.observe(document, {
        subtree: true,
        childList: true,
        attributeFilter: ['class'],
      });
    });
    await page.goto('settings');
    await expect(loginForm(page)).toBeVisible();
    await expect(page.locator('#loader')).toHaveClass('login');
    await expect(page.locator('#loader')).toHaveCSS('opacity', '1');
  });

  test('after a logout the letters stand still over the password again', async ({
    page,
  }) => {
    const loader = page.locator('#loader');
    const running = () =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('.ld-w')]
            .flatMap((letter) => letter.getAnimations())
            .filter((wave) => wave.playState === 'running').length,
      );
    await page.goto('later');
    for (let i = 0; i < 2; i++) {
      await expect(loader).toHaveClass('login');
      await expect.poll(running).toBe(0);
      await login(page);
      await expect(loader).toHaveCount(0);
      await page.getByRole('link', { name: 'Настройки' }).click();
      await page.getByRole('button', { name: 'Выйти на этом' }).click();
      await page.getByRole('button', { name: 'Точно выйти?' }).click();
    }
    await expect(loader).toHaveClass('login');
    await expect.poll(running).toBe(0);
  });
});
