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
  find.mockRejectedValueOnce(new KinopoiskError(0, 'Нет связи с Кинопоиском'));
  await user.click(await openButton());
  const dialog = await panel();
  await within(dialog).findByText('Нет связи с Кинопоиском');
  expect(find).toHaveBeenCalledTimes(1);
  await user.click(within(dialog).getByRole('button', { name: 'Повторить' }));
  await within(dialog).findAllByRole('article');
  expect(find).toHaveBeenCalledTimes(2);
});

it('«Ещё» pressed again while the page is on its way asks nothing more', async () => {
  const { user, reviews } = await open();
  await user.click(await openButton());
  const dialog = await panel();
  await within(dialog).findAllByRole('article');
  let come = () => {};
  const answer = await reviews.mock.results[0]!.value;
  reviews.mockImplementationOnce(
    () => new Promise((resolve) => (come = () => resolve(answer))),
  );
  const more = within(dialog).getByRole('button', { name: 'Ещё' });
  await user.click(more);
  await user.click(more);
  await user.click(more);
  expect(reviews).toHaveBeenCalledTimes(2);
  await act(async () => come());
});

it('«Ещё» gives way to what it brought: the focus goes on from the first new review', async () => {
  const { user } = await open();
  await user.click(await openButton());
  const dialog = await panel();
  const articles = () => within(dialog).findAllByRole('article');
  let shown = (await articles()).length;
  // До последней страницы: там кнопки больше нет.
  while (within(dialog).queryByRole('button', { name: 'Ещё' })) {
    await user.click(within(dialog).getByRole('button', { name: 'Ещё' }));
    await waitFor(async () => expect((await articles())[shown]).toHaveFocus());
    shown = (await articles()).length;
  }
  expect(shown).toBe(12);
});

it.each([
  [401, /не принял ключ/],
  [402, /на сегодня кончились/],
])(
  '%i: asking again would not help, so it is not offered',
  async (status, text) => {
    const { user, find } = await open();
    find.mockRejectedValueOnce(
      new KinopoiskError(
        status,
        status === 401
          ? 'Кинопоиск не принял ключ'
          : 'Запросы к Кинопоиску на сегодня кончились',
      ),
    );
    await user.click(await openButton());
    const alert = await within(await panel()).findByRole('alert');
    expect(alert).toHaveTextContent(text);
    expect(within(alert).queryAllByRole('link')).toHaveLength(
      status === 401 ? 1 : 0,
    );
    expect(screen.queryByRole('button', { name: 'Повторить' })).toBeNull();
  },
);

it('a new key gives another try where the old one was refused', async () => {
  const { user, find } = await open();
  find.mockRejectedValueOnce(
    new KinopoiskError(401, 'Кинопоиск не принял ключ'),
  );
  await user.click(await openButton());
  await user.click(
    await within(await panel()).findByRole('link', {
      name: 'Открыть настройки',
    }),
  );
  await user.type(await screen.findByLabelText(/Ключ Кинопоиска/), '-new');
  // «Сохранить» само возвращает назад, в панель.
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await user.click(
    await within(await panel()).findByRole('button', {
      name: 'Показать рецензии',
    }),
  );
  expect(
    (await within(await panel()).findAllByRole('article')).length,
  ).toBeGreaterThan(0);
});

it('without a key there is no button', async () => {
  await renderApp({ path: '/movie/603' });
  // Кадры приходят тем же ответом, что и номер IMDb: дальше кнопке ждать нечего.
  await screen.findByRole('button', { name: 'Трейлер' });
  expect(screen.queryByRole('button', { name: 'Рецензии' })).toBeNull();
});

it('the address alone asks nothing: only a press does', async () => {
  const { user, find, reviews } = await open('/movie/603/reviews');
  const dialog = await panel();
  // Название фильма приходит с номером IMDb: дальше запросу мешать нечему.
  await within(dialog).findByText('Матрица');
  act(() => {
    window.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('online'));
  });
  await act(() => new Promise((done) => setTimeout(done, 50)));
  expect(find).not.toHaveBeenCalled();

  await user.click(
    within(dialog).getByRole('button', { name: 'Показать рецензии' }),
  );
  await within(dialog).findAllByRole('article');
  expect(find).toHaveBeenCalledTimes(1);
  expect(reviews).toHaveBeenCalledTimes(1);
});

it('what has come stays after a failed «Ещё»: opening again asks nothing', async () => {
  const { user, router, find, reviews } = await open();
  await user.click(await openButton());
  await within(await panel()).findAllByRole('article');
  reviews.mockRejectedValueOnce(
    new KinopoiskError(402, 'Запросы к Кинопоиску на сегодня кончились'),
  );
  await user.click(screen.getByRole('button', { name: 'Ещё' }));
  await within(await panel()).findByRole('alert');
  act(() => router.history.back());
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  await user.click(await openButton());
  await within(await panel()).findAllByRole('article');
  await act(() => new Promise((done) => setTimeout(done, 50)));
  expect(find).toHaveBeenCalledTimes(1);
  expect(reviews).toHaveBeenCalledTimes(2);
});
