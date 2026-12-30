import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { addTag } from '../shared/domain/catalog';

// Каталог под фильмом и человеком спрятан, а не удалён. Шаг, который его не касается (порядок
// человека, другая страница, «Назад»), не должен рисовать его заново: на телевизоре сетка из
// сотен карточек — самое дорогое на странице.
const renders = vi.hoisted(() => ({ grid: 0, card: 0 }));

vi.mock('../features/catalog/CatalogGrid', async (load) => {
  const m = await load<typeof import('../features/catalog/CatalogGrid')>();
  return {
    ...m,
    CatalogGrid(props: Parameters<typeof m.CatalogGrid>[0]) {
      // Сетка самого списка — длинная; на странице фильма они короткие, а у человека в длинной
      // виденное приглушено.
      if (props.long && !props.dimSeen) renders.grid++;
      return m.CatalogGrid(props);
    },
  };
});

// Постер рисуется с каждой карточкой, и только с ней.
vi.mock('../features/catalog/PosterInfo', async (load) => {
  const m = await load<typeof import('../features/catalog/PosterInfo')>();
  return {
    ...m,
    PosterInfo(props: Parameters<typeof m.PosterInfo>[0]) {
      renders.card++;
      return m.PosterInfo(props);
    },
  };
});

const { cards, createTestServices, renderApp, renderAppWith } =
  await import('../test/renderApp');
const { createAppRouter } = await import('./router');

/** Роутер и React доделывают то, что начал последний шаг. */
const settle = () => act(() => new Promise((r) => setTimeout(r, 50)));

const page = (name: string) => screen.findByRole('main', { name });

it('no step beyond the list draws it again, nor does «Назад» to it', async () => {
  const { user, router } = await renderApp({ path: '/liked' });
  await waitFor(() => expect(renders.grid).toBeGreaterThan(0));
  await settle();
  const drawn = renders.grid;

  await user.click(
    cards().find((a) => a.getAttribute('href')?.endsWith('/movie/603'))!,
  );
  await page('Матрица');
  await user.click(
    await screen.findByRole('link', { name: /^Лоренс Фишбёрн/ }),
  );
  const person = await page('Лоренс Фишбёрн');
  await user.click(
    await within(person).findByRole('button', { name: 'Порядок: Лучшие' }),
  );
  await user.click(within(person).getByRole('link', { name: 'По году' }));
  await settle();
  expect(renders.grid).toBe(drawn);

  await act(async () => router.history.back());
  await page('Матрица');
  await act(async () => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/liked'));
  await settle();
  expect(cards().length).toBeGreaterThan(0);
  expect(renders.grid).toBe(drawn);
});

it('neither the save of a change nor a pull with nothing new draws the list again', async () => {
  const { services } = await renderApp({ path: '/liked' });
  await waitFor(() => expect(renders.grid).toBeGreaterThan(0));
  await settle();
  // Запись другого списка: сама правка рисует список один раз.
  const other = services.catalog
    .get()
    .catalog.items.find((i) => i.status === 'later')!;
  act(() => services.catalog.change(addTag(other.id, 'новый'), 'тест'));
  const drawn = renders.grid;
  await act(() => services.catalog.idle());
  await act(() => services.catalog.refresh());
  await settle();
  expect(services.catalog.get().catalog.tags).toContain('новый');
  expect(renders.grid).toBe(drawn);
});

it('a change made on the page of a film redraws the hidden list at once, not on «Назад»', async () => {
  const { user, router } = await renderApp({ path: '/liked' });
  const matrix = cards().find((a) =>
    a.getAttribute('href')?.endsWith('/movie/603'),
  )!;
  await user.click(matrix);
  const film = await page('Матрица');
  await user.click(within(film).getByRole('button', { name: 'Смотрено' }));
  // Список спрятан, но уже без этой записи.
  await waitFor(() => expect(matrix).not.toBeInTheDocument());
  await settle();
  const drawn = renders.grid;
  await act(async () => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/liked'));
  await settle();
  expect(cards()).toHaveLength(2);
  expect(renders.grid).toBe(drawn);
});

it('«Напотом» on a card of the top redraws that card alone', async () => {
  const { user, services } = await renderApp({ path: '/top' });
  await waitFor(() => expect(cards().length).toBeGreaterThan(3));
  await settle();
  const saved = () => screen.getAllByRole('button', { pressed: true }).length;
  const [drawn, before] = [renders.card, saved()];
  // Кнопки карточек, а не чипы фильтров над ними.
  await user.click(
    screen.getAllByRole('button', { name: /^Напотом: /, pressed: false })[0]!,
  );
  await waitFor(() => expect(services.catalog.busy()).toBe(false));
  await settle();
  expect(saved()).toBe(before + 1);
  expect(renders.card - drawn).toBe(1);
});

/**
 * Адреса сайта (`router.tsx`) и страница с карточками каждого; null — карточек на ней нет. Новой
 * странице — строка здесь и в `PAGES` счётчиков (`scripts/refactor/scenario.mjs`).
 */
const PAGES: Record<string, string | null> = {
  '/': '/',
  '/$status': '/liked',
  '/tag/$tag': '/tag/пересмотреть',
  '/search': '/search?q=матрица',
  '/top': '/top',
  '/wait': '/wait',
  '/$media/$id': '/movie/603',
  '/$media/$id/similar': '/movie/603/similar',
  '/person/$id': '/person/6384',
  '/$media/$id/stills': null,
  '/$media/$id/poster': null,
  '/$media/$id/trailer': null,
  '/$media/$id/reviews': null,
  '/person/$id/photos': null,
  '/settings': null,
};

it('every page of the site is below', () => {
  const router = createAppRouter(createTestServices().services);
  expect(Object.keys(PAGES).sort()).toEqual(
    Object.keys(router.routesByPath).sort(),
  );
});

it.each(Object.values(PAGES).filter((path) => path !== null))(
  '%s: a change of a title that is not there redraws none of its cards',
  async (path) => {
    const { backend, services } = createTestServices();
    const titles = {
      'tv:94605': { now: { kind: 'season', season: 3, day: '2026-12-20' } },
      'movie:157336': { later: { kind: 'film' }, unreleased: true },
    };
    vi.spyOn(
      backend.github(services.config.get())!,
      'follow',
    ).mockResolvedValue({
      sha: 's',
      text: JSON.stringify({ v: 1, titles }),
    });
    await renderAppWith(services, { path });
    await waitFor(() => expect(cards().length).toBeGreaterThan(1));
    await settle();
    const drawn = renders.card;
    act(() => services.catalog.change(addTag('movie:680', 'новый'), 'тест'));
    await settle();
    expect(renders.card - drawn).toBe(0);
  },
);
