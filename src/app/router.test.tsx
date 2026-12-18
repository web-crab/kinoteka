import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderApp } from '../test/renderApp';
import type { AppRouter } from './router';

afterEach(() => vi.restoreAllMocks());

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const link = (name: RegExp) => screen.getByRole('link', { name });
const win = (name: string) => screen.findByRole('dialog', { name });
/** The address without the base and the step of history it is on. */
const at = (router: AppRouter) => ({
  path: router.state.location.pathname,
  search: router.state.location.search,
  step: router.state.location.state.__TSR_index,
});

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
  expect(link(/^Топчик/)).toHaveAttribute('href', '/kinoteka/?st=liked');
  await user.click(link(/^Топчик/));
  await waitFor(() =>
    expect(router.state.location.search).toEqual({ st: 'liked' }),
  );
  expect(router.history.length).toBe(1);
  expect(link(/^Топчик/)).toHaveAttribute('aria-current', 'page');
  expect(link(/^Напотом/)).not.toHaveAttribute('aria-current');
});

it('typing puts the query in the address; a letter is no step of history', async () => {
  const { user, router } = await renderApp({ path: '/?st=liked' });
  await user.type(searchbox(), 'мат');
  expect(searchbox()).toHaveValue('мат');
  await waitFor(() =>
    expect(router.state.location.search).toEqual({ q: 'мат' }),
  );
  expect(router.history.length).toBe(1);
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
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/movie/603', search: { q: 'мат' }, step: 1 }),
  );
  expect(searchbox()).toHaveValue('мат');
});

it('«Назад» brings the query of its step back to the field', async () => {
  const { router } = await renderApp({ path: '/?q=мат' });
  await act(() => router.navigate({ to: '/', search: { q: 'нолан' } }));
  expect(searchbox()).toHaveValue('нолан');
  act(() => router.history.back());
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

it('a window is an address of its own; the catalog beneath keeps its place', async () => {
  await renderApp({ path: '/movie/603?st=liked' });
  expect(await win('Матрица')).toBeVisible();
  expect(link(/^Топчик/)).toHaveAttribute('aria-current', 'page');
});

it('a direct link: «←» puts the catalog in place of the window', async () => {
  const { user, router } = await renderApp({ path: '/movie/603?st=liked' });
  await win('Матрица');
  await user.click(screen.getByRole('button', { name: 'Назад' }));
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/', search: { st: 'liked' }, step: 0 }),
  );
  expect(router.history.length).toBe(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('«←» goes one step back: to the window it came from', async () => {
  const { user, router } = await renderApp({
    path: '/person/6384',
    beneath: ['/', '/movie/603'],
  });
  await win('Киану Ривз');
  await user.click(screen.getByRole('button', { name: 'Назад' }));
  expect(await win('Матрица')).toBeVisible();
  expect(at(router)).toMatchObject({ path: '/movie/603', step: 1 });
});

it('Esc closes the windows down to the step of the catalog', async () => {
  const { user, router } = await renderApp({
    path: '/person/6384?st=liked',
    beneath: ['/?st=liked', '/movie/603?st=liked'],
  });
  await win('Киану Ривз');
  await user.keyboard('{Escape}');
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/', search: { st: 'liked' }, step: 0 }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  // Back to the catalog, not a new step over the windows.
  expect(router.history.length).toBe(3);
});

it('Esc under a direct link to a window: the catalog takes the first step', async () => {
  const { user, router } = await renderApp({
    path: '/person/6384',
    beneath: ['/movie/603'],
  });
  await win('Киану Ривз');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(at(router)).toMatchObject({ path: '/', step: 0 }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('a left-column click closes the window, then does what was clicked', async () => {
  wide();
  const { user, router, services } = await renderApp({
    path: '/movie/603?st=liked',
    beneath: ['/?st=liked'],
  });
  await win('Матрица');
  await user.click(link(/^Напотом \d+$/));
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/', search: { st: 'later' }, step: 0 }),
  );
  await waitFor(() => expect(services.view.get().st).toBe('later'));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('an unknown address shows the catalog', async () => {
  const { router } = await renderApp({ path: '/nope?st=liked' });
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/', search: { st: 'liked' }, step: 0 }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('the person window keeps its order in the address', async () => {
  const { user, router } = await renderApp({ path: '/person/2975' });
  await win('Лоренс Фишбёрн');
  await user.selectOptions(
    await screen.findByRole('combobox', { name: 'Порядок' }),
    'Сначала новые',
  );
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/person/2975', search: { sort: 'new' }, step: 0 }),
  );
  expect(router.history.length).toBe(1);
});

it('a sheet is an address too; Esc on it goes one step back', async () => {
  const { router } = await renderApp({ path: '/settings', beneath: ['/'] });
  expect(
    await screen.findByRole('heading', { name: 'Настройки' }),
  ).toBeVisible();
  // jsdom sends no «cancel» on Esc: the browser's own, by hand.
  act(() => {
    document
      .querySelector('dialog[open]')!
      .dispatchEvent(new Event('cancel', { cancelable: true }));
  });
  await waitFor(() => expect(at(router)).toMatchObject({ path: '/', step: 0 }));
  await waitFor(() =>
    expect(document.querySelector('dialog[open]')).toBeNull(),
  );
});
