/* eslint-disable react-refresh/only-export-components -- маршрут и компонент, читающий его параметры, стоят рядом */
import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
  Outlet,
  type RouterHistory,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { PhotoViewer } from '../features/person/Photos';
import { Trailer } from '../features/title/Trailer';
import { SettingsPage } from '../features/settings/SettingsPage';
import { StillViewer } from '../features/title/Stills';
import { readSeason, type SeasonSearch } from '../shared/domain/season';
import { TitlePage } from '../features/title/TitlePage';
import { isStatus } from '../shared/domain/labels';
import { readFind, readKind, readList } from '../shared/domain/place';
import { tmdbOf } from '../shared/sources';
import type { Media } from '../shared/domain/types';
import { personOptions, titleOptions } from '../shared/tmdb/windowQueries';
import { Shell } from './App';
import { NotFound } from './NotFound';
import type { Services } from './services';

/** Что видит каждый маршрут: сервисы и их клиент запросов. */
export interface RouterContext {
  services: Services;
  queryClient: QueryClient;
}

const BASE = import.meta.env.BASE_URL;

/** Оболочка сайта: колонка, страницы, вход и сообщения. */
const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Shell,
});

// Страницы каталога рисует оболочка (`Shell`): под фильмом последняя из них спрятана, а не
// удалена. Маршруты называют их и читают параметры.
const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
});

/** Список по статусу: `/liked`. */
const listRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$status',
  validateSearch: readList,
  beforeLoad: ({ params }) => {
    if (!isStatus(params.status)) throw notFound();
  },
});

const tagRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tag/$tag',
  validateSearch: readList,
});

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'search',
  validateSearch: readFind,
});

const topRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'top',
  validateSearch: readKind,
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'settings',
  component: SettingsPage,
});

/** Номер TMDB в адресе. */
const tmdbId = {
  parse: ({ id }: { id: string }) => ({ id: Number(id) }),
  stringify: ({ id }: { id: number }) => ({ id: String(id) }),
};

// Другая запись — новая страница: от прежней ничего не остаётся.
const remountDeps = ({ params }: { params: unknown }) => params;

interface WindowLoad {
  context: RouterContext;
  params: { id: number };
}

/** О неудаче говорит сама страница (его запрос), загрузчик молчит. */
const ignore = () => {};

/** После копии кэша с диска (`restored`): страницу, которая там есть, заново не спрашивают. */
function afterDisk(services: Services, load: () => void) {
  if (services.restored) void services.restored.then(load);
  else load();
}

/**
 * Загрузчик страницы начинает запрос и не ждёт его: она открывается сразу, с названием от
 * карточки и своим скелетоном. Загруженное заранее (наведение, фокус) остаётся в памяти: на
 * диске — только открытые страницы (queryCache.ts).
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
  getParentRoute: () => rootRoute,
  path: 'movie/$id',
  params: tmdbId,
  remountDeps,
  loader: titleLoader('movie'),
  component: MoviePage,
});

// Кадры и трейлер ложатся поверх страницы, и она остаётся под ними.
function MoviePage(): ReactNode {
  return (
    <>
      <TitlePage media="movie" id={movieRoute.useParams().id} />
      <Outlet />
    </>
  );
}

const tvRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tv/$id',
  params: tmdbId,
  validateSearch: readSeason,
  remountDeps,
  loader: titleLoader('tv'),
  component: TvPage,
});

function TvPage(): ReactNode {
  const { season } = tvRoute.useSearch();
  const navigate = tvRoute.useNavigate();
  // Сезон, как и вкладка человека, — не шаг истории: «Назад» уводит со страницы.
  const setSeason = (n: number | null) =>
    void navigate({
      to: '.',
      search: (s: SeasonSearch) => ({ ...s, season: n ?? undefined }),
      replace: true,
      state: true,
      resetScroll: false,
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

/** Кадр, с которого открывается просмотр, с 1: `/movie/603/stills?n=3`. */
export interface StillsSearch {
  n?: number;
}

const readStills = (raw: Record<string, unknown>): StillsSearch => {
  const n = Number(raw.n);
  return Number.isInteger(n) && n > 0 ? { n } : {};
};

/** Кадры поверх страницы фильма, во весь экран: шаг истории. */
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

/** Трейлер поверх страницы фильма: шаг истории. */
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
 * Порядок фильмографии: сначала лучшие по IMDb или новые (`?sort=new`), и её вкладка —
 * профессия или «В кинотеке» (`?tab=Directing`); без параметра — первая.
 */
export interface PersonSearch {
  sort?: 'new';
  tab?: string;
}

// Человека, как и каталог, рисует оболочка: под фильмом он спрятан, а не удалён.
const personRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'person/$id',
  params: tmdbId,
  validateSearch: (raw: Record<string, unknown>): PersonSearch => ({
    ...(raw.sort === 'new' ? { sort: 'new' as const } : {}),
    ...(typeof raw.tab === 'string' && raw.tab ? { tab: raw.tab } : {}),
  }),
  loader: personLoader,
});

/** Фото человека поверх его страницы: `/person/6384/photos?n=2`. */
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

const routeTree = rootRoute.addChildren([
  homeRoute,
  listRoute,
  tagRoute,
  searchRoute,
  topRoute,
  settingsRoute,
  movieRoute.addChildren([movieStillsRoute, movieTrailerRoute]),
  tvRoute.addChildren([tvStillsRoute, tvTrailerRoute]),
  personRoute.addChildren([personPhotosRoute]),
]);

/** Роутер сайта под его базовым путём; тесты передают свою историю. */
export function createAppRouter(services: Services, history?: RouterHistory) {
  return createRouter({
    routeTree,
    basepath: BASE,
    history,
    // Данные страниц живут в кэше запросов, и он знает, когда они устарели: каждое наведение
    // спрашивает загрузчик, а тот — кэш.
    defaultPreloadStaleTime: 0,
    // Новая страница начинается сверху, «Назад» — на том месте, где её оставили.
    scrollRestoration: true,
    defaultNotFoundComponent: NotFound,
    context: { services, queryClient: services.queryClient },
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
