import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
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
/** Arcane's card, as a screen reader hears it. */
const ARCANE =
  'Аркейн 2021–2024, 2 сез., 18 сер. Приключения рейтинг 9.0 № 3 в топе';
/** The titles' cards: the links of the grid, not the type and the filters over it. */
const cards = () =>
  within(main())
    .queryAllByRole('link')
    .filter((a) => /\/(movie|tv)\/\d+/.test(a.getAttribute('href') ?? ''));
const tab = (name: string | RegExp) => screen.getByRole('link', { name });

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
  for (const name of ['Напотом 3', 'Топчик 3', 'Смотрено 2', 'Брошено 1']) {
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

it('lists the section newest first', async () => {
  const { user } = await renderApp();
  await user.click(tab('Топчик 3'));
  expectCards(['Матрица 1999', 'Бойцовский клуб 1999', 'Аркейн 2021–2024']);
});

it('a tag is a list of its own, one at a time: its titles of every list; a list leaves it', async () => {
  const { user, services } = await renderApp();
  await user.click(tab('Топчик 3'));
  // Tags count the whole catalog, whatever the list.
  await user.click(tab('С друзьями 2'));
  // Each card says which list it is in.
  expectCards([
    'Топчик Бойцовский клуб 1999',
    'Напотом Унесённые призраками 2001',
  ]);
  expect(tab('Топчик 3')).not.toHaveAttribute('aria-current');
  expect(tab('С друзьями 2')).toHaveAttribute('aria-current', 'page');
  await user.click(tab('Пересмотреть 2'));
  expect(tab('С друзьями 2')).not.toHaveAttribute('aria-current');
  expectCards(['Топчик Матрица 1999', 'Топчик Бойцовский клуб 1999']);
  await user.click(tab('Напотом 3'));
  expect(tab('Пересмотреть 2')).not.toHaveAttribute('aria-current');
  expect(cards()).toHaveLength(3);
  expect(services.view.get()).toEqual({
    st: 'later',
    kd: 'all',
    tg: [],
    nt: false,
  });
});

it('the order is in the address: the best first, then back to the last changed first', async () => {
  const { user, router } = await renderApp({ view: { st: 'liked' } });
  await user.click(screen.getByRole('button', { name: 'Недавние' }));
  await user.click(tab('Лучшие'));
  expectCards(['Аркейн 2021–2024', 'Бойцовский клуб 1999', 'Матрица 1999']);
  expect(router.state.location.search).toEqual({ st: 'liked', by: 'score' });
  // One choice: the menu is gone, and the focus is back on its button.
  expect(screen.queryByRole('group', { name: 'Порядок' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Лучшие' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Лучшие' }));
  await user.click(tab('Недавние'));
  expectCards(['Матрица 1999', 'Бойцовский клуб 1999', 'Аркейн 2021–2024']);
  expect(router.state.location.search).toEqual({ st: 'liked' });
});

it("the filters are a type's own: none on «Всё»; they narrow the type's list and its tab, the title keeps counting the list", async () => {
  const { user, router } = await renderApp({ view: { st: 'liked' } });
  const filters = () => screen.queryByRole('button', { name: /^Фильтры/ });
  const search = () => router.state.location.search;
  expect(filters()).toBeNull();
  await user.click(tab('Фильмы 2'));
  await user.click(filters()!);
  await user.click(tab('Зрелище'));
  expectCards(['Матрица 1999']);
  expect(screen.getByRole('heading', { name: 'Топчик 3' })).toBeVisible();
  expect(tab('Фильмы 1')).toBeVisible();
  expect(tab('Всё 3')).toBeVisible();
  await user.click(tab('Признанное'));
  const chosen = { kind: 'film', mood: 'show', best: true };
  expect(search()).toEqual({ st: 'liked', ...chosen });
  // Another list keeps them.
  await user.click(tab('Напотом 3'));
  expect(search()).toEqual({ st: 'later', ...chosen });
  // Another type takes those it has: the cartoons have no moods.
  await user.click(tab(/^Мультфильмы/));
  expect(search()).toEqual({ st: 'later', kind: 'cartoon', best: true });
  // Closed, the filters leave what is chosen under the row, each to take off.
  await user.click(filters()!);
  const picked = () =>
    screen.queryByRole('group', { name: 'Выбранные фильтры' });
  await user.click(within(picked()!).getByRole('link', { name: 'Культовое' }));
  expect(search()).toEqual({ st: 'later', kind: 'cartoon' });
  expect(picked()).toBeNull();
  await user.click(filters()!);
  await user.click(tab('Культовое'));
  await user.click(tab('Сбросить'));
  expect(search()).toEqual({ st: 'later', kind: 'cartoon' });
});

// The browser's spatial navigation takes the nearest thing in the arrow's direction, and a
// card under the open menu is nearer than the menu's next choice: ↓ left the menu.
it("a remote's ↓ and ↑ walk the order's menu itself: its button, then its choices", async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  const button = screen.getByRole('button', { name: 'Недавние' });
  await user.click(button);
  const [first, second] = within(
    screen.getByRole('group', { name: 'Порядок' }),
  ).getAllByRole('link');
  await user.keyboard('{ArrowDown}');
  expect(first).toHaveFocus();
  await user.keyboard('{ArrowDown}');
  expect(second).toHaveFocus();
  await user.keyboard('{ArrowUp}{ArrowUp}');
  expect(button).toHaveFocus();
});

