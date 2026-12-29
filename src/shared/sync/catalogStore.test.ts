import { describe, expect, it, onTestFinished, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import {
  addTag,
  fix,
  removeItem,
  setStatus,
  toggleTag,
} from '../domain/catalog';
import type { Catalog, Recipe } from '../domain/types';
import { GithubError, type GithubClient, type Pulled } from '../github/client';
import { createKv, type Kv } from '../storage/kv';
import { MemoryStorage } from '../storage/memory';
import { createCatalogStore } from './catalogStore';

const LOCAL_ONLY =
  'Сохранено только на этом устройстве — добавьте токен GitHub в настройках';
const now = '2026-12-16T12:00:00.000Z';

/** Репозиторий с данными в памяти: pull и push ведут себя как Contents API, с 409 на старый sha. */
class FakeRemote implements GithubClient {
  catalog: Catalog;
  sha: string | null;
  version = 1;
  pulls = 0;
  /** Pulls that brought the file: its sha was not the one known. */
  reads = 0;
  pushes: { catalog: Catalog; sha: string | null; message: string }[] = [];
  pullErrors: unknown[] = [];
  pushErrors: unknown[] = [];
  pushHolds: Promise<void>[] = [];
  beforeNextPush: (() => void) | null = null;

  constructor(catalog: Catalog, sha: string | null) {
    this.catalog = structuredClone(catalog);
    this.sha = sha;
  }

  /** Другое устройство сохраняет свою правку. */
  writeElsewhere(recipe: Recipe) {
    recipe(this.catalog);
    this.sha = `elsewhere${++this.version}`;
  }

  /** Память хранилище каталога не читает. */
  async imdb() {
    return null;
  }

  async pull(known?: string | null): Promise<Pulled | null> {
    this.pulls++;
    if (this.pullErrors.length) throw this.pullErrors.shift();
    if (known && known === this.sha) return null;
    this.reads++;
    return { catalog: structuredClone(this.catalog), sha: this.sha };
  }

  async push(c: Catalog, sha: string | null, message: string) {
    this.pushes.push({ catalog: structuredClone(c), sha, message });
    const hold = this.pushHolds.shift();
    if (hold) await hold;
    const before = this.beforeNextPush;
    this.beforeNextPush = null;
    before?.();
    if (this.pushErrors.length) throw this.pushErrors.shift();
    if (sha !== this.sha) throw new GithubError(409, 'GitHub: ошибка 409');
    this.catalog = structuredClone(c);
    this.sha = `s${++this.version}`;
    return { sha: this.sha };
  }
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

function setup(
  opts: {
    saved?: Catalog;
    savedSha?: string;
    remote?: FakeRemote;
  } = {},
) {
  const storage = new MemoryStorage();
  const kv = createKv('kt.', storage);
  if (opts.saved) kv.set('data', opts.saved);
  if (opts.savedSha) kv.set('sha', opts.savedSha);
  const notes: string[] = [];
  const store = createCatalogStore({ kv, notify: (t) => notes.push(t) });
  if (opts.remote) store.setRemote(opts.remote);
  return { store, kv, notes };
}

/** Тот же браузер, новая страница: прежняя закрыта или осталась в соседней вкладке. */
function reopen(kv: Kv, remote: FakeRemote | null) {
  const notes: string[] = [];
  const store = createCatalogStore({ kv, notify: (t) => notes.push(t) });
  store.setRemote(remote);
  return { store, notes };
}

const offline = () => new GithubError(0, 'Нет связи с GitHub');
/** Ответа на запись страница уже не дождётся: её закрыли. */
const never = () => new Promise<void>(() => {});

const tagsOf = (c: Catalog, id: string) =>
  c.items.find((i) => i.id === id)?.tags;
const matrix = () => catalog().items[0]!;
const statusOf = (c: Catalog, id: string) =>
  c.items.find((i) => i.id === id)?.status;
const catalog = () => fix(structuredClone(fixture));

describe('change', () => {
  it('applies the change locally and persists before any network call', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store, kv } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'новый'), '+#новый: Матрица');
    expect(tagsOf(store.get().catalog, 'movie:603')).toEqual([
      'пересмотреть',
      'новый',
    ]);
    const next = createCatalogStore({ kv, notify: () => {} });
    expect(tagsOf(next.get().catalog, 'movie:603')).toEqual([
      'пересмотреть',
      'новый',
    ]);
    expect(remote.pulls).toBe(0);
    await store.idle();
  });

  it('writes the whole catalog to the device once a change, not twice', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store, kv } = setup({ saved: catalog(), savedSha: 's1', remote });
    await store.refresh();
    const set = vi.spyOn(kv, 'set');
    store.change(addTag('movie:603', 'новый'), 'm1');
    await store.idle();
    expect(set.mock.calls.filter(([key]) => key === 'data')).toHaveLength(1);
    expect(kv.get('data', null)).toEqual(remote.catalog);
    expect(kv.get('sha', null)).toBe(remote.sha);
  });

  it('a change on its way when the token goes stays on the device', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pushHolds = [never()];
    const { store, kv } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'новый'), 'm1');
    store.setRemote(null);
    expect(tagsOf(kv.get('data', catalog()), 'movie:603')).toContain('новый');
  });

  it('without a remote notifies the local-only message', () => {
    const { store, notes } = setup({ saved: catalog() });
    store.change(addTag('movie:603', 'x'), '+#x: Матрица');
    expect(notes).toEqual([LOCAL_ONLY]);
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('x');
    expect(store.busy()).toBe(false);
  });

  it('a quiet change without a remote is kept on the device and says nothing', () => {
    const { store, notes, kv } = setup({ saved: catalog() });
    store.change(addTag('movie:603', 'x'), '+#x: Матрица', { quiet: true });
    expect(notes).toEqual([]);
    expect(tagsOf(kv.get('data', catalog()), 'movie:603')).toContain('x');
  });

  it('a quiet change that cannot be saved says nothing and is dropped: no word, no «Не сохранено»', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [new GithubError(0, 'Нет связи с GitHub')];
    const { store, notes } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'x'), '+#x: Матрица', { quiet: true });
    await store.idle();
    expect(notes).toEqual([]);
    expect(store.get().unsaved).toBe(0);
    expect(tagsOf(store.get().catalog, 'movie:603')).toEqual(['пересмотреть']);
    expect(store.busy()).toBe(false);
  });

  it('re-applies the recipe on the fresh copy and pushes with its sha and message', async () => {
    const elsewhere = catalog();
    elsewhere.items = elsewhere.items.filter((i) => i.id !== 'tv:1399');
    const remote = new FakeRemote(elsewhere, 's1');
    const { store } = setup({ saved: catalog(), savedSha: 's0', remote });
    store.change(addTag('movie:603', 'новый'), '+#новый: Матрица');
    await store.idle();
    expect(remote.pushes).toHaveLength(1);
    const [push] = remote.pushes;
    expect(push).toMatchObject({ sha: 's1', message: '+#новый: Матрица' });
    expect(push!.catalog.items.map((i) => i.id)).not.toContain('tv:1399');
    expect(tagsOf(push!.catalog, 'movie:603')).toEqual([
      'пересмотреть',
      'новый',
    ]);
    expect(store.get()).toEqual({
      catalog: remote.catalog,
      sha: 's2',

      unsaved: 0,
      firstIds: new Set(elsewhere.items.map((i) => i.id)),
    });
  });

  it('preserves a change made on another device between pull and push', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.beforeNextPush = () =>
      remote.writeElsewhere(addTag('tv:1396', 'чужой'));
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'новый'), '+#новый: Матрица');
    await store.idle();
    expect(remote.pushes).toHaveLength(2);
    expect(tagsOf(remote.catalog, 'tv:1396')).toEqual(['чужой']);
    expect(tagsOf(remote.catalog, 'movie:603')).toEqual([
      'пересмотреть',
      'новый',
    ]);
    expect(store.get().catalog).toEqual(remote.catalog);
  });

  it('retries on 409 and 422 and gives up after 4 attempts', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pushErrors = [409, 422, 409, 422].map(
      (s) => new GithubError(s, `GitHub: ошибка ${s}`),
    );
    const { store, notes } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'новый'), '+#новый: Матрица');
    await store.idle();
    expect(remote.pushes).toHaveLength(4);
    expect(notes).toEqual(['Не удалось сохранить, попробуйте ещё раз']);
    expect(store.get().unsaved).toBe(1);
  });

  it('a failed change stays on screen as unsaved and leaves the storage', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pushErrors = [new GithubError(500, 'GitHub: ошибка 500')];
    const { store, kv, notes } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'новый'), '+#новый: Матрица');
    await store.idle();
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('новый');
    expect(store.get().unsaved).toBe(1);
    expect(store.busy()).toBe(false);
    // Сама правка ждёт рядом, в очереди: в копии каталога — то, что на GitHub.
    expect(tagsOf(kv.get('data', catalog()), 'movie:603')).toEqual([
      'пересмотреть',
    ]);
    expect(notes).toEqual(['GitHub: ошибка 500']);
  });

  it('without network the changes queued behind a failed one wait with it, unasked', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [new GithubError(0, 'Нет связи с GitHub')];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'офлайн'), '+#офлайн: Матрица');
    store.change(addTag('movie:550', 'следом'), '+#следом: Бойцовский клуб');
    await store.idle();
    expect(remote.pulls).toBe(1);
    expect(remote.pushes).toHaveLength(0);
    expect(store.get().unsaved).toBe(2);
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('офлайн');
    expect(tagsOf(store.get().catalog, 'movie:550')).toContain('следом');
  });

  it('retry saves the unsaved changes in their order', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [new GithubError(0, 'Нет связи с GitHub')];
    const { store, kv } = setup({ saved: catalog(), remote });
    store.change(setStatus(matrix(), 'later', 'film', now), 'первая');
    store.change(setStatus(matrix(), 'dropped', 'film', now), 'вторая');
    await store.idle();
    store.retry();
    expect(store.get().unsaved).toBe(0);
    expect(store.busy()).toBe(true);
    await store.idle();
    expect(remote.pushes.map((p) => p.message)).toEqual(['первая', 'вторая']);
    expect(statusOf(remote.catalog, 'movie:603')).toBe('dropped');
    expect(store.get().catalog).toEqual(remote.catalog);
    expect(kv.get('data', null)).toEqual(remote.catalog);
  });

  it('a retry that fails again keeps the changes; a second retry while saving does not send them twice', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const offline = () => new GithubError(0, 'Нет связи с GitHub');
    remote.pullErrors = [offline(), offline()];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'a'), 'm1');
    await store.idle();
    store.retry();
    await store.idle();
    expect(store.get().unsaved).toBe(1);
    store.retry();
    store.retry();
    await store.idle();
    expect(remote.pushes).toHaveLength(1);
    expect(store.get().unsaved).toBe(0);
  });

  it('a new change after a failure goes behind the unsaved ones and takes them along', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [new GithubError(0, 'Нет связи с GitHub')];
    const { store } = setup({ saved: catalog(), remote });
    store.change(setStatus(matrix(), 'later', 'film', now), 'первая');
    await store.idle();
    store.change(setStatus(matrix(), 'dropped', 'film', now), 'вторая');
    await store.idle();
    expect(remote.pushes.map((p) => p.message)).toEqual(['первая', 'вторая']);
    expect(statusOf(remote.catalog, 'movie:603')).toBe('dropped');
    expect(store.get().unsaved).toBe(0);
  });

  it('an unsaved change survives a refresh: it lies over the fresh copy', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [new GithubError(0, 'Нет связи с GitHub')];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'мой'), 'm1');
    await store.idle();
    remote.writeElsewhere(addTag('movie:550', 'чужой'));
    await store.refresh();
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('мой');
    expect(tagsOf(store.get().catalog, 'movie:550')).toContain('чужой');
    expect(store.get().unsaved).toBe(1);
  });

  it('a retry meets a change made elsewhere meanwhile and keeps both', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [new GithubError(0, 'Нет связи с GitHub')];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'мой'), 'm1');
    await store.idle();
    remote.writeElsewhere(addTag('movie:550', 'чужой'));
    store.retry();
    await store.idle();
    expect(tagsOf(remote.catalog, 'movie:603')).toContain('мой');
    expect(tagsOf(remote.catalog, 'movie:550')).toContain('чужой');
  });

  it('a reset forgets the unsaved changes', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [new GithubError(0, 'Нет связи с GitHub')];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'a'), 'm1');
    await store.idle();
    store.reset();
    expect(store.get().unsaved).toBe(0);
    store.retry();
    await store.idle();
    expect(remote.pushes).toHaveLength(0);
  });

  it('stops on other errors, notifies and refreshes', async () => {
    const elsewhere = catalog();
    elsewhere.items = elsewhere.items.slice(0, 2);
    const remote = new FakeRemote(elsewhere, 's1');
    remote.pullErrors = [new GithubError(401, 'GitHub не принял токен')];
    const { store, notes } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'новый'), '+#новый: Матрица');
    await store.idle();
    expect(notes).toEqual(['GitHub не принял токен']);
    expect(remote.pushes).toHaveLength(0);
    expect(store.get().catalog.items).toHaveLength(2);
    expect(store.get().sha).toBe('s1');
    expect(store.get().unsaved).toBe(1);
  });

  it('serializes changes: the second push is based on the result of the first', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'a'), 'm1');
    store.change(addTag('movie:550', 'b'), 'm2');
    await store.idle();
    expect(remote.pushes.map((p) => [p.sha, p.message])).toEqual([
      ['s1', 'm1'],
      ['s2', 'm2'],
    ]);
    expect(tagsOf(remote.catalog, 'movie:603')).toContain('a');
    expect(tagsOf(remote.catalog, 'movie:550')).toContain('b');
    expect(store.get().catalog).toEqual(remote.catalog);
  });

  it('a queued change stays visible after the earlier push succeeds', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const first = deferred();
    const second = deferred();
    remote.pushHolds = [first.promise, second.promise];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'a'), 'm1');
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    store.change(addTag('movie:550', 'b'), 'm2');
    first.resolve();
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(2));
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('a');
    expect(tagsOf(store.get().catalog, 'movie:550')).toContain('b');
    second.resolve();
    await store.idle();
    expect(store.get().catalog).toEqual(remote.catalog);
  });

  it('keeps unknown fields of items when saving', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store } = setup({ saved: catalog(), remote });
    const arcane = catalog().items.find((i) => i.id === 'tv:94605')!;
    store.change(
      setStatus(arcane, 'watched', 'animseries', now),
      'Смотрено: Аркейн',
    );
    await store.idle();
    expect(
      remote.pushes[0]!.catalog.items.find((i) => i.id === 'tv:94605'),
    ).toMatchObject({ status: 'watched', from: 'rezka:топчики', updated: now });
  });

  it('busy() is true while saving, and not after', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const hold = deferred();
    remote.pushHolds = [hold.promise];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'a'), 'm1');
    expect(store.busy()).toBe(true);
    hold.resolve();
    await store.idle();
    expect(store.busy()).toBe(false);
  });

  it('a save that ends after a reset does not bring the old catalog back', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const hold = deferred();
    remote.pushHolds = [hold.promise];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'a'), 'm1');
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    store.setRemote(null);
    store.reset();
    hold.resolve();
    await store.idle();
    expect(store.get().catalog).toEqual({ items: [], tags: [] });
    expect(store.get().sha).toBeNull();
  });

  it('a save on its way at a logout still ends, even over a change made elsewhere', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const hold = deferred();
    remote.pushHolds = [hold.promise];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'мой'), 'm1');
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    remote.writeElsewhere(addTag('movie:550', 'чужой'));
    store.setRemote(null);
    store.reset();
    hold.resolve();
    await store.idle();
    expect(tagsOf(remote.catalog, 'movie:603')).toContain('мой');
    expect(tagsOf(remote.catalog, 'movie:550')).toContain('чужой');
  });
});

