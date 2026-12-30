import { expect, login, test } from './fixtures';

// Запись хода теста читает стили и спрятанной страницы, и браузер от этого сам останавливает
// полоску: ошибки не видно. У человека их не читает никто.
test.use({ trace: 'off' });

test('the carousel waits under another page: «Назад» finds the same title, its time anew', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  await expect(
    page.getByRole('region', { name: 'Что посмотреть' }),
  ).toBeVisible();
  // Под загрузкой полоска стоит.
  await expect(page.locator('html')).not.toHaveAttribute('data-loading');
  // Тоже без локаторов: они читают стили спрятанного.
  const look = (time?: number) =>
    page.evaluate((time) => {
      const carousel = document.querySelector('[aria-label="Что посмотреть"]')!;
      const bar = carousel
        .getAnimations({ subtree: true })
        .find((a) => a instanceof CSSAnimation)!;
      if (time !== undefined) bar.currentTime = time;
      const shown = carousel.querySelector('div:not([inert]) > a')!;
      return {
        title: shown.textContent,
        time: Number(bar.currentTime),
        state: bar.playState,
      };
    }, time);
  // Полоска почти полна: ждать шесть секунд незачем.
  const { title } = await look(5000);
  // Настоящее нажатие оставляет на записи фокус, и «Назад» его вернёт: стоять из-за него
  // карусель не должна. Указатель уходит с неё.
  const { x, y } = await page.evaluate(() =>
    document
      .querySelector('[aria-label="Что посмотреть"]')!
      .getBoundingClientRect(),
  );
  await page.mouse.click(x + 100, y + 40);
  await page.mouse.move(0, 0);
  await page.waitForURL(/\/(movie|tv)\//);
  await page.waitForTimeout(1500);
  await page.goBack();
  await page.waitForTimeout(700);
  const back = await look();
  expect(back.title).toBe(title);
  expect(back.time).toBeLessThan(2000);
  expect(back.state).toBe('running');
});

test('the carousel stops under the pointer and while the remote is on its title', async ({
  page,
}) => {
  await page.goto('');
  await login(page);
  const carousel = page.getByRole('region', { name: 'Что посмотреть' });
  await expect(carousel).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-loading');
  const state = () =>
    carousel.evaluate(
      (el) =>
        el
          .getAnimations({ subtree: true })
          .find((a) => a instanceof CSSAnimation)!.playState,
    );
  await page.mouse.move(0, 0);
  await expect.poll(state).toBe('running');
  await carousel.hover();
  await expect.poll(state).toBe('paused');
  await page.mouse.move(0, 0);
  await expect.poll(state).toBe('running');
  // Фокус с клавиш, как у пульта: Shift+Tab с первой полки приводит на слайд.
  await page.getByRole('link', { name: 'Недавние' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(carousel.locator('div:not([inert]) > a')).toBeFocused();
  await expect.poll(state).toBe('paused');
});
