import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { AppRouter } from '../../app/router';
import fixture from '../../backend/fixtures/catalog.json';
import { allTags, fix } from '../../shared/domain/catalog';
import { renderApp } from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

const NEW = 'Новый тег';
const FIELD = 'Название тега';
const ADD = 'Добавить';

const win = () => screen.getByRole('dialog');
const tagsOf = (services: Awaited<ReturnType<typeof renderApp>>['services']) =>
  services.catalog.get().catalog.items.find((i) => i.id === 'movie:603')
    ?.tags ?? [];
const menu = () => screen.queryByRole('group', { name: 'Теги фильма' });
const plus = () => within(win()).getByRole('button', { name: 'Тег' });
/** A tag of the title: its chip under the lists, a link; the menu's of the same name is a button. */
const filmChip = (name: string) => within(win()).queryByRole('link', { name });
const pressed = (el: HTMLElement) => el.getAttribute('aria-pressed');

/** The header with the tags comes with TMDB's answer. */
const loaded = () => within(win()).findByRole('button', { name: 'Тег' });

async function openMenu(user: Awaited<ReturnType<typeof renderApp>>['user']) {
  await user.click(await loaded());
  return within(menu()!);
}

/** The address without the base and the step of history. */
const at = (router: AppRouter) => ({
  path: router.state.location.pathname,
  step: router.state.location.state.__TSR_index,
});

/** Матрица with two tags, the second not the first of the catalog. */
function twoTags() {
  const catalog = fix(structuredClone(fixture));
  const matrix = catalog.items.find((i) => i.id === 'movie:603')!;
  matrix.tags = ['пересмотреть', 'однажды'];
  return catalog;
}

it("chips show only this title's tags", async () => {
  await renderApp({ path: '/movie/603' });
  await loaded();
  expect(filmChip('пересмотреть')).toBeVisible();
  expect(filmChip('с друзьями')).toBeNull();
  expect(menu()).toBeNull();
});

it('«+ Тег» opens every tag of the catalog, pressed as on the title; the focus on the first, no field', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  expect(pressed(m.getByRole('button', { name: 'пересмотреть' }))).toBe('true');
  expect(pressed(m.getByRole('button', { name: 'с друзьями' }))).toBe('false');
  expect(pressed(m.getByRole('button', { name: 'однажды' }))).toBe('false');
  expect(m.getByRole('button', { name: 'пересмотреть' })).toHaveFocus();
  // The TV's keyboard comes up for a field with the focus: there is none to take it.
  expect(within(win()).queryByRole('textbox')).toBeNull();
  await waitFor(() =>
    expect(at(router)).toEqual({ path: '/movie/603', step: 0 }),
  );
});

it("a title's chip leads to every title with the tag, of all lists and types: a step of the catalog", async () => {
  const { user, router } = await renderApp({
    path: '/movie/603?st=liked&kind=film&by=year',
    catalog: twoTags(),
  });
  await loaded();
  await user.click(filmChip('однажды')!);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(at(router)).toEqual({ path: '/', step: 1 });
  expect(router.state.location.search).toEqual({ st: 'all', tag: ['однажды'] });
  // «Назад» brings the window back, over the list it was opened from.
  act(() => router.history.back());
  await waitFor(() => expect(at(router).path).toBe('/movie/603'));
  expect(router.state.location.search).toMatchObject({ st: 'liked' });
});

it('a chip toggles at once and the menu stays', async () => {
  const { user, services, backend } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.click(m.getByRole('button', { name: 'с друзьями' }));
  expect(tagsOf(services)).toContain('с друзьями');
  expect(filmChip('с друзьями')).toBeVisible();
  expect(menu()).not.toBeNull();
  expect(pressed(m.getByRole('button', { name: 'с друзьями' }))).toBe('true');
  await waitFor(() =>
    expect(backend.remote.log()).toContain('+#с друзьями: Матрица'),
  );
  await user.click(m.getByRole('button', { name: 'пересмотреть' }));
  expect(tagsOf(services)).not.toContain('пересмотреть');
  expect(filmChip('пересмотреть')).toBeNull();
});

it('«Новый тег» shows the field; Enter creates the tag and puts it on the title', async () => {
  const { user, services, backend } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.click(m.getByRole('button', { name: NEW }));
  const field = m.getByRole('textbox', { name: FIELD });
  expect(field).toHaveFocus();
  expect(m.getByRole('button', { name: ADD })).toBeDisabled();
  await user.type(field, '  нов  {Enter}');
  expect(tagsOf(services)).toContain('нов');
  expect(m.queryByRole('textbox')).toBeNull();
  expect(pressed(m.getByRole('button', { name: 'нов' }))).toBe('true');
  expect(m.getByRole('button', { name: 'нов' })).toHaveFocus();
  await waitFor(() => expect(backend.remote.log()).toContain('+#нов: Матрица'));
});

