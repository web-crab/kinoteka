/* eslint-disable react-refresh/only-export-components -- a route and the component that reads its params belong together */
import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
} from '@tanstack/react-router';
import { lazy, type ReactNode } from 'react';
import { readCatalogSearch } from '../shared/domain/place';
import type { Media } from '../shared/domain/types';
import { personOptions, titleOptions } from '../shared/tmdb/queries';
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
 * until it opens: one only looked at stays off the disk.
 */
const ahead = (preload: boolean) =>
  preload ? { meta: { prefetched: true } } : {};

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
    void services.queryClient.prefetchQuery({
      ...titleOptions(tmdb, media, params.id),
      ...ahead(preload),
    });
  };

function personLoader({ context: { services }, params, preload }: WindowLoad) {
  const tmdb = tmdbOf(services);
  if (!tmdb) return;
  void services.queryClient.prefetchQuery({
    ...personOptions(tmdb, params.id),
    ...ahead(preload),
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

function MovieWindow(): ReactNode {
  return <TitleWindow media="movie" id={movieRoute.useParams().id} />;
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
  return <TitleWindow media="tv" id={tvRoute.useParams().id} />;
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
    <PersonWindow
      id={id}
      order={sort === 'new' ? 'new' : 'popular'}
      // The order is no step of history, like a place of the catalog.
      onOrder={(order) =>
        void navigate({
          search: (s) => ({ ...s, sort: order === 'new' ? 'new' : undefined }),
          replace: true,
          state: true,
        })
      }
    />
  );
}

/** The tags and the settings: a modal sheet. */
const sheetRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_sheet',
  component: SheetHost,
});

const tagsRoute = createRoute({
  getParentRoute: () => sheetRoute,
  path: 'tags',
  component: lazy(() => import('../features/tags/TagsPage')),
});

const settingsRoute = createRoute({
  getParentRoute: () => sheetRoute,
  path: 'settings',
  component: lazy(() => import('../features/settings/SettingsPage')),
});

/** An address the site does not know: the catalog, in its place. */
const unknownRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$',
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/', search: readCatalogSearch(search), replace: true });
  },
});

const routeTree = rootRoute.addChildren([
  catalogRoute,
  windowRoute.addChildren([movieRoute, tvRoute, personRoute]),
  sheetRoute.addChildren([tagsRoute, settingsRoute]),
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
    context: { services, queryClient: services.queryClient },
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
