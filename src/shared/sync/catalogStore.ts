import { fix } from '../domain/catalog';
import type { Catalog, Recipe } from '../domain/types';
import { GithubError, type GithubClient } from '../github/client';
import type { Kv } from '../storage/kv';
import { createStore } from '../store/store';

export interface CatalogState {
  catalog: Catalog;
  sha: string | null;
  /** Changes a save has failed for: on screen, not on GitHub, until `retry` sends them. */
  unsaved: number;
  /** Чьи записи были в каталоге, когда он первый раз пришёл с GitHub; нет — ещё не пришёл. */
  firstIds?: ReadonlySet<string>;
}

export interface CatalogStore {
  get(): CatalogState;
  subscribe(listener: () => void): () => void;
  /**
   * `quiet`: a change the user did not ask to save (a query of the search) says nothing
   * where there is no GitHub to save it to, nor when the save fails: it is dropped.
   */
  change(recipe: Recipe, message: string, opts?: { quiet?: boolean }): void;
  refresh(): Promise<void>;
  /** Sends the unsaved changes again, in their order. */
  retry(): void;
  setRemote(remote: GithubClient | null): void;
  /** Empty catalog, sha = null, persisted. */
  reset(): void;
  /** Saves are queued or running. */
  busy(): boolean;
  /** Resolves when the queue is empty. */
  idle(): Promise<void>;
  /** Resolves once the first pull has ended, with the catalog or without. */
  firstPull(): Promise<void>;
}

interface Pending {
  recipe: Recipe;
  message: string;
  /** Not asked for by the user: a failed save drops it, and says nothing. */
  quiet: boolean;
  /** Where it goes, and the epoch it was sent in: a retry takes today's. */
  client: GithubClient;
  started: number;
  /** Its save, or the save of one before it, has failed: it waits for `retry`. */
  stalled: boolean;
}

const LOCAL_ONLY =
  'Сохранено только на этом устройстве — добавьте токен GitHub в настройках';
const GAVE_UP = 'Не удалось сохранить, попробуйте ещё раз';
const ATTEMPTS = 4;

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The catalog on screen = the latest copy from GitHub with the changes that
 * are not saved yet applied on top. Saves run one at a time, in the order of the changes:
 * each pulls the fresh copy, re-applies its recipe and pushes with that sha. A change whose
 * save fails stays on screen, and the ones behind it wait with it (`unsaved`): sent before
 * it, a later change would be overwritten by the earlier one's retry.
 */