describe('refresh', () => {
  it('replaces catalog and sha and persists them', async () => {
    const elsewhere: Catalog = { items: catalog().items.slice(0, 1), tags: [] };
    const remote = new FakeRemote(elsewhere, 's7');
    const { store, kv } = setup({
      saved: catalog(),
      savedSha: 's0',
      remote,
    });
    await store.refresh();
    expect(store.get()).toEqual({
      catalog: elsewhere,
      sha: 's7',
      unsaved: 0,
      firstIds: new Set(elsewhere.items.map((i) => i.id)),
    });
    expect(kv.get('data', null)).toEqual(elsewhere);
    expect(kv.get('sha', null)).toBe('s7');
  });

  it('the same file on GitHub: nobody is told, nothing is written', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store, kv } = setup({ saved: catalog(), savedSha: 's1', remote });
    const write = vi.spyOn(kv, 'set');
    const { catalog: shown } = store.get();
    await store.refresh();
    // Первый ответ — новость и сам по себе: каталог с GitHub, а не только с устройства.
    expect(store.get().firstIds?.size).toBe(shown.items.length);
    expect(store.get().catalog).toBe(shown);
    const before = store.get();
    const told = vi.fn();
    store.subscribe(told);
    await store.refresh();
    expect(remote.reads).toBe(0);
    expect(store.get()).toBe(before);
    expect(told).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it('after a save its own file is the one known', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store } = setup({ saved: catalog(), savedSha: 's1', remote });
    store.change(addTag('movie:603', 'новый'), 'm1');
    await store.idle();
    expect(tagsOf(remote.catalog, 'movie:603')).toContain('новый');
    const saved = store.get();
    await store.refresh();
    expect(store.get()).toBe(saved);
  });

  it('a copy that did not fit on the device is not taken for the file', async () => {
    const remote = new FakeRemote(catalog(), 's2');
    const { store, kv } = setup({
      saved: { items: [], tags: [] },
      savedSha: 's1',
      remote,
    });
    const set = kv.set;
    vi.spyOn(kv, 'set').mockImplementation(
      (key, value) => key !== 'data' && set(key, value),
    );
    await store.refresh();
    const again = createCatalogStore({ kv, notify: () => {} });
    again.setRemote(remote);
    await again.refresh();
    expect(again.get().catalog).toEqual(remote.catalog);
  });

  it('a change made without a token gives way to the file once there is one', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store } = setup({ saved: catalog(), savedSha: 's1' });
    store.change(addTag('movie:603', 'местный'), 'm1');
    store.setRemote(remote);
    await store.refresh();
    expect(store.get().catalog).toEqual(remote.catalog);
  });

  it('failure keeps the saved catalog and notifies the error', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [new GithubError(0, 'Нет связи с GitHub')];
    const { store, notes } = setup({
      saved: catalog(),
      savedSha: 's0',
      remote,
    });
    expect(store.get().catalog).toEqual(catalog());
    await store.refresh();
    expect(store.get()).toEqual({
      catalog: catalog(),
      sha: 's0',
      unsaved: 0,
    });
    expect(notes).toEqual(['Нет связи с GitHub']);
  });

  it('asked again before the answer, it asks GitHub once; a new remote is asked anew', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store } = setup({ saved: catalog(), remote });
    await Promise.all([store.refresh(), store.refresh()]);
    expect(remote.pulls).toBe(1);
    await store.refresh();
    expect(remote.pulls).toBe(2);
    const other = new FakeRemote(catalog(), 's9');
    const first = store.refresh();
    store.setRemote(other);
    await Promise.all([first, store.refresh()]);
    expect(other.pulls).toBeGreaterThan(0);
    expect(store.get().sha).toBe('s9');
  });

  it('does nothing without a remote', async () => {
    const { store, notes } = setup({ saved: catalog(), savedSha: 's0' });
    await store.refresh();
    expect(store.get()).toEqual({ catalog: catalog(), sha: 's0', unsaved: 0 });
    expect(notes).toEqual([]);
  });
});

