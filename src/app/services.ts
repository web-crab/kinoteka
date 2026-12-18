import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, timeoutManager } from '@tanstack/react-query';
import type { Persister } from '@tanstack/react-query-persist-client';
import { del, get, set } from 'idb-keyval';
import type { Backend } from '../backend';
import { DEFAULT_REPO } from '../shared/domain/labels';
import {
  normalizeView,
  pruneView,
  withoutTags,
} from '../shared/domain/filters';
import { readRecent, type Recent } from '../shared/domain/recent';
import type { Cfg, View } from '../shared/domain/types';
import { createKv, type Kv } from '../shared/storage/kv';
import { createStore, persistTo, type Store } from '../shared/store/store';
import {
  createCatalogStore,
  type CatalogStore,
} from '../shared/sync/catalogStore';
import { TmdbError } from '../shared/tmdb/client';
import { longTimers } from './queryCache';

export interface ToastMsg {
  id: number;
  text: string;
}

export interface Services {
  backend: Backend;
  kv: Kv;
  config: Store<Cfg>;
  view: Store<View>;
  /** The search history of this browser. */
  recent: Store<Recent>;
  /** Whether the search is the place; its query waits while a list is shown. */
  searching: Store<boolean>;
  catalog: CatalogStore;
  toasts: Store<ToastMsg | null>;
  notify(text: string): void;
  queryClient: QueryClient;
  /** IndexedDB copy of the TMDB cache; null in tests and without IndexedDB. */
  persister: Persister | null;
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
  const searching = createStore(false);
  persistTo(config, kv, 'cfg');
  // Tags chosen in the search stay out of storage: a reload opens the list, without them.
  view.subscribe(() =>
    kv.set('view', searching.get() ? withoutTags(view.get()) : view.get()),
  );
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

  // Before the client: every timer of the cache goes through it.
  timeoutManager.setTimeoutProvider(longTimers);
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: WEEK,
        retry: retryOnce,
        refetchOnWindowFocus: false,
        // Run even when the browser says offline: a failed fetch becomes «Нет связи с TMDB»
        // instead of a query paused forever behind a skeleton.
        networkMode: 'always',
      },
    },
  });
  // A new TMDB key: what failed with the old one is asked again («Сохранить» refreshes
  // the search too). A new OMDb key: the cards without OMDb's answer.
  const apiKeys = () => {
    const cfg = config.get();
    return { tmdb: cfg.tmdb, omdb: cfg.omdb ?? '' };
  };
  let keys = apiKeys();
  config.subscribe(() => {
    const next = apiKeys();
    if (next.tmdb !== keys.tmdb) {
      void queryClient.resetQueries({
        predicate: (q) =>
          q.state.status === 'error' &&
          (q.queryKey[0] === 'tmdb' || q.queryKey[0] === 'card'),
      });
    }
    if (next.omdb !== keys.omdb) {
      void queryClient.invalidateQueries({
        queryKey: ['card'],
        predicate: (q) =>
          !(q.state.data as { omdb?: unknown } | undefined)?.omdb,
      });
    }
    keys = next;
  });
  const persist = opts.persist ?? typeof indexedDB !== 'undefined';
  const persister = persist
    ? createAsyncStoragePersister({
        storage: {
          getItem: (key) => get<string>(key),
          setItem: (key, value) => set(key, value),
          removeItem: (key) => del(key),
        },
        key: `${backend.kvPrefix}tmdb`,
      })
    : null;

  return {
    backend,
    kv,
    config,
    view,
    recent,
    searching,
    catalog,
    toasts,
    notify,
    queryClient,
    persister,
    async clearTmdbCache() {
      queryClient.clear();
      try {
        await persister?.removeClient();
      } catch {
        /* IndexedDB unavailable */
      }
    },
  };
}
