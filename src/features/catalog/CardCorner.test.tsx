import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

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
  const button = await within(region('В каталоге')).findByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  expect(button).toHaveAttribute('aria-pressed', 'false');
  // A title of another list shows its list: no button to change it.
  expect(
    within(region('В кинотеке')).queryByRole('button', {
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
  const pressed = within(region('В каталоге')).getByRole('button', {
    name: later('Матрица: Перезагрузка'),
  });
  expect(pressed).toHaveAttribute('aria-pressed', 'true');

  await user.click(pressed);
  expect(itemOf(services, 'movie:604')).toBeUndefined();
  expect(pressed).toHaveAttribute('aria-pressed', 'false');
});
