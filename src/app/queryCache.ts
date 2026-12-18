import {
  dehydrate,
  hydrate,
  type DehydratedState,
  type Query,
  type QueryClient,
} from '@tanstack/react-query';
import { del, get, set } from 'idb-keyval';
import { idle } from '../shared/lib/idle';

const MONTH = 30 * 24 * 60 * 60 * 1000;
/** Raised when what is saved changes shape: an older copy is then not read. */
const VERSION = 2;
/** Of the windows (films, people) the disk keeps the newest. */
const WINDOWS = 20;
/** A change is saved a second after it. */
const DELAY = 1000;

/** Where the copy lives: IndexedDB through idb-keyval; a stand-in in tests. */
export interface DiskStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

const indexedDb: DiskStore = { get, set, del };

interface Saved {
  version: number;
  state: DehydratedState;
}

const isWindow = (key: readonly unknown[]) =>
  key[0] === 'tmdb' && (key[1] === 'title' || key[1] === 'person');

// A search changes with every letter: it stays in memory.
const isKept = (key: readonly unknown[]) =>
  key[0] === 'card' ||
  key[0] === 'wikidata' ||
  (key[0] === 'tmdb' && key[1] !== 'search');

const young = (updatedAt: number) => Date.now() - updatedAt < MONTH;

/**
 * What the disk keeps: cards, top lists, awards and opened windows, answered less than a
 * month ago. A window only fetched ahead, on a hover, stays in memory.
 */
export const keepOnDisk = (query: Query): boolean =>
  isKept(query.queryKey) &&
  !(isWindow(query.queryKey) && query.meta?.prefetched) &&
  query.state.status === 'success' &&
  young(query.state.dataUpdatedAt);

/** The cache as the disk keeps it: of the windows, the newest only. */
export function forDisk(client: QueryClient): DehydratedState {
  const state = dehydrate(client, { shouldDehydrateQuery: keepOnDisk });
  const windows = state.queries
    .filter((q) => isWindow(q.queryKey))
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
    .slice(0, WINDOWS);
  return {
    ...state,
    queries: [
      ...state.queries.filter((q) => !isWindow(q.queryKey)),
      ...windows,
    ],
  };
}

/**
 * The query cache on the disk, under `${prefix}cache`. `restore` reads it before the first
 * render, so cards show their scores at once, and from then on saves a change a second
 * after it, when the browser is idle: never inside a hover or a render. When the page goes
 * to the background (another tab, the phone locked), what waits is written at once.
 */
export function diskCache(
  client: QueryClient,
  prefix: string,
  store: DiskStore = indexedDb,
) {
  const key = `${prefix}cache`;
  let pending = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    if (!pending) return;
    pending = false;
    clearTimeout(timer);
    const saved: Saved = { version: VERSION, state: forDisk(client) };
    store.set(key, saved).catch(() => {});
  };
  return {
    async restore(): Promise<void> {
      try {
        // The old copy: the whole cache as one string.
        store.del(`${prefix}tmdb`).catch(() => {});
        const saved = (await store.get(key)) as Saved | undefined;
        if (saved?.version === VERSION) {
          const queries = saved.state.queries.filter((q) =>
            young(q.state.dataUpdatedAt),
          );
          hydrate(client, { ...saved.state, queries });
        }
      } catch {
        // No IndexedDB (a private window): the cache starts empty.
      }
      client.getQueryCache().subscribe((event) => {
        const changed =
          event.type === 'removed' ||
          (event.type === 'updated' && event.action.type === 'success') ||
          // A window opened with data already there (fetched on a hover): no answer
          // comes, but now it belongs on the disk.
          (event.type === 'observerAdded' &&
            isWindow(event.query.queryKey) &&
            event.query.state.status === 'success');
        if (!changed || pending || !isKept(event.query.queryKey)) return;
        pending = true;
        timer = setTimeout(() => idle(save), DELAY);
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') save();
      });
    },
    async clear(): Promise<void> {
      client.clear();
      pending = false;
      clearTimeout(timer);
      try {
        await store.del(key);
      } catch {
        // IndexedDB unavailable: nothing was saved.
      }
    },
  };
}
