import { screen, within } from '@testing-library/react';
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
  expect(screen.queryByRole('group', { name: 'Теги' })).toBeNull();
});

it('typing from a list opens the search page with the results, type and tags with them', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  expect(screen.getByRole('region', { name: 'Добавлено' })).toBeVisible();
  expect(screen.getByRole('tablist', { name: 'Тип' })).toBeVisible();
});

it('focus alone does not open the search', async () => {
  const { user, router } = await renderApp();
  while (document.activeElement !== searchbox()) await user.tab();
  expect(router.state.location.pathname).toBe('/later');
  expect(heading('Поиск')).toBeNull();
});

it('the trends of the week stand there before a query, and the type narrows them', async () => {
  const { user } = await renderApp({ path: '/search' });
  const trending = await screen.findByRole('region', { name: 'На слуху' });
  expect(within(trending).getByRole('link', { name: /Матрица/ })).toBeVisible();
  await user.click(screen.getByRole('tab', { name: 'Мультсериалы' }));
  expect(within(trending).queryByRole('link', { name: /Матрица/ })).toBeNull();
  expect(within(trending).getByRole('link', { name: /Аркейн/ })).toBeVisible();
});
