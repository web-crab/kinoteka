import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import { KinopoiskError } from '../../shared/kinopoisk/client';
import { renderApp } from '../../test/renderApp';

const openButton = () => screen.findByRole('button', { name: 'Рецензии' });
const panel = () => screen.findByRole('dialog', { name: 'Рецензии' });

async function open(path = '/movie/603') {
  const catalog = {
    ...fix(structuredClone(fixture)),
    kinopoisk: 'key',
  };
  const app = await renderApp({ path, catalog });
  const kinopoisk = app.backend.kinopoisk('key')!;
  return {
    ...app,
    find: vi.spyOn(kinopoisk, 'find'),
    reviews: vi.spyOn(kinopoisk, 'reviews'),
  };
}

it('Kinopoisk is asked only when the button is pressed, and once for a title', async () => {
  const { user, router, find, reviews } = await open();
  const button = await openButton();
  await user.hover(button);
  act(() => button.focus());
  expect(find).not.toHaveBeenCalled();

  await user.click(button);
  expect(
    (await within(await panel()).findAllByRole('article')).length,
  ).toBeGreaterThan(0);
  expect(router.state.location.pathname).toBe('/movie/603/reviews');
  act(() => router.history.back());
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(router.state.location.pathname).toBe('/movie/603');

  await user.click(await openButton());
  await within(await panel()).findAllByRole('article');
  expect(find).toHaveBeenCalledTimes(1);
  expect(find).toHaveBeenCalledWith('tt0133093');
  expect(reviews).toHaveBeenCalledTimes(1);
});

it('«Ещё» asks for the next page only, without looking for the title again', async () => {
  const { user, find, reviews } = await open();
  await user.click(await openButton());
  const dialog = await panel();
  const before = (await within(dialog).findAllByRole('article')).length;
  await user.click(within(dialog).getByRole('button', { name: 'Ещё' }));
  await waitFor(() =>
    expect(within(dialog).getAllByRole('article').length).toBeGreaterThan(
      before,
    ),
  );
  expect(find).toHaveBeenCalledTimes(1);
  expect(reviews.mock.calls.map(([, page]) => page)).toEqual([1, 2]);
});

it('an error is asked again only by hand: the day has few requests', async () => {
  const { user, find } = await open();
  find.mockRejectedValueOnce(
    new KinopoiskError(402, 'Запросы к Кинопоиску на сегодня кончились'),
  );
  await user.click(await openButton());
  const dialog = await panel();
  await within(dialog).findByText('Запросы к Кинопоиску на сегодня кончились');
  expect(find).toHaveBeenCalledTimes(1);
  await user.click(within(dialog).getByRole('button', { name: 'Повторить' }));
  await within(dialog).findAllByRole('article');
  expect(find).toHaveBeenCalledTimes(2);
});

it('without a key there is no button', async () => {
  await renderApp({ path: '/movie/603' });
  // Кадры приходят тем же ответом, что и номер IMDb: дальше кнопке ждать нечего.
  await screen.findByRole('button', { name: 'Трейлер' });
  expect(screen.queryByRole('button', { name: 'Рецензии' })).toBeNull();
});
