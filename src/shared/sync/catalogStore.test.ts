import { describe, expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { addTag, fix, removeItem, setStatus } from '../domain/catalog';
import type { Catalog, Recipe } from '../domain/types';
import { GithubError, type GithubClient, type Pulled } from '../github/client';
import { createKv } from '../storage/kv';
import { MemoryStorage } from '../storage/memory';
import { createCatalogStore } from './catalogStore';

const LOCAL_ONLY =
  'Сохранено только на этом устройстве — добавьте токен GitHub в настройках';
const now = '2026-12-16T12:00:00.000Z';

/** A data repo in memory: pull/push behave like the Contents API, including 409 on a stale sha. */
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

  /** Another device saves its own change. */
  writeElsewhere(recipe: Recipe) {
    recipe(this.catalog);
    this.sha = `elsewhere${++this.version}`;
  }

  /** The catalog store never reads the memory. */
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
    expect(tagsOf(kv.get('data', catalog()), 'movie:603')).toEqual([
      'пересмотреть',
      'новый',
    ]);
    expect(remote.pulls).toBe(0);
    await store.idle();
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
    // A reload would not have the recipe to save: the disk keeps what GitHub has.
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
    expect(store.get()).toEqual({ catalog: elsewhere, sha: 's7', unsaved: 0 });
    expect(kv.get('data', null)).toEqual(elsewhere);
    expect(kv.get('sha', null)).toBe('s7');
  });

  it('the same file on GitHub: nobody is told, nothing is written', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store, kv } = setup({ saved: catalog(), savedSha: 's1', remote });
    const before = store.get();
    const told = vi.fn();
    store.subscribe(told);
    const write = vi.spyOn(kv, 'set');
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

  it('a page closed before its save ended: the copy of the device is not taken for the file', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    remote.pushHolds = [new Promise(() => {})];
    const closed = setup({ saved: catalog(), savedSha: 's1', remote });
    closed.store.change(addTag('movie:603', 'недошедший'), 'm1');
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    const store = createCatalogStore({ kv: closed.kv, notify: () => {} });
    store.setRemote(remote);
    expect(tagsOf(store.get().catalog, 'movie:603')).toContain('недошедший');
    await store.refresh();
    expect(store.get().catalog).toEqual(remote.catalog);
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

  it('a pull with nothing new says nothing to its listeners', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const { store } = setup({ saved: catalog(), savedSha: 's1', remote });
    const listener = vi.fn();
    store.subscribe(listener);
    await store.refresh();
    expect(listener).not.toHaveBeenCalled();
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
