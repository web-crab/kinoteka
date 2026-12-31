import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it } from 'vitest';
import searchFixture from '../../backend/fixtures/tmdb/search.json';
import { dropTag } from '../../shared/domain/catalog';
import { searchResults } from '../../shared/tmdb/map';
import type { TmdbSearchResponse } from '../../shared/tmdb/types';
import { expectPlaceholder } from '../../test/photo';
import { renderApp } from '../../test/renderApp';

const response: TmdbSearchResponse = structuredClone(searchFixture);
const reloaded = searchResults(response).items.find((i) => i.tmdb === 604)!;
const win = () => screen.getByRole('main');
const itemOf = (
  services: Awaited<ReturnType<typeof renderApp>>['services'],
  id: string,
) => services.catalog.get().catalog.items.find((i) => i.id === id);
const STATUS_NAMES = ['Напотом', 'Топчик', 'Смотрено', 'Брошено'];

it('another part of the collection takes the place of this page: «Назад» goes where the first part came from', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/liked'],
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
  expect(router.state.location.state.item?.tmdb).toBe(604);
  expect(router.state.location.state.__TSR_index).toBe(1);
  expect(router.history.length).toBe(2);
  act(() => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/liked'));
  expect(router.state.location.state.__TSR_index).toBe(0);
});

