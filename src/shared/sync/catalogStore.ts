import { fix } from '../domain/catalog';
import type { Catalog, Recipe } from '../domain/types';
import { GithubError, type GithubClient } from '../github/client';
import type { Kv } from '../storage/kv';
import { createStore } from '../store/store';

export type SyncLabel =
  '' | 'Загружаю…' | 'Сохраняю…' | 'Нет связи' | 'Не сохранено';

export interface CatalogState {
  catalog: Catalog;
  sha: string | null;
  sync: SyncLabel;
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
}

const LOCAL_ONLY =
  'Сохранено только на этом устройстве — добавьте токен GitHub в настройках';
const GAVE_UP = 'Не удалось сохранить, попробуйте ещё раз';
const ATTEMPTS = 4;

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The catalog on screen = the latest copy from GitHub with the changes that
 * are not saved yet applied on top. Saves run one at a time: each pulls the
 * fresh copy, re-applies its recipe and pushes with that sha.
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
    sync: '',
  });
  // The latest copy known to be on GitHub: what the screen falls back to when a save fails.
  let base: Catalog = store.get().catalog;
  let baseSha = store.get().sha;
  let remote: GithubClient | null = null;
  let pending: Pending[] = [];
  let saving = 0;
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
  const commit = (catalog: Catalog, sha: string | null) => {
    kv.set('data', catalog);
    kv.set('sha', sha);
    store.set((s) => ({ ...s, catalog, sha }));
  };
  const setSync = (sync: SyncLabel) =>
    store.set((s) => (s.sync === sync ? s : { ...s, sync }));
  const settle = (result: SyncLabel) =>
    setSync(saving > 0 ? 'Сохраняю…' : result);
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
    if (!client) {
      settle('');
      return;
    }
    const started = epoch;
    setSync('Загружаю…');
    try {
      const { catalog, sha } = await client.pull();
      if (started !== epoch) return settle('');
      base = catalog;
      baseSha = sha;
      commit(withPending(catalog), sha);
      settle('');
    } catch (e) {
      notify(errorText(e));
      settle('Нет связи');
    }
  }

  async function save(entry: Pending, client: GithubClient, started: number) {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const pulled = await client.pull();
      if (started === epoch) {
        base = pulled.catalog;
        baseSha = pulled.sha;
      }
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

  return {
    get: store.get,
    subscribe: store.subscribe,

    change(recipe, message, { quiet = false } = {}) {
      const catalog = structuredClone(store.get().catalog);
      recipe(catalog);
      commit(catalog, store.get().sha);
      const client = remote;
      if (!client) {
        if (!quiet) notify(LOCAL_ONLY);
        return;
      }
      const entry: Pending = { recipe, message };
      const started = epoch;
      pending = [...pending, entry];
      saving++;
      setSync('Сохраняю…');
      void enqueue(async () => {
        try {
          await save(entry, client, started);
          saving--;
          settle('');
        } catch (e) {
          pending = pending.filter((p) => p !== entry);
          // Show the last copy from GitHub at once: the pull below may fail too (no network).
          if (started === epoch) commit(withPending(base), baseSha);
          saving--;
          if (quiet) return settle('');
          notify(errorText(e));
          setSync('Не сохранено');
          await pullNow();
        }
      });
    },

    refresh: () => enqueue(pullNow),

    setRemote(next) {
      remote = next;
      epoch++;
    },

    reset() {
      epoch++;
      pending = [];
      base = fix({});
      baseSha = null;
      commit(fix({}), null);
    },

    busy: () => saving > 0,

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