// Карточки узнают запись по ссылке: новый объект на каждую правку рисовал бы весь список.
describe('identity', () => {
  it('a change renews only its own title; the save that follows, nothing', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store } = setup({ saved: catalog(), savedSha: 's1', remote });
    const before = store.get().catalog;
    store.change(addTag('movie:603', 'новый'), '+#новый: Матрица');
    const changed = store.get().catalog;
    const renewed = changed.items.filter((item, i) => item !== before.items[i]);
    expect(renewed.map((i) => i.id)).toEqual(['movie:603']);
    await store.idle();
    expect(store.get().sha).toBe('s2');
    expect(store.get().catalog).toBe(changed);
  });

  it('a removed title leaves the others as they are', () => {
    const { store } = setup({ saved: catalog() });
    const [, ...rest] = store.get().catalog.items;
    store.change(removeItem('movie:603'), 'delete: Матрица');
    const left = store.get().catalog.items;
    expect(left).toHaveLength(rest.length);
    expect(left.every((item, i) => item === rest[i])).toBe(true);
  });
});

describe('reset', () => {
  it('empties the catalog and sha and persists them', () => {
    const { store, kv } = setup({ saved: catalog(), savedSha: 's0' });
    store.reset();
    expect(store.get().catalog).toEqual({ items: [], tags: [] });
    expect(store.get().sha).toBeNull();
    expect(kv.get('data', null)).toEqual({ items: [], tags: [] });
    expect(kv.get('sha', 'x')).toBeNull();
  });
});

