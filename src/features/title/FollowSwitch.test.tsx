import { configure, screen, waitFor, within } from '@testing-library/react';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import { dayOf } from '../../shared/domain/schedule';
import type { Item } from '../../shared/domain/types';
import type { FollowFile } from '../../shared/follow/job';
import { addDays, type News } from '../../shared/follow/news';
import {
  createTestServices,
  renderApp,
  renderAppWith,
  TEST_CFG,
} from '../../test/renderApp';

// Эффекты дважды, как в приложении: «увидено» всё равно пишется один раз.
beforeAll(() => configure({ reactStrictMode: true }));
afterAll(() => configure({ reactStrictMode: false }));

const win = () => screen.getByRole('dialog');
const followSwitch = () =>
  within(win()).findByRole('switch', { name: 'Следить' });
const noSwitch = () => within(win()).queryByRole('switch', { name: 'Следить' });

/** Сериал фикстур с идущим сезоном: последняя серия вышла позавчера. */
const running = (over: Partial<Item> = {}): Item => ({
  id: 'tv:100088',
  tmdb: 100088,
  media: 'tv',
  kind: 'series',
  title: 'Одни из нас',
  orig: 'The Last of Us',
  year: '2023',
  poster: '',
  status: 'later',
  added: '2020-01-01T00:00:00.000Z',
  ...over,
});

function catalogWith(...items: Item[]) {
  const catalog = fix(structuredClone(fixture));
  catalog.items = [
    ...catalog.items.filter((i) => !items.some((x) => x.id === i.id)),
    ...items,
  ];
  return catalog;
}

const itemOf = (
  services: ReturnType<typeof createTestServices>['services'],
  id: string,
) => services.catalog.get().catalog.items.find((i) => i.id === id)!;

it('a series of «Напотом»: off; pressed, it writes follow: true', async () => {
  const { user, services, backend } = await renderApp({
    path: '/tv/100088',
    catalog: catalogWith(running()),
  });
  const button = await followSwitch();
  expect(button).not.toBeChecked();
  await user.click(button);
  expect(button).toBeChecked();
  expect(itemOf(services, 'tv:100088').follow).toBe(true);
  await waitFor(() =>
    expect(backend.remote.log()).toContain('Следить: Одни из нас'),
  );
});

it('a series of «Топчик»: on without a field; off writes false, on again drops it', async () => {
  const { user, services, backend } = await renderApp({
    path: '/tv/100088',
    catalog: catalogWith(running({ status: 'liked', seen: '2099-01-01' })),
  });
  const button = await followSwitch();
  expect(button).toBeChecked();
  await user.click(button);
  expect(button).not.toBeChecked();
  expect(itemOf(services, 'tv:100088').follow).toBe(false);
  await user.click(button);
  expect(button).toBeChecked();
  expect(itemOf(services, 'tv:100088')).not.toHaveProperty('follow');
  await waitFor(() =>
    expect(backend.remote.log()).toEqual([
      'Не следить: Одни из нас',
      'Следить: Одни из нас',
    ]),
  );
});

it('dropped, a followed series is let go; the switch is there to follow it again', async () => {
  const { user, services } = await renderApp({
    path: '/tv/100088',
    catalog: catalogWith(running({ follow: true })),
  });
  const button = await followSwitch();
  expect(button).toBeChecked();
  await user.click(
    within(win()).getAllByRole('button', { name: 'Брошено' })[0]!,
  );
  expect(button).not.toBeChecked();
  expect(itemOf(services, 'tv:100088')).not.toHaveProperty('follow');
  expect(await screen.findByText(/больше не следим/)).toBeInTheDocument();
  await user.click(button);
  expect(button).toBeChecked();
  expect(itemOf(services, 'tv:100088').follow).toBe(true);
});

it('the window tells what is out along with what is next', async () => {
  await renderApp({
    path: '/tv/100088',
    catalog: catalogWith(running({ follow: true, seen: '2099-01-01' })),
  });
  expect(await within(win()).findByText(/^4 серия вышла /)).toBeVisible();
  expect(within(win()).getByText(/^5 серия — /)).toBeVisible();
});

/** Окно законченного сериала фикстур, уже с ответом TMDB. */
async function openEnded(...items: Item[]) {
  await renderApp({ path: '/tv/1399', catalog: catalogWith(...items) });
  await within(win()).findByRole('region', { name: 'Создатели' });
}

const ended = (over: Partial<Item> = {}): Item => ({
  ...fix(structuredClone(fixture)).items.find((i) => i.id === 'tv:1399')!,
  ...over,
});

it('an ended series nobody follows has no switch', async () => {
  await openEnded(ended());
  expect(noSwitch()).toBeNull();
});

it('an ended series of «Топчик» with no news and no field has no switch', async () => {
  await openEnded(ended({ status: 'liked' }));
  expect(noSwitch()).toBeNull();
});

it("the user's own «follow» keeps the switch, to undo the choice", async () => {
  await openEnded(ended({ status: 'liked', follow: false }));
  expect(await followSwitch()).not.toBeChecked();
});

it('the switch that goes away under the focus hands it to the window title', async () => {
  const { user } = await renderApp({
    path: '/tv/1399',
    catalog: catalogWith(ended({ status: 'liked', follow: false })),
  });
  await user.click(await followSwitch());
  await waitFor(() => expect(noSwitch()).toBeNull());
  expect(document.activeElement).toBe(document.getElementById('window-title'));
});

