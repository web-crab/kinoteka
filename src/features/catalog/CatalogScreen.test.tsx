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

it("without an OMDb key a card shows the memory's IMDb score and Oscars, a series no Emmy", async () => {
  seeEverything();
  await renderApp({ view: { st: 'liked' }, cfg: { omdb: '' } });
  expect(
    await within(main()).findByRole('link', {
      name: 'Матрица 1999, 2 ч 16 мин Боевик, фантастика рейтинг 8.7 № 118 в топе 4 «Оскара»',
    }),
  ).toBeVisible();
  expect(
    await within(main()).findByRole('link', {
      name: 'Аркейн 2021–2024, 2 сезона, 18 серий Боевик, приключения рейтинг 9.0 № 3 в топе',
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
      name: /^Матрица 1999, 2 ч 16 мин Боевик, фантастика рейтинг 8\.7 /,
    }),
  ).toBeVisible();
  const arcane = within(main()).getByRole('link', { name: /^Аркейн/ });
  expect(arcane).toHaveAccessibleName(
    'Аркейн 2021–2024, 2 сезона, 18 серий Боевик, приключения рейтинг 9.0 № 3 в топе',
  );
  act(() =>
    answers[0]!({
      Response: 'True',
      Awards: 'Won 2 Primetime Emmys.',
    }),
  );
  expect(
    await within(main()).findByRole('link', {
      name: 'Аркейн 2021–2024, 2 сезона, 18 серий Боевик, приключения рейтинг 9.0 № 3 в топе 2 «Эмми»',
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
      name: 'Аркейн 2021–2024, 2 сезона, 18 серий Боевик, приключения рейтинг 9.0 № 3 в топе',
    }),
  ).toBeVisible();
});
