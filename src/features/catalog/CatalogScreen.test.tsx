import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { OmdbError } from '../../shared/omdb/client';
import {
  cards,
  createTestServices,
  renderApp,
  renderAppWith,
  TEST_CFG,
} from '../../test/renderApp';
import { expectPlaceholder, placeholderIn } from '../../test/photo';
import { seeEverything } from '../../test/seeAll';

const main = () => screen.getByRole('main');
/** Карточка «Аркейна», как её слышит программа чтения с экрана. */
const ARCANE = 'Аркейн 2021–2024, 18 серий Приключения рейтинг 9.0 № 3 в топе';
const tab = (name: string | RegExp) => screen.getByRole('link', { name });

const startsWith = (name: string) =>
  new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(,| |$)`);

function expectCards(names: string[]) {
  const list = cards();
  expect(list).toHaveLength(names.length);
  // Название и год; дальше может идти то, что добавляет память (жанры, оценка, место).
  names.forEach((name, i) =>
    expect(list[i]).toHaveAccessibleName(startsWith(name)),
  );
}

it('the order is in the address: the best first, then back to the last changed first', async () => {
  const { user, router } = await renderApp({ view: { st: 'liked' } });
  await user.click(screen.getByRole('button', { name: 'Недавние' }));
  await user.click(tab('Лучшие'));
  expectCards(['Аркейн 2021–2024', 'Бойцовский клуб 1999', 'Матрица 1999']);
  expect(router.state.location.search).toEqual({ st: 'liked', by: 'score' });
  // Выбор сделан: меню нет, фокус вернулся на его кнопку.
  expect(screen.queryByRole('group', { name: 'Порядок' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Лучшие' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Лучшие' }));
  await user.click(tab('Недавние'));
  expectCards(['Матрица 1999', 'Бойцовский клуб 1999', 'Аркейн 2021–2024']);
  expect(router.state.location.search).toEqual({ st: 'liked' });
});

// Пространственная навигация браузера берёт ближайшее в сторону стрелки, а карточка под
// открытым меню ближе следующего пункта меню: ↓ уводила из меню.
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

it('a title without year and updated renders and goes last; without a poster it shows a placeholder of its kind', async () => {
  await renderApp();
  const list = cards();
  const castle = list.at(-1)!;
  expect(castle).toHaveAccessibleName('Ходячий замок');
  // Название стоит под карточкой один раз, на месте постера его нет.
  expect(within(castle).getAllByText('Ходячий замок')).toHaveLength(1);
  expect(castle.querySelectorAll('img')).toHaveLength(1);
  expect(placeholderIn(castle)).toBe('cartoon');
});

// CDN TMDB отвечает с Access-Control-Allow-Origin только на запрос с Origin и не пишет Vary:
// Origin, на год: постер, который старый сайт загрузил без CORS (w342, w185), с CORS из кэша
// браузера падает. Экран без плотных пикселей, телевизор, просит именно эти размеры.
it('a poster that fails with CORS loads again without it, then gives way to a placeholder', async () => {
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
  expectPlaceholder(box, 'film');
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
  // Поле держит текст до возврата в поиск; список — не поиск.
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
