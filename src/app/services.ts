import { QueryClient } from '@tanstack/react-query';
import type { Backend } from '../backend';
import { DEFAULT_REPO } from '../shared/domain/labels';
import { normalizeView } from '../shared/domain/filters';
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
  /** Своё время на экране тост уже отстоял: текст остаётся, чтобы погаснуть плавно. */
  done?: boolean;
}

/** Сколько тост виден. */
export const TOAST_MS = 2600;

export interface Services {
  backend: Backend;
  kv: Kv;
  config: Store<Cfg>;
  /** Последний список: его показывает пустой адрес. */
  view: Store<View>;
  /** История поиска этого браузера. */
  recent: Store<Recent>;
  catalog: CatalogStore;
  toasts: Store<ToastMsg | null>;
  notify(text: string): void;
  queryClient: QueryClient;
  /** Память IMDb на устройстве: IndexedDB, в dev и тестах — память страницы. */
  memoryDisk: MemoryDisk;
  /** follow.json на устройстве, так же. */
  followDisk: MemoryDisk;
  /**
   * Копия кэша запросов, прочитанная из IndexedDB и дальше обновляемая; null — без
   * диска (dev, тесты). Первый кадр её не ждёт, ждут запросы и загрузчики окон
   * (App, router.tsx): медленный диск — не дольше секунды.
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
  };
}

// Ответ TMDB вроде 401 или 404 со второй попытки не изменится.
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
  // Срок тоста — один на всё приложение: у каждого листа своя область тоста, и та,
  // что появилась позже, показала бы давно погасший текст заново.
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const notify = (text: string) => {
    const id = ++toastId;
    toasts.set({ id, text });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toasts.set((t) => (t?.id === id ? { ...t, done: true } : t));
    }, TOAST_MS);
  };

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

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Не дольше 24,8 дня: таймер браузера длиннее срабатывает сразу.
        gcTime: WEEK,
        retry: retryOnce,
        refetchOnWindowFocus: false,
        // Запрос идёт, даже когда браузер говорит «нет сети»: упавший fetch станет «Нет связи
        // с TMDB», а не запросом, навсегда застывшим за скелетоном.
        networkMode: 'always',
      },
    },
  });
  // Новый ключ TMDB: уходит то, что упало со старым («Сохранить» обновляет и поиск).
  // Новый ключ OMDb: ответы OMDb без оценки или награды. Их выбрасывают, а не спрашивают
  // здесь заново: запрос на экране держит старый клиент, пока React не отрисует с новым,
  // и тогда спросит сам, уже с новым ключом.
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
  // `npm run dev` держит кэш в памяти: фейковые ответы приходят сразу, а перезагрузка
  // показывает то, что код собирает сейчас, а не копию от старой версии или другой ветки.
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
    followDisk: persist
      ? idbMemoryDisk(backend.kvPrefix, 'follow')
      : inMemoryDisk(),
    restored,
    async clearTmdbCache() {
      if (disk) await disk.clear();
      else queryClient.clear();
    },
  };
}
