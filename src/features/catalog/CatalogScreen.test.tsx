import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createTag } from '../../shared/domain/catalog';
import { GithubError } from '../../shared/github/client';
import { cards, renderApp, TEST_CFG } from '../../test/renderApp';
import { expectPlaceholder, placeholderIn } from '../../test/photo';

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
  const { user, router } = await renderApp({ path: '/liked' });
  await user.click(screen.getByRole('button', { name: 'Порядок: Недавние' }));
  await user.click(tab('Лучшие'));
  expectCards(['Аркейн 2021–2024', 'Бойцовский клуб 1999', 'Матрица 1999']);
  expect(router.state.location.search).toEqual({ by: 'score' });
  // Выбор сделан: меню нет, фокус вернулся на его кнопку.
  expect(screen.queryByRole('group', { name: 'Порядок' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Порядок: Лучшие' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Порядок: Лучшие' }));
  await user.click(tab('Недавние'));
  expectCards(['Матрица 1999', 'Бойцовский клуб 1999', 'Аркейн 2021–2024']);
  expect(router.state.location.search).toEqual({});
});

// Страница под открытым меню не нажимается: щелчок по ней браузер отдаёт документу.
const outside = () => document.documentElement;

it('an open menu keeps Tab; ↓ and ↑ walk it from the first choice, Esc gives the focus back to its button', async () => {
  const { user } = await renderApp({ path: '/liked' });
  const button = screen.getByRole('button', { name: /^Порядок/ });
  await user.click(button);
  const choices = within(
    screen.getByRole('group', { name: 'Порядок' }),
  ).getAllByRole('link');
  await user.keyboard('{ArrowDown}');
  expect(choices[0]).toHaveFocus();
  await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}');
  expect(choices[1]).toHaveFocus();
  choices.at(-1)!.focus();
  // Кнопка меню — не остановка: к ней ведёт Esc.
  await user.tab();
  expect(choices[0]).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('group', { name: 'Порядок' })).toBeNull();
  await waitFor(() => expect(button).toHaveFocus());
});

it('a press past an open menu closes it', async () => {
  const { user } = await renderApp({ path: '/liked' });
  await user.click(screen.getByRole('button', { name: 'Порядок: Недавние' }));
  await user.click(outside());
  expect(screen.queryByRole('group', { name: 'Порядок' })).toBeNull();
});

it('«Назад» with a menu open: the next page can be pressed, the menu is not there on the way forward', async () => {
  const { user, router } = await renderApp({
    path: '/liked',
    beneath: ['/later'],
  });
  await user.click(screen.getByRole('button', { name: 'Порядок: Недавние' }));
  expect(document.body).toHaveStyle({ pointerEvents: 'none' });
  act(() => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/later'));
  await waitFor(() =>
    expect(document.body).not.toHaveStyle({ pointerEvents: 'none' }),
  );
  act(() => router.history.forward());
  await waitFor(() => expect(router.state.location.pathname).toBe('/liked'));
  expect(screen.queryByRole('group', { name: 'Порядок' })).toBeNull();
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
  fireEvent.error(img()!);
  expectPlaceholder(box, 'film');
});

it('clicking a card opens /kinoteka/movie/603 with the item in history.state', async () => {
  const { user, router } = await renderApp();
  await user.click(tab('Топчик 3'));
  await user.click(cards()[0]!);
  await waitFor(() =>
    expect(router.state.location.publicHref).toBe('/kinoteka/movie/603'),
  );
  expect(router.state.location.state).toMatchObject({
    __TSR_index: 2,
    item: { id: 'movie:603', title: 'Матрица' },
  });
});

// Другой дороги в настройки на экране нет: тост, который туда зовёт, ведёт сам.
it('a toast that sends to the settings has a way there', async () => {
  const { user, router, services, backend } = await renderApp();
  vi.spyOn(backend.github(TEST_CFG)!, 'pull').mockRejectedValue(
    new GithubError(401, 'GitHub не принял токен'),
  );
  act(() => services.catalog.change(createTag('новый'), '+#новый'));
  await user.click(await screen.findByRole('link', { name: 'Настройки' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
  expect(services.toasts.get()?.done).toBe(true);
});

it('the search is a place like a list: no list and no tag is current', async () => {
  const { user } = await renderApp({ path: '/liked' });
  const search = screen.getByRole('searchbox', { name: 'Поиск' });
  await user.type(search, 'мат');
  expect(tab('Топчик 3')).not.toHaveAttribute('aria-current');
  expect(tab('Пересмотреть 2')).not.toHaveAttribute('aria-current');
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(search).toHaveValue('');
  expect(search).toHaveFocus();
  await user.type(search, 'мат');
  await user.click(tab('Смотрено 2'));
  // Запрос остаётся в своём шаге истории: вне поиска поле пустое.
  expect(search).toHaveValue('');
  expect(tab('Смотрено 2')).toHaveAttribute('aria-current', 'page');
});
