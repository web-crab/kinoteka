import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { fix } from '../shared/domain/catalog';
import type { Status } from '../shared/domain/types';
import { cards as cardLinks, renderApp } from '../test/renderApp';
import type { AppRouter } from './router';

afterEach(() => vi.restoreAllMocks());

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const link = (name: RegExp) => screen.getByRole('link', { name });
const page = (name: string) => screen.findByRole('main', { name });
/** Адрес без базового пути и его шаг истории. */
const at = (router: AppRouter) => ({
  path: decodeURI(router.state.location.pathname),
  search: router.state.location.search,
  step: router.state.location.state.__TSR_index,
});

const back = (router: AppRouter) => act(() => router.history.back());

describe('the catalog', () => {
  it('the home page is the root of the site', async () => {
    const { router } = await renderApp({ path: '/' });
    expect(router.state.location.publicHref).toBe('/kinoteka/');
    expect(link(/^Кинотека$/)).toHaveAttribute('aria-current', 'page');
  });

  it('a list is a link; choosing it is a step of history, «Назад» returns to the one before', async () => {
    const { user, router } = await renderApp();
    expect(link(/^Топчик \d+$/)).toHaveAttribute('href', '/kinoteka/liked');
    await user.click(link(/^Топчик \d+$/));
    expect(at(router)).toEqual({ path: '/liked', search: {}, step: 1 });
    expect(link(/^Топчик \d+$/)).toHaveAttribute('aria-current', 'page');
    expect(link(/^Напотом \d+$/)).not.toHaveAttribute('aria-current');
    back(router);
    await waitFor(() =>
      expect(at(router)).toEqual({ path: '/later', search: {}, step: 0 }),
    );
  });

  it('the type of a list is no step of history', async () => {
    const { user, router } = await renderApp({ path: '/liked' });
    await user.click(screen.getByRole('tab', { name: /^Фильмы/ }));
    expect(at(router)).toEqual({
      path: '/liked',
      search: { kind: 'film' },
      step: 0,
    });
  });

  it('the type, the filters and the order go from a list to a list and to a tag', async () => {
    const { user, router } = await renderApp({
      path: '/liked?kind=film&by=score&best=true',
    });
    const search = { kind: 'film', by: 'score', best: true };
    await user.click(link(/^Смотрено \d+$/));
    expect(at(router)).toEqual({ path: '/watched', search, step: 1 });
    await user.click(link(/^Пересмотреть \d+$/));
    expect(at(router)).toEqual({ path: '/tag/пересмотреть', search, step: 2 });
    expect(link(/^Пересмотреть \d+$/)).toHaveAttribute('aria-current', 'page');
  });

  it.each(['/nope', '/movie/abc', '/book/603', '/person/0'])(
    'an unknown address says so: %s',
    async (path) => {
      await renderApp({ path });
      expect(await screen.findByText('Такой страницы нет')).toBeVisible();
      // Меню остаётся: отсюда есть куда уйти.
      expect(link(/^Топчик \d+$/)).toBeVisible();
    },
  );
});

