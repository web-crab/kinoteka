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

it('Esc closes the windows to the list', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  await user.click(
    await screen.findByRole('button', { name: /^Лоренс Фишбёрн/ }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Лоренс Фишбёрн' }),
  ).toBeVisible();
  expect(history.state).toMatchObject({ depth: 2 });
  await user.keyboard('{Escape}');
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.querySelector('main')).not.toHaveAttribute('inert');
});

it('focus goes to the title and back to the card', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  const card = screen.getByRole('button', { name: /^Матрица 1999/ });
  await user.click(card);
  const title = await screen.findByRole('heading', { name: 'Матрица' });
  await waitFor(() => expect(document.activeElement).toBe(title));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  await waitFor(() => expect(document.activeElement).toBe(card));
});

it('tags open as a sheet over the window and close back to it', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  await screen.findByRole('dialog', { name: 'Матрица' });
  act(() => history.pushState({ depth: 2 }, '', '/kinoteka/tags'));
  expect(await screen.findByRole('heading', { name: 'Теги' })).toBeVisible();
  expect(document.querySelector('dialog[open]')).not.toBeNull();
  expect(screen.getByRole('heading', { name: 'Матрица' })).toBeInTheDocument();
  // Esc belongs to the sheet (the browser closes it); the window stays.
  await user.keyboard('{Escape}');
  expect(location.pathname).toBe('/kinoteka/tags');
  // jsdom sends no «cancel» on Esc: the browser's own, by hand. It closes the sheet alone.
  const closed = new Promise((r) =>
    addEventListener('popstate', r, { once: true }),
  );
  act(() => {
    document
      .querySelector('dialog[open]')!
      .dispatchEvent(new Event('cancel', { cancelable: true }));
  });
  await act(() => closed);
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/movie/603'));
  expect(screen.getByRole('dialog', { name: 'Матрица' })).toBeVisible();
  act(() => history.pushState({ depth: 2 }, '', '/kinoteka/tags'));
  expect(await screen.findByRole('heading', { name: 'Теги' })).toBeVisible();
  const back = new Promise((r) =>
    addEventListener('popstate', r, { once: true }),
  );
  act(() => history.back());
  await act(() => back);
  expect(location.pathname).toBe('/kinoteka/movie/603');
  await waitFor(() =>
    expect(document.querySelector('dialog[open]')).toBeNull(),
  );
  expect(screen.getByRole('dialog', { name: 'Матрица' })).toBeVisible();
});

it('a left-column click closes the window and does what was clicked', async () => {
  wide();
  const { user, services } = await renderApp({
    path: '/movie/603',
    view: { st: 'liked' },
  });
  await screen.findByRole('dialog', { name: 'Матрица' });
  await user.click(screen.getByRole('button', { name: /^Напотом \d+$/ }));
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  await waitFor(() => expect(services.view.get().st).toBe('later'));
  expect(screen.queryByRole('dialog')).toBeNull();
});
