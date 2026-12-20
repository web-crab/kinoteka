import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import searchFixture from '../../backend/fixtures/tmdb/search.json';
import movie603 from '../../backend/fixtures/tmdb/movie-603.json';
import { fakeMemoryFile } from '../../backend/fakeMemory';
import { fix, setStatus, toggleTag } from '../../shared/domain/catalog';
import { packRatings } from '../../shared/memory/codec';
import { searchItems } from '../../shared/tmdb/map';
import type { TmdbDetails, TmdbSearchResponse } from '../../shared/tmdb/types';
import { expectNoPhoto, expectWholePhoto } from '../../test/photo';
import {
  createTestServices,
  renderApp,
  renderAppWith,
  TEST_CFG,
} from '../../test/renderApp';

const response: TmdbSearchResponse = structuredClone(searchFixture);
const reloaded = searchItems(response).find((i) => i.tmdb === 604)!;
const win = () => screen.getByRole('dialog');
const itemOf = (
  services: Awaited<ReturnType<typeof renderApp>>['services'],
  id: string,
) => services.catalog.get().catalog.items.find((i) => i.id === id);
const STATUS_NAMES = ['Напотом', 'Топчик', 'Пойдет', 'Такое', 'Мимо'];

/** The fixture catalog without the Matrix: its window is one of a title not saved yet. */
function withoutMatrix() {
  const catalog = fix(structuredClone(fixture));
  catalog.items = catalog.items.filter((i) => i.id !== 'movie:603');
  return catalog;
}

