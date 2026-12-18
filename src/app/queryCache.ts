import {
  defaultShouldDehydrateQuery,
  type Query,
  type TimeoutProvider,
} from '@tanstack/react-query';

export const MONTH = 30 * 24 * 60 * 60 * 1000;

/** The longest delay a browser timer takes, about 24.8 days: a longer one fires at once. */
const MAX_DELAY = 2 ** 31 - 1;

/**
 * TanStack Query's timers, their delays cut to what a browser can wait: a month of
 * gcTime or staleTime waits 24.8 days instead of firing at once.
 */
export const longTimers: TimeoutProvider<number> = {
  setTimeout: (run, delay) =>
    window.setTimeout(run, Math.min(delay, MAX_DELAY)),
  clearTimeout: (id) => window.clearTimeout(id),
  setInterval: (run, delay) =>
    window.setInterval(run, Math.min(delay, MAX_DELAY)),
  clearInterval: (id) => window.clearInterval(id),
};

/** Only answers younger than a month are written to the disk: older ones fall away. */
export const keepOnDisk = (query: Query): boolean =>
  defaultShouldDehydrateQuery(query) &&
  Date.now() - query.state.dataUpdatedAt < MONTH;

/** The TMDB, OMDb and Wikidata answers in IndexedDB: a month since the last visit. */
export const persistOptions = {
  maxAge: MONTH,
  buster: 'v1',
  dehydrateOptions: { shouldDehydrateQuery: keepOnDisk },
};
