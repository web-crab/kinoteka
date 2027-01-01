import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { tagNew } from '../../shared/domain/catalog';
import type { Item } from '../../shared/domain/types';
import { renderApp, TEST_CFG } from '../../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
/** Выдача этой буквы нарисована: она отстаёт от поля. */
const drawn = () =>
  waitFor(() =>
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-busy', 'false'),
  );
const region = (name: string) => screen.getByRole('region', { name });
/** Уголок карточки, который кладёт запись в «Напотом». */
const later = (title: string) => `Напотом: ${title}`;
const itemOf = (
  services: Awaited<ReturnType<typeof renderApp>>['services'],
  id: string,
) => services.catalog.get().catalog.items.find((i) => i.id === id);

it('«Напотом» on a card: saves the title and opens nothing; pressed again, takes it away', async () => {
  const { user, router, services } = await renderApp();
  await user.type(searchbox(), 'матрица');
  await drawn();
  const button = await screen.findByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  expect(button).toHaveAttribute('aria-pressed', 'false');
  // Запись другого списка показывает свой список: кнопки сменить его нет.
  expect(
    within(region('В коллекции')).queryByRole('button', {
      name: later('Матрица'),
    }),
  ).toBeNull();

  await user.click(button);
  expect(itemOf(services, 'movie:604')).toMatchObject({
    status: 'later',
    title: 'Матрица: Перезагрузка',
  });
  expect(router.state.location.pathname).toBe('/search');
  // Карточка осталась на месте, уголок нажат.
  const pressed = within(region('В каталоге')).getByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  expect(pressed).toHaveAttribute('aria-pressed', 'true');

  const was = itemOf(services, 'movie:604');
  await user.click(pressed);
  expect(itemOf(services, 'movie:604')).toBeUndefined();
  expect(pressed).toHaveAttribute('aria-pressed', 'false');

  // Нажали снова: запись вернулась с прежней датой, а не сохранилась заново. Карточка на месте,
  // и отменять в тосте нечего.
  expect(screen.queryByRole('button', { name: 'Отменить' })).toBeNull();
  await user.click(pressed);
  expect(itemOf(services, 'movie:604')).toEqual(was);
});

it('a card that leaves the page with its button can be taken back from the notice', async () => {
  const { user, services } = await renderApp();
  await user.type(searchbox(), 'интерстеллар');
  await drawn();
  const own = () => screen.queryByRole('region', { name: 'В коллекции' });
  const was = itemOf(services, 'movie:157336');
  await user.click(
    within(own()!).getByRole('button', { name: later('Интерстеллар') }),
  );
  expect(own()).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Отменить' }));
  // Как была, с прежней датой: новой записью она встала бы первой.
  expect(itemOf(services, 'movie:157336')).toEqual(was);
  expect(own()).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'Отменить' })).toBeNull();
});

it('a card that moves from under the cursor can be taken back from the notice too', async () => {
  const { user, services } = await renderApp();
  await user.type(searchbox(), 'матрица');
  await drawn();
  const button = await screen.findByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  await user.click(button);
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));
  // Раскладки в jsdom нет: будто с записью ушла «В коллекции» над карточкой, и кнопка выше.
  button.getBoundingClientRect = () =>
    new DOMRect(0, itemOf(services, 'movie:604') ? 500 : 100);
  await user.click(button);
  expect(button).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Отменить' }));
  expect(itemOf(services, 'movie:604')?.status).toBe('later');
});

/** Тест с топом рисует 250 карточек: ему можно ждать дольше обычных 20 с. */
const TOP = 30_000;

it(
  "«Напотом» on a top's card: the record takes TMDB's type, not its top's; without TMDB's answer, the card's; a tagged one keeps its own",
  async () => {
    const { user, backend, services } = await renderApp({
      path: '/top?kind=film',
    });
    // Здесь TMDB считает «Форрест Гамп» мультфильмом, а жанры IMDb — фильмом.
    const tmdb = backend.tmdb(TEST_CFG)!;
    const real = tmdb.details.bind(tmdb);
    const details = vi.spyOn(tmdb, 'details');
    details.mockImplementation(async (media, id) => {
      const answer = await real(media, id);
      return {
        ...answer,
        genres: [...(answer.genres ?? []), { id: 16, name: 'мультфильм' }],
      };
    });
    const top = await screen.findByRole('main');
    await user.click(
      await within(top).findByRole('button', { name: later('Форрест Гамп') }),
    );
    await waitFor(() =>
      expect(itemOf(services, 'movie:13')).toMatchObject({
        status: 'later',
        kind: 'cartoon',
      }),
    );
    // Убрали и вернули: запись прежняя, и TMDB о ней не спрашивают.
    const was = itemOf(services, 'movie:13');
    const corner = within(top).getByRole('button', {
      name: later('Форрест Гамп'),
    });
    await user.click(corner);
    expect(itemOf(services, 'movie:13')).toBeUndefined();
    services.queryClient.removeQueries({ queryKey: ['tmdb', 'title'] });
    details.mockClear();
    await user.click(corner);
    await waitFor(() => expect(itemOf(services, 'movie:13')).toEqual(was));
    expect(details).not.toHaveBeenCalled();
    // О «Фильме № 1» TMDB не знает: он всё равно сохраняется, с типом своего топа.
    await user.click(
      within(top).getByRole('button', { name: later('Фильм № 1') }),
    );
    await waitFor(() =>
      expect(itemOf(services, 'movie:9000001')).toMatchObject({
        status: 'later',
        kind: 'film',
      }),
    );
    // «Фильм № 2» уже лежит в каталоге с тегом: тип у него свой.
    act(() =>
      services.catalog.change(
        tagNew(
          {
            id: 'movie:9000002',
            tmdb: 9000002,
            media: 'movie',
            kind: 'cartoon',
            title: 'Фильм № 2',
          } as Item,
          'x',
          'T',
        ),
        '',
      ),
    );
    await user.click(
      within(top).getByRole('button', { name: later('Фильм № 2') }),
    );
    await waitFor(() =>
      expect(itemOf(services, 'movie:9000002')?.status).toBe('later'),
    );
    expect(itemOf(services, 'movie:9000002')?.kind).toBe('cartoon');
  },
  TOP,
);

it(
  "«Напотом» on a top's card is in the catalog at once: TMDB's type comes after, also when it was taken off meanwhile",
  async () => {
    const { user, backend, services } = await renderApp({
      path: '/top?kind=film',
    });
    const tmdb = backend.tmdb(TEST_CFG)!;
    const film = await tmdb.details('movie', 13);
    const answer = Promise.withResolvers<typeof film>();
    vi.spyOn(tmdb, 'details').mockReturnValue(answer.promise);
    const corner = await screen.findByRole('button', {
      name: later('Форрест Гамп'),
    });
    await user.click(corner);
    expect(itemOf(services, 'movie:13')).toMatchObject({
      status: 'later',
      kind: 'film',
    });
    await user.click(corner);
    expect(itemOf(services, 'movie:13')).toBeUndefined();
    await act(async () =>
      answer.resolve({ ...film, genres: [{ id: 16, name: 'мультфильм' }] }),
    );
    await user.click(corner);
    expect(itemOf(services, 'movie:13')?.kind).toBe('cartoon');
  },
  TOP,
);
