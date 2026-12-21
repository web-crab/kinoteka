import { rezkaHost } from '../shared/domain/rezka';
import { QueryClient } from '@tanstack/react-query';
import type { Backend } from '../backend';
import { DEFAULT_REPO } from '../shared/domain/labels';
import { normalizeView, pruneView } from '../shared/domain/filters';
import { readRecent, type Recent } from '../shared/domain/recent';
import type { Cfg, View } from '../shared/domain/types';
import { createKv, type Kv } from '../shared/storage/kv';
import { createStore, persistTo, type Store } from '../shared/store/store';
import {
  createCatalogStore,
  type CatalogStore,
} from '../shared/sync/catalogStore';
import {
  idbMemoryDisk,
  inMemoryDisk,
  type MemoryDisk,
} from '../shared/memory/store';
import { TmdbError } from '../shared/tmdb/client';
import { diskCache } from './queryCache';

export interface ToastMsg {
  id: number;
  text: string;
}

export interface Services {
  backend: Backend;
  kv: Kv;
  config: Store<Cfg>;
  /** The last list: what the bare address shows. */
  view: Store<View>;
  /** The search history of this browser. */
  recent: Store<Recent>;
  catalog: CatalogStore;
  toasts: Store<ToastMsg | null>;
  notify(text: string): void;
  queryClient: QueryClient;
  /** The IMDb memory on the device: IndexedDB, or the page's memory in dev and tests. */
  memoryDisk: MemoryDisk;
  /**
   * The copy of the query cache read from IndexedDB, kept up to date from then on; null
   * without a disk (dev, tests). The first frame does not wait for it, the queries and the
   * windows' loaders do (App, router.tsx): a slow disk no longer than a second.
   */
  restored: Promise<void> | null;
  clearTmdbCache(): Promise<void>;
}

const WEEK = 7 * 24 * 60 * 60 * 1000;

function readCfg(raw: unknown): Cfg {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    tmdb: text(o.tmdb),
    gh: text(o.gh),
    repo: text(o.repo) || DEFAULT_REPO,
    omdb: text(o.omdb),
    rezka: rezkaHost(text(o.rezka)),
  };
}

// A TMDB answer like 401 or 404 will not change on a second try.
const retryOnce = (failures: number, error: Error) =>
  failures < 1 &&
  !(error instanceof TmdbError && error.status >= 400 && error.status < 500);

export function createServices(
  backend: Backend,
  opts: { storage?: Storage; persist?: boolean } = {},
): Services {
  const kv = createKv(backend.kvPrefix, opts.storage);
  const config = createStore(readCfg(kv.get<unknown>('cfg', null)));
  const view = createStore(normalizeView(kv.get<unknown>('view', null)));
  persistTo(config, kv, 'cfg');
  persistTo(view, kv, 'view');
  const recent = createStore(readRecent(kv.get<unknown>('recent', null)));
  persistTo(recent, kv, 'recent');

  const toasts = createStore<ToastMsg | null>(null);
  let toastId = 0;
  const notify = (text: string) => toasts.set({ id: ++toastId, text });

  const catalog = createCatalogStore({ kv, notify });
  let remoteKey: string | null = null;
  const syncRemote = () => {
    const cfg = config.get();
    const key = `${cfg.gh}\n${cfg.repo}`;
    if (key === remoteKey) return;
    remoteKey = key;
    catalog.setRemote(backend.github(cfg));
  };
  syncRemote();
  config.subscribe(syncRemote);
  catalog.subscribe(() => view.set((v) => pruneView(v, catalog.get().catalog)));

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Not longer than 24.8 days: a longer browser timer fires at once.
        gcTime: WEEK,
        retry: retryOnce,
        refetchOnWindowFocus: false,
        // Run even when the browser says offline: a failed fetch becomes «Нет связи с TMDB»
        // instead of a query paused forever behind a skeleton.
        networkMode: 'always',
      },
    },
  });
  // A new TMDB key: what failed with the old one goes («Сохранить» refreshes the search
  // too). A new OMDb key: OMDb's answers without a score or an award. They are dropped, not asked
  // again here: a query on screen still holds the old client until React renders with
  // the new one, and then it asks anew, with the new key.
  const apiKeys = () => {
    const cfg = config.get();
    return { tmdb: cfg.tmdb, omdb: cfg.omdb ?? '' };
  };
  let keys = apiKeys();
  config.subscribe(() => {
    const next = apiKeys();
    if (next.tmdb !== keys.tmdb) {
      queryClient.removeQueries({
        predicate: (q) =>
          q.state.status === 'error' && q.queryKey[0] === 'tmdb',
      });
    }
    if (next.omdb !== keys.omdb) {
      queryClient.removeQueries({
        queryKey: ['omdb'],
        predicate: (q) =>
          !(q.state.data as { info?: unknown } | undefined)?.info,
      });
    }
    keys = next;
  });
  // `npm run dev` keeps the cache in memory: its fake answers come at once, and a reload
  // shows what the code maps now, not a copy written by an older version or another branch.
  const persist =
    opts.persist ??
    (import.meta.env.MODE !== 'development' &&
      typeof indexedDB !== 'undefined');
  const disk = persist ? diskCache(queryClient, backend.kvPrefix) : null;
  const restored = disk
    ? Promise.race([
        disk.restore(),
        new Promise<void>((done) => setTimeout(done, 1000)),
      ])
    : null;

  return {
    backend,
    kv,
    config,
    view,
    recent,
    catalog,
    toasts,
    notify,
    queryClient,
    memoryDisk: persist ? idbMemoryDisk(backend.kvPrefix) : inMemoryDisk(),
    restored,
    async clearTmdbCache() {
      if (disk) await disk.clear();
      else queryClient.clear();
    },
  };
}
