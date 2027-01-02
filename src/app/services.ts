import { QueryClient } from '@tanstack/react-query';
import type { Backend } from '../backend';
import { DEFAULT_REPO } from '../shared/domain/labels';
import type { Cfg } from '../shared/domain/types';
import { hasKeys } from '../shared/keys';
import { idbReviews, type ReviewsDisk } from '../shared/kinopoisk/disk';
import { createKv, type Kv } from '../shared/storage/kv';
import { createStore, persistTo, type Store } from '../shared/store/store';
import {
  createCatalogStore,
  type CatalogStore,
} from '../shared/sync/catalogStore';
import {
  idbDisk,
  idbMemoryDisk,
  inMemoryDisk,
  type FileDisk,
  type SavedMemory,
  type SavedText,
} from '../shared/memory/store';
import { TmdbError } from '../shared/tmdb/client';
import { diskCache } from './queryCache';

/** Значок тоста: запись легла в «Напотом», ушла оттуда или сбой. */
export type ToastMark = 'later' | 'left' | 'trouble';

export interface ToastMsg {
  id: number;
  text: string;
  /** Отменить то, о чём тост сообщает: с ним в тосте стоит «Отменить», везде одна и та же. */
  undo?: () => void;
  /** Слова зовут в настройки: с ними в тосте стоит дорога туда, в меню её нет. */
  settings?: boolean;
  mark?: ToastMark;
  /** Своё время на экране тост уже отстоял: текст остаётся, чтобы погаснуть плавно. */
  done?: boolean;
}

/** Сколько тост виден, самое малое. */
export const TOAST_MS = 2600;

/** Заметить тост и прочесть: слова о сбое длиннее «Сохранено», а сказаны один раз. */
const readMs = (text: string) => Math.max(TOAST_MS, 1200 + text.length * 65);

/** Тост с кнопкой: его надо успеть прочесть и нажать. */
export const UNDO_TOAST_MS = 6000;

export interface Services {
  backend: Backend;
  kv: Kv;
  config: Store<Cfg>;
  catalog: CatalogStore;
  toasts: Store<ToastMsg | null>;
  notify(
    text: string,
    more?: Pick<ToastMsg, 'undo' | 'settings' | 'mark'>,
  ): void;
  /** Тост гаснет сейчас: сделано то, о чём он просил. */
  hideToast(): void;
  /** Тост ждёт, пока на его кнопке указатель или фокус; отпустили — гаснет в свой срок. */
  holdToast(held: boolean): void;
  queryClient: QueryClient;
  /** Память IMDb на устройстве: IndexedDB, в dev и тестах — память страницы. */
  memoryDisk: FileDisk<SavedMemory>;
  /** follow.json на устройстве, так же. */
  followDisk: FileDisk<SavedText>;
  /** Рецензии прочитанных фильмов; null — без диска (dev, тесты). */
  reviewsDisk: ReviewsDisk | null;
  /**
   * Копия кэша запросов, прочитанная из IndexedDB и дальше обновляемая; null — без
   * диска (dev, тесты). Первый кадр её не ждёт, ждут запросы и загрузчики страниц
   * (App, router.tsx): медленный диск — не дольше секунды.
   */
  restored: Promise<void> | null;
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
  const savedCfg = () => readCfg(kv.get<unknown>('cfg', null));
  const config = createStore(savedCfg());
  persistTo(config, kv, 'cfg');
  // Вход один на все вкладки: вошли, вышли или сменили ключ в соседней — и здесь тоже.
  window.addEventListener('storage', (e) => {
    if (e.key === `${backend.kvPrefix}cfg`) config.set(savedCfg());
  });
  // Остатки прежних версий сайта: недавно открытое из поиска и вид списка.
  kv.remove('recent');
  kv.remove('view');

  const toasts = createStore<ToastMsg | null>(null);
  let toastId = 0;
  // Срок тоста — один на всё приложение: у каждого листа своя область тоста, и та,
  // что появилась позже, показала бы давно погасший текст заново.
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const hideToast = () => toasts.set((t) => t && { ...t, done: true });
  const fade = (ms: number) => {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, ms);
  };
  const notify: Services['notify'] = (text, more = {}) => {
    const id = ++toastId;
    toasts.set({ id, text, ...more });
    const button = more.undo || more.settings;
    fade(button ? Math.max(UNDO_TOAST_MS, readMs(text)) : readMs(text));
  };
  const holdToast = (held: boolean) => {
    if (held) clearTimeout(toastTimer);
    else fade(UNDO_TOAST_MS);
  };

  const catalog = createCatalogStore({
    kv,
    // Каталог говорит только о сбоях: о том, что вышло, видно и так.
    notify: (text) => notify(text, { mark: 'trouble' }),
  });
  // null — не вошли.
  let remoteKey: string | null = null;
  const syncRemote = () => {
    const cfg = config.get();
    const key = hasKeys(cfg) ? `${cfg.gh}\n${cfg.repo}` : null;
    if (key === remoteKey) return;
    remoteKey = key;
    catalog.setRemote(key === null ? null : backend.github(cfg));
    if (key === null) forget();
    // При старте — раньше первой отрисовки: каталог не ждёт, пока React нарисует страницу.
    void catalog.refresh();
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
        // Этот режим выключает повтор при возвращении сети: без него ошибка так и стояла бы.
        refetchOnReconnect: true,
      },
    },
  });
  // Новый ключ TMDB: уходит то, что упало со старым («Сохранить» обновляет и поиск).
  // Его выбрасывают, а не спрашивают здесь заново: запрос на экране держит старый клиент,
  // пока React не отрисует с новым, и тогда спросит сам, уже с новым ключом.
  let tmdbKey = config.get().tmdb;
  config.subscribe(() => {
    const next = config.get().tmdb;
    if (next === tmdbKey) return;
    tmdbKey = next;
    queryClient.removeQueries({
      predicate: (q) => q.state.status === 'error' && q.queryKey[0] === 'tmdb',
    });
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

  const followDisk: FileDisk<SavedText> = persist
    ? idbDisk(`${backend.kvPrefix}follow`)
    : inMemoryDisk();
  const reviewsDisk = persist ? idbReviews(backend.kvPrefix) : null;

  /** Вышли, здесь или в соседней вкладке: личное уходит из памяти и с устройства. */
  function forget() {
    catalog.reset();
    // «Отменить» в тосте вернуло бы правку в каталог, которого здесь уже нет.
    hideToast();
    if (disk) void disk.clear();
    else queryClient.clear();
    void followDisk.drop();
    void reviewsDisk?.drop();
  }

  return {
    backend,
    kv,
    config,
    catalog,
    toasts,
    notify,
    hideToast,
    holdToast,
    queryClient,
    memoryDisk: persist ? idbMemoryDisk(backend.kvPrefix) : inMemoryDisk(),
    followDisk,
    reviewsDisk,
    restored,
  };
}
