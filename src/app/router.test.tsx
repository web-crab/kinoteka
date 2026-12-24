import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cards as cardLinks, renderApp } from '../test/renderApp';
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
  expect(screen.getByRole('region', { name: 'Добавлено' })).toBeVisible();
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

it("the last list is the one left for the search; it stays under a tag's list too", async () => {
  const { user, services } = await renderApp({ view: { st: 'liked' } });
  await user.click(link(/^Смотрено \d+$/));
  await waitFor(() => expect(services.view.get().st).toBe('watched'));
  await user.type(searchbox(), 'мат');
  expect(services.view.get()).toEqual({ st: 'watched', kd: 'all' });
  await user.click(await screen.findByRole('link', { name: /^Пересмотреть/ }));
  await waitFor(() =>
    expect(link(/^Пересмотреть/)).toHaveAttribute('aria-current', 'page'),
  );
  expect(services.view.get()).toEqual({ st: 'watched', kd: 'all' });
});

it('a window is an address of its own; the catalog beneath keeps its place', async () => {
  await renderApp({ path: '/movie/603?st=liked' });
  expect(await win('Матрица')).toBeVisible();
  expect(link(/^Топчик \d+$/)).toHaveAttribute('aria-current', 'page');
});

it('a direct link: Esc puts the catalog in place of the window', async () => {
  const { user, router } = await renderApp({ path: '/movie/603?st=liked' });
  await win('Матрица');
  await user.keyboard('{Escape}');
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/', search: { st: 'liked' }, step: 0 }),
  );
  expect(router.history.length).toBe(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('Esc goes one step back: to the window it came from', async () => {
  const { user, router } = await renderApp({
    path: '/person/6384',
    beneath: ['/', '/movie/603'],
  });
  await win('Киану Ривз');
  await user.keyboard('{Escape}');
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
  const { router } = await renderApp({
    path: '/person/2975/settings?sort=new',
  });
  expect(
    await screen.findByRole('heading', { name: 'Настройки' }),
  ).toBeVisible();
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

it('the old addresses of the tags sheet lead to what was under it', async () => {
  const sheet = await renderApp({ path: '/tags?st=liked' });
  expect(at(sheet.router)).toEqual({
    path: '/',
    search: { st: 'liked' },
    step: 0,
  });
  sheet.unmount();
  const { router } = await renderApp({ path: '/movie/603/tags?st=liked' });
  expect(at(router)).toEqual({
    path: '/movie/603',
    search: { st: 'liked' },
    step: 0,
  });
  expect(await win('Матрица')).toBeVisible();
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
        name: /Лана Вачовски/,
      }),
    ).toHaveAttribute('href', '/kinoteka/person/9340');
    film.unmount();
    await renderApp({ path: '/person/2975' });
    const awards = await screen.findByRole('region', { name: 'Награды' });
    expect(
      await within(awards).findByRole('link', { name: /^Эмми 1997/ }),
    ).toHaveAttribute('href', '/kinoteka/movie/133958');
  });
});

describe('the arrows to the neighbours of the list', () => {
  /** The windows of the list's cards, in its order. */
  const cards = () =>
    cardLinks().map(
      (a) => /\/(?:movie|tv)\/\d+/.exec(a.getAttribute('href') ?? '')![0],
    );
  const next = () =>
    screen.findByRole('button', { name: 'Следующая в списке' });
  const prev = () =>
    screen.queryByRole('button', { name: 'Предыдущая в списке' });

  it('go to the next and the previous title of the list in place of the window: no step of history', async () => {
    const { user, router } = await renderApp({ path: '/?st=liked' });
    const list = cards();
    expect(list.length).toBeGreaterThan(2);
    await user.click(cardLinks()[0]!);
    await waitFor(() =>
      expect(at(router)).toEqual({
        path: list[0],
        search: { st: 'liked' },
        step: 1,
      }),
    );
    // The first of the list has nothing before it.
    expect(prev()).toBeNull();
    await user.click(await next());
    await waitFor(() =>
      expect(at(router)).toEqual({
        path: list[1],
        search: { st: 'liked' },
        step: 1,
      }),
    );
    await user.click(await next());
    await waitFor(() => expect(at(router).path).toBe(list[2]));
    await user.click(prev()!);
    await waitFor(() => expect(at(router).path).toBe(list[1]));
    expect(at(router).step).toBe(1);
    expect(router.history.length).toBe(2);
  });

  it('Esc and «Назад» still close the window, whatever title the arrows brought', async () => {
    const { user, router } = await renderApp({ path: '/?st=liked' });
    const list = cards();
    await user.click(cardLinks()[0]!);
    await user.click(await next());
    await waitFor(() => expect(at(router).path).toBe(list[1]));
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(at(router)).toEqual({
        path: '/',
        search: { st: 'liked' },
        step: 0,
      }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the last title of the list has nothing after it', async () => {
    const { user, router } = await renderApp({ path: '/?st=liked' });
    const list = cards();
    await user.click(cardLinks().at(-1)!);
    await waitFor(() => expect(at(router).path).toBe(list.at(-1)));
    await screen.findByRole('button', { name: 'Предыдущая в списке' });
    expect(
      screen.queryByRole('button', { name: 'Следующая в списке' }),
    ).toBeNull();
  });

  it('a window opened by a link from outside has no list and no arrows', async () => {
    await renderApp({ path: '/movie/603?st=liked' });
    await win('Матрица');
    expect(prev()).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Следующая в списке' }),
    ).toBeNull();
  });
});

it('the person window keeps its tab in the address, without a step of history', async () => {
  const { user, router } = await renderApp({ path: '/person/6384' });
  await win('Киану Ривз');
  await user.click(await screen.findByRole('tab', { name: /^Режиссёр/ }));
  await waitFor(() =>
    expect(at(router)).toEqual({
      path: '/person/6384',
      search: { tab: 'Directing' },
      step: 0,
    }),
  );
  expect(router.history.length).toBe(1);
  expect(screen.getByRole('tab', { name: /^Режиссёр/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

it('an address with a tab opens the person window on it; an unknown tab opens the first', async () => {
  await renderApp({ path: '/person/6384?tab=Directing' });
  await win('Киану Ривз');
  expect(await screen.findByRole('tab', { name: /^Режиссёр/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

describe('the home page', () => {
  const home = () => link(/^Кинотека$/);
  const shelf = (name: string) => screen.findByRole('region', { name });

  it('is the bare address: no list is current, and the last list stays the last', async () => {
    const { services } = await renderApp({
      path: '/',
      view: { st: 'liked' },
    });
    expect(home()).toHaveAttribute('aria-current', 'page');
    expect(link(/^Топчик \d+$/)).not.toHaveAttribute('aria-current');
    expect(await shelf('Наугад')).toBeVisible();
    expect(services.view.get().st).toBe('liked');
  });

  it('the logo from a list leads home and replaces the address: no step of history', async () => {
    const { user, router } = await renderApp({ path: '/?st=liked&kind=film' });
    expect(home()).toHaveAttribute('href', '/kinoteka/');
    await user.click(home());
    await waitFor(() => expect(router.state.location.search).toEqual({}));
    expect(router.history.length).toBe(1);
    expect(home()).toHaveAttribute('aria-current', 'page');
  });

  it('the dice opens a title of «Напотом» one step above; «Назад» is the home page', async () => {
    const { user, router, services } = await renderApp({ path: '/' });
    await shelf('Наугад');
    await user.click(screen.getByRole('button', { name: /^Случайно/ }));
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
});