it('the Matrix window', async () => {
  await renderApp({ path: '/movie/603' });
  const w = win();
  expect(within(w).getByRole('heading', { name: 'Матрица' })).toBeVisible();
  expect(await within(w).findByText('The Matrix')).toBeVisible();
  expect(
    within(w).getByText('Фильм · 1999 · США, Австралия · 2 ч 16 мин'),
  ).toBeVisible();
  expect(within(w).getByText('18+')).toBeVisible();
  expect(within(w).getByText('фантастика, боевик')).toBeVisible();
  expect((await within(w).findByText('IMDb')).parentElement).toHaveTextContent(
    /^8\.7 IMDb$/,
  );
  // Two plates: in the title row on a computer, first in the facts on a phone (CSS picks one).
  expect(
    await within(w).findAllByText('118-е место в топ-250 IMDb'),
  ).toHaveLength(2);
  const lana = within(w).getByRole('link', {
    name: 'Режиссёр Лана Вачовски',
  });
  expect(within(lana).getByText('Лана')).not.toBe(
    within(lana).getByText('Вачовски'),
  );
  expect(
    within(w).getByRole('link', { name: 'Режиссёр Лилли Вачовски' }),
  ).toBeVisible();
  expect(within(w).queryByText(/^Режиссёры?$/)).toBeNull();
  expect(within(w).queryByRole('combobox', { name: 'Что это' })).toBeNull();
  // No link out to TMDB's site.
  expect(w.querySelector('a[href*="themoviedb.org"]')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Закрыть' })).toBeNull();
  expect(within(w).getByRole('button', { name: 'Назад' })).toBeVisible();
});

it('awards panel lists the Oscars', async () => {
  await renderApp({ path: '/movie/603' });
  const panel = await within(win()).findByRole('region', { name: 'Награды' });
  expect(await within(panel).findByText('4 «Оскара»')).toBeVisible();
  expect(await within(panel).findByText('Звуковой монтаж')).toBeVisible();
  expect(within(panel).queryByText(/Лучш/)).toBeNull();
  expect(within(panel).getAllByRole('listitem')).toHaveLength(4);
  expect(within(panel).queryByText(/номинаци/)).toBeNull();
});

it('a series: creators, seasons and only the number of Emmys', async () => {
  await renderApp({ path: '/tv/1399' });
  const w = win();
  expect(
    await within(w).findByText(
      'Сериал · 2011–2019 · США · 8 сезонов, 73 серии · серия ≈ 1 ч',
    ),
  ).toBeVisible();
  const creators = within(w).getByRole('region', { name: 'Создатели' });
  expect(
    within(creators).getByRole('link', { name: 'Создатель Дэвид Бениофф' }),
  ).toBeVisible();
  const panel = await within(w).findByRole('region', { name: 'Награды' });
  expect(await within(panel).findByText('59 «Эмми»')).toBeVisible();
  expect(within(panel).queryAllByRole('listitem')).toHaveLength(0);
  expect(within(w).getByRole('button', { name: 'Мимо' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('the headings of the sections are 16 px', async () => {
  await renderApp({ path: '/movie/603' });
  for (const name of ['Все части', 'В ролях', 'Похожее']) {
    const region = await within(win()).findByRole('region', { name });
    expect(within(region).getByRole('heading', { level: 3 })).toHaveClass(
      'text-base',
    );
  }
});

it('cast shows 14 people', async () => {
  await renderApp({ path: '/movie/603' });
  const cast = await within(win()).findByRole('region', { name: 'В ролях' });
  const people = within(cast).getAllByRole('link');
  expect(people).toHaveLength(14);
  expect(people[0]).toHaveAccessibleName('Киану Ривз Нео');
});

it('all parts of the collection as cards, the open one in its place but no link', async () => {
  await renderApp({ path: '/movie/603' });
  const parts = await within(win()).findByRole('region', { name: 'Все части' });
  const cards = await within(parts).findAllByRole('link');
  expect(cards).toHaveLength(3);
  expect(cards[0]).toHaveAccessibleName(/^Матрица: Перезагрузка 2003/);
  expect(cards[1]).toHaveAccessibleName(/^Матрица: Революция 2003/);
  expect(cards[2]).toHaveAccessibleName(/^Матрица: Воскрешение 2021/);
  const open = parts.querySelector('[aria-current="page"]');
  expect(open).toHaveTextContent(/^Топчик Матрица 1999/);
  expect(open).not.toHaveAttribute('href');
  expect(open).not.toHaveAttribute('tabindex');
  expect(parts.querySelector('a, [aria-current]')).toBe(open);
  // Dimmed with «Вы здесь» over the poster; the other parts as they are.
  expect(within(parts).getByText('Вы здесь')).toBeVisible();
  expect(open).toContainElement(within(parts).getByText('Вы здесь'));
});

it('the open part of the collection opens nothing', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  const parts = await within(win()).findByRole('region', { name: 'Все части' });
  await within(parts).findAllByRole('link');
  const open = parts.querySelector('[aria-current="page"]');
  expect(open).not.toBeNull();
  await user.click(open!);
  expect(router.history.length).toBe(1);
  expect(router.state.location.pathname).toBe('/movie/603');
});

it('another part of the collection takes the place of this window: «←» goes where the first part came from', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603?st=liked',
    beneath: ['/?st=liked'],
  });
  const parts = await within(win()).findByRole('region', { name: 'Все части' });
  await user.click(
    await within(parts).findByRole('link', { name: /^Матрица: Перезагрузка/ }),
  );
  expect(
    await within(win()).findByRole('heading', {
      name: 'Матрица: Перезагрузка',
    }),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe('/movie/604');
  expect(router.state.location.search).toEqual({ st: 'liked' });
  expect(router.state.location.state.item?.tmdb).toBe(604);
  expect(router.state.location.state.__TSR_index).toBe(1);
  expect(router.history.length).toBe(2);
  await user.click(within(win()).getByRole('button', { name: 'Назад' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.state.location.state.__TSR_index).toBe(0);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('a direct link to a part: another part in its place, «←» to the catalog', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  const parts = await within(win()).findByRole('region', { name: 'Все части' });
  await user.click(
    await within(parts).findByRole('link', { name: /^Матрица: Перезагрузка/ }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/604'),
  );
  expect(router.state.location.state.__TSR_index).toBe(0);
  expect(router.history.length).toBe(1);
  await user.click(within(win()).getByRole('button', { name: 'Назад' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.history.length).toBe(1);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('«Похожее» opens its title a step of history above the window', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  const similar = await within(win()).findByRole('region', {
    name: 'Похожее',
  });
  await user.click(
    within(similar).getByRole('link', { name: /^Терминатор 2/ }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/280'),
  );
  expect(router.state.location.state.__TSR_index).toBe(1);
  expect(router.history.length).toBe(2);
});

it('«Похожее» hides the parts of the collection and the titles of the catalog, and follows the catalog', async () => {
  const { services } = await renderApp({ path: '/movie/603' });
  // TMDB's similar titles: «Перезагрузка» and «Революция» (the collection), «Терминатор 2».
  const similar = await within(win()).findByRole('region', {
    name: 'Похожее',
  });
  const cards = within(similar).getAllByRole('link');
  expect(cards).toHaveLength(1);
  expect(cards[0]).toHaveAccessibleName(/^Терминатор 2/);
  const t2 = searchItems(response).find((i) => i.tmdb === 280) ?? {
    ...reloaded,
    id: 'movie:280',
    tmdb: 280,
    title: 'Терминатор 2',
  };
  act(() =>
    services.catalog.change(
      setStatus(t2, 'later', t2.kind, new Date().toISOString()),
      '+ Терминатор 2',
    ),
  );
  expect(within(win()).queryByRole('region', { name: 'Похожее' })).toBeNull();
});

it("«Похожее»: IMDb's best score first, a title the memory does not know last", async () => {
  const { services, backend } = createTestServices({
    catalog: { items: [], tags: [] },
  });
  const raw = structuredClone(movie603) as TmdbDetails;
  const t2 = raw.similar!.results!.find((r) => r.id === 280)!;
  const like = (id: number, title: string) => ({ ...t2, id, title });
  raw.recommendations = { results: [] };
  raw.similar = {
    results: [
      t2,
      like(157336, 'Интерстеллар'),
      like(680, 'Криминальное чтиво'),
      like(4935, 'Ходячий замок'),
    ],
  };
  vi.spyOn(backend.tmdb(TEST_CFG)!, 'details').mockResolvedValue(raw);
  await renderAppWith(services, { path: '/movie/603' });
  const similar = await within(win()).findByRole('region', {
    name: 'Похожее',
  });
  // 8.8, 8.7, 8.2; «Терминатор 2» is not in the fake memory.
  const links = within(similar).getAllByRole('link');
  expect(links).toHaveLength(4);
  [
    'Криминальное чтиво',
    'Интерстеллар',
    'Ходячий замок',
    'Терминатор 2',
  ].forEach((name, i) =>
    expect(links[i]).toHaveAccessibleName(new RegExp(`^${name}`)),
  );
});

it('a title the memory does not hold: «— IMDb», muted, and OMDb is not asked', async () => {
  const { services, backend } = createTestServices();
  const asked = vi.spyOn(backend.omdb(TEST_CFG)!, 'title');
  backend.remote.setMemory({
    ...fakeMemoryFile(),
    ratings: { movie: packRatings([]), tv: packRatings([]) },
  });
  await renderAppWith(services, { path: '/movie/603' });
  const score = (await within(win()).findByText('IMDb')).parentElement!;
  // A screen reader hears «без оценки».
  expect(score).toHaveTextContent(/^—без оценки IMDb$/);
  expect(within(score).getByText('—')).toHaveClass('text-mauve-400');
  expect(asked).not.toHaveBeenCalled();
});

it("the window's score is IMDb's from the memory, without asking OMDb", async () => {
  const { services, backend } = createTestServices();
  const asked = vi.spyOn(backend.omdb(TEST_CFG)!, 'title');
  await renderAppWith(services, { path: '/movie/603' });
  expect(
    (await within(win()).findByText('IMDb')).parentElement,
  ).toHaveTextContent(/^8\.7 IMDb$/);
  expect(within(win()).queryByText('TMDB', { exact: true })).toBeNull();
  expect(asked).not.toHaveBeenCalled();
});

it('status buttons', async () => {
  const { user, services, backend, router } = await renderApp({
    path: '/movie/603',
    catalog: withoutMatrix(),
  });
  const group = await within(win()).findByRole('group', { name: 'Список' });
  for (const name of STATUS_NAMES) {
    expect(within(group).getByRole('button', { name })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  }
  await user.click(within(group).getByRole('button', { name: 'Топчик' }));
  expect(itemOf(services, 'movie:603')).toMatchObject({
    status: 'liked',
    kind: 'film',
    title: 'Матрица',
  });
  expect(screen.getByRole('status')).toHaveTextContent('«Матрица» → Топчик');
  expect(router.state.location.pathname).toBe('/movie/603');
  expect(within(group).getByRole('button', { name: 'Топчик' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await waitFor(() =>
    expect(backend.remote.log()).toContain('Топчик: Матрица'),
  );
  const before = backend.remote.log().length;
  await user.click(within(group).getByRole('button', { name: 'Топчик' }));
  await new Promise((r) => setTimeout(r, 50));
  expect(backend.remote.log()).toHaveLength(before);
});

it('an unsaved title has no tags and no trash', async () => {
  await renderApp({ path: '/movie/603', catalog: withoutMatrix() });
  await within(win()).findByRole('group', { name: 'Список' });
  expect(within(win()).queryByRole('button', { name: /Тег/ })).toBeNull();
  expect(
    within(win()).queryByRole('button', { name: 'Убрать из кинотеки' }),
  ).toBeNull();
});

it('trash asks once more, then removes; the window stays', async () => {
  const { user, services, backend, router } = await renderApp({
    path: '/movie/603',
  });
  const lists = await within(win()).findByRole('group', { name: 'Список' });
  await user.click(
    within(win()).getByRole('button', { name: 'Убрать из кинотеки' }),
  );
  expect(itemOf(services, 'movie:603')).toBeDefined();
  await user.click(
    within(win()).getByRole('button', { name: 'Точно убрать?' }),
  );
  expect(itemOf(services, 'movie:603')).toBeUndefined();
  expect(await screen.findByText('Удалено')).toBeInTheDocument();
  await new Promise((r) => setTimeout(r, 50));
  expect(router.state.location.pathname).toBe('/movie/603');
  expect(router.history.length).toBe(1);
  const title = within(win()).getByRole('heading', { name: 'Матрица' });
  expect(document.activeElement).toBe(title);
  for (const name of STATUS_NAMES) {
    expect(within(lists).getByRole('button', { name })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  }
  expect(within(win()).queryByRole('button', { name: /Тег/ })).toBeNull();
  expect(
    within(win()).queryByRole('button', { name: 'Убрать из кинотеки' }),
  ).toBeNull();
  await waitFor(() =>
    expect(backend.remote.log()).toContain('delete: Матрица'),
  );
});

it('404 keeps the window usable: the title can be saved, removed and saved again', async () => {
  const lost = { ...reloaded, id: 'movie:1', tmdb: 1 };
  const { user, services, router } = await renderApp({
    path: '/movie/1',
    beneath: ['/'],
    item: lost,
  });
  expect(
    within(win()).getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  expect(await within(win()).findByText('TMDB: ошибка 404')).toBeVisible();
  const lists = within(win()).getByRole('group', { name: 'Список' });
  await user.click(within(lists).getByRole('button', { name: 'Напотом' }));
  expect(itemOf(services, 'movie:1')).toMatchObject({
    title: 'Матрица: Перезагрузка',
  });
  await user.click(
    within(win()).getByRole('button', { name: 'Убрать из кинотеки' }),
  );
  await user.click(
    within(win()).getByRole('button', { name: 'Точно убрать?' }),
  );
  expect(itemOf(services, 'movie:1')).toBeUndefined();
  await user.click(within(lists).getByRole('button', { name: 'Топчик' }));
  expect(itemOf(services, 'movie:1')).toMatchObject({ status: 'liked' });
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

it("removed without TMDB's answer, a title keeps its name and lists and goes back as it was removed", async () => {
  // A direct link: no record in history.state, TMDB answers 404.
  const { user, services } = await renderApp({ path: '/movie/550' });
  expect(await within(win()).findByText('TMDB: ошибка 404')).toBeVisible();
  services.catalog.change(toggleTag('movie:550', 'пересмотреть', false), '');
  await user.click(
    within(win()).getByRole('button', { name: 'Убрать из кинотеки' }),
  );
  await user.click(
    within(win()).getByRole('button', { name: 'Точно убрать?' }),
  );
  expect(itemOf(services, 'movie:550')).toBeUndefined();
  expect(
    within(win()).getByRole('heading', { name: 'Бойцовский клуб' }),
  ).toBeVisible();
  const lists = within(win()).getByRole('group', { name: 'Список' });
  await user.click(within(lists).getByRole('button', { name: 'Пойдет' }));
  expect(itemOf(services, 'movie:550')).toMatchObject({
    title: 'Бойцовский клуб',
    status: 'meh',
    tags: ['с друзьями'],
  });
});

it('without a TMDB key: the title row, a hint and the lists, no header', async () => {
  await renderApp({ path: '/movie/603', cfg: { tmdb: '' } });
  expect(within(win()).getByRole('heading', { name: 'Матрица' })).toBeVisible();
  expect(within(win()).getByText('Нужен ключ TMDB')).toBeVisible();
  expect(within(win()).getByRole('group', { name: 'Список' })).toBeVisible();
  expect(within(win()).queryByTestId('window-poster')).toBeNull();
  expect(
    within(win()).getByRole('button', { name: 'Убрать из кинотеки' }),
  ).toBeVisible();
});

it('poster is 2:3 and starts at the top', async () => {
  await renderApp({ path: '/movie/603' });
  const poster = await within(win()).findByTestId('window-poster');
  expect(poster).toHaveClass('self-start');
  expect(poster).toHaveClass('aspect-[2/3]');
});

it('the faces of the cast are whole 2:3 photos, not circles', async () => {
  await renderApp({ path: '/movie/603', images: 'cdn' });
  const cast = await within(win()).findByRole('region', { name: 'В ролях' });
  const keanu = within(cast).getByRole('link', { name: /^Киану Ривз/ });
  expectWholePhoto(
    within(keanu).getByTestId('person-photo'),
    '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg',
  );
  const weaving = within(cast).getByRole('link', { name: /^Хьюго Уивинг/ });
  expectNoPhoto(within(weaving).getByTestId('person-photo'));
});

it('the directors stand under the heading «Создатели»', async () => {
  await renderApp({ path: '/movie/603' });
  const creators = await within(win()).findByRole('region', {
    name: 'Создатели',
  });
  expect(
    within(creators).getByRole('heading', { name: 'Создатели' }),
  ).toBeVisible();
  expect(
    within(creators).getByRole('link', { name: 'Режиссёр Лана Вачовски' }),
  ).toBeVisible();
  expect(
    within(creators).getByRole('link', { name: 'Режиссёр Лилли Вачовски' }),
  ).toBeVisible();
});

// TMDB's CDN answers with Access-Control-Allow-Origin only a request that has Origin, and says
// no Vary: Origin, for a year: a picture the old site loaded without CORS (people at w185, the
// size of a director's photo) fails with CORS from the browser's cache.
it("a director's photo that fails with CORS loads again without it, then gives way to a person's icon", async () => {
  await renderApp({ path: '/movie/603', images: 'cdn' });
  const lana = await within(win()).findByRole('link', {
    name: 'Режиссёр Лана Вачовски',
  });
  const box = within(lana).getByTestId('person-photo');
  const img = () => box.querySelector('img');
  const src = 'https://image.tmdb.org/t/p/w185/4nE4ttPQBuw1virOz0LYT08c1Vm.jpg';
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
  fireEvent.error(img()!);
  expect(img()).toHaveAttribute('src', src);
  expect(img()).not.toHaveAttribute('crossorigin');
  fireEvent.error(img()!);
  expectNoPhoto(box);
});

it('a person opens one window deeper', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await user.click(
    await within(win()).findByRole('link', {
      name: 'Режиссёр Лана Вачовски',
    }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toMatch(/^\/person\/\d+$/),
  );
  expect(router.state.location.state.__TSR_index).toBe(2);
});