/** Окно поверх приложения, у которого в follow.json только эти записи. */
async function openFiled(
  path: string,
  catalog: ReturnType<typeof catalogWith>,
  titles: Record<string, News>,
) {
  const { services, backend } = createTestServices({ catalog });
  vi.spyOn(backend.github(TEST_CFG)!, 'follow').mockResolvedValue({
    sha: 'f1',
    text: JSON.stringify({ v: 1, date: '', titles }),
  });
  await renderAppWith(services, { path });
  await within(win()).findByRole('region', { name: 'Создатели' });
}

it('a released film the file says was waited for keeps the switch on', async () => {
  const film = fix(structuredClone(fixture)).items.find(
    (i) => i.id === 'movie:603',
  )!;
  await openFiled('/movie/603', catalogWith({ ...film, status: 'later' }), {
    'movie:603': { waited: true, now: { kind: 'digital', day: '2020-01-01' } },
  });
  expect(await followSwitch()).toBeChecked();
});

it('an ended series with news in the file keeps the switch', async () => {
  await openFiled('/tv/1399', catalogWith(ended({ status: 'liked' })), {
    'tv:1399': {
      status: 'Ended',
      now: { kind: 'ended', day: '2020-01-01' },
    },
  });
  expect(await followSwitch()).toBeChecked();
});

it('pressed, the switch asks for the file again: the title is in it now', async () => {
  const { user, services } = await renderApp({
    path: '/tv/100088',
    catalog: catalogWith(running()),
  });
  const filed = () =>
    services.queryClient.getQueriesData<FollowFile | null>({
      queryKey: ['follow'],
    })[0]?.[1];
  const button = await followSwitch();
  await waitFor(() => expect(filed()).toBeTruthy());
  expect(filed()!.titles).not.toHaveProperty('tv:100088');
  await user.click(button);
  await waitFor(() => expect(filed()!.titles).toHaveProperty('tv:100088'));
});

it('a title not in the catalog: what is next; pressed, it goes to «Напотом» followed', async () => {
  const { user, services, backend } = await renderApp({
    path: '/tv/100088',
    catalog: catalogWith(),
  });
  expect(await within(win()).findByText(/^5 серия — /)).toBeVisible();
  const button = await followSwitch();
  expect(button).not.toBeChecked();
  await user.click(button);
  expect(button).toBeChecked();
  expect(itemOf(services, 'tv:100088')).toMatchObject({
    status: 'later',
    follow: true,
    kind: 'series',
  });
  await waitFor(() =>
    expect(backend.remote.log()).toEqual(['Следить: Одни из нас']),
  );
});

it('a title not in the catalog with nothing to follow has no switch', async () => {
  const catalog = catalogWith();
  catalog.items = catalog.items.filter((i) => i.id !== 'tv:1399');
  await renderApp({ path: '/tv/1399', catalog });
  await within(win()).findByRole('region', { name: 'Создатели' });
  expect(noSwitch()).toBeNull();
});

/** Открытое окно и правки «увидено», что оно сделало. */
async function open(catalog: ReturnType<typeof catalogWith>, fail = false) {
  const { services, backend } = createTestServices({ catalog });
  if (fail) {
    vi.spyOn(backend.github(TEST_CFG)!, 'push').mockRejectedValue(
      new Error('Нет связи с GitHub'),
    );
  }
  const changed = vi.spyOn(services.catalog, 'change');
  const view = await renderAppWith(services, { path: '/tv/100088' });
  await within(win()).findByRole('region', { name: 'Создатели' });
  await new Promise((r) => setTimeout(r, 50));
  const seen = () =>
    changed.mock.calls.filter(([, message]) => message.startsWith('Увидено'));
  return { ...view, services, backend, seen };
}

it("the window of a new followed record writes «seen», the event's day, quietly and once", async () => {
  const { services, backend, seen } = await open(
    catalogWith(running({ status: 'liked' })),
  );
  await waitFor(() => expect(seen()).toHaveLength(1));
  expect(seen()[0]).toEqual([
    expect.any(Function),
    'Увидено: Одни из нас',
    { quiet: true },
  ]);
  // Серия фикстур вышла позавчера: «увидено» — её день, а не сегодня.
  expect(itemOf(services, 'tv:100088').seen).toBe(
    addDays(dayOf(new Date()), -2),
  );
  await waitFor(() =>
    expect(backend.remote.log()).toEqual(['Увидено: Одни из нас']),
  );
  expect(seen()).toHaveLength(1);
});

it('a failed save of «seen» is silent and not tried again while the window is open', async () => {
  const { seen } = await open(catalogWith(running({ status: 'liked' })), true);
  await waitFor(() => expect(seen()).toHaveLength(1));
  await new Promise((r) => setTimeout(r, 100));
  expect(seen()).toHaveLength(1);
  expect(screen.queryByText('Нет связи с GitHub')).toBeNull();
});

it('nothing is seen by a record not followed, nor by a title not in the catalog', async () => {
  const off = await open(catalogWith(running()));
  expect(off.seen()).toEqual([]);
  off.unmount();
  const outside = await open(catalogWith());
  expect(outside.seen()).toEqual([]);
});

it('«seen» takes the day of the file when it is later than the window knows', async () => {
  const day = addDays(dayOf(new Date()), -1);
  const { services, backend } = createTestServices({
    catalog: catalogWith(running({ status: 'liked' })),
  });
  vi.spyOn(backend.github(TEST_CFG)!, 'follow').mockResolvedValue({
    sha: 'f1',
    text: JSON.stringify({
      v: 1,
      date: '',
      titles: { 'tv:100088': { now: { kind: 'episode', day } } },
    }),
  });
  await renderAppWith(services, { path: '/tv/100088' });
  await waitFor(() => expect(itemOf(services, 'tv:100088').seen).toBe(day));
});
