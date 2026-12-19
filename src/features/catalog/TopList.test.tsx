import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/renderApp';
import { seeEverything } from '../../test/seeAll';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const main = () => screen.getByRole('main');
const heading = (name: string) =>
  screen.queryByRole('heading', { level: 2, name });
const switcher = () => screen.getByRole('navigation', { name: 'Топ-250' });
/** The cards of the main part, in order: links to a window. */
const cards = () =>
  within(main())
    .getAllByRole('link')
    .filter((a) => /\/(movie|tv)\/\d+/.test(a.getAttribute('href') ?? ''));

afterEach(() => {
  vi.restoreAllMocks();
});

it('the search page offers both tops and asks TMDB for neither', async () => {
  const { user, services } = await renderApp();
  await user.click(searchbox());
  expect(
    screen.getByRole('link', { name: /^Топ-250 фильмов/ }),
  ).toHaveAccessibleName('Топ-250 фильмов TMDB');
  expect(
    screen.getByRole('link', { name: /^Топ-250 сериалов/ }),
  ).toHaveAccessibleName('Топ-250 сериалов TMDB');
  for (const media of ['movie', 'tv']) {
    expect(
      services.queryClient.getQueryState(['tmdb', 'top', media]),
    ).toMatchObject({ data: undefined, fetchStatus: 'idle' });
  }
});

it('once cards brought the tops, a tile says how many of its titles the catalog holds', async () => {
  seeEverything();
  const { user } = await renderApp({ view: { st: 'liked' } });
  await within(main()).findByRole('link', { name: /№ 118 в топе TMDB/ });
  await within(main()).findByRole('link', { name: /№ 3 в топе TMDB/ });
  await user.click(searchbox());
  // Six films of the fixture catalog are in the top, three series.
  expect(
    screen.getByRole('link', { name: /^Топ-250 фильмов/ }),
  ).toHaveAccessibleName('Топ-250 фильмов 6 в кинотеке');
  expect(
    screen.getByRole('link', { name: /^Топ-250 сериалов/ }),
  ).toHaveAccessibleName('Топ-250 сериалов 3 в кинотеке');
});

it('a tile opens the top in place of the search: no step of history, no list, no type or tags', async () => {
  seeEverything();
  const { user, router } = await renderApp({ view: { st: 'liked' } });
  await user.click(searchbox());
  await user.click(screen.getByRole('link', { name: /^Топ-250 фильмов/ }));
  expect(router.state.location.search).toEqual({ top: 'movie' });
  expect(router.history.length).toBe(1);
  expect(heading('Топ-250')).toBeVisible();
  expect(
    within(switcher()).getByRole('link', { name: 'Фильмы' }),
  ).toHaveAttribute('aria-current', 'page');
  expect(
    within(switcher()).getByRole('link', { name: 'Сериалы' }),
  ).not.toHaveAttribute('aria-current');
  const lists = screen.getByRole('navigation', { name: 'Статусы' });
  for (const link of within(lists).getAllByRole('link')) {
    expect(link).not.toHaveAttribute('aria-current');
  }
  expect(screen.queryByRole('group', { name: 'Тип' })).toBeNull();
  expect(screen.queryByRole('group', { name: 'Теги' })).toBeNull();
  // The top in order; own titles say their list first.
  await waitFor(() => expect(cards()).toHaveLength(250));
  expect(cards()[0]).toHaveAccessibleName(/^Фильм № 1 /);
  expect(cards()[10]).toHaveAccessibleName(
    /^Напотом Унесённые призраками 2001.* № 11 в топе TMDB/,
  );
  expect(cards()[117]).toHaveAccessibleName(/^Топчик Матрица 1999/);
});

it('the switch shows the top of series; the bare address of the top is kept as the top', async () => {
  const { user, router } = await renderApp({ path: '/?top=movie' });
  await waitFor(() => expect(cards()).toHaveLength(250));
  await user.click(within(switcher()).getByRole('link', { name: 'Сериалы' }));
  expect(router.state.location.search).toEqual({ top: 'tv' });
  expect(router.history.length).toBe(1);
  await waitFor(() =>
    expect(cards()[2]).toHaveAccessibleName(/^Топчик Аркейн/),
  );
  expect(cards()[0]).toHaveAccessibleName(/^Сериал № 1 /);
});

it('a card of the top opens its window; «Назад» brings the top back', async () => {
  const { user, router } = await renderApp({ path: '/?top=movie' });
  await waitFor(() => expect(cards()).toHaveLength(250));
  await user.click(cards()[10]!);
  expect(router.state.location.pathname).toBe('/movie/129');
  const window = await screen.findByRole('dialog');
  expect(
    within(window).getByRole('heading', { name: 'Унесённые призраками' }),
  ).toBeVisible();
  await user.click(within(window).getByRole('button', { name: 'Назад' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.state.location.search).toEqual({ top: 'movie' });
  expect(heading('Топ-250')).toBeVisible();
});

it('a list or the search field leads out of the top', async () => {
  const { user, router } = await renderApp({ path: '/?top=tv' });
  await user.click(screen.getByRole('link', { name: /^Пойдет/ }));
  expect(router.state.location.search).toEqual({ st: 'meh' });
  await user.click(searchbox());
  await user.click(screen.getByRole('link', { name: /^Топ-250 сериалов/ }));
  expect(router.state.location.search).toEqual({ top: 'tv' });
  await user.click(searchbox());
  expect(heading('Поиск')).toBeVisible();
  expect(router.state.location.search).toEqual({ q: '' });
});

it('without a TMDB key the top asks for one', async () => {
  await renderApp({ path: '/?top=movie', cfg: { tmdb: '' } });
  expect(screen.getByText('Нужен ключ TMDB')).toBeVisible();
});

it("the window's place in the top is a link: the top a step above, scrolled to the title", async () => {
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = scrolled;
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/?st=liked'],
  });
  const window = await screen.findByRole('dialog');
  const [plate] = await within(window).findAllByRole('link', {
    name: '118-е место в топ-250 TMDB',
  });
  await user.click(plate!);
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.state.location.search).toEqual({ top: 'movie' });
  expect(router.state.location.hash).toBe('top-603');
  expect(router.history.length).toBe(3);
  await waitFor(() => expect(scrolled).toHaveBeenCalled());
  expect(scrolled.mock.contexts[0]).toBe(document.getElementById('top-603'));
  expect(document.getElementById('top-603')).toContainElement(
    within(main()).getByRole('link', { name: /Матрица 1999/ }),
  );
  // «Назад»: the window again.
  router.history.back();
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/603'),
  );
});
