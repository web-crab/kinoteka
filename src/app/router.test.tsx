import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../test/renderApp';

it('the router shows the catalog at the root of the site', async () => {
  const { router } = await renderApp();
  expect(router.state.location.publicHref).toBe('/kinoteka/');
  expect(
    within(screen.getByRole('main')).getAllByRole('button').length,
  ).toBeGreaterThan(0);
});

it('a direct link with a search opens the catalog too', async () => {
  const { router } = await renderApp({ path: '/?st=later' });
  expect(router.state.location.search).toEqual({ st: 'later' });
  expect(screen.getByRole('main')).toBeInTheDocument();
});
