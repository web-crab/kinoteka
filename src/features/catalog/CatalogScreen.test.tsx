import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { fakeMemoryFile } from '../../backend/fakeMemory';
import { toggleTag } from '../../shared/domain/catalog';
import { packTitles } from '../../shared/memory/codec';
import type { OmdbTitle } from '../../shared/omdb/client';
import { OmdbError } from '../../shared/omdb/client';
import {
  createTestServices,
  renderApp,
  renderAppWith,
  TEST_CFG,
} from '../../test/renderApp';
import { seeEverything } from '../../test/seeAll';

const main = () => screen.getByRole('main');
const cards = () => within(main()).getAllByRole('link');
const tab = (name: string) => screen.getByRole('link', { name });

const startsWith = (name: string) =>
  new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(,| |$)`);

function expectCards(names: string[]) {
  const list = cards();
  expect(list).toHaveLength(names.length);
  // The title and the year; what the memory adds (genres, the score, the place) may follow.
  names.forEach((name, i) =>
    expect(list[i]).toHaveAccessibleName(startsWith(name)),
  );
}

it('shows status tabs with counts', async () => {
  await renderApp();
  for (const name of [
    'Напотом 3',
    'Топчик 3',
    'Пойдет 1',
    'Такое 1',
    'Мимо 1',
  ]) {
    expect(tab(name)).toBeVisible();
  }
  expect(tab('Напотом 3')).toHaveAttribute('aria-current', 'page');
});

it('a type narrows the list, but every list keeps counting all its titles', async () => {
  const { user } = await renderApp();
  const kinds = screen.getByRole('group', { name: 'Тип' });
  expect(within(kinds).getAllByRole('link')).toHaveLength(5);
  await user.click(tab('Мультфильмы 2'));
  expect(tab('Мультфильмы 2')).toHaveAttribute('aria-current', 'page');
  expect(cards()).toHaveLength(2);
  expect(tab('Напотом 3')).toBeVisible();
  expect(tab('Топчик 3')).toBeVisible();
});

it('the section title names the current list and how many titles it shows', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  const title = (name: string | RegExp) =>
    screen.queryByRole('heading', { level: 2, name });
  expect(title('Топчик 3')).toBeVisible();
  await user.click(tab('пересмотреть 2'));
  expect(title('Топчик 2')).toBeVisible();
  await user.type(screen.getByRole('searchbox', { name: 'Поиск' }), 'мат');
  expect(title(/Топчик/)).toBeNull();
});

it('lists the section newest first', async () => {
  const { user } = await renderApp();
  await user.click(tab('Топчик 3'));
  expectCards(['Матрица 1999', 'Бойцовский клуб 1999', 'Аркейн 2021–2024']);
});

it('the tag filter is AND and «Сбросить» clears it', async () => {
  const { user } = await renderApp();
  await user.click(tab('Топчик 3'));
  await user.click(tab('пересмотреть 2'));
  expectCards(['Матрица 1999', 'Бойцовский клуб 1999']);
  await user.click(tab('с друзьями 1'));
  expectCards(['Бойцовский клуб 1999']);
  expect(tab('пересмотреть 2')).toHaveAttribute('aria-current', 'page');
  await user.click(tab('Сбросить'));
  expect(cards()).toHaveLength(3);
  expect(tab('пересмотреть 2')).not.toHaveAttribute('aria-current');
  expect(screen.queryByRole('link', { name: 'Сбросить' })).toBeNull();
});

it('switching to another status resets selected tags; the same status keeps them', async () => {
  const { user, services } = await renderApp();
  await user.click(tab('Топчик 3'));
  await user.click(tab('пересмотреть 2'));
  await user.click(tab('Топчик 3'));
  expect(tab('пересмотреть 2')).toHaveAttribute('aria-current', 'page');
  await user.click(tab('Напотом 3'));
  expect(services.view.get()).toEqual({
    st: 'later',
    kd: 'all',
    tg: [],
    nt: false,
  });
  await user.click(tab('Топчик 3'));
  expect(tab('пересмотреть 2')).not.toHaveAttribute('aria-current');
});

it('shows the empty states', async () => {
  const a = await renderApp({ view: { st: 'liked', tg: ['однажды'] } });
  // Tags that match nothing say nothing either: the title counts 0.
  expect(
    screen.getByRole('heading', { level: 2, name: 'Топчик 0' }),
  ).toBeVisible();
  expect(screen.queryByText('Ничего с такими тегами')).toBeNull();
  expect(tab('однажды 0')).toHaveAttribute('aria-current', 'page');
  a.unmount();
  // An empty list says nothing: its title already counts 0.
  const b = await renderApp({ view: { st: 'meh', kd: 'cartoon' } });
  expect(
    screen.getByRole('heading', { level: 2, name: 'Пойдет 0' }),
  ).toBeVisible();
  expect(screen.queryByText('Здесь пока пусто')).toBeNull();
  expect(screen.queryByText(/^Начните печатать/)).toBeNull();
  b.unmount();
  await renderApp({ catalog: { items: [], tags: [] } });
  expect(screen.getByText('Кинотека пуста')).toBeVisible();
  expect(
    screen.getByText(
      'Начните печатать название в поиске сверху, выберите фильм и список, в который его положить.',
    ),
  ).toBeVisible();
});

it('a title without year and updated renders and goes last; without a poster it shows a clapperboard', async () => {
  await renderApp();
  const list = cards();
  const castle = list.at(-1)!;
  expect(castle).toHaveAccessibleName('Ходячий замок');
  // The title stands under the card once, not again in the poster's place.
  expect(within(castle).getAllByText('Ходячий замок')).toHaveLength(1);
  expect(castle.querySelector('img')).toBeNull();
  expect(castle.querySelector('svg.lucide-clapperboard')).not.toBeNull();
});

it('posters are lazy, responsive and CORS-enabled', async () => {
  const { container } = await renderApp();
  const img = container.querySelector('main img')!;
  expect(img).toHaveAttribute('loading', 'lazy');
  expect(img).toHaveAttribute('decoding', 'async');
  expect(img).toHaveAttribute('crossorigin', 'anonymous');
  expect(img).toHaveAttribute('alt', '');
  // The browser measures the card itself; older ones read the estimate after it.
  expect(img).toHaveAttribute(
    'sizes',
    'auto, (max-width: 480px) 33vw, (max-width: 1023px) 280px, (min-width: 1440px) 300px, 240px',
  );
  // Up to w780, for big screens with dense pixels: a TV, a 4K monitor.
  expect(img.getAttribute('srcset')).toMatch(
    /185w, .+ 342w, .+ 500w, .+ 780w$/,
  );
});

// TMDB's CDN answers with Access-Control-Allow-Origin only a request that has Origin, and says
// no Vary: Origin, for a year: a poster the old site loaded without CORS (w342, w185) fails with
// CORS from the browser's cache. A screen without dense pixels, a TV, asks for exactly those.
it('a poster that fails with CORS loads again without it, then gives way to a clapperboard', async () => {
  const { user } = await renderApp({ images: 'cdn' });
  await user.click(tab('Топчик 3'));
  const card = cards()[0]!;
  const img = () => card.querySelector('img');
  const box = img()!.parentElement!;
  const src = img()!.getAttribute('src');
  const srcset = img()!.getAttribute('srcset');
  expect(src).toMatch(/^https:\/\/image\.tmdb\.org\/t\/p\/w342\//);
  fireEvent.error(img()!);
  expect(img()).toHaveAttribute('src', src);
  expect(img()).toHaveAttribute('srcset', srcset);
  expect(img()).not.toHaveAttribute('crossorigin');
  fireEvent.error(img()!);
  expect(img()).toBeNull();
  expect(box.querySelector('svg.lucide-clapperboard')).not.toBeNull();
  expect(box).toHaveTextContent('');
});

it('clicking a card opens /kinoteka/movie/603 with the item in history.state', async () => {
  const { user, router } = await renderApp();
  await user.click(tab('Топчик 3'));
  await user.click(cards()[0]!);
  await waitFor(() =>
    expect(router.state.location.publicHref).toBe(
      '/kinoteka/movie/603?st=liked',
    ),
  );
  expect(router.state.location.state).toMatchObject({
    __TSR_index: 1,
    item: { id: 'movie:603', title: 'Матрица' },
  });
});

it('the gear opens the settings', async () => {
  const { user, router } = await renderApp();
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  expect(router.state.location.pathname).toBe('/settings');
  expect(
    await screen.findByRole('heading', { name: 'Настройки' }),
  ).toBeVisible();
});

it('the search is a place like a list: no list is current, the tags are those of the matches, chosen anew', async () => {
  const { user } = await renderApp({
    view: { st: 'liked', tg: ['с друзьями'] },
  });
  const search = screen.getByRole('searchbox', { name: 'Поиск' });
  await user.type(search, 'мат');
  expect(tab('Топчик 3')).not.toHaveAttribute('aria-current');
  expect(tab('пересмотреть 1')).not.toHaveAttribute('aria-current');
  expect(screen.queryByRole('link', { name: /^с друзьями/ })).toBeNull();
  await user.click(tab('пересмотреть 1'));
  expect(tab('пересмотреть 1')).toHaveAttribute('aria-current', 'page');
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(search).toHaveValue('');
  expect(search).toHaveFocus();
  // An empty search is the search page: its tags are those of the recent titles, none yet.
  expect(screen.queryByRole('group', { name: 'Теги' })).toBeNull();
  await user.type(search, 'мат');
  expect(tab('пересмотреть 1')).not.toHaveAttribute('aria-current');
  await user.click(tab('Пойдет 1'));
  // The field keeps its text for a return to the search; the list is no search.
  expect(search).toHaveValue('мат');
  expect(tab('Пойдет 1')).toHaveAttribute('aria-current', 'page');
  await user.click(search);
  expect(tab('Пойдет 1')).not.toHaveAttribute('aria-current');
  expect(
    await screen.findByRole('region', { name: 'В кинотеке' }),
  ).toBeVisible();
});

it('on a list «Очистить» empties the field and stays on the list', async () => {
  const { user, router } = await renderApp({ view: { st: 'liked' } });
  const search = screen.getByRole('searchbox', { name: 'Поиск' });
  await user.type(search, 'мат');
  await user.click(tab('Топчик 3'));
  expect(search).toHaveValue('мат');
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(search).toHaveValue('');
  expect(tab('Топчик 3')).toHaveAttribute('aria-current', 'page');
  expect(router.state.location.search).toEqual({ st: 'liked' });
});

it('the search is the first row, «Поиск», above the lists without a caption', async () => {
  await renderApp();
  const search = screen.getByRole('searchbox', { name: 'Поиск' });
  expect(search).toHaveAttribute('placeholder', 'Поиск');
  const lists = screen.getByRole('navigation', { name: 'Статусы' });
  expect(
    search.compareDocumentPosition(lists) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.queryByText('Списки')).toBeNull();
});

it('types count what the list holds; tags do not change them', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  for (const name of [
    'Всё 3',
    'Фильмы 2',
    'Сериалы 0',
    'Мультфильмы 0',
    'Мультсериалы 1',
  ]) {
    expect(tab(name)).toBeVisible();
  }
  await user.click(tab('пересмотреть 2'));
  expect(cards()).toHaveLength(2);
  expect(tab('Всё 3')).toBeVisible();
  expect(tab('Мультсериалы 1')).toBeVisible();
  expect(tab('Топчик 3')).toBeVisible();
});

it('«Без тегов» shows titles without tags; a tag and «Без тегов» exclude each other', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  await user.click(tab('Без тегов 1'));
  expect(tab('Без тегов 1')).toHaveAttribute('aria-current', 'page');
  expectCards(['Аркейн 2021–2024']);
  await user.click(tab('пересмотреть 2'));
  expect(tab('Без тегов 1')).not.toHaveAttribute('aria-current');
  expect(cards()).toHaveLength(2);
  await user.click(tab('Без тегов 1'));
  expect(tab('пересмотреть 2')).not.toHaveAttribute('aria-current');
  await user.click(tab('Сбросить'));
  expect(tab('Без тегов 1')).not.toHaveAttribute('aria-current');
  expect(cards()).toHaveLength(3);
});

it("a card shows the memory's IMDb score, a series' years, its top place and main award; no country", async () => {
  // jsdom has no IntersectionObserver: a series' card would never ask OMDb for its Emmys.
  seeEverything();
  await renderApp({ view: { st: 'liked' } });
  expect(
    await within(main()).findByRole('link', {
      name: 'Матрица 1999, боевик, фантастика рейтинг 8.7 № 118 в топе 4 «Оскара»',
    }),
  ).toBeVisible();
  expect(
    await within(main()).findByRole('link', {
      name: 'Аркейн 2021–2024, боевик, приключения рейтинг 9.0 № 3 в топе 8 «Эмми»',
    }),
  ).toBeVisible();
  expect(
    await within(main()).findByRole('link', {
      name: 'Бойцовский клуб 1999, драма рейтинг 8.8 № 26 в топе 1 номинация на «Оскар»',
    }),
  ).toBeVisible();
});

it("under the title the years and IMDb's genres in Russian, no «мультфильм»; the panel: a film's runtime or a series' seasons and episodes", async () => {
  seeEverything();
  await renderApp({ view: { st: 'liked' } });
  const arcane = await within(main()).findByRole('link', {
    name: /^Аркейн .* 8 «Эмми»$/,
  });
  expect(
    within(arcane).getByText('2021–2024, боевик, приключения'),
  ).toBeInTheDocument();
  expect(within(arcane).getByText('2 сезона, 18 серий')).toBeInTheDocument();
  expect(
    within(arcane).queryByText(/в топе/, { selector: '[aria-hidden] *' }),
  ).toBeNull();
  const matrix = within(main()).getByRole('link', {
    name: /^Матрица 1999/,
  });
  expect(
    within(matrix).getByText('1999, боевик, фантастика'),
  ).toBeInTheDocument();
  expect(within(matrix).getByText('2 ч 16 мин')).toBeInTheDocument();
  expect(within(matrix).queryByText(/сезон/)).toBeNull();
});

it("without an OMDb key a card shows the memory's IMDb score and Oscars, a series no Emmy", async () => {
  seeEverything();
  await renderApp({ view: { st: 'liked' }, cfg: { omdb: '' } });
  expect(
    await within(main()).findByRole('link', {
      name: 'Матрица 1999, боевик, фантастика рейтинг 8.7 № 118 в топе 4 «Оскара»',
    }),
  ).toBeVisible();
  expect(
    await within(main()).findByRole('link', {
      name: 'Аркейн 2021–2024, боевик, приключения рейтинг 9.0 № 3 в топе',
    }),
  ).toBeVisible();
});

it("a series' card: the score at once from the memory, the Emmy when OMDb has answered", async () => {
  seeEverything();
  const answers: ((raw: OmdbTitle) => void)[] = [];
  const { services, backend } = createTestServices({ view: { st: 'liked' } });
  vi.spyOn(backend.omdb(TEST_CFG)!, 'title').mockImplementation(
    () => new Promise((resolve) => answers.push(resolve)),
  );
  await renderAppWith(services);
  // The films are in the memory: only the series asks OMDb.
  await waitFor(() => expect(answers).toHaveLength(1));
  expect(
    await within(main()).findByRole('link', {
      name: /^Матрица 1999, боевик, фантастика рейтинг 8\.7 /,
    }),
  ).toBeVisible();
  const arcane = within(main()).getByRole('link', { name: /^Аркейн/ });
  expect(arcane).toHaveAccessibleName(
    'Аркейн 2021–2024, боевик, приключения рейтинг 9.0 № 3 в топе',
  );
  act(() =>
    answers[0]!({
      Response: 'True',
      imdbRating: '7.7',
      Awards: 'Won 2 Primetime Emmys.',
    }),
  );
  expect(
    await within(main()).findByRole('link', {
      name: 'Аркейн 2021–2024, боевик, приключения рейтинг 9.0 № 3 в топе 2 «Эмми»',
    }),
  ).toBeVisible();
});

it("when OMDb fails (a wrong key, the daily limit), the memory's score stays", async () => {
  seeEverything();
  const { services, backend } = createTestServices({ view: { st: 'liked' } });
  vi.spyOn(backend.omdb(TEST_CFG)!, 'title').mockRejectedValue(
    new OmdbError(401, 'OMDb не принял ключ'),
  );
  await renderAppWith(services);
  expect(
    await within(main()).findByRole('link', {
      name: 'Аркейн 2021–2024, боевик, приключения рейтинг 9.0 № 3 в топе',
    }),
  ).toBeVisible();
});

it('a score below 7 is grey, 7 and above has the accent star', async () => {
  seeEverything();
  const { services, backend } = createTestServices({ view: { st: 'liked' } });
  backend.remote.setMemory({
    ...fakeMemoryFile(),
    titles: {
      movie: packTitles([{ id: 603, score10: 69, genres: [] }]),
      tv: packTitles([{ id: 94605, score10: 70, genres: [], ended: 2024 }]),
    },
  });
  await renderAppWith(services);
  const matrix = await within(main()).findByRole('link', {
    name: /^Матрица 1999 рейтинг 6\.9 /,
  });
  const arcane = await within(main()).findByRole('link', {
    name: /^Аркейн 2021–2024 рейтинг 7\.0 /,
  });
  const star = (card: HTMLElement) =>
    within(card)
      .getByText(/^\d\.\d$/)
      .querySelector('svg')!;
  expect(star(matrix)).toHaveClass('text-mauve-400');
  expect(star(matrix)).not.toHaveClass('text-accent');
  expect(star(arcane)).toHaveClass('text-accent');
});

it('a title the memory does not hold: a muted «—» instead of the score', async () => {
  seeEverything();
  const { services, backend } = createTestServices({ view: { st: 'liked' } });
  backend.remote.setMemory({
    ...fakeMemoryFile(),
    titles: {
      movie: packTitles([]),
      tv: packTitles([{ id: 94605, score10: 90, genres: [] }]),
    },
  });
  await renderAppWith(services);
  const matrix = await within(main()).findByRole('link', {
    name: /^Матрица 1999 без оценки /,
  });
  const dash = within(matrix).getByText('—');
  expect(dash).toHaveClass('text-mauve-400');
  expect(dash.parentElement!.querySelector('svg')).toHaveClass(
    'text-mauve-400',
  );
});

it('shows the «Тестовые данные» badge in fake mode', async () => {
  await renderApp();
  expect(screen.getByText('Тестовые данные')).toBeVisible();
});

it('shows the sync label while saving', async () => {
  const { services } = await renderApp();
  act(() =>
    services.catalog.change(toggleTag('movie:603', 'x', true), '+#x: Матрица'),
  );
  expect(screen.getByText('Сохраняю…')).toBeVisible();
  // 13 px in the pill on a phone, 14 px by the gear on a computer.
  expect(screen.getByText('Сохраняю…')).toHaveClass(
    'text-[13px]',
    'lg:text-sm',
  );
  await waitFor(() => expect(screen.queryByText('Сохраняю…')).toBeNull());
});

it("the chosen type's count is accent; other counts, a chosen tag's too, are not", async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  const count = (name: string, n: string) => within(tab(name)).getByText(n);
  expect(count('Всё 3', '3')).toHaveClass('text-accent');
  expect(count('Фильмы 2', '2')).not.toHaveClass('text-accent');
  await user.click(tab('Фильмы 2'));
  expect(count('Фильмы 2', '2')).toHaveClass('text-accent');
  expect(count('Всё 3', '3')).not.toHaveClass('text-accent');
  const again = () => screen.getByRole('link', { name: /^пересмотреть \d+$/ });
  await user.click(again());
  expect(again()).toHaveAttribute('aria-current', 'page');
  expect(again().lastElementChild).not.toHaveClass('text-accent');
});

it('on a phone the list title shows only when it counts 0: then nothing else says so', async () => {
  const title = (name: string) =>
    screen.getByRole('heading', { level: 2, name });
  const a = await renderApp({ view: { st: 'liked' } });
  expect(title('Топчик 3')).toHaveClass('hidden', 'lg:block');
  a.unmount();
  await renderApp({ view: { st: 'liked', tg: ['однажды'] } });
  expect(title('Топчик 0')).not.toHaveClass('hidden');
});
