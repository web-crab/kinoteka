/* eslint-disable react-refresh/only-export-components -- a route and the component that reads its params belong together */
import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  redirect,
  type AnyRoute,
  type RouterHistory,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { PersonPage } from '../features/person/PersonPage';
import { PhotoViewer } from '../features/person/Photos';
import { Trailer } from '../features/title/Trailer';
import SettingsPage from '../features/settings/SettingsPage';
import TagsPage from '../features/tags/TagsPage';
import { StillViewer } from '../features/title/Stills';
import { readSeason, type SeasonSearch } from '../shared/domain/season';
import { TitlePage } from '../features/title/TitlePage';
import { readCatalogSearch } from '../shared/domain/place';
import { tmdbOf } from '../shared/sources';
import type { Media } from '../shared/domain/types';
import { personOptions, titleOptions } from '../shared/tmdb/windowQueries';
import { Shell } from './App';
import type { Services } from './services';
import { SheetHost } from './SheetHost';
import { WindowHost } from './WindowHost';

/** What every route sees: the services and their query client. */
export interface RouterContext {
  services: Services;
  queryClient: QueryClient;
}

const BASE = import.meta.env.BASE_URL;

/**
 * The catalog is the root: it stays under every window and sheet, and its place (the
 * list or the search, the type, the tags, the query) is the address's search.
 */
const rootRoute = createRootRouteWithContext<RouterContext>()({
  validateSearch: readCatalogSearch,
  component: Shell,
});

const catalogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
});

/** Films, series and people: one window, beside the left column on a computer. */
const windowRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_window',
  component: WindowHost,
});

/** TMDB's id in the address. */
const tmdbId = {
  parse: ({ id }: { id: string }) => ({ id: Number(id) }),
  stringify: ({ id }: { id: number }) => ({ id: String(id) }),
};

// Another title or person is a new window: nothing of the last one stays.
const remountDeps = ({ params }: { params: unknown }) => params;

interface WindowLoad {
  context: RouterContext;
  params: { id: number };
}

/** A failed load is the window's to show (its own query); the loader stays quiet. */
const ignore = () => {};

/** After the disk's copy of the cache (`restored`): a window kept there is not asked again. */
function afterDisk(services: Services, load: () => void) {
  if (services.restored) void services.restored.then(load);
  else load();
}

/**
 * A window's loader starts loading it and never waits: the window opens at once, with the
 * card's title and its own skeleton. Loaded ahead (a hover, a focus), it stays in memory:
 * the disk keeps only the windows that opened (queryCache.ts).
 */
const titleLoader =
  (media: Media) =>
  ({ context: { services }, params }: WindowLoad) => {
    const tmdb = tmdbOf(services);
    if (!tmdb) return;
    afterDisk(services, () => {
      services.queryClient
        .query(titleOptions(tmdb, media, params.id))
        .catch(ignore);
    });
  };

function personLoader({ context: { services }, params }: WindowLoad) {
  const tmdb = tmdbOf(services);
  if (!tmdb) return;
  afterDisk(services, () => {
    services.queryClient.query(personOptions(tmdb, params.id)).catch(ignore);
  });
}

const movieRoute = createRoute({
  getParentRoute: () => windowRoute,
  path: 'movie/$id',
  params: tmdbId,
  remountDeps,
  loader: titleLoader('movie'),
  component: MovieWindow,
});

// A window draws its sheet (tags, settings) over itself: the window stays beneath.
function MovieWindow(): ReactNode {
  return (
    <>
      <TitlePage media="movie" id={movieRoute.useParams().id} />
      <Outlet />
    </>
  );
}

const tvRoute = createRoute({
  getParentRoute: () => windowRoute,
  path: 'tv/$id',
  params: tmdbId,
  validateSearch: readSeason,
  remountDeps,
  loader: titleLoader('tv'),
  component: TvWindow,
});

function TvWindow(): ReactNode {
  const { season } = tvRoute.useSearch();
  const navigate = tvRoute.useNavigate();
  // The season is no step of history, like a person's tab: «Назад» leaves the window.
  const setSeason = (n: number | null) =>
    void navigate({
      to: '.',
      search: (s: SeasonSearch) => ({ ...s, season: n ?? undefined }),
      replace: true,
      state: true,
    });
  return (
    <>
      <TitlePage
        media="tv"
        id={tvRoute.useParams().id}
        season={season}
        onSeason={setSeason}
      />
      <Outlet />
    </>
  );
}

/** The frame the frames open at, from 1: `/movie/603/stills?n=3`. */
export interface StillsSearch {
  n?: number;
}

const readStills = (raw: Record<string, unknown>): StillsSearch => {
  const n = Number(raw.n);
  return Number.isInteger(n) && n > 0 ? { n } : {};
};

/** A title's frames over its window, the whole screen: a step of history. */
const movieStillsRoute = createRoute({
  getParentRoute: () => movieRoute,
  path: 'stills',
  validateSearch: readStills,
  component: function MovieStills() {
    const { id } = movieRoute.useParams();
    const { n } = movieStillsRoute.useSearch();
    return <StillViewer media="movie" id={id} n={n ?? 1} />;
  },
});

