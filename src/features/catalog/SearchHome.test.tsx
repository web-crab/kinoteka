import { screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import type { Catalog, Item } from '../../shared/domain/types';
import { renderApp } from '../../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const main = () => screen.getByRole('main');
const tab = (name: string) => screen.getByRole('link', { name });
const heading = (name: string) =>
  screen.queryByRole('heading', { level: 2, name });
const HINT = 'Здесь появятся недавние запросы и то, что вы открывали';

const matrix: Item = {
  id: 'movie:603',
  tmdb: 603,
  media: 'movie',
  kind: 'film',
  title: 'Матрица',
  orig: 'The Matrix',
  year: '1999',
  poster: '',
};
const spirited: Item = {
  id: 'movie:129',
  tmdb: 129,
  media: 'movie',
  kind: 'cartoon',
  title: 'Унесённые призраками',
  orig: '',
  year: '2001',
  poster: '',
};
const forrest: Item = {
  id: 'movie:13',
  tmdb: 13,
  media: 'movie',
  kind: 'film',
  title: 'Форрест Гамп',
  orig: 'Forrest Gump',
  year: '1994',
  poster: '',
};

function stored(storage: Storage) {
  return JSON.parse(storage.getItem('kt-dev.recent') ?? 'null') as {
    titles: Item[];
  } | null;
}

/** A catalog whose data file holds these queries of the search. */
const withQueries = (...searches: string[]): Catalog => ({
  ...fix(structuredClone(fixture)),
  searches,
});

it('a click on the field opens the search page: «Поиск», no list current; the type counts the recent titles', async () => {
  const { user, router } = await renderApp({ view: { st: 'liked' } });
  await user.click(searchbox());
  // The search is no step of the browser history: «Назад» does not lead out of it.
  expect(router.state.location.pathname).toBe('/');
  expect(router.history.length).toBe(1);
  expect(heading('Поиск')).toBeVisible();
  expect(tab('Топчик 3')).not.toHaveAttribute('aria-current');
  expect(tab('Всё 0')).toBeVisible();
  // No recent titles, so no tags to choose.
  expect(screen.queryByRole('group', { name: 'Теги' })).toBeNull();
  expect(screen.getByText(HINT)).toBeVisible();
  expect(screen.getByText(HINT)).toHaveClass('text-base');
});

it('typing from a list opens the search page with the results, type and tags with them', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  expect(screen.getByRole('region', { name: 'В кинотеке' })).toBeVisible();
  expect(screen.getByRole('group', { name: 'Тип' })).toBeVisible();
});

it('focus alone does not open the search', async () => {
  const { user, router } = await renderApp();
  while (document.activeElement !== searchbox()) await user.tab();
  expect(router.state.location.pathname).toBe('/');
  expect(heading('Поиск')).toBeNull();
});

it('a click in the results saves the query to the data file, once; a click on the page without a query does not', async () => {
  const { user, services, backend } = await renderApp();
  await user.click(searchbox());
  await user.click(main());
  await user.type(searchbox(), 'мат');
  await user.click(main());
  await user.click(main());
  expect(services.catalog.get().catalog.searches).toEqual(['мат']);
  await services.catalog.idle();
  expect(backend.remote.catalog().searches).toEqual(['мат']);
  expect(backend.remote.log()).toEqual(['search: мат']);
});

it('without a GitHub token the query stays on the device, with no word about it', async () => {
  const { user, services } = await renderApp({ cfg: { gh: '' } });
  await user.type(searchbox(), 'мат');
  await user.click(main());
  expect(services.catalog.get().catalog.searches).toEqual(['мат']);
  expect(services.toasts.get()).toBeNull();
});

it('opening a result records the title and the query', async () => {
  const { user, storage, services } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(
    within(screen.getByRole('region', { name: 'В кинотеке' })).getByRole(
      'link',
      { name: /^Топчик Матрица 1999(,| |$)/ },
    ),
  );
  expect(stored(storage)?.titles.map((t) => t.id)).toEqual(['movie:603']);
  expect(services.catalog.get().catalog.searches).toEqual(['мат']);
});

it('a title opened from a list is no recent title: only those opened from the search are', async () => {
  const { user, storage } = await renderApp({ view: { st: 'liked' } });
  await user.click(
    within(main()).getByRole('link', { name: /^Матрица 1999(,| |$)/ }),
  );
  expect(await screen.findByRole('dialog')).toBeVisible();
  expect(stored(storage)?.titles ?? []).toEqual([]);
});

it('«Случайный» opens a title of «Напотом», of the type chosen', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const { user } = await renderApp();
  await user.click(searchbox());
  await user.click(tab('Фильмы 0'));
  await user.click(screen.getByRole('button', { name: /^Случайный/ }));
  expect(
    await within(await screen.findByRole('dialog')).findByRole('heading', {
      name: 'Интерстеллар',
    }),
  ).toBeVisible();
  vi.restoreAllMocks();
});

it('the last titles show as cards with the status the catalog gives them now', async () => {
  const { user } = await renderApp({
    recent: { titles: [matrix, forrest] },
  });
  await user.click(searchbox());
  const opened = screen.getByRole('region', { name: 'Недавно открытые' });
  const cards = within(opened).getAllByRole('link');
  expect(cards).toHaveLength(2);
  expect(cards[0]).toHaveAccessibleName(/^Топчик Матрица 1999(,| |$)/);
  expect(cards[1]).toHaveAccessibleName(/^Форрест Гамп 1994(,| |$)/);
  expect(screen.queryByText(HINT)).toBeNull();
});

