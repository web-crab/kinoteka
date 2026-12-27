import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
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
/** Тег записи: чип-ссылка под списками; одноимённый в меню — кнопка. */
const filmChip = (name: string) => within(win()).queryByRole('link', { name });
const pressed = (el: HTMLElement) => el.getAttribute('aria-pressed');

/** Шапка с тегами приходит с ответом TMDB. */
const loaded = () => within(win()).findByRole('button', { name: 'Тег' });

async function openMenu(user: Awaited<ReturnType<typeof renderApp>>['user']) {
  await user.click(await loaded());
  return within(menu()!);
}

/** Адрес без базового пути и шаг истории. */
const at = (router: AppRouter) => ({
  path: router.state.location.pathname,
  step: router.state.location.state.__TSR_index,
});

/** «Матрица» с двумя тегами, второй — не первый в каталоге. */
function twoTags() {
  const catalog = fix(structuredClone(fixture));
  const matrix = catalog.items.find((i) => i.id === 'movie:603')!;
  matrix.tags = ['пересмотреть', 'однажды'];
  return catalog;
}

it("a title's chip leads to every title with the tag, of all lists and types: a step of the catalog", async () => {
  const { user, router } = await renderApp({
    path: '/movie/603?st=liked&kind=film&by=year',
    catalog: twoTags(),
  });
  await loaded();
  await user.click(filmChip('Однажды')!);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(at(router)).toEqual({ path: '/', step: 1 });
  expect(router.state.location.search).toEqual({ tag: ['однажды'] });
  // «Назад» возвращает окно над списком, из которого его открыли.
  act(() => router.history.back());
  await waitFor(() => expect(at(router).path).toBe('/movie/603'));
  expect(router.state.location.search).toMatchObject({ st: 'liked' });
});

it('a chip toggles at once and the menu stays', async () => {
  const { user, services, backend } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.click(m.getByRole('button', { name: 'С друзьями' }));
  expect(tagsOf(services)).toContain('с друзьями');
  expect(filmChip('С друзьями')).toBeVisible();
  expect(menu()).not.toBeNull();
  expect(pressed(m.getByRole('button', { name: 'С друзьями' }))).toBe('true');
  await waitFor(() =>
    expect(backend.remote.log()).toContain('+#с друзьями: Матрица'),
  );
  await user.click(m.getByRole('button', { name: 'Пересмотреть' }));
  expect(tagsOf(services)).not.toContain('пересмотреть');
  expect(filmChip('Пересмотреть')).toBeNull();
});

it('the second click of the double click that opened the menu toggles nothing', async () => {
  const { user, services } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  const chip = m.getByRole('button', { name: 'С друзьями' });
  // Панель открылась поверх кнопки: второй щелчок достаётся чипу под курсором.
  fireEvent.click(chip, { detail: 2 });
  expect(tagsOf(services)).not.toContain('с друзьями');
  fireEvent.click(chip, { detail: 1 });
  expect(tagsOf(services)).toContain('с друзьями');
  // Два быстрых щелчка по самому чипу — два переключения.
  fireEvent.click(chip, { detail: 2 });
  expect(tagsOf(services)).not.toContain('с друзьями');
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
  expect(pressed(m.getByRole('button', { name: 'Нов' }))).toBe('true');
  expect(m.getByRole('button', { name: 'Нов' })).toHaveFocus();
  await waitFor(() => expect(backend.remote.log()).toContain('+#нов: Матрица'));
});

it('a name that exists, in any case, puts that tag on and makes no new one', async () => {
  const { user, services } = await renderApp({ path: '/movie/603' });
  const m = await openMenu(user);
  await user.click(m.getByRole('button', { name: NEW }));
  await user.type(m.getByRole('textbox', { name: FIELD }), 'Однажды');
  await user.click(m.getByRole('button', { name: ADD }));
  expect(tagsOf(services)).toContain('однажды');
  // Тот, что уже стоит на записи, остаётся.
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
  // Шаг каталога поверх шага окна.
  await waitFor(() => expect(at(router)).toEqual({ path: '/', step: 2 }));
});

it('a click elsewhere in the window closes the menu', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  await user.click(within(win()).getByRole('heading', { name: 'Матрица' }));
  await waitFor(() => expect(menu()).toBeNull());
  expect(at(router)).toEqual({ path: '/movie/603', step: 0 });
});

it('the settings opened from the left column close the menu: Esc is theirs', async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: true,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
  const { user, router } = await renderApp({ path: '/movie/603' });
  await openMenu(user);
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  await waitFor(() => expect(at(router).path).toBe('/movie/603/settings'));
  expect(menu()).toBeNull();
});