it('«Похожие» opens its title a step of history above', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  const similar = await within(win()).findByRole('region', {
    name: 'Похожие',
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

it('a double click or a held Enter is one press: the title stays in its list', async () => {
  const { user, services } = await renderApp({ path: '/movie/603' });
  const lists = await within(win()).findByRole('group', { name: 'Список' });
  const watched = within(lists).getByRole('button', { name: 'Смотрено' });
  await user.dblClick(watched);
  expect(itemOf(services, 'movie:603')?.status).toBe('watched');
  // Удержанную клавишу браузер повторяет, и каждый повтор был бы нажатием.
  expect(fireEvent.keyDown(watched, { key: 'Enter', repeat: true })).toBe(
    false,
  );
});

it('the pressed list pressed again takes the title out of it; tags, the page and the focus stay', async () => {
  const { user, services, backend, router } = await renderApp({
    path: '/movie/603',
  });
  const lists = await within(win()).findByRole('group', { name: 'Список' });
  const liked = within(lists).getByRole('button', { name: 'Топчик' });
  await user.click(liked);
  expect(itemOf(services, 'movie:603')).toMatchObject({
    tags: ['пересмотреть'],
  });
  expect(itemOf(services, 'movie:603')).not.toHaveProperty('status');
  await new Promise((r) => setTimeout(r, 50));
  expect(router.state.location.pathname).toBe('/movie/603');
  expect(router.history.length).toBe(1);
  expect(liked).toHaveFocus();
  for (const name of STATUS_NAMES) {
    expect(within(lists).getByRole('button', { name })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  }
  await waitFor(() =>
    expect(backend.remote.log()).toContain('-Топчик: Матрица'),
  );
});

it('404 keeps the page usable: the title can be saved, removed and saved again', async () => {
  const lost = { ...reloaded, id: 'movie:1', tmdb: 1 };
  const { user, services, router } = await renderApp({
    path: '/movie/1',
    beneath: ['/'],
    item: lost,
  });
  expect(
    within(win()).getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  expect(
    await within(win()).findByText('Подробностей не нашлось'),
  ).toBeVisible();
  const lists = within(win()).getByRole('group', { name: 'Список' });
  await user.click(within(lists).getByRole('button', { name: 'Напотом' }));
  expect(itemOf(services, 'movie:1')).toMatchObject({
    title: 'Матрица: Перезагрузка',
  });
  await user.click(within(lists).getByRole('button', { name: 'Напотом' }));
  expect(itemOf(services, 'movie:1')).toBeUndefined();
  await user.click(within(lists).getByRole('button', { name: 'Топчик' }));
  expect(itemOf(services, 'movie:1')).toMatchObject({ status: 'liked' });
  act(() => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

it("out of the catalog without TMDB's answer, a title keeps its name and lists and can go back, without the tags taken off", async () => {
  // Прямая ссылка: записи в history.state нет, TMDB отвечает 404.
  const { user, services } = await renderApp({ path: '/movie/550' });
  expect(
    await within(win()).findByText('Подробностей не нашлось'),
  ).toBeVisible();
  const lists = within(win()).getByRole('group', { name: 'Список' });
  await user.click(within(lists).getByRole('button', { name: 'Топчик' }));
  act(() => {
    for (const tag of ['пересмотреть', 'с друзьями']) {
      services.catalog.change(dropTag('movie:550', tag), '');
    }
  });
  expect(itemOf(services, 'movie:550')).toBeUndefined();
  expect(
    within(win()).getByRole('heading', { name: 'Бойцовский клуб' }),
  ).toBeVisible();
  await user.click(within(lists).getByRole('button', { name: 'Смотрено' }));
  expect(itemOf(services, 'movie:550')).toMatchObject({
    title: 'Бойцовский клуб',
    status: 'watched',
  });
  expect(itemOf(services, 'movie:550')!.tags ?? []).toEqual([]);
});

// CDN TMDB отвечает с Access-Control-Allow-Origin только на запрос с Origin и не пишет Vary:
// Origin, на год: картинка, которую старый сайт загрузил без CORS (люди в w185, размер фото
// режиссёра), с CORS из кэша браузера падает.
it("a director's photo that fails with CORS loads again without it, then gives way to a placeholder", async () => {
  await renderApp({ path: '/movie/603', images: 'cdn' });
  const lana = await within(win()).findByRole('link', {
    name: /Лана Вачовски/,
  });
  const box = within(lana).getByTestId('person-photo');
  const img = () => box.querySelector('img');
  const src = 'https://image.tmdb.org/t/p/w185/4nE4ttPQBuw1virOz0LYT08c1Vm.jpg';
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
  fireEvent.error(img()!);
  expect(img()).toHaveAttribute('src', src);
  expect(img()).not.toHaveAttribute('crossorigin');
  fireEvent.error(img()!);
  fireEvent.error(img()!);
  expectPlaceholder(box, 'person');
});

// Карусель главной грузит тот же w1280 без CORS: шапка фильма, открытого из неё, получала из кэша
// копию без заголовка и оставалась без фона.
it('a backdrop that fails with CORS loads again without it', async () => {
  await renderApp({ path: '/movie/603', images: 'cdn' });
  await within(win()).findByRole('region', { name: 'О чём' });
  const img = () => win().querySelector('.page-backdrop img');
  const src =
    'https://image.tmdb.org/t/p/w1280/icmmSD4vTTDKOq2vvdulafOGw93.jpg';
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
  fireEvent.error(img()!);
  expect(img()).toHaveAttribute('src', src);
  expect(img()).not.toHaveAttribute('crossorigin');
});

it('a person opens one step deeper', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await user.click(
    await within(win()).findByRole('link', {
      name: /Лана Вачовски/,
    }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toMatch(/^\/person\/\d+$/),
  );
  expect(router.state.location.state.__TSR_index).toBe(2);
});

it('an address TMDB does not know says so and leads home', async () => {
  const { user, router } = await renderApp({ path: '/movie/999999' });
  expect(await screen.findByText('Такого фильма нет')).toBeVisible();
  await user.click(within(win()).getByRole('link', { name: 'На главную' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

it('the way home is there only for a page opened by a link', async () => {
  // Кнопка со значком, а не ссылка словами под «Подробностей не нашлось».
  const home = () => win().querySelector('a[aria-label="На главную"]');
  const { user } = await renderApp({ path: '/movie/603' });
  const similar = await within(win()).findByRole('region', { name: 'Похожие' });
  expect(home()).not.toBeNull();
  await user.click(
    within(similar).getByRole('link', { name: /^Терминатор 2/ }),
  );
  await within(win()).findByRole('heading', { name: /^Терминатор 2/ });
  expect(home()).toBeNull();
});

it('the third press returns the title as it was: its dates and place in the list', async () => {
  const { user, services } = await renderApp({ path: '/movie/603' });
  const lists = await within(win()).findByRole('group', { name: 'Список' });
  const liked = within(lists).getByRole('button', { name: 'Топчик' });
  const was = itemOf(services, 'movie:603');
  expect(was?.status).toBe('liked');
  await user.click(liked);
  await user.click(liked);
  expect(itemOf(services, 'movie:603')).toEqual(was);
});

it('what was opened on the page stays open after «Назад», and a new visit starts folded', async () => {
  const { user, router } = await renderApp({
    path: '/tv/1399',
    beneath: ['/'],
  });
  const plot = async () => {
    const about = await within(win()).findByRole('region', { name: 'О чём' });
    return within(about).queryByRole('button', { name: 'Показать описание' });
  };
  await user.click((await plot())!);
  expect(await plot()).toBeNull();
  await user.click(
    within(win()).getAllByRole('link', { name: /Кит Харингтон/ })[0]!,
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toMatch(/^\/person\//),
  );
  // Раскрытое — не шаг истории: «Назад» с сериала ведёт туда, откуда пришли.
  expect(router.state.location.state.__TSR_index).toBe(2);
  act(() => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/tv/1399'));
  expect(await plot()).toBeNull();
  for (const [media, id] of [
    ['movie', 603],
    ['tv', 1399],
  ] as const) {
    await act(() =>
      router.navigate({ to: '/$media/$id', params: { media, id } }),
    );
  }
  expect(await plot()).toBeVisible();
});

it('a plot opened is hidden back, and after its list is chosen too', async () => {
  const { user } = await renderApp({ path: '/tv/1399' });
  const about = await within(win()).findByRole('region', { name: 'О чём' });
  const button = (name: string) =>
    within(about).queryByRole('button', { name });
  await user.click(button('Показать описание')!);
  expect(button('Показать описание')).toBeNull();
  await user.click(button('Скрыть')!);
  // Кнопка та же, и фокус на ней остаётся: второй Enter показывает снова.
  expect(button('Показать')).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(button('Скрыть')).toHaveFocus();
  expect(button('Показать описание')).toBeNull();
  const lists = within(win()).getByRole('group', { name: 'Список' });
  await user.click(within(lists).getByRole('button', { name: 'Смотрено' }));
  // Было «Показать» — осталось «Скрыть», и из списка.
  expect(button('Скрыть')).toBeVisible();
});

it('a plot once shown stays shown when its list is taken off', async () => {
  const { user } = await renderApp({ path: '/tv/1399' });
  const lists = await within(win()).findByRole('group', { name: 'Список' });
  const watched = within(lists).getByRole('button', { name: 'Смотрено' });
  const hidden = () =>
    within(win()).queryByRole('button', { name: 'Показать описание' });
  expect(hidden()).toBeVisible();
  await user.click(watched);
  expect(hidden()).toBeNull();
  await user.click(watched);
  expect(watched).toHaveAttribute('aria-pressed', 'false');
  expect(hidden()).toBeNull();
});
