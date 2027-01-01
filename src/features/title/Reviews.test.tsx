import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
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
  find.mockRejectedValueOnce(new Error('нет связи'));
  await user.click(await openButton());
  const dialog = await panel();
  await within(dialog).findByRole('alert');
  expect(find).toHaveBeenCalledTimes(1);
  // Снова не вышло: пульт остаётся на «Ещё раз», а не начинает сверху.
  // Ответ не сразу: пока его ждут, кнопка на месте и занята.
  find.mockImplementationOnce(
    () =>
      new Promise((_, fail) => setTimeout(() => fail(new Error('лимит')), 30)),
  );
  const again = () => within(dialog).findByRole('button', { name: 'Ещё раз' });
  await user.click(await again());
  expect(await again()).toHaveAttribute('aria-busy', 'true');
  await waitFor(async () =>
    expect(await again()).toHaveAttribute('aria-busy', 'false'),
  );
  expect(await again()).toHaveFocus();
  expect(find).toHaveBeenCalledTimes(2);
  await user.click(await again());
  await within(dialog).findAllByRole('article');
  expect(find).toHaveBeenCalledTimes(3);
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

it('without a key there is no button', async () => {
  await renderApp({ path: '/movie/603' });
  // Описание приходит тем же ответом, что и номер IMDb: дальше кнопке ждать нечего.
  await screen.findByRole('region', { name: 'О чём' });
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
  reviews.mockRejectedValueOnce(new Error('лимит'));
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

it('a click past the panel closes it, the end of a selection or of a double click does not', async () => {
  const { user, router } = await open();
  await user.click(await openButton());
  const dialog = await panel();
  const past = dialog.firstElementChild!;
  // Текст выделяли и отпустили мышь за краем: браузер шлёт щелчок общему предку, самому листу.
  fireEvent.click(dialog);
  // Второй щелчок двойного по «Рецензии».
  fireEvent.click(past, { detail: 2 });
  expect(router.state.location.pathname).toBe('/movie/603/reviews');
  fireEvent.click(past, { detail: 1 });
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/603'),
  );
});