const tvStillsRoute = createRoute({
  getParentRoute: () => tvRoute,
  path: 'stills',
  validateSearch: readStills,
  component: function TvStills() {
    const { id } = tvRoute.useParams();
    const { n } = tvStillsRoute.useSearch();
    return <StillViewer media="tv" id={id} n={n ?? 1} />;
  },
});

/** A title's trailer over its window: a step of history. */
const movieTrailerRoute = createRoute({
  getParentRoute: () => movieRoute,
  path: 'trailer',
  component: function MovieTrailer() {
    return <Trailer media="movie" id={movieRoute.useParams().id} />;
  },
});

const tvTrailerRoute = createRoute({
  getParentRoute: () => tvRoute,
  path: 'trailer',
  component: function TvTrailer() {
    return <Trailer media="tv" id={tvRoute.useParams().id} />;
  },
});

/**
 * The filmography's order: IMDb's best first, or the newest first (`?sort=new`); and its
 * tab, a profession or «В кинотеке» (`?tab=Directing`), the first one without it.
 */
export interface PersonSearch {
  sort?: 'new';
  tab?: string;
}

const personRoute = createRoute({
  getParentRoute: () => windowRoute,
  path: 'person/$id',
  params: tmdbId,
  validateSearch: (raw: Record<string, unknown>): PersonSearch => ({
    ...(raw.sort === 'new' ? { sort: 'new' as const } : {}),
    ...(typeof raw.tab === 'string' && raw.tab ? { tab: raw.tab } : {}),
  }),
  remountDeps,
  loader: personLoader,
  component: PersonRouteWindow,
});

/** A person's photos over the person's window: `/person/6384/photos?n=2`. */
const personPhotosRoute = createRoute({
  getParentRoute: () => personRoute,
  path: 'photos',
  validateSearch: readStills,
  component: function PersonPhotos() {
    const { id } = personRoute.useParams();
    const { n } = personPhotosRoute.useSearch();
    return <PhotoViewer id={id} n={n ?? 1} />;
  },
});

function PersonRouteWindow(): ReactNode {
  const { id } = personRoute.useParams();
  const { sort, tab } = personRoute.useSearch();
  const navigate = personRoute.useNavigate();
  // The order and the tab are no steps of history, like a place of the catalog.
  const set = (change: PersonSearch) =>
    void navigate({
      to: '.',
      search: (s: PersonSearch) => ({ ...s, ...change }),
      replace: true,
      state: true,
    });
  return (
    <>
      <PersonPage
        id={id}
        order={sort === 'new' ? 'new' : 'best'}
        onOrder={(order) => set({ sort: order === 'new' ? 'new' : undefined })}
        tab={tab}
        onTab={(key, first) => set({ tab: first ? undefined : key })}
      />
      <Outlet />
    </>
  );
}

/**
 * The tags and the settings: a modal sheet over the catalog (`/tags`) or over a window
 * (`/movie/603/tags`), which stays beneath it.
 */
function sheetsOver<TParent extends AnyRoute>(parent: TParent) {
  const sheet = createRoute({
    getParentRoute: () => parent,
    id: '_sheet',
    component: SheetHost,
  });
  return sheet.addChildren([
    createRoute({
      getParentRoute: () => sheet,
      path: 'tags',
      component: TagsPage,
    }),
    createRoute({
      getParentRoute: () => sheet,
      path: 'settings',
      component: SettingsPage,
    }),
  ]);
}

/** An address the site does not know: the catalog, in its place. */
const unknownRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$',
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/',
      search: readCatalogSearch(search),
      replace: true,
    });
  },
});

const routeTree = rootRoute.addChildren([
  catalogRoute,
  windowRoute.addChildren([
    movieRoute.addChildren([
      sheetsOver(movieRoute),
      movieStillsRoute,
      movieTrailerRoute,
    ]),
    tvRoute.addChildren([sheetsOver(tvRoute), tvStillsRoute, tvTrailerRoute]),
    personRoute.addChildren([sheetsOver(personRoute), personPhotosRoute]),
  ]),
  sheetsOver(rootRoute),
  unknownRoute,
]);

/** The router of the site under its base path; tests pass a history of their own. */
export function createAppRouter(services: Services, history?: RouterHistory) {
  return createRouter({
    routeTree,
    basepath: BASE,
    history,
    // A window's data lives in the query cache, which knows when it is stale: every
    // hover asks the loader, which asks the cache.
    defaultPreloadStaleTime: 0,
    // The router remembers how far each step of history was scrolled, but moves the page
    // only on the catalog's own address: a new list starts at the top, and back from a
    // window the catalog is where it was. Under a window or a sheet the page stays still
    // (a TV pays for every scroll); the window takes its own place back (WindowHost).
    scrollRestoration: ({ location }) => location.pathname === '/',
    context: { services, queryClient: services.queryClient },
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
