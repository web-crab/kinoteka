import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import { renderApp } from '../../test/renderApp';

const hint = () => screen.queryByText(/В «Напотом» пусто/);

it('says «Напотом» is empty when it is, though the top has its shelf', async () => {
  const catalog = fix(structuredClone(fixture));
  catalog.items = catalog.items.filter((i) => i.status !== 'later');
  await renderApp({ path: '/', catalog });
  expect(
    await screen.findByRole('region', { name: 'Из топ-250' }),
  ).toBeVisible();
  expect(hint()).toBeVisible();
  // Положили с полки: слов больше нет, а место их стоит, и страница под пальцем не сдвигается.
  await userEvent.click(screen.getAllByRole('button', { name: /Напотом/ })[0]!);
  expect(hint()).toBeInTheDocument();
  expect(hint()).not.toBeVisible();
});

it('does not say so while «Напотом» holds a title, even too few for a shelf', async () => {
  const catalog = fix(structuredClone(fixture));
  const [one] = catalog.items.filter((i) => i.status === 'later');
  catalog.items = [one!];
  await renderApp({ path: '/', catalog });
  expect(
    await screen.findByRole('region', { name: 'Из топ-250' }),
  ).toBeVisible();
  expect(hint()).toBeNull();
});