describe('reopened', () => {
  /** Правку сделали и закрыли сайт раньше, чем GitHub ответил на запись. */
  async function closedWhileSaving(
    remote: FakeRemote,
    recipe: Recipe,
    opts?: { quiet?: boolean },
  ) {
    const { store, kv } = setup({ saved: catalog(), savedSha: 's1', remote });
    remote.pushHolds = [never()];
    store.change(recipe, 'm1', opts);
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    remote.pushes = [];
    return { store, kv };
  }

  it('a change whose save had no time to end is shown at once and sent', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { kv } = await closedWhileSaving(remote, addTag('movie:603', 'мой'));
    const { store, notes } = reopen(kv, remote);
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('мой');
    expect(store.get().unsaved).toBe(0);
    await store.refresh();
    expect(remote.pushes.map((p) => p.message)).toEqual(['m1']);
    expect(tagsOf(remote.catalog, 'movie:603')).toContain('мой');
    expect(store.get().catalog).toEqual(remote.catalog);
    expect(notes).toEqual([]);
  });

  it('the fresh copy is on the screen before the change is sent', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { kv } = await closedWhileSaving(remote, addTag('movie:603', 'мой'));
    remote.writeElsewhere(addTag('movie:550', 'чужой'));
    remote.pushHolds = [never()];
    const { store } = reopen(kv, remote);
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('мой');
    expect(tagsOf(store.get().catalog, 'movie:550')).toContain('чужой');
    expect(store.get().firstIds).toBeDefined();
  });

  it('a later mark of another device is not overwritten', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { kv } = await closedWhileSaving(
      remote,
      setStatus(matrix(), 'dropped', 'film', now),
    );
    const later = new Date(Date.now() + 60_000).toISOString();
    remote.writeElsewhere(setStatus(matrix(), 'liked', 'film', later));
    const { store } = reopen(kv, remote);
    await store.idle();
    expect(statusOf(remote.catalog, 'movie:603')).toBe('liked');
    expect(statusOf(store.get().catalog, 'movie:603')).toBe('liked');
  });

  it('a change GitHub took, though its answer found no page, is not sent twice', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { kv } = await closedWhileSaving(remote, addTag('movie:603', 'мой'));
    remote.writeElsewhere(addTag('movie:603', 'мой'));
    const { store } = reopen(kv, remote);
    await store.idle();
    expect(remote.pushes).toEqual([]);
    expect(store.get()).toMatchObject({
      catalog: remote.catalog,
      sha: remote.sha,
      unsaved: 0,
    });
  });

  it('changes that failed without the network wait on the device, in their order', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [offline()];
    const { store: closed, kv } = setup({ saved: catalog(), remote });
    closed.change(setStatus(matrix(), 'later', 'film', now), 'первая');
    closed.change(setStatus(matrix(), 'dropped', 'film', now), 'вторая');
    await closed.idle();

    remote.pullErrors = [offline()];
    const { store: still, notes } = reopen(kv, remote);
    await still.idle();
    expect(statusOf(still.get().catalog, 'movie:603')).toBe('dropped');
    expect(still.get().unsaved).toBe(2);
    expect(notes).toEqual(['Нет связи с GitHub']);

    const { store } = reopen(kv, remote);
    await store.idle();
    expect(remote.pushes.map((p) => p.message)).toEqual(['первая', 'вторая']);
    expect(statusOf(remote.catalog, 'movie:603')).toBe('dropped');
    expect(store.get().unsaved).toBe(0);
  });

  it('changes made in one millisecond keep their order too', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    onTestFinished(() => void vi.useRealTimers());
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [offline()];
    const { store: closed, kv } = setup({ saved: catalog(), remote });
    const order = ['1', '2', '3', '4', '5', '6'];
    for (const n of order) closed.change(addTag('movie:603', n), n);
    await closed.idle();
    await reopen(kv, remote).store.idle();
    expect(remote.pushes.map((p) => p.message)).toEqual(order);
  });

  it('a saved change is not sent again: what undid it elsewhere stays', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store: closed, kv } = setup({ saved: catalog(), remote });
    closed.change(addTag('movie:603', 'мой'), 'm1');
    await closed.idle();
    remote.writeElsewhere(toggleTag('movie:603', 'мой', false));
    const { store } = reopen(kv, remote);
    await store.refresh();
    expect(remote.pushes).toHaveLength(1);
    expect(tagsOf(store.get().catalog, 'movie:603')).not.toContain('мой');
  });

  it('a quiet change that fails again is dropped for good, and says nothing', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { kv } = await closedWhileSaving(remote, addTag('movie:603', 'мой'), {
      quiet: true,
    });
    remote.pullErrors = [offline()];
    const { store, notes } = reopen(kv, remote);
    await store.idle();
    expect(store.get().unsaved).toBe(0);
    expect(notes).toEqual([]);
    await reopen(kv, remote).store.idle();
    expect(remote.pushes).toEqual([]);
  });

  it('after a logout nothing is left to send', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store: out, kv } = await closedWhileSaving(
      remote,
      addTag('movie:603', 'мой'),
    );
    out.setRemote(null);
    out.reset();
    const { store } = reopen(kv, remote);
    expect(store.get().catalog).toEqual({ items: [], tags: [] });
    await store.refresh();
    expect(remote.pushes).toEqual([]);
    expect(store.get().catalog).toEqual(remote.catalog);
  });

  it('a change made without a token stays on the device and waits for nobody', async () => {
    const { store: closed, kv } = setup({ saved: catalog() });
    closed.change(addTag('movie:603', 'мой'), 'm1');
    const { store } = reopen(kv, null);
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('мой');
    expect(store.get().unsaved).toBe(0);
    const remote = new FakeRemote(catalog(), 's1');
    store.setRemote(remote);
    await store.idle();
    expect(remote.pushes).toEqual([]);
  });

  it('without the token an unsaved change is the device’s own: undone there, it does not return', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [offline()];
    const { store: closed, kv } = setup({ saved: catalog(), remote });
    closed.change(addTag('movie:603', 'мой'), 'm1');
    await closed.idle();
    const { store } = reopen(kv, null);
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('мой');
    expect(store.get().unsaved).toBe(0);
    store.change(toggleTag('movie:603', 'мой', false), 'm2');
    const { store: again } = reopen(kv, null);
    expect(tagsOf(again.get().catalog, 'movie:603')).not.toContain('мой');
  });

  it('a save that fails after the token went leaves nothing to send: undone here, it does not return', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const hold = deferred();
    remote.pushHolds = [hold.promise];
    remote.pushErrors = [offline()];
    const { store, kv } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'мой'), 'm1');
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    store.setRemote(null);
    hold.resolve();
    await store.idle();
    expect(store.get().unsaved).toBe(0);
    store.change(toggleTag('movie:603', 'мой', false), 'm2');
    const { store: next } = reopen(kv, null);
    expect(tagsOf(next.get().catalog, 'movie:603')).not.toContain('мой');
  });

  it('a browser that keeps nothing still saves', async () => {
    const storage = new MemoryStorage();
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    const remote = new FakeRemote(catalog(), 's1');
    const { store } = reopen(createKv('kt.', storage), remote);
    store.change(addTag('movie:603', 'мой'), 'm1');
    await store.idle();
    expect(tagsOf(remote.catalog, 'movie:603')).toContain('мой');
    expect(store.get().unsaved).toBe(0);
  });

  it('a broken queue on the device does not stop the site', async () => {
    const { kv } = setup({ saved: catalog() });
    const remote = new FakeRemote(catalog(), 's1');
    const changes = { before: {}, after: { tags: ['мой'] } };
    for (const broken of [
      null,
      7,
      { at: now, changes },
      { message: 'm1', changes },
      { at: now, message: 'm1' },
      { at: now, message: 'm1', changes: { before: 'x', after: [7] } },
    ]) {
      kv.set(`unsent.${now}`, broken);
      const { store } = reopen(kv, remote);
      expect(store.get()).toMatchObject({ catalog: catalog(), unsaved: 0 });
      await store.idle();
      expect(remote.pushes).toEqual([]);
    }
  });
});

