import { test as base, expect, type Page } from '@playwright/test';

/**
 * Only the preview server answers: any other address is cut off. The loader of index.html
 * (src/app/loader.ts) is not drawn: it holds the page for its first seconds, and a click
 * under it waits, or is retried with the page scrolled elsewhere.
 */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.route(
      (url) => url.origin !== 'http://localhost:4173',
      (route) => route.abort(),
    );
    await context.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () =>
        document.getElementById('loader')?.remove(),
      ),
    );
    await provide(context);
  },
});

export { expect };

/** Logs in with the password of the test login file. */
export async function login(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Вход' });
  await dialog.getByLabel('Пароль').fill('kinoteka-test');
  await dialog.getByRole('button', { name: 'Войти' }).click();
  await expect(dialog).toBeHidden();
}

export const statusTab = (page: Page, name: string) =>
  page.getByRole('link', { name: new RegExp(`^${name} \\d+$`) });

/** The filters' row over a list. */
export const filters = (page: Page) =>
  page.getByRole('group', { name: 'Фильтры' });

/** A choice of the filters by its words, or «Сбросить» after them. */
export const choice = (page: Page, name: string) =>
  filters(page).getByRole('link', { name, exact: true });

/** The titles' cards of the page: not the type, the filters and the order over a list. */
export const cards = (page: Page) =>
  page.getByRole('main').locator('a[href*="/movie/"], a[href*="/tv/"]');
