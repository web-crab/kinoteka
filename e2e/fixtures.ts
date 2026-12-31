import { test as base, expect, type Page } from '@playwright/test';

/**
 * Отвечает только сервер предпросмотра: любой другой адрес отрезан. Загрузчик из index.html
 * (src/app/loader.ts) не рисуется: он держит страницу первые секунды, и щелчок под ним ждёт
 * или повторяется, когда страница уже прокручена. Тесту о нём самом —
 * `test.use({ loader: true })`.
 */
export const test = base.extend<{ loader: boolean }>({
  loader: [false, { option: true }],
  context: async ({ context, loader }, provide) => {
    await context.route(
      (url) => url.origin !== 'http://localhost:4173',
      (route) => route.abort(),
    );
    // Полосу прокрутки Playwright прячет, а место под неё (index.html) на Linux остаётся
    // (сколько — решает браузер): страница была бы уже окна, а тесты меряют её по окну.
    await context.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.scrollbarGutter = 'auto';
      }),
    );
    if (!loader)
      await context.addInitScript(() =>
        document.addEventListener('DOMContentLoaded', () => {
          const logo = document.getElementById('loader')!;
          logo.style.display = 'none';
          // Уходящий: страницу под ним можно листать.
          logo.classList.add('out');
        }),
      );
    await provide(context);
  },
});

export { expect };

export const loginForm = (page: Page) =>
  page.getByRole('form', { name: 'Вход' });

/** Входит с паролем тестового файла входа. */
export async function login(page: Page) {
  const form = loginForm(page);
  await form.getByLabel('Пароль', { exact: true }).fill('test');
  await form.getByRole('button', { name: 'Войти' }).click();
  await expect(form).toBeHidden();
}

export const statusTab = (page: Page, name: string) =>
  page.getByRole('link', { name: new RegExp(`^${name}( \\d+)?$`) });

/** Вкладка типа; у списка в имени ещё счётчик. */
export const kindTab = (page: Page, name: string) =>
  page.getByRole('tab', { name: new RegExp(`^${name}( \\d+)?$`) });

/** Ряд фильтров над списком. */
export const filters = (page: Page) =>
  page.getByRole('group', { name: 'Фильтры' });

/** Чип фильтра по его словам; в имени кнопки за ними — число фильмов. */
export const choice = (page: Page, name: string) =>
  filters(page).getByRole('button').filter({ hasText: name });

/** «Сбросить» после чипов. */
export const reset = (page: Page) =>
  filters(page).getByRole('link', { name: 'Сбросить' });

/** Карточки записей на странице: не тип, не фильтры и не порядок над списком. */
export const cards = (page: Page) =>
  page.getByRole('main').locator('a[href*="/movie/"], a[href*="/tv/"]');
