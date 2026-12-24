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
/**
 * Raised when what a mapper returns changes, its fields or its values (OMDb's answer, a
 * window, awards): a copy written by the older code is then not read. Forgotten, the old
 * copy shows old answers for up to a month, or breaks the screen; a test guards it.
 * 5: a window holds its stills.
 * 6: no TMDB scores: a card's brief, a window and a list record go without them; no TMDB tops.
 * 7: a card holds TMDB's brief alone, OMDb's answer is a query of its own; a person's works
 *    go without TMDB's popularity.
 * 8: OMDb's answer goes without the IMDb id and score: the memory holds them.
 * 9: no cards: the memory gives what a card shows; a person's works are plain records.
 * 10: a window holds TMDB's countries and episode time alone: years, length and genres
 *     are its card's, from the memory.
 * 11: records go without the description, which nothing shows; an award holds its text,
 *     OMDb's answer is the award alone, a Wikidata category comes as shown.
 * 12: a window holds the plot, the trailer and a running series' season with its dated
 *     episodes.
 * 13: a person's window holds all the photos and the links out.
 * 19: an award goes without its text.
 * 20: a window's makers hold their roles, a series' writers are of its season; a person's
 *     tabs go by jobs.
 * 21: a series' window holds its seasons, and its creators and directors apart.
 */
export const VERSION = 21;
/** Of the windows (films, people) the disk keeps the ones opened last. */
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
  /** The windows opened last, the newest at the end: their queryHash. */
  opened: string[];
}

const isWindow = (key: readonly unknown[]) =>
  key[0] === 'tmdb' && (key[1] === 'title' || key[1] === 'person');

// What lasts: OMDb's answers (a series' Emmys), awards and windows. A search changes with every letter and stays in
// memory, as does any new kind of query until it is named here. The IMDb memory has a
// place of its own on the disk (src/shared/memory/store.ts).
const isKept = (key: readonly unknown[]) =>
  key[0] === 'omdb' ||
  (key[0] === 'wikidata' && key[1] === 'awards') ||
  isWindow(key);

const young = (updatedAt: number) => Date.now() - updatedAt < MONTH;

/**
 * What the disk keeps: OMDb's answers, awards and the windows opened last, answered less
 * than a month ago. A window only fetched ahead, on a hover or a focus, stays in memory.
 * A refetch that failed (no network) still holds its last answer: that answer is kept.
 */
export const keepOnDisk = (query: Query, opened: readonly string[]): boolean =>
  isKept(query.queryKey) &&
  (!isWindow(query.queryKey) || opened.includes(query.queryHash)) &&
  query.state.data !== undefined &&
  young(query.state.dataUpdatedAt);

/**
 * The cache as the disk keeps it. A failed refetch goes as its last answer, without the
 * error: read back, it shows that answer and is asked again (it stays invalidated).
 */
export function forDisk(
  client: QueryClient,
  opened: readonly string[],
): DehydratedState {
  const state = dehydrate(client, {
    shouldDehydrateQuery: (query) => keepOnDisk(query, opened),
  });
  return {
    ...state,
    queries: state.queries.map((q) => ({
      ...q,
      state: {
        ...q.state,
        status: 'success',
        error: null,
        fetchFailureReason: null,
      },
    })),
  };
}

/**
 * The query cache on the disk, under `${prefix}cache`. `restore` reads it before any query
 * runs (services.restored), so windows and awards come from it; from then on it saves a
 * change a second after it, when the browser is idle: never inside a hover or a render.
 * When the page goes to the background (another tab, the phone locked), what waits is
 * written at once.
 */
export function diskCache(
  client: QueryClient,
  prefix: string,
  store: DiskStore = indexedDb,
) {
  const key = `${prefix}cache`;
  let opened: string[] = [];
  let pending = false;
  const save = () => {
    if (!pending) return;
    pending = false;
    const saved: Saved = {
      version: VERSION,
      state: forDisk(client, opened),
      opened,
    };
    store.set(key, saved).catch(() => {});
  };
  return {
    async restore(): Promise<void> {
      try {
        const saved = (await store.get(key)) as Saved | undefined;
        if (saved?.version === VERSION) {
          opened = saved.opened;
          const queries = saved.state.queries.filter((q) =>
            young(q.state.dataUpdatedAt),
          );
          hydrate(client, { ...saved.state, queries });
        }
        // The old copy, the whole cache as one string: after the read, which the first
        // frame waits for.
        store.del(`${prefix}tmdb`).catch(() => {});
      } catch {
        // No IndexedDB (a private window): the cache starts empty.
      }
      client.getQueryCache().subscribe((event) => {
        const { query } = event;
        if (event.type === 'observerAdded' && isWindow(query.queryKey)) {
          // A window opened: the newest of those the disk keeps, even with nothing
          // fetched (its data came on a hover or from the disk).
          if (opened.at(-1) === query.queryHash) return;
          opened = [
            ...opened.filter((hash) => hash !== query.queryHash),
            query.queryHash,
          ].slice(-WINDOWS);
        } else if (
          event.type !== 'removed' &&
          !(event.type === 'updated' && event.action.type === 'success')
        ) {
          return;
        }
        if (pending || !keepOnDisk(query, opened)) return;
        pending = true;
        setTimeout(() => idle(save), DELAY);
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') save();
      });
    },
    async clear(): Promise<void> {
      client.clear();
      opened = [];
      try {
        await store.del(key);
      } catch {
        // IndexedDB unavailable: nothing was saved.
      }
    },
  };
}
