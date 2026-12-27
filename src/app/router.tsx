/* eslint-disable react-refresh/only-export-components -- маршрут и компонент, читающий его параметры, стоят рядом */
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

/** Что видит каждый маршрут: сервисы и их клиент запросов. */
export interface RouterContext {
  services: Services;
  queryClient: QueryClient;
}

const BASE = import.meta.env.BASE_URL;

/**
 * Каталог — корень: он остаётся под каждым окном и листом, а его место (список или поиск,
 * тип, тег, запрос) — параметры адреса.
 */
const rootRoute = createRootRouteWithContext<RouterContext>()({
  validateSearch: readCatalogSearch,
  component: Shell,
});

const catalogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
});

/** Фильмы, сериалы и люди: одно окно, на компьютере — рядом с левой колонкой. */
const windowRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_window',
  component: WindowHost,
});

/** Номер TMDB в адресе. */
const tmdbId = {
  parse: ({ id }: { id: string }) => ({ id: Number(id) }),
  stringify: ({ id }: { id: number }) => ({ id: String(id) }),
};

// Другая запись или человек — новое окно: от прежнего ничего не остаётся.
const remountDeps = ({ params }: { params: unknown }) => params;

interface WindowLoad {
  context: RouterContext;
  params: { id: number };
}

/** О неудаче говорит само окно (его запрос), загрузчик молчит. */
const ignore = () => {};

/** После копии кэша с диска (`restored`): окно, которое там есть, заново не спрашивают. */
function afterDisk(services: Services, load: () => void) {
  if (services.restored) void services.restored.then(load);
  else load();
}

/**
 * Загрузчик окна начинает запрос и не ждёт его: окно открывается сразу, с названием от
 * карточки и своим скелетоном. Загруженное заранее (наведение, фокус) остаётся в памяти: на
 * диске — только открытые окна (queryCache.ts).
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

// Окно рисует свой лист (настройки) поверх себя и остаётся под ним.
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
  // Сезон, как и вкладка человека, — не шаг истории: «Назад» уводит из окна.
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

/** Кадр, с которого открывается просмотр, с 1: `/movie/603/stills?n=3`. */
export interface StillsSearch {
  n?: number;
}

const readStills = (raw: Record<string, unknown>): StillsSearch => {
  const n = Number(raw.n);
  return Number.isInteger(n) && n > 0 ? { n } : {};
};

/** Кадры поверх окна фильма, во весь экран: шаг истории. */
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

/** Трейлер поверх окна фильма: шаг истории. */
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

/** Фото человека поверх его окна: `/person/6384/photos?n=2`. */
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
  // Порядок и вкладка — не шаги истории: «Назад» уводит из окна.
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
 * Настройки: модальный лист над каталогом (`/settings`) или над окном
 * (`/movie/603/settings`), которое остаётся под ним.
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
      path: 'settings',
      component: SettingsPage,
    }),
  ]);
}

/** Незнакомый сайту адрес: на его месте каталог. */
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

/** Роутер сайта под его базовым путём; тесты передают свою историю. */
export function createAppRouter(services: Services, history?: RouterHistory) {
  return createRouter({
    routeTree,
    basepath: BASE,
    history,
    // Данные окна живут в кэше запросов, и он знает, когда они устарели: каждое наведение
    // спрашивает загрузчик, а тот — кэш.
    defaultPreloadStaleTime: 0,
    // Роутер помнит прокрутку каждого шага истории, но двигает страницу только на адресе
    // каталога: новый список начинается сверху, а после окна каталог стоит, где был. Под
    // окном и листом страница не двигается (телевизору дорога каждая прокрутка), окно
    // встаёт на своё место само (WindowHost).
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
