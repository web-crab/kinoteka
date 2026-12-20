import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  createTestServices,
  renderApp,
  renderAppWith,
} from '../../test/renderApp';
import { seeEverything } from '../../test/seeAll';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const main = () => screen.getByRole('main');
const heading = (name: string) =>
  screen.queryByRole('heading', { level: 2, name });
/** The type of the top: the left column's «Тип», a row under the header on a phone. */
const types = () => screen.getByRole('group', { name: 'Тип' });
/** A type of «Тип» by its name, with its count or without. */
const type = (name: string | RegExp) =>
  within(types()).getByRole('link', {
    name: typeof name === 'string' ? new RegExp(`^${name}( \\d+)?$`) : name,
  });
/** The cards of the main part, in order: links to a window. */
const cards = () =>
  within(main())
    .queryAllByRole('link')
    .filter((a) => /\/(movie|tv)\/\d+/.test(a.getAttribute('href') ?? ''));

afterEach(() => {
  vi.restoreAllMocks();
});

/** A test that opens a top draws 250 cards: next to other test runs it takes longer than a usual test. */
const TOP = 15_000;

it("the search page has one way into the tops, for a phone: a computer has the left column's", async () => {
  const { user } = await renderApp();
  await user.click(searchbox());
  const tiles = within(
    screen.getByRole('navigation', { name: 'Топы IMDb' }),
  ).getAllByRole('link');
  expect(tiles.map((a) => a.textContent)).toEqual(['Топ-250 IMDb']);
  expect(screen.getByRole('navigation', { name: 'Топы IMDb' })).toHaveClass(
    'lg:hidden',
  );
});

it('before the first monthly build there are no tops yet', async () => {
  const { services, backend } = createTestServices();
  backend.remote.setMemory(null);
  await renderAppWith(services, { path: '/?top=film' });
  expect(await screen.findByText('Топы ещё не собраны')).toBeVisible();
  expect(cards()).toHaveLength(0);
});

it(
  "one type for the lists and the top: «Топ-250» opens the top of the type chosen, a top's type stays in the list",
  async () => {
    const { user, router } = await renderApp({ view: { st: 'liked' } });
    const tops = () => screen.getByRole('navigation', { name: 'Топы' });
    const link = () => within(tops()).getByRole('link', { name: 'Топ-250' });
    const lists = () => screen.getByRole('navigation', { name: 'Статусы' });
    expect(link()).not.toHaveAttribute('aria-current');
    await user.click(link());
    expect(router.state.location.search).toEqual({ top: 'all' });
    expect(link()).toHaveAttribute('aria-current', 'page');
    await user.click(type('Сериалы'));
    expect(router.state.location.search).toEqual({ top: 'series' });
    await user.click(within(lists()).getByRole('link', { name: /^Пойдет/ }));
    expect(router.state.location.search).toEqual({
      st: 'meh',
      kind: 'series',
    });
    expect(type(/^Сериалы/)).toHaveAttribute('aria-current', 'page');
    expect(link()).not.toHaveAttribute('aria-current');
    await user.click(type(/^Фильмы/));
    await user.click(link());
    expect(router.state.location.search).toEqual({ top: 'film' });
    await user.click(within(lists()).getByRole('link', { name: /^Топчик/ }));
    expect(router.state.location.search).toEqual({
      st: 'liked',
      kind: 'film',
    });
  },
  TOP,
);

it(
  'the top in place of the list: no step of history, no list; its type in «Тип», with «Всё» and how many each top holds; no tags',
  async () => {
    seeEverything();
    const { user, router } = await renderApp({ view: { st: 'liked' } });
    await user.click(screen.getByRole('link', { name: 'Топ-250' }));
    await user.click(type('Фильмы'));
    expect(router.state.location.search).toEqual({ top: 'film' });
    expect(router.history.length).toBe(1);
    expect(heading('Топ-250')).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Топ-250' })).toBeNull();
    expect(
      within(types())
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual([
      'Всё 250',
      'Фильмы 250',
      'Сериалы 250',
      'Мультфильмы 250',
      'Мультсериалы 250',
    ]);
    expect(type('Фильмы')).toHaveAttribute('aria-current', 'page');
    expect(type('Всё')).not.toHaveAttribute('aria-current');
    const lists = screen.getByRole('navigation', { name: 'Статусы' });
    for (const link of within(lists).getAllByRole('link')) {
      expect(link).not.toHaveAttribute('aria-current');
    }
    expect(screen.queryByRole('group', { name: 'Теги' })).toBeNull();
    // The top in order; own titles say their list first.
    await waitFor(() => expect(cards()).toHaveLength(250));
    expect(cards()[0]).toHaveAccessibleName(/^Фильм № 1 /);
    expect(cards()[16]).toHaveAccessibleName(
      /^Форрест Гамп 1994.* № 17 в топе/,
    );
    expect(cards()[117]).toHaveAccessibleName(
      /^Топчик Матрица 1999.* № 118 в топе/,
    );
    // No cartoon among the films.
    expect(
      within(main()).queryByRole('link', { name: /Унесённые/ }),
    ).toBeNull();
  },
  TOP,
);

it(
  "«Всё»: the four tops merged by IMDb's weighted score; a card's number is its place here",
  async () => {
    seeEverything();
    await renderApp({ path: '/?top=all' });
    expect(type('Всё')).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(cards()).toHaveLength(250));
    // The fake memory takes the four in turn.
    expect(cards()[0]).toHaveAccessibleName(/^Фильм № 1 /);
    expect(cards()[1]).toHaveAccessibleName(/^Сериал № 1 /);
    expect(cards()[11]).toHaveAccessibleName(
      /^Топчик Аркейн 2021–2024.* № 12 в топе/,
    );
    expect(cards()[42]).toHaveAccessibleName(
      /^Напотом Унесённые призраками 2001.* № 43 в топе/,
    );
  },
  TOP,
);