// A remote walks by where things stand: with the focus lost it starts from the top of the page.
it('the filters keep the focus of a remote: opened, they take it to the first choice; a choice taken off under it hands it on', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  const filters = () => screen.getByRole('button', { name: /^Фильтры/ });
  const panel = () => screen.getByRole('group', { name: 'Фильтры' });
  const picked = () => screen.getByRole('group', { name: 'Выбранные фильтры' });
  const pill = (name: string) => within(picked()).getByRole('link', { name });
  await user.click(tab('Фильмы 2'));
  // The button stands at the right, the choices at the left: ↓ from it would pass them by.
  await user.click(filters());
  expect(panel()).toContainElement(document.activeElement as HTMLElement);
  await user.click(tab('Зрелище'));
  await user.click(tab('Признанное'));
  await user.click(tab('Сбросить'));
  expect(panel()).toContainElement(document.activeElement as HTMLElement);
  await user.click(tab('Зрелище'));
  await user.click(tab('Признанное'));
  await user.click(filters());
  await user.click(pill('Зрелище'));
  expect(pill('Признанное')).toHaveFocus();
  await user.click(pill('Признанное'));
  expect(filters()).toHaveFocus();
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

it('the search is a place like a list: no list and no tag is current', async () => {
  const { user } = await renderApp({ view: { st: 'liked' } });
  const search = screen.getByRole('searchbox', { name: 'Поиск' });
  await user.type(search, 'мат');
  expect(tab('Топчик 3')).not.toHaveAttribute('aria-current');
  expect(tab('Пересмотреть 2')).not.toHaveAttribute('aria-current');
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(search).toHaveValue('');
  expect(search).toHaveFocus();
  await user.type(search, 'мат');
  await user.click(tab('Смотрено 2'));
  // The field keeps its text for a return to the search; the list is no search.
  expect(search).toHaveValue('мат');
  expect(tab('Смотрено 2')).toHaveAttribute('aria-current', 'page');
  await user.click(search);
  expect(tab('Смотрено 2')).not.toHaveAttribute('aria-current');
  expect(
    await screen.findByRole('region', { name: 'Добавлено' }),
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

it('types count what the place holds: a list, or a tag in every list', async () => {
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
  await user.click(tab('С друзьями 2'));
  expect(tab('Всё 2')).toBeVisible();
  expect(tab('Фильмы 1')).toBeVisible();
  await user.click(tab('Мультфильмы 1'));
  expectCards(['Напотом Унесённые призраками 2001']);
  // The lists and the tags count all they hold, whatever the type.
  expect(tab('Топчик 3')).toBeVisible();
  expect(tab('С друзьями 2')).toBeVisible();
});

it("without an OMDb key a card shows the memory's IMDb score and Oscars, a series no Emmy", async () => {
  seeEverything();
  await renderApp({ view: { st: 'liked' }, cfg: { omdb: '' } });
  expect(
    await within(main()).findByRole('link', {
      name: 'Матрица 1999, 2 ч 16 мин Фантастика рейтинг 8.7 № 118 в топе 4 «Оскара»',
    }),
  ).toBeVisible();
  expect(
    await within(main()).findByRole('link', {
      name: ARCANE,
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
      name: /^Матрица 1999, 2 ч 16 мин Фантастика рейтинг 8\.7 /,
    }),
  ).toBeVisible();
  const arcane = within(main()).getByRole('link', { name: /^Аркейн/ });
  expect(arcane).toHaveAccessibleName(ARCANE);
  act(() =>
    answers[0]!({
      Response: 'True',
      Awards: 'Won 2 Primetime Emmys.',
    }),
  );
  expect(
    await within(main()).findByRole('link', {
      name: `${ARCANE} 2 «Эмми»`,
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
      name: ARCANE,
    }),
  ).toBeVisible();
});