describe('the search', () => {
  it('is one step of history however much is typed: «Назад» leaves it, and the field is empty', async () => {
    const { user, router } = await renderApp({ path: '/liked' });
    await user.type(searchbox(), 'мат');
    expect(searchbox()).toHaveValue('мат');
    await waitFor(() =>
      expect(at(router)).toEqual({
        path: '/search',
        search: { q: 'мат' },
        step: 1,
      }),
    );
    back(router);
    await waitFor(() => expect(at(router)).toMatchObject({ path: '/liked' }));
    expect(searchbox()).toHaveValue('');
  });

  it('an address with a query opens it', async () => {
    await renderApp({ path: '/search?q=мат' });
    expect(searchbox()).toHaveValue('мат');
    expect(screen.getByRole('region', { name: 'В коллекции' })).toBeVisible();
  });

  it('a click in the field of the open search loads nothing again: the page would jump to its top', async () => {
    const { user, router } = await renderApp({ path: '/search?q=мат' });
    const loads = vi.fn();
    router.subscribe('onBeforeLoad', loads);
    await user.click(searchbox());
    expect(loads).not.toHaveBeenCalled();
  });

  it('«Назад» to an earlier search puts its query in the field, though the field has the focus', async () => {
    const { user, router } = await renderApp({ path: '/search?q=мат' });
    await user.click(link(/^Топчик \d+$/));
    await user.type(searchbox(), 'нолан');
    await waitFor(() => expect(at(router).step).toBe(2));
    back(router);
    await waitFor(() => expect(at(router).step).toBe(1));
    back(router);
    await waitFor(() => expect(at(router).search).toEqual({ q: 'мат' }));
    await waitFor(() => expect(searchbox()).toHaveValue('мат'));
  });

  it('own titles unfolded are unfolded again after «Назад»', async () => {
    const { user, router } = await renderApp({ path: '/search?q=а' });
    await user.click(screen.getByRole('button', { name: /^Все \d+/ }));
    expect(at(router)).toMatchObject({
      search: { q: 'а', all: true },
      step: 0,
    });
    await user.click(link(/^Топчик \d+$/));
    back(router);
    expect(
      await screen.findByRole('button', { name: /^Свернуть/ }),
    ).toBeVisible();
  });

  it('from a film opens the search; the field keeps the focus', async () => {
    const { user, router } = await renderApp({
      path: '/movie/603',
      beneath: ['/liked'],
    });
    await user.click(searchbox());
    expect(at(router)).toEqual({ path: '/search', search: {}, step: 2 });
    expect(searchbox()).toHaveFocus();
    await user.keyboard('мат');
    await waitFor(() =>
      expect(at(router)).toMatchObject({ search: { q: 'мат' }, step: 2 }),
    );
  });
});