it(
  '«Тип» goes from top to top: cartoons, series, animated series',
  async () => {
    seeEverything();
    const { user, router } = await renderApp({ path: '/?top=film' });
    await waitFor(() => expect(cards()).toHaveLength(250));
    await user.click(type('Мультфильмы'));
    expect(router.state.location.search).toEqual({ top: 'cartoon' });
    expect(router.history.length).toBe(1);
    await waitFor(() =>
      expect(cards()[10]).toHaveAccessibleName(
        /^Напотом Унесённые призраками 2001.* № 11 в топе/,
      ),
    );
    expect(cards()[0]).toHaveAccessibleName(/^Мультфильм № 1 /);
    await user.click(type('Сериалы'));
    expect(router.state.location.search).toEqual({ top: 'series' });
    await waitFor(() =>
      expect(cards()[4]).toHaveAccessibleName(/^Пойдет Во все тяжкие/),
    );
    expect(cards()[0]).toHaveAccessibleName(/^Сериал № 1 /);
    await user.click(type('Мультсериалы'));
    expect(router.state.location.search).toEqual({ top: 'animseries' });
    await waitFor(() =>
      expect(cards()[2]).toHaveAccessibleName(/^Топчик Аркейн/),
    );
    expect(cards()[0]).toHaveAccessibleName(/^Мультсериал № 1 /);
    expect(router.history.length).toBe(1);
  },
  TOP,
);

it(
  'a card of the top opens its window; «Назад» brings the top back',
  async () => {
    const { user, router } = await renderApp({ path: '/?top=cartoon' });
    await waitFor(() => expect(cards()).toHaveLength(250));
    await user.click(cards()[10]!);
    expect(router.state.location.pathname).toBe('/movie/129');
    const window = await screen.findByRole('dialog');
    expect(
      within(window).getByRole('heading', { name: 'Унесённые призраками' }),
    ).toBeVisible();
    await user.click(within(window).getByRole('button', { name: 'Назад' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.location.search).toEqual({ top: 'cartoon' });
    expect(heading('Топ-250')).toBeVisible();
  },
  TOP,
);

it(
  'a list or the search field leads out of the top, the type kept',
  async () => {
    const { user, router } = await renderApp({ path: '/?top=series' });
    await user.click(screen.getByRole('link', { name: /^Пойдет/ }));
    expect(router.state.location.search).toEqual({
      st: 'meh',
      kind: 'series',
    });
    await user.click(searchbox());
    expect(router.state.location.search).toEqual({ q: '', kind: 'series' });
    // A phone's tile: the top of the type chosen.
    await user.click(screen.getByRole('link', { name: 'Топ-250 IMDb' }));
    expect(router.state.location.search).toEqual({ top: 'series' });
    await user.click(searchbox());
    expect(heading('Поиск')).toBeVisible();
    expect(router.state.location.search).toEqual({ q: '', kind: 'series' });
  },
  TOP,
);

it(
  "the window's place in the top is a link: the top a step above, scrolled to the title",
  async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    const { user, router } = await renderApp({
      path: '/movie/603',
      beneath: ['/?st=liked'],
    });
    const window = await screen.findByRole('dialog');
    const [plate] = await within(window).findAllByRole('link', {
      name: '118-е место в топ-250 IMDb',
    });
    await user.click(plate!);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.location.search).toEqual({ top: 'film' });
    expect(router.state.location.hash).toBe('tmdb-603');
    expect(router.history.length).toBe(3);
    await waitFor(() => expect(scrolled).toHaveBeenCalled());
    expect(scrolled.mock.contexts[0]).toBe(document.getElementById('tmdb-603'));
    expect(document.getElementById('tmdb-603')).toContainElement(
      within(main()).getByRole('link', { name: /Матрица 1999/ }),
    );
    // «Назад»: the window again.
    router.history.back();
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/movie/603'),
    );
  },
  TOP,
);

it(
  "a cartoon's window leads to the top of cartoons, a series' to the top of series",
  async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { user, router } = await renderApp({ path: '/movie/129' });
    const window = await screen.findByRole('dialog');
    const [plate] = await within(window).findAllByRole('link', {
      name: '11-е место в топ-250 IMDb',
    });
    await user.click(plate!);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.location.search).toEqual({ top: 'cartoon' });
    expect(router.state.location.hash).toBe('tmdb-129');

    await router.navigate({ to: '/tv/$id', params: { id: '1396' } });
    const series = await screen.findByRole('dialog');
    const [place] = await within(series).findAllByRole('link', {
      name: '5-е место в топ-250 IMDb',
    });
    await user.click(place!);
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ top: 'series' }),
    );
    expect(router.state.location.hash).toBe('tmdb-1396');
  },
  TOP,
);
