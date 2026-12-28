import { test as base, expect, type Page } from '@playwright/test';

/**
 * Отвечает только сервер предпросмотра: любой другой адрес отрезан. Загрузчик из index.html
 * (src/app/loader.ts) не рисуется: он держит страницу первые секунды, и щелчок под ним ждёт
 * или повторяется, когда страница уже прокручена. Тест о нём самом ставит `loader` в
 * sessionStorage.
 */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.route(
      (url) => url.origin !== 'http://localhost:4173',
      (route) => route.abort(),
    );
    await context.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () => {
        if (sessionStorage.getItem('loader')) return;
        const loader = document.getElementById('loader')!;
        loader.style.display = 'none';
        // Уходящий: страницу под ним можно листать.
        loader.classList.add('out');
      }),
    );
    await provide(context);
  },
});

export { expect };

/** Входит с паролем тестового файла входа. */
export async function login(page: Page) {
  const form = page.getByRole('form', { name: 'Вход' });
  await form.getByLabel('Пароль').fill('test');
  await form.getByRole('button', { name: 'Войти' }).click();
  await expect(form).toBeHidden();
}

export const statusTab = (page: Page, name: string) =>
  page.getByRole('link', { name: new RegExp(`^${name} \\d+$`) });

/** Тип над списком. */
export const kindTab = (page: Page, name: string) =>
  page.getByRole('tab', { name: new RegExp(`^${name} \\d+$`) });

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