describe('two tabs', () => {
  it('the tab left open sends the change of the one closed while saving', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store: closed, kv } = setup({ saved: catalog(), remote });
    const { store: left } = reopen(kv, remote);
    remote.pushHolds = [never()];
    closed.change(addTag('movie:603', 'мой'), 'm1');
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    await left.refresh();
    expect(tagsOf(remote.catalog, 'movie:603')).toContain('мой');
    expect(left.get()).toMatchObject({ catalog: remote.catalog, unsaved: 0 });
  });

  it('the unsaved changes of both outlive them', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store: one, kv } = setup({ saved: catalog(), remote });
    // Записанное в одной вкладке браузер показывает другой не сразу.
    const late: Kv = {
      ...kv,
      get: (key, fallback) =>
        key.startsWith('unsent') ? fallback : kv.get(key, fallback),
    };
    const { store: two } = reopen(late, remote);
    remote.pullErrors = [offline(), offline()];
    one.change(addTag('movie:603', 'a'), 'm1');
    two.change(addTag('movie:550', 'b'), 'm2');
    await Promise.all([one.idle(), two.idle()]);
    const { store } = reopen(kv, remote);
    await store.idle();
    expect(tagsOf(remote.catalog, 'movie:603')).toContain('a');
    expect(tagsOf(remote.catalog, 'movie:550')).toContain('b');
  });

  it('opened while the other saves, it does not send the change twice', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const hold = deferred();
    remote.pushHolds = [hold.promise];
    const { store: one, kv } = setup({ saved: catalog(), remote });
    one.change(addTag('movie:603', 'мой'), 'm1');
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    const { store: two } = reopen(kv, remote);
    expect(tagsOf(two.get().catalog, 'movie:603')).toContain('мой');
    await two.idle();
    hold.resolve();
    await one.idle();
    // Второй отправил первым, первый получил 409 и увидел, что правка уже там.
    expect(remote.version).toBe(2);
    expect(one.get().catalog).toEqual(remote.catalog);
    expect(two.get().catalog).toEqual(remote.catalog);
  });

  it('a change the other tab has sent does not come back over what followed it', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pullErrors = [offline()];
    const { store: first, kv } = setup({ saved: catalog(), remote });
    first.change(addTag('movie:603', 'мой'), 'm1');
    await first.idle();
    const { store: second } = reopen(kv, remote);
    await second.idle();
    second.change(toggleTag('movie:603', 'мой', false), 'm2');
    await second.idle();
    first.retry();
    await first.idle();
    expect(remote.pushes.map((p) => p.message)).toEqual(['m1', 'm2']);
    expect(tagsOf(first.get().catalog, 'movie:603')).not.toContain('мой');
    expect(first.get().unsaved).toBe(0);
  });
});
