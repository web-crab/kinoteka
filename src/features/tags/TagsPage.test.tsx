import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

const row = (tag: string) => screen.findByRole('form', { name: tag });

it('lists tags with counts', async () => {
  await renderApp({ path: '/tags' });
  for (const [tag, count] of [
    ['пересмотреть', '2'],
    ['с друзьями', '2'],
    ['однажды', '0'],
  ] as const) {
    const form = await row(tag);
    expect(
      within(form).getByRole('textbox', { name: 'Название тега' }),
    ).toHaveValue(tag);
    expect(within(form).getByText(count)).toBeVisible();
  }
  expect(screen.getAllByRole('form')).toHaveLength(3);
});

it('says so when there are no tags', async () => {
  await renderApp({ path: '/tags', catalog: { items: [], tags: [] } });
  expect(await screen.findByText('Тегов пока нет.')).toBeVisible();
});

it('a rename into an existing tag asks before it merges them', async () => {
  const { user, services, backend } = await renderApp({ path: '/tags' });
  const form = await row('с друзьями');
  const input = within(form).getByRole('textbox', { name: 'Название тега' });
  await user.clear(input);
  // The catalog's tag in any case is that tag.
  await user.type(input, ' #Пересмотреть ');
  await user.click(within(form).getByRole('button', { name: 'Сохранить' }));
  // Nothing is saved yet: the button asks, with how many titles the other tag has.
  expect(services.catalog.busy()).toBe(false);
  expect(services.catalog.get().catalog.tags).toContain('с друзьями');
  await user.click(
    within(form).getByRole('button', {
      name: 'Объединить с «пересмотреть», 2 записи?',
    }),
  );
  const fight = services.catalog
    .get()
    .catalog.items.find((i) => i.id === 'movie:550');
  expect(fight?.tags).toEqual(['пересмотреть']);
  expect(services.catalog.get().catalog.tags).not.toContain('с друзьями');
  expect(screen.getAllByRole('form')).toHaveLength(2);
  expect(
    await screen.findByText('«с друзьями» → «пересмотреть»'),
  ).toBeVisible();
  await waitFor(() =>
    expect(backend.remote.log()).toContain(
      'rename #с друзьями → #пересмотреть',
    ),
  );
});

it('another name forgets the question: a new name saves at once', async () => {
  const { user, services } = await renderApp({ path: '/tags' });
  const form = await row('с друзьями');
  const input = within(form).getByRole('textbox', { name: 'Название тега' });
  await user.clear(input);
  await user.type(input, 'однажды');
  await user.click(within(form).getByRole('button', { name: 'Сохранить' }));
  await user.type(input, ' вечером');
  await user.click(within(form).getByRole('button', { name: 'Сохранить' }));
  expect(services.catalog.get().catalog.tags).toEqual([
    'пересмотреть',
    'однажды вечером',
    'однажды',
  ]);
});

it('an unchanged or empty name saves nothing', async () => {
  const { user, services } = await renderApp({ path: '/tags' });
  const form = await row('однажды');
  await user.click(within(form).getByRole('button', { name: 'Сохранить' }));
  const input = within(form).getByRole('textbox', { name: 'Название тега' });
  await user.clear(input);
  await user.type(input, ' # ');
  await user.click(within(form).getByRole('button', { name: 'Сохранить' }));
  expect(services.catalog.busy()).toBe(false);
  expect(services.catalog.get().catalog.tags).toContain('однажды');
});

it("a tag renamed under its open list: the address keeps the old name, and the last list shows", async () => {
  const { user, services } = await renderApp({
    path: `/tags?tag=${encodeURIComponent('["с друзьями"]')}`,
    view: { st: 'liked' },
  });
  const list = (name: RegExp) => screen.getByRole('link', { name });
  expect(list(/^С друзьями 2$/)).toHaveAttribute('aria-current', 'page');
  const form = await row('с друзьями');
  const input = within(form).getByRole('textbox', { name: 'Название тега' });
  await user.clear(input);
  await user.type(input, 'друзья{Enter}');
  expect(
    services.catalog.get().catalog.items.find((i) => i.id === 'movie:129')
      ?.tags,
  ).toEqual(['друзья']);
  await waitFor(() =>
    expect(list(/^Топчик 3$/)).toHaveAttribute('aria-current', 'page'),
  );
  expect(list(/^Друзья 2$/)).not.toHaveAttribute('aria-current');
});

it('delete asks with the count first', async () => {
  const { user, services, backend } = await renderApp({ path: '/tags' });
  const friends = await row('с друзьями');
  await user.click(within(friends).getByRole('button', { name: 'Удалить' }));
  await user.click(
    within(friends).getByRole('button', { name: 'Снять с 2 и удалить?' }),
  );
  expect(services.catalog.get().catalog.tags).not.toContain('с друзьями');
  expect(
    services.catalog
      .get()
      .catalog.items.some((i) => i.tags?.includes('с друзьями')),
  ).toBe(false);
  expect(await screen.findByText('Тег «с друзьями» удалён')).toBeVisible();

  const once = await row('однажды');
  await user.click(within(once).getByRole('button', { name: 'Удалить' }));
  await user.click(
    within(once).getByRole('button', { name: 'Точно удалить?' }),
  );
  expect(await screen.findByText('Тег «однажды» удалён')).toBeVisible();
  expect(screen.getAllByRole('form')).toHaveLength(1);
  await waitFor(() =>
    expect(backend.remote.log()).toEqual(
      expect.arrayContaining(['delete #с друзьями', 'delete #однажды']),
    ),
  );
});
