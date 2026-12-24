import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderApp } from '../test/renderApp';

afterEach(() => vi.restoreAllMocks());

/** A computer: the left column stays usable beside the window. */
function wide() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

it('a title opens in a window, not a modal dialog; the list under it is inert', async () => {
  await renderApp({ path: '/movie/603' });
  const win = await screen.findByRole('dialog', { name: 'Матрица' });
  expect(win.tagName).toBe('SECTION');
  expect(document.querySelector('dialog[open]')).toBeNull();
  expect(document.querySelector('main')).toHaveAttribute('inert');
  // A phone: the window covers the header and the bottom bar too.
  expect(document.querySelector('header')).toHaveAttribute('inert');
});

it('on a computer the left column stays alive', async () => {
  wide();
  await renderApp({ path: '/movie/603' });
  await screen.findByRole('dialog', { name: 'Матрица' });
  expect(document.querySelector('main')).toHaveAttribute('inert');
  expect(document.querySelector('header')).not.toHaveAttribute('inert');
});

it("Esc goes one step back, as the browser's «Назад» does", async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await user.click(
    await screen.findByRole('link', { name: /^Лоренс Фишбёрн/ }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Лоренс Фишбёрн' }),
  ).toBeVisible();
  expect(router.state.location.state.__TSR_index).toBe(2);
  await user.keyboard('{Escape}');
  expect(await screen.findByRole('heading', { name: 'Матрица' })).toBeVisible();
  expect(router.state.location.state.__TSR_index).toBe(1);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.state.location.state.__TSR_index).toBe(0);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.querySelector('main')).not.toHaveAttribute('inert');
});

it('focus goes to the title and back to the card', async () => {
  const { user, router } = await renderApp({ view: { st: 'liked' } });
  const card = screen.getByRole('link', { name: /^Матрица 1999/ });
  await user.click(card);
  const title = await screen.findByRole('heading', { name: 'Матрица' });
  await waitFor(() => expect(document.activeElement).toBe(title));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  await waitFor(() => expect(document.activeElement).toBe(card));
});

it('a sheet over the window closes back to it', async () => {
  const { router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await screen.findByRole('dialog', { name: 'Матрица' });
  await act(() =>
    router.navigate({ to: '/movie/$id/settings', params: { id: 603 } }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Настройки' }),
  ).toBeVisible();
  expect(document.querySelector('dialog[open]')).not.toBeNull();
  // The window stays under the sheet.
  expect(screen.getByRole('dialog', { name: 'Матрица' })).toBeInTheDocument();
  // jsdom sends no «cancel» on Esc: the browser's own, by hand. It closes the sheet alone.
  act(() => {
    document
      .querySelector('dialog[open]')!
      .dispatchEvent(new Event('cancel', { cancelable: true }));
  });
  expect(await screen.findByRole('dialog', { name: 'Матрица' })).toBeVisible();
  expect(router.state.location.pathname).toBe('/movie/603');
  await waitFor(() =>
    expect(document.querySelector('dialog[open]')).toBeNull(),
  );
});
