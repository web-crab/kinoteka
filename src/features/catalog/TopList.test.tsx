import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/renderApp';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const heading = (name: string) =>
  screen.queryByRole('heading', { level: 2, name });

afterEach(() => {
  vi.restoreAllMocks();
});

/** Тест, который открывает топ, рисует 250 карточек: ему можно ждать дольше обычных 20 с. */
const TOP = 30_000;

it(
  'a list or the search field leads out of the top, the type kept',
  async () => {
    const { user, router } = await renderApp({ path: '/top?kind=series' });
    const at = () => [
      router.state.location.pathname,
      router.state.location.search,
    ];
    await user.click(screen.getByRole('link', { name: /^Смотрено/ }));
    expect(at()).toEqual(['/watched', { kind: 'series' }]);
    await user.click(searchbox());
    expect(at()).toEqual(['/search', { kind: 'series' }]);
    // Плитка телефона: топ выбранного типа.
    await user.click(screen.getByRole('link', { name: 'Топ-250 IMDb' }));
    expect(at()).toEqual(['/top', { kind: 'series' }]);
    await user.click(searchbox());
    expect(heading('Поиск')).toBeVisible();
    expect(at()).toEqual(['/search', { kind: 'series' }]);
  },
  TOP,
);

it(
  "a cartoon's page leads to the top of cartoons, a series' to the top of series",
  async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { user, router } = await renderApp({ path: '/movie/129' });
    const window = await screen.findByRole('main', { name: /./ });
    const [plate] = await within(window).findAllByRole('link', {
      name: '11-е место в топе мультфильмов IMDb',
    });
    await user.click(plate!);
    await waitFor(() => expect(router.state.location.pathname).toBe('/top'));
    expect(router.state.location.search).toEqual({ kind: 'cartoon' });
    expect(router.state.location.hash).toBe('tmdb-129');

    await router.navigate({
      to: '/$media/$id',
      params: { media: 'tv', id: 1396 },
    });
    const series = await screen.findByRole('main', { name: /./ });
    const [place] = await within(series).findAllByRole('link', {
      name: '5-е место в топе сериалов IMDb',
    });
    await user.click(place!);
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ kind: 'series' }),
    );
    expect(router.state.location.hash).toBe('tmdb-1396');
  },
  TOP,
);

it(
  "the page of a title TMDB types otherwise than IMDb's top: its place there, the plate leads to that top",
  async () => {
    Element.prototype.scrollIntoView = vi.fn();
    // По жанрам TMDB «Унесённые призраками» — фильм; IMDb считает его мультфильмом.
    const catalog = fix(structuredClone(fixture));
    catalog.items.find((i) => i.id === 'movie:129')!.kind = 'film';
    const { user, router } = await renderApp({ catalog, path: '/movie/129' });
    const window = await screen.findByRole('main', { name: /./ });
    const [plate] = await within(window).findAllByRole('link', {
      name: '11-е место в топе мультфильмов IMDb',
    });
    await user.click(plate!);
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ kind: 'cartoon' }),
    );
    expect(router.state.location.hash).toBe('tmdb-129');
  },
  TOP,
);
