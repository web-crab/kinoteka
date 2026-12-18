import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

// The catalog stays drawn under every window. A step that leaves its place as it was (the
// person's order, another window, back) must not draw it again: on the TV a grid of a few
// hundred cards is the most expensive thing on the page.
const renders = vi.hoisted(() => ({ grid: 0, screen: 0 }));

vi.mock('../features/catalog/CatalogGrid', async (load) => {
  const m = await load<typeof import('../features/catalog/CatalogGrid')>();
  return {
    ...m,
    CatalogGrid(props: Parameters<typeof m.CatalogGrid>[0]) {
      // The list's own grid; the windows' grids have a name, a status or a handler.
      if (!props.name && !props.showStatus && !props.onOpen) renders.grid++;
      return m.CatalogGrid(props);
    },
  };
});

vi.mock('../features/catalog/CatalogScreen', async (load) => {
  const m = await load<typeof import('../features/catalog/CatalogScreen')>();
  return {
    ...m,
    CatalogScreen(props: Parameters<typeof m.CatalogScreen>[0]) {
      renders.screen++;
      return m.CatalogScreen(props);
    },
  };
});

const { renderApp } = await import('../test/renderApp');

/** Lets the router and React finish what the last step started. */
const settle = () => act(() => new Promise((r) => setTimeout(r, 50)));

const win = (name: string) => screen.findByRole('dialog', { name });

it('the person’s order and the steps beyond it leave the catalog under the window as it was', async () => {
  const { user, router } = await renderApp({
    path: '/person/2975?st=liked',
    beneath: ['/?st=liked'],
  });
  await win('Лоренс Фишбёрн');
  await waitFor(() => expect(renders.grid).toBeGreaterThan(0));
  await settle();
  const drawn = renders.grid;

  await user.selectOptions(
    await screen.findByRole('combobox', { name: 'Порядок' }),
    'Сначала новые',
  );
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ sort: 'new' }),
  );
  await settle();
  expect(renders.grid).toBe(drawn);

  // A film of the person's: the address loses the order.
  const person = await win('Лоренс Фишбёрн');
  const film = person.querySelector('a[href^="/kinoteka/movie/603?"]');
  expect(film).not.toBeNull();
  await user.click(film as HTMLAnchorElement);
  await win('Матрица');
  await settle();
  expect(renders.grid).toBe(drawn);

  await act(async () => router.history.back());
  await win('Лоренс Фишбёрн');
  await settle();
  expect(renders.grid).toBe(drawn);
});

it('a step from one window to another leaves the catalog screen as it was', async () => {
  const { user } = await renderApp({
    path: '/movie/603?st=liked',
    beneath: ['/?st=liked'],
  });
  const film = await win('Матрица');
  await settle();
  const drawn = renders.screen;

  await user.click(within(film).getByRole('link', { name: /Лоренс Фишбёрн/ }));
  await win('Лоренс Фишбёрн');
  await settle();
  expect(renders.screen).toBe(drawn);
});