export function createCatalogStore(opts: {
  kv: Kv;
  notify: (text: string) => void;
}): CatalogStore {
  const { kv, notify } = opts;
  const savedSha = kv.get<unknown>('sha', null);
  const store = createStore<CatalogState>({
    catalog: fix(kv.get<unknown>('data', {})),
    sha: typeof savedSha === 'string' ? savedSha : null,
    unsaved: 0,
  });
  // The latest copy known to be on GitHub: what the unsaved changes lie over.
  let base: Catalog = store.get().catalog;
  let baseSha = store.get().sha;
  let firstIds: ReadonlySet<string> | undefined;
  let remote: GithubClient | null = null;
  // In the order they were made; the stalled ones, if any, are all of them.
  let pending: Pending[] = [];
  let draining = false;
  // Bumped by reset() and setRemote(): results of older requests are dropped.
  let epoch = 0;
  let queue: Promise<void> = Promise.resolve();
  let pulledOnce!: () => void;
  const firstPull = new Promise<void>((resolve) => (pulledOnce = resolve));

  const withPending = (from: Catalog) => {
    const c = structuredClone(from);
    for (const p of pending) p.recipe(c);
    return c;
  };
  const stalled = () => pending.filter((p) => p.stalled);
  const saving = () => pending.some((p) => !p.stalled);
  const commit = (catalog: Catalog, sha: string | null) => {
    const unsaved = stalled().length;
    // The disk does not keep a change that may never be saved: a reload has no recipe to
    // send it with, and would show it as saved.
    kv.set('data', unsaved ? base : catalog);
    kv.set('sha', sha);
    store.set((s) => ({ ...s, catalog, sha, unsaved, firstIds }));
  };
  /** Свежая копия с GitHub: поверх неё лягут несохранённые правки. */
  const took = (pulled: { catalog: Catalog; sha: string | null }) => {
    base = pulled.catalog;
    baseSha = pulled.sha;
    firstIds ??= new Set(base.items.map((i) => i.id));
  };
  const enqueue = (job: () => Promise<void>) => {
    const run = queue.then(job);
    queue = run.catch(() => {});
    return run;
  };

  async function pullNow() {
    try {
      await pull();
    } finally {
      pulledOnce();
    }
  }

  async function pull() {
    const client = remote;
    if (!client) return;
    const started = epoch;
    try {
      const pulled = await client.pull();
      if (started !== epoch) return;
      took(pulled);
      commit(withPending(base), baseSha);
    } catch (e) {
      notify(errorText(e));
    }
  }

  async function save(entry: Pending) {
    const { client, started } = entry;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const pulled = await client.pull();
      if (started === epoch) took(pulled);
      const fresh = structuredClone(pulled.catalog);
      entry.recipe(fresh);
      try {
        const { sha } = await client.push(fresh, pulled.sha, entry.message);
        pending = pending.filter((p) => p !== entry);
        if (started === epoch) {
          base = fresh;
          baseSha = sha;
          commit(withPending(fresh), sha);
        }
        return;
      } catch (e) {
        const conflict =
          e instanceof GithubError && (e.status === 409 || e.status === 422);
        if (!conflict) throw e;
      }
    }
    throw new Error(GAVE_UP);
  }

  /** Saves the changes one by one, the oldest first, until none is left or one fails. */
  async function drain() {
    for (;;) {
      const entry = pending[0];
      if (!entry || entry.stalled) break;
      try {
        await save(entry);
      } catch (e) {
        if (entry.quiet) {
          pending = pending.filter((p) => p !== entry);
          if (entry.started === epoch) commit(withPending(base), baseSha);
          continue;
        }
        // Dropped by a reset meanwhile: nothing to keep.
        const kept = pending.includes(entry);
        for (const p of pending) p.stalled = true;
        draining = false;
        if (entry.started === epoch) commit(withPending(base), baseSha);
        else store.set((s) => ({ ...s, unsaved: stalled().length }));
        if (!kept) return;
        notify(errorText(e));
        // What GitHub has now, under the unsaved changes; without the network, no use asking.
        if (!(e instanceof GithubError && e.status === 0)) await pullNow();
        return;
      }
    }
    draining = false;
  }

  const send = () => {
    if (draining) return;
    draining = true;
    void enqueue(drain);
  };

  /** The stalled changes go again, to the remote of now. */
  const revive = (client: GithubClient) => {
    for (const p of pending) {
      if (!p.stalled) continue;
      p.stalled = false;
      p.client = client;
      p.started = epoch;
    }
  };

  return {
    get: store.get,
    subscribe: store.subscribe,

    change(recipe, message, { quiet = false } = {}) {
      const catalog = structuredClone(store.get().catalog);
      recipe(catalog);
      const client = remote;
      if (!client) {
        commit(catalog, store.get().sha);
        if (!quiet) notify(LOCAL_ONLY);
        return;
      }
      // A new change takes the unsaved ones along, before itself.
      revive(client);
      pending = [
        ...pending,
        { recipe, message, quiet, client, started: epoch, stalled: false },
      ];
      commit(catalog, store.get().sha);
      send();
    },

    refresh: () => enqueue(pullNow),

    retry() {
      const client = remote;
      if (!client || !stalled().length) return;
      revive(client);
      commit(store.get().catalog, store.get().sha);
      send();
    },

    setRemote(next) {
      remote = next;
      epoch++;
      // Without a remote the unsaved changes are the device's own, as any change then.
      if (!next && stalled().length) {
        pending = pending.filter((p) => !p.stalled);
        commit(store.get().catalog, store.get().sha);
      }
    },

    reset() {
      epoch++;
      pending = [];
      base = fix({});
      baseSha = null;
      firstIds = undefined;
      commit(fix({}), null);
    },

    busy: saving,

    firstPull: () => firstPull,

    async idle() {
      let current: Promise<void>;
      do {
        current = queue;
        await current;
      } while (current !== queue);
    },
  };
}
