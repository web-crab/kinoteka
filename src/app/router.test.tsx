import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const link = (name: RegExp) => screen.getByRole('link', { name });

it('the router shows the catalog at the root of the site', async () => {
  const { router } = await renderApp();
  expect(router.state.location.publicHref).toBe('/kinoteka/');
  expect(
    within(screen.getByRole('main')).getAllByRole('button').length,
  ).toBeGreaterThan(0);
});

it('a direct link with a search opens the catalog too', async () => {
  const { router } = await renderApp({ path: '/?st=later' });
  expect(router.state.location.search).toEqual({ st: 'later' });
  expect(screen.getByRole('main')).toBeInTheDocument();
});

it('a list is a link; choosing it changes the address, without a step of history', async () => {
  const { user, router } = await renderApp();
  const steps = history.length;
  expect(link(/^Топчик/)).toHaveAttribute('href', '/kinoteka/?st=liked');
  await user.click(link(/^Топчик/));
  await waitFor(() =>
    expect(router.state.location.search).toEqual({ st: 'liked' }),
  );
  expect(history.length).toBe(steps);
  expect(link(/^Топчик/)).toHaveAttribute('aria-current', 'page');
  expect(link(/^Напотом/)).not.toHaveAttribute('aria-current');
});

it('typing puts the query in the address; a letter is no step of history', async () => {
  const { user, router } = await renderApp({ path: '/?st=liked' });
  const steps = history.length;
  await user.type(searchbox(), 'мат');
  expect(searchbox()).toHaveValue('мат');
  await waitFor(() =>
    expect(router.state.location.search).toEqual({ q: 'мат' }),
  );
  expect(history.length).toBe(steps);
});

it('an address with a query opens the search with it', async () => {
  await renderApp({ path: '/?q=мат' });
  expect(searchbox()).toHaveValue('мат');
  expect(screen.getByRole('region', { name: 'В каталоге' })).toBeVisible();
});

it('a window keeps the place of the catalog in its address', async () => {
  const { user, router } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(screen.getByRole('button', { name: 'Топчик Матрица 1999' }));
  expect(location.pathname).toBe('/kinoteka/movie/603');
  await waitFor(() =>
    expect(router.state.location.search).toEqual({ q: 'мат' }),
  );
  expect(searchbox()).toHaveValue('мат');
});

it('«Назад» brings the query of its step back to the field', async () => {
  const { router } = await renderApp({ path: '/?q=мат' });
  await act(() => router.navigate({ to: '/', search: { q: 'нолан' } }));
  expect(searchbox()).toHaveValue('нолан');
  act(() => history.back());
  await waitFor(() => expect(searchbox()).toHaveValue('мат'));
});

it('the last list opens a bare address; the tags of the search never become its', async () => {
  const { user, services } = await renderApp({ view: { st: 'liked' } });
  await user.click(link(/^Пойдет/));
  await waitFor(() => expect(services.view.get().st).toBe('meh'));
  await user.type(searchbox(), 'мат');
  await user.click(await screen.findByRole('link', { name: /^пересмотреть/ }));
  await waitFor(() =>
    expect(
      screen.getByRole('link', { name: /^пересмотреть/ }),
    ).toHaveAttribute('aria-current', 'page'),
  );
  expect(services.view.get()).toEqual({
    st: 'meh',
    kd: 'all',
    tg: [],
    nt: false,
  });
});
