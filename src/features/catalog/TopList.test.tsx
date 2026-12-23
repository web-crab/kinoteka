import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  createTestServices,
  renderApp,
  renderAppWith,
} from '../../test/renderApp';
import { seeEverything } from '../../test/seeAll';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';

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

/** A test that opens a top draws 250 cards: it may wait longer than the usual 20 s. */
const TOP = 30_000;

it('before the first monthly build there are no tops yet', async () => {
  const { services, backend } = createTestServices();
  backend.remote.setMemory(null);
  await renderAppWith(services, { path: '/?top=film' });
  expect(await screen.findByText('Топы ещё не собраны')).toBeVisible();
  expect(cards()).toHaveLength(0);
});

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
  'a list or the search field leads out of the top, the type kept',
  async () => {
    const { user, router } = await renderApp({ path: '/?top=series' });
    await user.click(screen.getByRole('link', { name: /^Смотрено/ }));
    expect(router.state.location.search).toEqual({
      st: 'watched',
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

it(
  "a window of a title TMDB types otherwise than IMDb's top: its place there, the plate leads to that top",
  async () => {
    Element.prototype.scrollIntoView = vi.fn();
    // TMDB's genres made «Унесённые призраками» a film; IMDb counts it among cartoons.
    const catalog = fix(structuredClone(fixture));
    catalog.items.find((i) => i.id === 'movie:129')!.kind = 'film';
    const { user, router } = await renderApp({ catalog, path: '/movie/129' });
    const window = await screen.findByRole('dialog');
    const [plate] = await within(window).findAllByRole('link', {
      name: '11-е место в топ-250 IMDb',
    });
    await user.click(plate!);
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ top: 'cartoon' }),
    );
    expect(router.state.location.hash).toBe('tmdb-129');
  },
  TOP,
);
