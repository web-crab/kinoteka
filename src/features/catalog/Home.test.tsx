import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import { renderApp } from '../../test/renderApp';

const hint = () => screen.queryByText(/В «Напотом» пусто/);

it('says «Напотом» is empty when it is, though the top has its shelf', async () => {
  const catalog = fix(structuredClone(fixture));
  catalog.items = catalog.items.filter((i) => i.status !== 'later');
  await renderApp({ path: '/', catalog });
  expect(
    await screen.findByRole('region', { name: 'Наверстать' }),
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
    await screen.findByRole('region', { name: 'Наверстать' }),
  ).toBeVisible();
  expect(hint()).toBeNull();
});

it('two quick presses of the arrow turn the carousel twice, though the row is still on its way', async () => {
  const { user } = await renderApp({ path: '/' });
  const next = await screen.findByRole('button', { name: 'Следующий' });
  const row = screen
    .getByRole('region', { name: 'Что посмотреть' })
    .querySelector('div')!;
  vi.spyOn(row, 'scrollWidth', 'get').mockReturnValue(400 * 5);
  const lefts: unknown[] = [];
  row.scrollTo = (to?: ScrollToOptions | number) => {
    lefts.push((to as ScrollToOptions).left);
    // Первый кадр движения: ряд ещё почти на прежней записи.
    row.scrollLeft += 2;
    fireEvent.scroll(row);
  };
  await user.click(next);
  await user.click(next);
  expect(lefts).toEqual([400, 800]);
});

it('a swipe to a slide turns it on, though the width of the screen is not whole', async () => {
  await renderApp({ path: '/' });
  await screen.findByRole('button', { name: 'Следующий' });
  const row = screen
    .getByRole('region', { name: 'Что посмотреть' })
    .querySelector('div')!;
  // Слайд шириной 379,43: браузер отдаёт её целым числом, а место ряда — нет.
  vi.spyOn(row, 'clientWidth', 'get').mockReturnValue(379);
  vi.spyOn(row, 'scrollWidth', 'get').mockReturnValue(1897);
  row.scrollLeft = 759;
  fireEvent.scroll(row);
  expect([...row.children].map((s) => s.hasAttribute('inert'))).toEqual([
    true,
    true,
    false,
    true,
    true,
  ]);
});