describe('the pages of a film and of a person', () => {
  it('«Назад» goes the same way back: person, film, list; the list is the same one, not drawn anew', async () => {
    const { user, router } = await renderApp({ path: '/liked' });
    const [card] = cardLinks().filter((a) =>
      a.getAttribute('href')?.endsWith('/movie/603'),
    );
    await user.click(card!);
    const film = await page('Матрица');
    // Списка под фильмом не видно. (Фокус — в e2e: в jsdom его берёт и спрятанное.)
    expect(screen.getAllByRole('main')).toEqual([film]);
    await user.click(
      await within(film).findByRole('link', { name: /^Лоренс Фишбёрн/ }),
    );
    await page('Лоренс Фишбёрн');
    expect(at(router)).toMatchObject({ path: '/person/2975', step: 2 });
    back(router);
    await page('Матрица');
    back(router);
    await waitFor(() => expect(at(router).path).toBe('/liked'));
    await waitFor(() => expect(card).toBeVisible());
  });

  it('a person is kept under a film opened from it', async () => {
    const { user, router } = await renderApp({ path: '/person/2975' });
    const person = await page('Лоренс Фишбёрн');
    await user.click(
      await within(person).findByRole('link', {
        name: /^Матрица: Перезагрузка/,
      }),
    );
    await waitFor(() => expect(person).not.toBeVisible());
    back(router);
    await waitFor(() => expect(person).toBeVisible());
  });

  it('a film is kept under an actor and under another film; opened anew it is another page', async () => {
    const { user, router } = await renderApp({ path: '/movie/603' });
    const film = await page('Матрица');
    await user.click(
      await within(film).findByRole('link', { name: /^Лоренс Фишбёрн/ }),
    );
    const person = await page('Лоренс Фишбёрн');
    expect(film).not.toBeVisible();
    await user.click(
      await within(person).findByRole('link', {
        name: /^Матрица: Перезагрузка/,
      }),
    );
    const other = await page('Матрица: Перезагрузка');
    back(router);
    await page('Лоренс Фишбёрн');
    back(router);
    expect(await page('Матрица')).toBe(film);
    expect(other).not.toBeVisible();
    // Тот же фильм новым шагом: страница с начала, а прежняя ждёт под ним.
    await user.click(link(/^Топчик \d+$/));
    const [card] = cardLinks().filter((a) =>
      a.getAttribute('href')?.endsWith('/movie/603'),
    );
    await user.click(card!);
    expect(await page('Матрица')).not.toBe(film);
    back(router);
    await waitFor(() => expect(card).toBeVisible());
    back(router);
    expect(await page('Матрица')).toBe(film);
  });

  it('the arrows open a neighbour in place of the page: the film before them is still kept', async () => {
    const { user, router } = await renderApp({ path: '/movie/603' });
    const film = await page('Матрица');
    await user.click(link(/^Топчик \d+$/));
    await user.click(cardLinks()[0]!);
    for (let i = 0; i < 2; i++) {
      const { path } = at(router);
      await user.click(
        await screen.findByRole('link', { name: 'Следующая в списке' }),
      );
      await waitFor(() => expect(at(router).path).not.toBe(path));
    }
    back(router);
    await waitFor(() => expect(at(router).path).toBe('/liked'));
    back(router);
    expect(await page('Матрица')).toBe(film);
  });

  it('a film left with «Назад» is not kept: nothing leads back to it', async () => {
    const { router } = await renderApp({
      path: '/movie/603',
      beneath: ['/liked'],
    });
    const film = await page('Матрица');
    back(router);
    await waitFor(() => expect(film).not.toBeInTheDocument());
  });

  it('the question of the trash does not wait on a page that was left', async () => {
    const { router } = await renderApp({ path: '/movie/603' });
    const film = await page('Матрица');
    const actor = await within(film).findByRole('link', {
      name: /^Лоренс Фишбёрн/,
    });
    const trash = within(film).getByRole('button', {
      name: 'Убрать из кинотеки',
    });
    // Без фокуса, как касание в Safari на iPhone: `onBlur` потом не придёт.
    act(() => trash.click());
    expect(trash).toHaveTextContent('Точно убрать?');
    act(() => actor.click());
    await page('Лоренс Фишбёрн');
    back(router);
    expect(await page('Матрица')).toBe(film);
    expect(trash).toHaveTextContent('');
  });

  it('a list of the left column over a film is one step; «Назад» returns the film', async () => {
    const { user, router } = await renderApp({
      path: '/movie/603',
      beneath: ['/liked'],
    });
    await page('Матрица');
    await user.click(link(/^Напотом \d+$/));
    expect(at(router)).toEqual({ path: '/later', search: {}, step: 2 });
    back(router);
    expect(await page('Матрица')).toBeVisible();
  });

  it('a person keeps the order and the tab in the address, without a step of history', async () => {
    const { user, router } = await renderApp({ path: '/person/6384' });
    await page('Киану Ривз');
    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Порядок' }),
      'Сначала новые',
    );
    await user.click(await screen.findByRole('tab', { name: /^Режиссёр/ }));
    expect(at(router)).toEqual({
      path: '/person/6384',
      search: { sort: 'new', tab: 'Directing' },
      step: 0,
    });
    expect(screen.getByRole('tab', { name: /^Режиссёр/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('an address with a tab opens the person on it', async () => {
    await renderApp({ path: '/person/6384?tab=Directing' });
    expect(
      await screen.findByRole('tab', { name: /^Режиссёр/ }),
    ).toHaveAttribute('aria-selected', 'true');
  });
});

it('the settings are a page: saved, they go one step back, on a direct link — home', async () => {
  const { user, router, unmount } = await renderApp({ path: '/movie/603' });
  await user.click(link(/^Настройки$/));
  expect(at(router)).toMatchObject({ path: '/settings', step: 1 });
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() =>
    expect(at(router)).toMatchObject({ path: '/movie/603', step: 0 }),
  );
  unmount();
  const direct = await renderApp({ path: '/settings' });
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() =>
    expect(at(direct.router)).toMatchObject({ path: '/', step: 0 }),
  );
});

it('the tab is named after the page on screen, not after one kept under it, «Назад» too', async () => {
  document.title = 'Кинотека'; // Стоит в index.html.
  const { user, router } = await renderApp({ path: '/' });
  const tab = (name: string) =>
    waitFor(() => expect(document.title).toBe(name));
  await tab('Кинотека');
  await user.click(link(/^Топчик \d+$/));
  await tab('Топчик — Кинотека');
  await user.click(link(/^Матрица 1999/));
  await tab('Матрица — Кинотека');
  const film = await page('Матрица');
  await user.click(
    await within(film).findByRole('link', { name: /^Лоренс Фишбёрн/ }),
  );
  await tab('Лоренс Фишбёрн — Кинотека');
  // Список нарисован раньше человека и показан снова, а не создан: он всё равно главный.
  await user.click(link(/^Топчик \d+$/));
  await tab('Топчик — Кинотека');
  back(router);
  await tab('Лоренс Фишбёрн — Кинотека');
  back(router);
  await tab('Матрица — Кинотека');
  back(router);
  await tab('Топчик — Кинотека');
  back(router);
  await tab('Кинотека');
});

it('a page that falls leaves the menu and the pages under it; another page and «Назад» clear the error', async () => {
  // React пишет об ошибке в консоль: здесь она нарочно.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const refresh = () =>
    screen.findByRole('button', { name: 'Обновить страницу' });
  const calm = () =>
    waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Обновить страницу' }),
      ).toBeNull(),
    );
  // Старая версия сайта и статус, которого она не знает.
  const catalog = fix(structuredClone(fixture));
  catalog.items.find((i) => i.id === 'movie:550')!.status = 'new' as Status;
  const { user, router, services } = await renderApp({
    path: '/liked',
    catalog,
  });
  await user.click(link(/^Пересмотреть \d+$/));
  expect(await refresh()).toBeVisible();
  await user.click(link(/^Топчик \d+$/));
  await calm();
  const card = link(/^Матрица 1999/);
  // Ответ TMDB без полей, которых ждёт страница.
  services.queryClient.setQueryData(['tmdb', 'title', 'movie', 603], {});
  await user.click(card);
  expect(await refresh()).toBeVisible();
  expect(link(/^Напотом \d+$/)).toBeVisible();
  back(router);
  await waitFor(() => expect(card).toBeVisible());
  await calm();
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

  /** Память прочитана: карточка, нарисованная снова, начинает отсчёт наведения заново. */
  const settled = (
    services: Awaited<ReturnType<typeof renderApp>>['services'],
  ) =>
    waitFor(() => {
      expect(services.queryClient.isFetching()).toBe(0);
      expect(cardLinks()[0]).toHaveTextContent('рейтинг');
    });

  it('a card links to its page', async () => {
    await renderApp({ path: '/liked' });
    expect(card(/^Матрица 1999/)).toHaveAttribute(
      'href',
      '/kinoteka/movie/603',
    );
  });

  it('a hover loads the page ahead, unmarked: the disk itself takes only opened pages', async () => {
    const { user, services } = await renderApp({ path: '/liked' });
    await settled(services);
    expect(matrix(services)).toBeUndefined();
    await user.hover(card(/^Матрица 1999/));
    await waitFor(() => expect(matrix(services)?.state.data).toBeDefined());
    expect(matrix(services)?.meta).toBeUndefined();
  });

  it('focus loads the page ahead: a remote has no hover', async () => {
    const { services } = await renderApp({ path: '/liked' });
    await settled(services);
    act(() => card(/^Матрица 1999/).focus());
    await waitFor(() => expect(matrix(services)?.state.data).toBeDefined());
  });

  it('a click with Ctrl or ⌘ is left to the browser: a new tab, no page here', async () => {
    const { user, router } = await renderApp({ path: '/liked' });
    const clicked = vi.fn();
    document.addEventListener('click', (e) => {
      clicked(e.defaultPrevented);
      e.preventDefault(); // jsdom попытался бы уйти со страницы
    });
    await user.keyboard('{Control>}');
    await user.click(card(/^Матрица 1999/));
    await user.keyboard('{/Control}');
    expect(clicked).toHaveBeenCalledWith(false);
    expect(at(router)).toEqual({
      path: '/liked',
      search: {},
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
    ).toBe('/kinoteka/person/6384');
    unmount();
    const film = await renderApp({ path: '/movie/603' });
    expect(
      await within(await page('Матрица')).findByRole('link', {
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
  /** Страницы карточек списка, по порядку. */
  const cards = () =>
    cardLinks().map(
      (a) => /\/(?:movie|tv)\/\d+/.exec(a.getAttribute('href') ?? '')![0],
    );
  const next = () => screen.findByRole('link', { name: 'Следующая в списке' });
  const prev = () =>
    screen.queryByRole('link', { name: 'Предыдущая в списке' });

  it('go to the next and the previous title of the list in place of the page: no step of history', async () => {
    const { user, router } = await renderApp({ path: '/liked' });
    const list = cards();
    expect(list.length).toBeGreaterThan(2);
    await user.click(cardLinks()[0]!);
    await waitFor(() =>
      expect(at(router)).toEqual({
        path: list[0],
        search: {},
        step: 1,
      }),
    );
    // Перед первой в списке никого нет.
    expect(prev()).toBeNull();
    await user.click(await next());
    await waitFor(() =>
      expect(at(router)).toEqual({
        path: list[1],
        search: {},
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

  it('«Назад» still goes to the list, whatever title the arrows brought', async () => {
    const { user, router } = await renderApp({ path: '/liked' });
    const list = cards();
    await user.click(cardLinks()[0]!);
    await user.click(await next());
    await waitFor(() => expect(at(router).path).toBe(list[1]));
    back(router);
    await waitFor(() =>
      expect(at(router)).toEqual({ path: '/liked', search: {}, step: 0 }),
    );
  });

  it('they leave with the page, not before it: the name beside them does not jump', async () => {
    const { user, router } = await renderApp({ path: '/liked' });
    await user.click(cardLinks()[0]!);
    await next();
    const arrows = screen.getByRole('group', { name: 'Соседние в списке' });
    const gone: Node[] = [];
    const note = (records: MutationRecord[]) => {
      for (const r of records) gone.push(...r.removedNodes);
    };
    const watch = new MutationObserver(note);
    watch.observe(document.body, { childList: true, subtree: true });
    back(router);
    await waitFor(() => expect(arrows).not.toBeVisible());
    note(watch.takeRecords());
    watch.disconnect();
    expect(gone).not.toContain(arrows);
  });

  it('the last title of the list has nothing after it', async () => {
    const { user, router } = await renderApp({ path: '/liked' });
    const list = cards();
    await user.click(cardLinks().at(-1)!);
    await waitFor(() => expect(at(router).path).toBe(list.at(-1)));
    await screen.findByRole('link', { name: 'Предыдущая в списке' });
    expect(
      screen.queryByRole('link', { name: 'Следующая в списке' }),
    ).toBeNull();
  });

  it('a page opened by a link from outside has no list and no arrows', async () => {
    await renderApp({ path: '/movie/603' });
    await page('Матрица');
    expect(prev()).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Следующая в списке' }),
    ).toBeNull();
  });
});

describe('the home page', () => {
  const home = () => link(/^Кинотека$/);
  const shelf = (name: string) => screen.findByRole('region', { name });

  it('no list is current on it', async () => {
    await renderApp({ path: '/' });
    expect(home()).toHaveAttribute('aria-current', 'page');
    expect(link(/^Топчик \d+$/)).not.toHaveAttribute('aria-current');
    expect(await shelf('Наугад')).toBeVisible();
  });

  it('the logo from a list leads home, a step of history', async () => {
    const { user, router } = await renderApp({ path: '/liked?kind=film' });
    expect(home()).toHaveAttribute('href', '/kinoteka/');
    await user.click(home());
    await waitFor(() =>
      expect(at(router)).toEqual({ path: '/', search: {}, step: 1 }),
    );
    expect(home()).toHaveAttribute('aria-current', 'page');
  });

  it('the name of a shelf opens its list, «Назад» returns home', async () => {
    const { user, router } = await renderApp({ path: '/' });
    const recent = await shelf('Недавние');
    await user.click(within(recent).getByRole('link', { name: 'Недавние' }));
    await waitFor(() =>
      expect(at(router)).toMatchObject({ path: '/later', step: 1 }),
    );
    back(router);
    await waitFor(() =>
      expect(at(router)).toEqual({ path: '/', search: {}, step: 0 }),
    );
    expect(await shelf('Недавние')).toBeVisible();
  });

  it.each([0, 0.99])(
    'the dice on a page of a title never rolls that title (%s)',
    async (random) => {
      vi.spyOn(Math, 'random').mockReturnValue(random);
      const catalog = fix(structuredClone(fixture));
      catalog.items = catalog.items.filter((i) =>
        ['movie:157336', 'movie:129'].includes(i.id),
      );
      const { user, router } = await renderApp({
        path: '/movie/129',
        catalog,
      });
      await user.click(screen.getByRole('button', { name: /^Случайно/ }));
      await waitFor(() =>
        expect(at(router)).toMatchObject({ path: '/movie/157336', step: 1 }),
      );
    },
  );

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
    back(router);
    await waitFor(() =>
      expect(at(router)).toEqual({ path: '/', search: {}, step: 0 }),
    );
    expect(home()).toHaveAttribute('aria-current', 'page');
  });
});

describe('the page of similar titles', () => {
  it('«Похожее» of a film opens it, a step of history; «Назад» returns the film', async () => {
    const { user, router } = await renderApp({
      path: '/movie/603',
      beneath: ['/liked'],
    });
    await user.click(await screen.findByRole('link', { name: 'Похожее' }));
    expect(await page('Похожее')).toBeVisible();
    expect(at(router)).toEqual({
      path: '/movie/603/similar',
      search: {},
      step: 2,
    });
    back(router);
    expect(await page('Матрица')).toBeVisible();
  });

  it('takes the focus on its name; opened anew, does not offer in the banner what was saved from it', async () => {
    const { user, router } = await renderApp({ path: '/movie/603' });
    const open = async () => {
      await user.click(await screen.findByRole('link', { name: 'Похожее' }));
      await page('Похожее');
    };
    const lead = () => screen.queryByRole('link', { name: 'Подробнее' });
    await open();
    expect(screen.getByRole('heading', { name: 'Похожее' })).toHaveFocus();
    await waitFor(() => expect(lead()).toBeVisible());
    await user.click(screen.getByRole('button', { name: 'Напотом' }));
    // «Назад» с фильма: баннер тот же.
    await user.click(lead()!);
    await page('Терминатор 2: Судный день');
    back(router);
    await page('Похожее');
    expect(lead()).toBeVisible();
    back(router);
    await page('Матрица');
    await open();
    await waitFor(() => expect(cardLinks().length).toBeGreaterThan(1));
    expect(lead()).toBeNull();
  });

  it('says so when TMDB knows nothing similar', async () => {
    await renderApp({ path: '/movie/13/similar' });
    expect(await screen.findByText(/не знает ничего похожего/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Попробовать снова' })).toBe(
      null,
    );
  });

  it('a filter and an order are no steps of history, and a film opened from it comes back to them', async () => {
    const { user, router } = await renderApp({ path: '/movie/603/similar' });
    await user.click(await screen.findByRole('button', { name: /^1990–2014/ }));
    await user.click(screen.getByRole('button', { name: /Похожие/ }));
    await user.click(screen.getByRole('link', { name: 'Лучшие' }));
    const chosen = {
      path: '/movie/603/similar',
      search: { by: 'score', year: 'mid' },
      step: 0,
    };
    expect(at(router)).toEqual(chosen);
    await user.click(screen.getByRole('link', { name: 'Подробнее' }));
    expect(await page('Терминатор 2: Судный день')).toBeVisible();
    expect(at(router).path).toBe('/movie/280');
    back(router);
    await waitFor(() => expect(at(router)).toEqual(chosen));
  });
});
