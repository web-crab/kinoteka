import { test as base, expect, type Page } from '@playwright/test';

/** Only the preview server answers: any other address is cut off. */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.route(
      (url) => url.origin !== 'http://localhost:4173',
      (route) => route.abort(),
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
  page.getByRole('button', { name: new RegExp(`^${name} \\d+$`) });

export const cards = (page: Page) => page.getByRole('main').getByRole('button');
