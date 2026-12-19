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
import { lazy, type ReactNode } from 'react';
import { readCatalogSearch } from '../shared/domain/place';
import type { Media } from '../shared/domain/types';
import { Shell } from './App';
import type { Services } from './services';
import { SheetHost } from './SheetHost';
import { PersonWindow, TitleWindow } from './windows';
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

/** The TMDB client for the key in the settings; null without one. */
const tmdbOf = ({ backend, config }: Services) =>
  backend.tmdb({ tmdb: config.get().tmdb, gh: '', repo: '' });

/**
 * A window's loader starts loading it and never waits: the window opens at once, with the
 * card's title and its own skeleton. Loaded ahead (a hover, a focus), the window is marked
 * until it opens: one only looked at stays off the disk. The windows' queries come with the
 * windows' code, not with the first screen; it is fetched in the background after the start.
 */
const ahead = (preload: boolean) =>
  preload ? { meta: { prefetched: true } } : {};

/** A failed load is the window's to show (its own query); the loader stays quiet. */
const ignore = () => {};

interface WindowLoad {
  context: RouterContext;
  params: { id: number };
  preload: boolean;
}

const titleLoader =
  (media: Media) =>
  ({ context: { services }, params, preload }: WindowLoad) => {
    const tmdb = tmdbOf(services);
    if (!tmdb) return;
    void import('../shared/tmdb/windowQueries')
      .then(({ titleOptions }) =>
        services.queryClient.query({
          ...titleOptions(tmdb, media, params.id),
          ...ahead(preload),
        }),
      )
      .catch(ignore);
  };

function personLoader({ context: { services }, params, preload }: WindowLoad) {
  const tmdb = tmdbOf(services);
  if (!tmdb) return;
  void import('../shared/tmdb/windowQueries')
    .then(({ personOptions }) =>
      services.queryClient.query({
        ...personOptions(tmdb, params.id),
        ...ahead(preload),
      }),
    )
    .catch(ignore);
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
      <TitleWindow media="movie" id={movieRoute.useParams().id} />
      <Outlet />
    </>
  );
}

const tvRoute = createRoute({
  getParentRoute: () => windowRoute,
  path: 'tv/$id',
  params: tmdbId,
  remountDeps,
  loader: titleLoader('tv'),
  component: TvWindow,
});

function TvWindow(): ReactNode {
  return (
    <>
      <TitleWindow media="tv" id={tvRoute.useParams().id} />
      <Outlet />
    </>
  );
}

/** The filmography's order: by popularity, or the newest first (`?sort=new`). */
export interface PersonSearch {
  sort?: 'new';
}

const personRoute = createRoute({
  getParentRoute: () => windowRoute,
  path: 'person/$id',
  params: tmdbId,
  validateSearch: (raw: Record<string, unknown>): PersonSearch =>
    raw.sort === 'new' ? { sort: 'new' } : {},
  remountDeps,
  loader: personLoader,
  component: PersonRouteWindow,
});

function PersonRouteWindow(): ReactNode {
  const { id } = personRoute.useParams();
  const { sort } = personRoute.useSearch();
  const navigate = personRoute.useNavigate();
  return (
    <>
      <PersonWindow
        id={id}
        order={sort === 'new' ? 'new' : 'popular'}
        // The order is no step of history, like a place of the catalog.
        onOrder={(order) =>
          void navigate({
            to: '.',
            search: (s: PersonSearch) => ({
              ...s,
              sort: order === 'new' ? 'new' : undefined,
            }),
            replace: true,
            state: true,
          })
        }
      />
      <Outlet />
    </>
  );
}

const TagsPage = lazy(() => import('../features/tags/TagsPage'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));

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
    movieRoute.addChildren([sheetsOver(movieRoute)]),
    tvRoute.addChildren([sheetsOver(tvRoute)]),
    personRoute.addChildren([sheetsOver(personRoute)]),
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
