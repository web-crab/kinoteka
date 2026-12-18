import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router';
import { readCatalogSearch } from '../shared/domain/place';
import { Shell } from './App';
import type { Services } from './services';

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

// Until the windows and the sheets are routes of their own, every address shows the root.
const catalogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
});
const restRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$',
});

const routeTree = rootRoute.addChildren([catalogRoute, restRoute]);

/** The router of the site under its base path; tests pass a history of their own. */
export function createAppRouter(services: Services, history?: RouterHistory) {
  return createRouter({
    routeTree,
    basepath: BASE,
    history,
    context: { services, queryClient: services.queryClient },
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
