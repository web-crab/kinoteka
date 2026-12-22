import { screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderApp, TEST_CFG } from '../../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const region = (name: string) => screen.getByRole('region', { name });
/** The corner of a card that saves its title to «Напотом». */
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
  // A title of another list shows its list: no button to change it.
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
  // The card stays where it was, pressed.
  const pressed = within(region('Все результаты')).getByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  expect(pressed).toHaveAttribute('aria-pressed', 'true');

  await user.click(pressed);
  expect(itemOf(services, 'movie:604')).toBeUndefined();
  expect(pressed).toHaveAttribute('aria-pressed', 'false');
});

/** A test that opens a top draws 250 cards: it may wait longer than the usual 20 s. */
const TOP = 30_000;

it(
  "«Напотом» on a top's card: the record takes TMDB's type, not its top's; without TMDB's answer, the card's",
  async () => {
    const { user, backend, services } = await renderApp({ path: '/?top=film' });
    // TMDB counts «Форрест Гамп» among cartoons here; IMDb's genres put it among films.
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
    // TMDB knows nothing of «Фильм № 1»: saved with its top's type all the same.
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
