import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const tab = (name: string) => screen.getByRole('link', { name });
const heading = (name: string) =>
  screen.queryByRole('heading', { level: 2, name });

it('a click on the field opens the search page: «Поиск», no list current', async () => {
  const { user, router } = await renderApp({ path: '/liked' });
  await user.click(searchbox());
  expect(router.state.location.pathname).toBe('/search');
  expect(heading('Поиск')).toBeVisible();
  expect(tab('Топчик 3')).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('tab', { name: 'Всё' })).toBeVisible();
});

it('typing from a list opens the search page with the results and the types', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  expect(
    await screen.findByRole('region', { name: 'В коллекции' }),
  ).toBeVisible();
  expect(screen.getByRole('tablist', { name: 'Тип' })).toBeVisible();
});

it('focus alone does not open the search', async () => {
  const { user, router } = await renderApp();
  while (document.activeElement !== searchbox()) await user.tab();
  expect(router.state.location.pathname).toBe('/later');
  expect(heading('Поиск')).toBeNull();
});

it('the trends are asked for before the page opens: when the pointer reaches the field', async () => {
  const { user, services, router } = await renderApp();
  const asked = () =>
    services.queryClient.getQueryState(['tmdb', 'trending'])?.status;
  expect(asked()).toBeUndefined();
  await user.hover(searchbox());
  await waitFor(() => expect(asked()).toBe('success'));
  expect(router.state.location.pathname).toBe('/later');
});

it('the trends of the week stand there before a query', async () => {
  await renderApp({ path: '/search' });
  const trending = await screen.findByRole('region', { name: 'Сейчас ищут' });
  expect(
    await within(trending).findByRole('link', { name: /Матрица/ }),
  ).toBeVisible();
});
