import { describe, expect, it, vi } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { addTag, fix, setStatus } from '../domain/catalog';
import type { Catalog, Recipe } from '../domain/types';
import { GithubError, type GithubClient, type Pulled } from '../github/client';
import { createKv } from '../storage/kv';
import { MemoryStorage } from '../storage/memory';
import { createCatalogStore, type SyncLabel } from './catalogStore';

const LOCAL_ONLY =
  'Сохранено только на этом устройстве — добавьте токен GitHub в настройках';
const now = '2026-12-16T12:00:00.000Z';

/** A data repo in memory: pull/push behave like the Contents API, including 409 on a stale sha. */
class FakeRemote implements GithubClient {
  catalog: Catalog;
  sha: string | null;
  version = 1;
  pulls = 0;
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

  async pull(): Promise<Pulled> {
    this.pulls++;
    if (this.pullErrors.length) throw this.pullErrors.shift();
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
  const labels: SyncLabel[] = [];
  let last = store.get().sync;
  store.subscribe(() => {
    const { sync } = store.get();
    if (sync !== last) labels.push((last = sync));
  });
  return { store, kv, notes, labels };
}

const tagsOf = (c: Catalog, id: string) =>
  c.items.find((i) => i.id === id)?.tags;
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
    expect(store.get().sync).toBe('');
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
    const { store, notes, labels } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'x'), '+#x: Матрица', { quiet: true });
    await store.idle();
    expect(notes).toEqual([]);
    expect(labels).toEqual(['Сохраняю…', '']);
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
      sync: '',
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
    const { store, notes, labels } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'новый'), '+#новый: Матрица');
    await store.idle();
    expect(remote.pushes).toHaveLength(4);
    expect(notes).toEqual(['Не удалось сохранить, попробуйте ещё раз']);
    expect(tagsOf(store.get().catalog, 'movie:603')).toEqual(['пересмотреть']);
    expect(labels).toEqual(['Сохраняю…', 'Не сохранено', 'Загружаю…', '']);
  });

  it('without network a failed change leaves the screen and storage at once, even when the pull after it fails too', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const offline = () => new GithubError(0, 'Нет связи с GitHub');
    remote.pullErrors = [offline(), offline()];
    const hold = deferred();
    remote.pushHolds = [hold.promise];
    const { store, kv, labels } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'офлайн'), '+#офлайн: Матрица');
    store.change(addTag('movie:550', 'следом'), '+#следом: Бойцовский клуб');
    await vi.waitFor(() => expect(remote.pushes).toHaveLength(1));
    expect(tagsOf(store.get().catalog, 'movie:603')).toEqual(['пересмотреть']);
    expect(tagsOf(kv.get('data', catalog()), 'movie:603')).toEqual([
      'пересмотреть',
    ]);
    expect(tagsOf(store.get().catalog, 'movie:550')).toContain('следом');
    expect(labels.slice(0, 3)).toEqual([
      'Сохраняю…',
      'Не сохранено',
      'Загружаю…',
    ]);
    hold.resolve();
    await store.idle();
    expect(tagsOf(store.get().catalog, 'movie:603')).toEqual(['пересмотреть']);
    expect(tagsOf(remote.catalog, 'movie:550')).toContain('следом');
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
    expect(store.get()).toEqual({ catalog: elsewhere, sha: 's1', sync: '' });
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
    store.change(setStatus(arcane, 'meh', 'animseries', now), 'Пойдет: Аркейн');
    await store.idle();
    expect(
      remote.pushes[0]!.catalog.items.find((i) => i.id === 'tv:94605'),
    ).toMatchObject({ status: 'meh', from: 'rezka:топчики', updated: now });
  });

  it('busy() is true while saving; sync is «Сохраняю…» and then empty', async () => {
    const remote = new FakeRemote(catalog(), 's1');
    const hold = deferred();
    remote.pushHolds = [hold.promise];
    const { store } = setup({ saved: catalog(), remote });
    store.change(addTag('movie:603', 'a'), 'm1');
    expect(store.busy()).toBe(true);
    expect(store.get().sync).toBe('Сохраняю…');
    hold.resolve();
    await store.idle();
    expect(store.busy()).toBe(false);
    expect(store.get().sync).toBe('');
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
    const { store, kv, labels } = setup({
      saved: catalog(),
      savedSha: 's0',
      remote,
    });
    await store.refresh();
    expect(store.get()).toEqual({ catalog: elsewhere, sha: 's7', sync: '' });
    expect(kv.get('data', null)).toEqual(elsewhere);
    expect(kv.get('sha', null)).toBe('s7');
    expect(labels).toEqual(['Загружаю…', '']);
  });

  it('failure keeps the saved catalog, sets «Нет связи» and notifies the error', async () => {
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
      sync: 'Нет связи',
    });
    expect(notes).toEqual(['Нет связи с GitHub']);
  });

  it('does nothing without a remote', async () => {
    const { store, notes } = setup({ saved: catalog(), savedSha: 's0' });
    await store.refresh();
    expect(store.get()).toEqual({ catalog: catalog(), sha: 's0', sync: '' });
    expect(notes).toEqual([]);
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