it('a query row puts its text in the field; its ✕ removes only it; «Очистить» clears everything', async () => {
  const { user, storage, services, backend } = await renderApp({
    catalog: withQueries('нолан', 'матрица'),
    recent: { titles: [matrix] },
  });
  await user.click(searchbox());
  const queries = () => screen.getByRole('list', { name: 'Недавние запросы' });
  await user.click(within(queries()).getByRole('button', { name: 'матрица' }));
  expect(searchbox()).toHaveValue('матрица');
  expect(screen.getByRole('region', { name: 'В кинотеке' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(heading('Поиск')).toBeVisible();
  await user.click(
    screen.getByRole('button', { name: 'Удалить запрос «нолан»' }),
  );
  expect(
    within(queries())
      .getAllByRole('listitem')
      .map((li) => li.textContent),
  ).toEqual(['матрица']);
  await user.click(screen.getByRole('button', { name: 'Очистить историю' }));
  expect(screen.getByText(HINT)).toBeVisible();
  expect(stored(storage)).toEqual({ titles: [] });
  await services.catalog.idle();
  expect(backend.remote.catalog().searches).toEqual([]);
  expect(backend.remote.log()).toEqual(['-search: нолан', 'clear searches']);
});

it('the field keeps its text under a list; the search shows it again, the tags chosen anew', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  await user.type(searchbox(), 'мат');
  await user.click(tab('пересмотреть 1'));
  await user.click(tab('Топчик 3'));
  expect(tab('Топчик 3')).toHaveAttribute('aria-current', 'page');
  expect(heading('Топчик 3')).toBeVisible();
  expect(screen.queryByRole('region', { name: 'В кинотеке' })).toBeNull();
  expect(searchbox()).toHaveValue('мат');
  expect(searchbox().parentElement).not.toHaveClass('lg:bg-mauve-800');
  expect(tab('пересмотреть 2')).not.toHaveAttribute('aria-current');
  await user.click(searchbox());
  expect(tab('Топчик 3')).not.toHaveAttribute('aria-current');
  expect(
    within(screen.getByRole('region', { name: 'В кинотеке' })).getByRole(
      'link',
      { name: /^Топчик Матрица 1999(,| |$)/ },
    ),
  ).toBeVisible();
  expect(tab('пересмотреть 1')).not.toHaveAttribute('aria-current');
});

it('clearing the field on a list keeps the list and its tags', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  await user.type(searchbox(), 'мат');
  await user.click(tab('Топчик 3'));
  await user.click(tab('пересмотреть 2'));
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(searchbox()).toHaveValue('');
  expect(heading('Топчик 2')).toBeVisible();
  expect(tab('пересмотреть 2')).toHaveAttribute('aria-current', 'page');
});

it('closing a title opened from the search returns to the search with its query', async () => {
  const { user, router } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(
    screen.getByRole('link', { name: /^Топчик Матрица 1999(,| |$)/ }),
  );
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(searchbox()).toHaveValue('мат');
  expect(screen.getByRole('region', { name: 'В кинотеке' })).toBeVisible();
});

it('on the search page the type and the tags narrow the recent titles', async () => {
  const { user } = await renderApp({
    recent: { queries: [], titles: [matrix, forrest, spirited] },
  });
  await user.click(searchbox());
  const names = () =>
    within(
      screen.getByRole('region', { name: 'Недавно открытые' }),
    ).getAllByRole('link');
  expect(tab('Всё 3')).toBeVisible();
  expect(tab('Без тегов 1')).toBeVisible();
  expect(tab('пересмотреть 1')).toBeVisible();
  expect(tab('с друзьями 1')).toBeVisible();
  await user.click(tab('Мультфильмы 1'));
  expect(names()).toHaveLength(1);
  expect(names()[0]).toHaveAccessibleName(
    /^Напотом Унесённые призраками 2001(,| |$)/,
  );
  await user.click(tab('Всё 3'));
  await user.click(tab('пересмотреть 1'));
  expect(names()).toHaveLength(1);
  expect(names()[0]).toHaveAccessibleName(/^Топчик Матрица 1999(,| |$)/);
  await user.click(tab('Без тегов 1'));
  expect(names()).toHaveLength(1);
  expect(names()[0]).toHaveAccessibleName(/^Форрест Гамп 1994(,| |$)/);
});

it('a recent query drops the tags chosen on the search page, as typing does', async () => {
  const { user } = await renderApp({
    catalog: withQueries('форрест'),
    recent: { titles: [matrix, forrest] },
  });
  await user.click(searchbox());
  await user.click(tab('пересмотреть 1'));
  expect(tab('пересмотреть 1')).toHaveAttribute('aria-current', 'page');
  await user.click(within(main()).getByRole('button', { name: 'форрест' }));
  expect(searchbox()).toHaveValue('форрест');
  expect(
    screen.queryByRole('link', { name: /^пересмотреть/, current: 'page' }),
  ).toBeNull();
  expect(
    await screen.findByRole('region', { name: 'В каталоге' }),
  ).toBeVisible();
});

it('back to the search from a list, the type counts match the results at once, not a moment later', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  await user.type(searchbox(), 'форрест');
  await screen.findByRole('region', { name: 'В каталоге' });
  const all = screen.getByRole('link', { name: /^Всё \d+$/ });
  await waitFor(() => expect(all).not.toHaveAccessibleName('Всё 0'));
  const counted = all.textContent;
  await user.click(tab('Топчик 3'));
  // Long enough on the list for any debounce to settle there.
  await new Promise((r) => setTimeout(r, 400));
  await user.click(searchbox());
  expect(screen.getByRole('link', { name: /^Всё \d+$/ })).toHaveTextContent(
    counted!,
  );
});