it('a name that exists, in any case, puts that tag on and makes no new one', async () => {
  const { user, services } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.click(m.getByRole('button', { name: NEW }));
  await user.type(m.getByRole('textbox', { name: FIELD }), 'Однажды');
  await user.click(m.getByRole('button', { name: ADD }));
  expect(tagsOf(services)).toContain('однажды');
  // One on the title already stays on.
  await user.click(m.getByRole('button', { name: NEW }));
  await user.type(m.getByRole('textbox', { name: FIELD }), 'пересмотреть');
  await user.click(m.getByRole('button', { name: ADD }));
  expect(tagsOf(services)).toContain('пересмотреть');
  expect(allTags(services.catalog.get().catalog)).toEqual([
    'пересмотреть',
    'с друзьями',
    'однажды',
  ]);
});

it('Esc in the field takes away only the field; the next Esc closes the menu', async () => {
  const { user, services, router } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.click(m.getByRole('button', { name: NEW }));
  await user.type(m.getByRole('textbox', { name: FIELD }), 'черн');
  await user.keyboard('{Escape}');
  expect(m.queryByRole('textbox')).toBeNull();
  expect(menu()).not.toBeNull();
  expect(m.getByRole('button', { name: NEW })).toHaveFocus();
  expect(allTags(services.catalog.get().catalog)).not.toContain('черн');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(menu()).toBeNull());
  expect(win()).toBeInTheDocument();
  expect(at(router)).toEqual({ path: '/movie/603', step: 0 });
  expect(plus()).toHaveFocus();
});

it('each opening starts without the field', async () => {
  const { user } = await renderApp({ path: '/movie/603' });
  let m = await openMenu(user);
  await user.click(m.getByRole('button', { name: NEW }));
  await user.type(m.getByRole('textbox', { name: FIELD }), 'черн');
  await user.click(within(win()).getByRole('heading', { name: 'Матрица' }));
  await waitFor(() => expect(menu()).toBeNull());
  m = await openMenu(user);
  expect(m.queryByRole('textbox')).toBeNull();
  expect(m.getByRole('button', { name: NEW })).toBeVisible();
});

it('Esc with focus outside the menu still closes only the menu', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  act(() => (document.activeElement as HTMLElement).blur());
  expect(document.activeElement).toBe(document.body);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(menu()).toBeNull());
  expect(win()).toBeInTheDocument();
  expect(at(router)).toEqual({ path: '/movie/603', step: 0 });
  await waitFor(() => expect(plus()).toHaveFocus());
});

it('Esc closes only the menu and focus returns to «+ Тег»', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(menu()).toBeNull());
  expect(win()).toBeInTheDocument();
  expect(at(router)).toEqual({ path: '/movie/603', step: 0 });
  expect(plus()).toHaveFocus();
});

it('the menu is no step of history: «Назад» leaves the window', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await openMenu(user);
  expect(at(router)).toEqual({ path: '/movie/603', step: 1 });
  act(() => router.history.back());
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(at(router)).toEqual({ path: '/', step: 0 });
});

it('«Изменить теги…» opens the tags sheet over the title; «Назад» returns to it', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  const m = await openMenu(user);
  await user.click(m.getByRole('button', { name: 'Изменить теги…' }));
  // The sheet is a step of its own, over the window.
  await waitFor(() =>
    expect(at(router)).toEqual({
      path: '/movie/603/tags',
      step: 2,
    }),
  );
  expect(await screen.findByRole('heading', { name: 'Теги' })).toBeVisible();
  expect(screen.getByRole('dialog', { name: 'Матрица' })).toBeInTheDocument();
  act(() => router.history.back());
  expect(await screen.findByRole('dialog', { name: 'Матрица' })).toBeVisible();
  expect(at(router)).toEqual({ path: '/movie/603', step: 1 });
  expect(menu()).toBeNull();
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
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await openMenu(user);
  await user.click(screen.getByRole('link', { name: /^Напотом \d+$/ }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  // A step of the catalog over the window's.
  await waitFor(() => expect(at(router)).toEqual({ path: '/', step: 2 }));
});

it('a click elsewhere in the window closes the menu', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  await user.click(within(win()).getByRole('heading', { name: 'Матрица' }));
  await waitFor(() => expect(menu()).toBeNull());
  expect(at(router)).toEqual({ path: '/movie/603', step: 0 });
});
