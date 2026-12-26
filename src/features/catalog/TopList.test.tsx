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

/** A test that opens a top draws 250 cards: it may wait longer than the usual 20 s. */
const TOP = 30_000;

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
