import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
  const { router } = await renderApp({ path: '/' });
  expect(router.state.location.publicHref).toBe('/kinoteka/');
  expect(
    (await within(screen.getByRole('main')).findAllByRole('link')).length,
  ).toBeGreaterThan(0);
});

it('a direct link with a search opens the catalog too', async () => {
  const { router } = await renderApp({ path: '/?st=later' });
  expect(router.state.location.search).toEqual({ st: 'later' });
  expect(screen.getByRole('main')).toBeInTheDocument();
});

it('a list is a link; choosing it changes the address, without a step of history', async () => {
  const { user, router } = await renderApp();
  expect(link(/^Топчик \d+$/)).toHaveAttribute('href', '/kinoteka/?st=liked');
  await user.click(link(/^Топчик \d+$/));
  await waitFor(() =>
    expect(router.state.location.search).toEqual({ st: 'liked' }),
  );
  expect(router.history.length).toBe(1);
  expect(link(/^Топчик \d+$/)).toHaveAttribute('aria-current', 'page');
  expect(link(/^Напотом \d+$/)).not.toHaveAttribute('aria-current');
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
  expect(screen.getByRole('region', { name: 'В кинотеке' })).toBeVisible();
});

it('a window keeps the place of the catalog in its address', async () => {
  const { user, router } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(
    screen.getByRole('link', { name: /^Топчик Матрица 1999(,| |$)/ }),
  );
  await waitFor(() =>
    expect(at(router)).toEqual({
      path: '/movie/603',
      search: { q: 'мат' },
      step: 1,
    }),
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
  await user.click(link(/^Пойдет \d+$/));
  await waitFor(() => expect(services.view.get().st).toBe('meh'));
  await user.type(searchbox(), 'мат');
  await user.click(await screen.findByRole('link', { name: /^пересмотреть/ }));
  await waitFor(() =>
    expect(screen.getByRole('link', { name: /^пересмотреть/ })).toHaveAttribute(
      'aria-current',
      'page',
    ),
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
  expect(link(/^Топчик \d+$/)).toHaveAttribute('aria-current', 'page');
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

it('Esc goes one step back each time, down to the catalog', async () => {
  const { user, router } = await renderApp({
    path: '/person/6384?st=liked',
    beneath: ['/?st=liked', '/movie/603?st=liked'],
  });
  await win('Киану Ривз');
  await user.keyboard('{Escape}');
  expect(await win('Матрица')).toBeVisible();
  expect(at(router)).toMatchObject({ path: '/movie/603', step: 1 });
  await user.keyboard('{Escape}');
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/', search: { st: 'liked' }, step: 0 }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  // Back along the history, not a new step over the windows.
  expect(router.history.length).toBe(3);
});

it('Esc under a direct link to a window: the catalog takes the first step', async () => {
  const { user, router } = await renderApp({
    path: '/person/6384',
    beneath: ['/movie/603'],
  });
  await win('Киану Ривз');
  await user.keyboard('{Escape}');
  expect(await win('Матрица')).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(at(router)).toMatchObject({ path: '/', step: 0 }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(router.history.length).toBe(2);
});

it('a left-column click is a step to the catalog, then does what was clicked', async () => {
  wide();
  const { user, router, services } = await renderApp({
    path: '/movie/603?st=liked',
    beneath: ['/?st=liked'],
  });
  await win('Матрица');
  await user.click(link(/^Напотом \d+$/));
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/', search: { st: 'later' }, step: 2 }),
  );
  await waitFor(() => expect(services.view.get().st).toBe('later'));
  expect(screen.queryByRole('dialog')).toBeNull();
  // «Назад» of the browser brings the window back.
  act(() => router.history.back());
  expect(await win('Матрица')).toBeVisible();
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
    expect(at(router)).toEqual({
      path: '/person/2975',
      search: { sort: 'new' },
      step: 0,
    }),
  );
  expect(router.history.length).toBe(1);
});

it("typing under a window from the keyboard keeps the window's own part of the address", async () => {
  wide();
  const { user, router } = await renderApp({ path: '/person/2975?sort=new' });
  await win('Лоренс Фишбёрн');
  act(() => searchbox().focus());
  await user.keyboard('м');
  await waitFor(() =>
    expect(at(router)).toEqual({
      path: '/person/2975',
      search: { sort: 'new', q: 'м' },
      step: 0,
    }),
  );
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

it('a direct link to a sheet over a window: closing the sheet leaves the window as it was', async () => {
  const { router } = await renderApp({ path: '/person/2975/tags?sort=new' });
  expect(await screen.findByRole('heading', { name: 'Теги' })).toBeVisible();
  expect(await win('Лоренс Фишбёрн')).toBeInTheDocument();
  act(() => {
    document
      .querySelector('dialog[open]')!
      .dispatchEvent(new Event('cancel', { cancelable: true }));
  });
  await waitFor(() =>
    expect(at(router)).toEqual({
      path: '/person/2975',
      search: { sort: 'new' },
      step: 0,
    }),
  );
  expect(await win('Лоренс Фишбёрн')).toBeVisible();
});

describe('cards are links', () => {
  const card = (name: RegExp) =>
    within(screen.getByRole('main')).getByRole('link', { name });
  const matrix = (
    services: Awaited<ReturnType<typeof renderApp>>['services'],
  ) =>
    services.queryClient
      .getQueryCache()
      .find({ queryKey: ['tmdb', 'title', 'movie', 603] });

  it('a card links to its window with the place of the catalog', async () => {
    await renderApp({ path: '/?st=liked' });
    expect(card(/^Матрица 1999/)).toHaveAttribute(
      'href',
      '/kinoteka/movie/603?st=liked',
    );
  });

  it('a hover loads the window ahead, unmarked: the disk itself takes only opened windows', async () => {
    const { user, services } = await renderApp({ path: '/?st=liked' });
    expect(matrix(services)).toBeUndefined();
    await user.hover(card(/^Матрица 1999/));
    await waitFor(() => expect(matrix(services)?.state.data).toBeDefined());
    expect(matrix(services)?.meta).toBeUndefined();
  });

  it('focus loads the window ahead: a remote has no hover', async () => {
    const { services } = await renderApp({ path: '/?st=liked' });
    act(() => card(/^Матрица 1999/).focus());
    await waitFor(() => expect(matrix(services)?.state.data).toBeDefined());
  });

  it('a click with Ctrl or ⌘ is left to the browser: a new tab, no window here', async () => {
    const { user, router } = await renderApp({ path: '/?st=liked' });
    const clicked = vi.fn();
    document.addEventListener('click', (e) => {
      clicked(e.defaultPrevented);
      e.preventDefault(); // jsdom would try to leave the page
    });
    await user.keyboard('{Control>}');
    await user.click(card(/^Матрица 1999/));
    await user.keyboard('{/Control}');
    expect(clicked).toHaveBeenCalledWith(false);
    expect(at(router)).toEqual({
      path: '/',
      search: { st: 'liked' },
      step: 0,
    });
  });

  it('a person of the search, a director and an award are links', async () => {
    const { user, unmount } = await renderApp();
    await user.type(searchbox(), 'ривз');
    const people = await screen.findByRole('region', { name: 'Люди' });
    expect(
      within(people)
        .getByRole('link', { name: 'Киану Ривз Актёр' })
        .getAttribute('href'),
    ).toMatch(/^\/kinoteka\/person\/6384\?q=/);
    unmount();
    const film = await renderApp({ path: '/movie/603' });
    expect(
      await within(await win('Матрица')).findByRole('link', {
        name: 'Режиссёр Лана Вачовски',
      }),
    ).toHaveAttribute('href', '/kinoteka/person/9340');
    film.unmount();
    await renderApp({ path: '/person/2975' });
    const awards = await screen.findByRole('region', { name: 'Награды' });
    expect(
      await within(awards).findByRole('link', { name: /^«Эмми» 1997/ }),
    ).toHaveAttribute('href', '/kinoteka/movie/133958');
  });
});

describe('the home page', () => {
  const home = () => link(/^Главная$/);
  const shelf = (name: string) => screen.findByRole('region', { name });

  it('is the bare address: no list is current, and the last list stays the last', async () => {
    const { services } = await renderApp({
      path: '/',
      view: { st: 'liked' },
    });
    expect(home()).toHaveAttribute('aria-current', 'page');
    expect(link(/^Топчик \d+$/)).not.toHaveAttribute('aria-current');
    expect(await shelf('Лучшее в Напотом')).toBeVisible();
    expect(services.view.get().st).toBe('liked');
  });

  it('«Главная» from a list replaces the address: no step of history', async () => {
    const { user, router } = await renderApp({ path: '/?st=liked&kind=film' });
    expect(home()).toHaveAttribute('href', '/kinoteka/');
    await user.click(home());
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(router.history.length).toBe(1);
    expect(home()).toHaveAttribute('aria-current', 'page');
  });

  it('a shelf’s name leads to its list, in place of the home page', async () => {
    const { user, router } = await renderApp({ path: '/' });
    const best = await shelf('Лучшее в Напотом');
    await user.click(within(best).getByRole('link', { name: /^Лучшее/ }));
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ st: 'later' }),
    );
    expect(router.history.length).toBe(1);
  });

  it('the dice opens a title of «Напотом» one step above; «Назад» is the home page', async () => {
    const { user, router, services } = await renderApp({ path: '/' });
    await shelf('Лучшее в Напотом');
    await user.click(screen.getByRole('button', { name: /^Случайное/ }));
    await waitFor(() => expect(at(router).step).toBe(1));
    const [, media, id] = at(router).path.split('/');
    const rolled = services.catalog
      .get()
      .catalog.items.find((i) => i.media === media && i.tmdb === Number(id));
    expect(rolled?.status).toBe('later');
    act(() => router.history.back());
    await waitFor(() =>
      expect(at(router)).toEqual({ path: '/', search: {}, step: 0 }),
    );
    expect(home()).toHaveAttribute('aria-current', 'page');
  });

  it('a list’s dice rolls what the list shows: its type', async () => {
    wide();
    const { user, router } = await renderApp({
      path: '/?st=liked&kind=animseries',
    });
    await user.click(
      within(screen.getByRole('main')).getByRole('button', {
        name: 'Случайная запись',
      }),
    );
    // The one animated series of «Топчик» in the fixture: Аркейн.
    await waitFor(() => expect(at(router).path).toBe('/tv/94605'));
    expect(at(router).search).toEqual({ st: 'liked', kind: 'animseries' });
  });
});
