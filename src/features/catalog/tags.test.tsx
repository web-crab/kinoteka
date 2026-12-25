import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { cards, renderApp } from '../../test/renderApp';

type App = Awaited<ReturnType<typeof renderApp>>;

const FRIENDS = `/?tag=${encodeURIComponent('["с друзьями"]')}`;
// Подписи, по которым тесты находят кнопки и поле.
const NEW = 'Новый тег';
const EDIT = 'Изменить тег';
const DELETE = 'Удалить тег';
const field = () => screen.getByRole('textbox', { name: 'Название тега' });
const press = (user: App['user'], name: string) =>
  user.click(screen.getByRole('button', { name }));
const search = ({ router }: App) => router.state.location.search;
const saved = ({ services }: App) => services.catalog.get().catalog;
const tagsOf = (app: App, id: string) =>
  saved(app).items.find((i) => i.id === id)?.tags;

/** Меню «⋯» у названия списка тега. */
async function choose(app: App, name: string) {
  await press(app.user, EDIT);
  await press(app.user, name);
}

async function rename(app: App, to: string) {
  await choose(app, 'Переименовать');
  await app.user.clear(field());
  await app.user.type(field(), to);
  await press(app.user, 'Сохранить');
}

it('«Новый тег» makes a tag with no titles and opens its list, every type and no filters', async () => {
  const app = await renderApp({ path: '/?st=liked&kind=film&by=year' });
  await press(app.user, NEW);
  expect(field()).toHaveFocus();
  await app.user.type(field(), '  Под   ёлку {Enter}');
  expect(saved(app).tags.at(-1)).toBe('Под ёлку');
  await waitFor(() => expect(search(app)).toEqual({ tag: ['Под ёлку'] }));
  expect(screen.getByRole('link', { name: 'Под ёлку 0' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(cards()).toHaveLength(0);
  expect(screen.getByRole('button', { name: NEW })).toHaveFocus();
  await waitFor(() =>
    expect(app.backend.remote.log()).toContain('new #Под ёлку'),
  );
});

it('a name the catalog has, in any case, opens that tag and makes none', async () => {
  const app = await renderApp();
  await press(app.user, NEW);
  await app.user.type(field(), 'С Друзьями{Enter}');
  await waitFor(() => expect(search(app)).toEqual({ tag: ['с друзьями'] }));
  expect(app.services.catalog.busy()).toBe(false);
});

it('Esc takes the field away and makes nothing', async () => {
  const app = await renderApp();
  await press(app.user, NEW);
  await app.user.type(field(), 'черн{Escape}');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(app.services.catalog.busy()).toBe(false);
});

it('only the list of a tag can be changed: a status has no menu', async () => {
  await renderApp({ path: '/?st=liked' });
  expect(cards()).toHaveLength(3);
  expect(screen.queryByRole('button', { name: EDIT })).toBeNull();
});

it('a rename keeps the titles, the place in the column and the list open, its address replaced', async () => {
  const app = await renderApp({ path: `${FRIENDS}&by=year` });
  await rename(app, 'Компания');
  expect(saved(app).tags).toEqual(['пересмотреть', 'Компания', 'однажды']);
  expect(tagsOf(app, 'movie:129')).toEqual(['Компания']);
  await waitFor(() =>
    expect(search(app)).toEqual({ tag: ['Компания'], by: 'year' }),
  );
  expect(screen.getByRole('heading', { name: 'Компания 2' })).toBeVisible();
  expect(cards()).toHaveLength(2);
  expect(app.router.state.location.state.__TSR_index).toBe(0);
  expect(screen.getByRole('button', { name: EDIT })).toHaveFocus();
});

it('a rename into another tag asks before it merges them; another name forgets the question', async () => {
  const app = await renderApp({ path: FRIENDS });
  await rename(app, ' #Пересмотреть ');
  // Ещё ничего не сохранено: вопрос.
  expect(app.services.catalog.busy()).toBe(false);
  expect(screen.getByRole('alert')).toHaveTextContent('2 записи');
  // Нажатая кнопка уступила место вопросу: фокус не пропал, второе нажатие объединит.
  expect(screen.getByRole('button', { name: 'Объединить' })).toHaveFocus();
  await app.user.type(field(), '!');
  expect(screen.queryByRole('button', { name: 'Объединить' })).toBeNull();
  await app.user.type(field(), '{Backspace}');
  await press(app.user, 'Сохранить');
  await press(app.user, 'Объединить');
  expect(saved(app).tags).toEqual(['пересмотреть', 'однажды']);
  expect(tagsOf(app, 'movie:550')).toEqual(['пересмотреть']);
  await waitFor(() => expect(search(app)).toEqual({ tag: ['пересмотреть'] }));
  await waitFor(() =>
    expect(app.backend.remote.log()).toContain(
      'rename #с друзьями → #пересмотреть',
    ),
  );
});

it('an untouched or empty name saves nothing', async () => {
  const app = await renderApp({ path: FRIENDS });
  await choose(app, 'Переименовать');
  // Показано с заглавной буквы, хранится как ввели: это не правка.
  expect(field()).toHaveValue('С друзьями');
  await press(app.user, 'Сохранить');
  expect(screen.queryByRole('textbox')).toBeNull();
  await rename(app, ' # ');
  expect(app.services.catalog.busy()).toBe(false);
  expect(saved(app).tags).toContain('с друзьями');
});

it('a deletion asks first, leaves the titles in the catalog and shows the last list', async () => {
  const app = await renderApp({ path: FRIENDS, view: { st: 'liked' } });
  const before = saved(app).items.length;
  await choose(app, DELETE);
  const ask = () => screen.queryByRole('group', { name: DELETE });
  expect(ask()).toBeVisible();
  await press(app.user, 'Отмена');
  expect(ask()).toBeNull();
  expect(app.services.catalog.busy()).toBe(false);

  await choose(app, DELETE);
  await app.user.click(within(ask()!).getByRole('button', { name: 'Удалить' }));
  expect(saved(app).tags).toEqual(['пересмотреть', 'однажды']);
  expect(saved(app).items).toHaveLength(before);
  expect(saved(app).items.some((i) => i.tags?.includes('с друзьями'))).toBe(
    false,
  );
  await waitFor(() => expect(search(app)).toEqual({ st: 'liked' }));
  await waitFor(() =>
    expect(app.backend.remote.log()).toContain('delete #с друзьями'),
  );
});
