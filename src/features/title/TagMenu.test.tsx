import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import type { SheetState } from '../../app/nav';
import { renderApp } from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

const win = () => screen.getByRole('dialog');
const tagsOf = (services: Awaited<ReturnType<typeof renderApp>>['services']) =>
  services.catalog.get().catalog.items.find((i) => i.id === 'movie:603')
    ?.tags ?? [];
const menu = () => screen.queryByRole('group', { name: 'Теги фильма' });
const plus = () => within(win()).getByRole('button', { name: 'Тег' });

/** The header with the tags comes with TMDB's answer. */
const loaded = () => within(win()).findByRole('button', { name: 'Тег' });

async function openMenu(user: Awaited<ReturnType<typeof renderApp>>['user']) {
  await user.click(await loaded());
  return within(menu()!);
}

const goBack = async () => {
  const back = new Promise((r) =>
    addEventListener('popstate', r, { once: true }),
  );
  act(() => history.back());
  await act(() => back);
};

it("chips show only this title's tags", async () => {
  await renderApp({ path: '/movie/603' });
  await loaded();
  expect(
    within(win()).getByRole('button', { name: 'пересмотреть' }),
  ).toBeVisible();
  expect(
    within(win()).queryByRole('button', { name: 'с друзьями' }),
  ).toBeNull();
  expect(menu()).toBeNull();
});

it('«+ Тег» opens a menu with all tags checked as on the title', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  expect(m.getByRole('checkbox', { name: 'пересмотреть' })).toBeChecked();
  expect(m.getByRole('checkbox', { name: 'с друзьями' })).not.toBeChecked();
  expect(m.getByRole('checkbox', { name: 'однажды' })).not.toBeChecked();
  expect(m.getByRole('textbox', { name: 'Найти или создать' })).toHaveFocus();
  expect(history.state).toMatchObject({ depth: 1, menu: true });
});

it('a checkbox toggles at once and the menu stays', async () => {
  const { user, services, backend } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.click(m.getByRole('checkbox', { name: 'с друзьями' }));
  expect(tagsOf(services)).toContain('с друзьями');
  expect(
    within(win()).getByRole('button', { name: 'с друзьями' }),
  ).toBeVisible();
  expect(menu()).not.toBeNull();
  expect(m.getByRole('checkbox', { name: 'с друзьями' })).toBeChecked();
  await waitFor(() =>
    expect(backend.remote.log()).toContain('+#с друзьями: Матрица'),
  );
});

it('typing filters and Enter creates a new tag', async () => {
  const { user, services } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  const field = m.getByRole('textbox', { name: 'Найти или создать' });
  await user.type(field, 'с др');
  expect(m.getAllByRole('checkbox')).toHaveLength(1);
  await user.clear(field);
  await user.type(field, 'нов');
  expect(m.queryAllByRole('checkbox')).toHaveLength(0);
  expect(m.getByRole('button', { name: 'Создать «нов»' })).toBeVisible();
  await user.keyboard('{Enter}');
  expect(tagsOf(services)).toContain('нов');
  expect(field).toHaveValue('');
  expect(m.getByRole('checkbox', { name: 'нов' })).toBeChecked();
});

it('Enter on an existing name toggles it', async () => {
  const { user, services } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.type(
    m.getByRole('textbox', { name: 'Найти или создать' }),
    'одна{Enter}',
  );
  expect(tagsOf(services)).toContain('однажды');
  expect(services.catalog.get().catalog.tags).not.toContain('одна');
});

it('Enter prefers the exact name to an earlier partial match', async () => {
  const catalog = fix(structuredClone(fixture));
  catalog.tags = ['аниме-кино', 'кино', ...(catalog.tags ?? [])];
  const { user, services } = await renderApp({ path: '/movie/603', catalog });
  const m = await openMenu(user);
  await user.type(
    m.getByRole('textbox', { name: 'Найти или создать' }),
    'кино{Enter}',
  );
  expect(tagsOf(services)).toContain('кино');
  expect(tagsOf(services)).not.toContain('аниме-кино');
});

it('Esc with focus outside the menu still closes only the menu', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.type(m.getByRole('textbox', { name: 'Найти или создать' }), 'нов');
  // «Создать» goes away once clicked: the focus falls to the page.
  await user.click(m.getByRole('button', { name: 'Создать «нов»' }));
  expect(document.activeElement).toBe(document.body);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(menu()).toBeNull());
  expect(win()).toBeInTheDocument();
  expect(location.pathname).toBe('/kinoteka/movie/603');
  expect(history.state).toEqual({ depth: 1 });
  await waitFor(() => expect(plus()).toHaveFocus());
});

it('Esc closes only the menu and focus returns to «+ Тег»', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(menu()).toBeNull());
  expect(win()).toBeInTheDocument();
  expect(location.pathname).toBe('/kinoteka/movie/603');
  expect(history.state).toEqual({ depth: 1 });
  expect(plus()).toHaveFocus();
});

it('«Назад» closes only the menu', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  await goBack();
  expect(menu()).toBeNull();
  expect(location.pathname).toBe('/kinoteka/movie/603');
  expect(win()).toBeInTheDocument();
});

it('«Изменить теги…» opens the tags sheet and «Назад» returns to the title', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.click(m.getByRole('button', { name: 'Изменить теги…' }));
  expect(location.pathname).toBe('/kinoteka/tags');
  expect(history.state).toEqual({ depth: 2 });
  expect(await screen.findByRole('heading', { name: 'Теги' })).toBeVisible();
  await goBack();
  expect(location.pathname).toBe('/kinoteka/movie/603');
  expect(history.state).toEqual({ depth: 1 });
  expect(menu()).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Матрица' })).toBeInTheDocument();
});

it('a left-column click with the menu open lands on the catalog', async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
  const { user } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  await user.click(screen.getByRole('link', { name: /^Напотом \d+$/ }));
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  // No step of the window or the menu is left.
  const state = history.state as SheetState | null;
  expect(state?.menu).toBeUndefined();
  expect(state?.depth ?? 0).toBe(0);
});

it('a chip opens the same menu', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  await user.click(
    await within(win()).findByRole('button', { name: 'пересмотреть' }),
  );
  expect(
    within(menu()!).getByRole('checkbox', { name: 'пересмотреть' }),
  ).toBeChecked();
});

it('a click elsewhere in the window closes the menu', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  await user.click(within(win()).getByRole('heading', { name: 'Матрица' }));
  await waitFor(() => expect(menu()).toBeNull());
  expect(location.pathname).toBe('/kinoteka/movie/603');
});
