import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { addTag, removeItem } from '../../shared/domain/catalog';
import { renderApp, TEST_CFG } from '../../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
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
  const button = await within(region('Все результаты')).findByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  expect(button).toHaveAttribute('aria-pressed', 'false');
  // Запись другого списка показывает свой список: кнопки сменить его нет.
  expect(
    within(region('Добавлено')).queryByRole('button', {
      name: later('Матрица'),
    }),
  ).toBeNull();

  await user.click(button);
  expect(itemOf(services, 'movie:604')).toMatchObject({
    status: 'later',
    title: 'Матрица: Перезагрузка',
  });
  expect(router.state.location.pathname).toBe('/');
  expect(screen.queryByRole('dialog')).toBeNull();
  // Карточка осталась на месте, уголок нажат.
  const pressed = within(region('Все результаты')).getByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  expect(pressed).toHaveAttribute('aria-pressed', 'true');

  await user.click(pressed);
  expect(itemOf(services, 'movie:604')).toBeUndefined();
  expect(pressed).toHaveAttribute('aria-pressed', 'false');
});

it('уголок записи с тегами сперва спрашивает: «Оставить», Esc и щелчок мимо её не трогают', async () => {
  const { user, services } = await renderApp();
  const title = 'Матрица: Перезагрузка';
  await user.type(searchbox(), 'матрица');
  // «Все результаты»: карточка из ответа TMDB, о тегах знает только каталог.
  const corner = await within(region('Все результаты')).findByRole('button', {
    name: later(title),
  });
  const question = () => screen.queryByRole('group', { name: /Убрать/ });
  const saved = () => itemOf(services, 'movie:604');

  await user.click(corner);
  act(() => services.catalog.change(addTag('movie:604', 'с друзьями'), 'тег'));

  await user.click(corner);
  expect(question()).toHaveTextContent('С друзьями');
  // Тег, пришедший с другого устройства под открытым вопросом, тоже виден.
  act(() => services.catalog.change(addTag('movie:604', 'однажды'), 'тег'));
  expect(question()).toHaveTextContent('Однажды');
  await user.click(screen.getByRole('button', { name: 'Оставить' }));
  expect(question()).toBeNull();

  await user.click(corner);
  await user.keyboard('{Escape}');
  expect(question()).toBeNull();
  expect(corner).toHaveFocus();

  await user.click(corner);
  await user.click(searchbox());
  expect(question()).toBeNull();
  expect(saved()).toMatchObject({
    status: 'later',
    tags: ['с друзьями', 'однажды'],
  });

  await user.click(corner);
  await user.click(screen.getByRole('button', { name: 'Убрать' }));
  expect(question()).toBeNull();
  expect(saved()).toBeUndefined();
});

it('запись убрали на другом устройстве под открытым вопросом: сохранённая снова, она не спрашивает', async () => {
  const { user, services } = await renderApp();
  await user.type(searchbox(), 'матрица');
  const corner = await within(region('Все результаты')).findByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  const question = () => screen.queryByRole('group', { name: /Убрать/ });

  await user.click(corner);
  act(() => services.catalog.change(addTag('movie:604', 'с друзьями'), 'тег'));
  await user.click(corner);
  expect(question()).not.toBeNull();

  act(() => services.catalog.change(removeItem('movie:604'), 'убрать'));
  expect(question()).toBeNull();
  await user.click(corner);
  await waitFor(() =>
    expect(itemOf(services, 'movie:604')).toMatchObject({ status: 'later' }),
  );
  expect(question()).toBeNull();
});

/** Тест с топом рисует 250 карточек: ему можно ждать дольше обычных 20 с. */
const TOP = 30_000;

it(
  "«Напотом» on a top's card: the record takes TMDB's type, not its top's; without TMDB's answer, the card's",
  async () => {
    const { user, backend, services } = await renderApp({ path: '/?top=film' });
    // Здесь TMDB считает «Форрест Гамп» мультфильмом, а жанры IMDb — фильмом.
    const tmdb = backend.tmdb(TEST_CFG)!;
    const real = tmdb.details.bind(tmdb);
    vi.spyOn(tmdb, 'details').mockImplementation(async (media, id) => {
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
  },
  TOP,
);
