/* eslint-disable react-refresh/only-export-components -- маршрут и компонент, читающий его параметры, стоят рядом */
import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  type RouterHistory,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { PhotoViewer } from '../features/person/Photos';
import { ReviewsPanel } from '../features/title/Reviews';
import { Trailer } from '../features/title/Trailer';
import { SettingsPage } from '../features/settings/SettingsPage';
import { PosterViewer } from '../features/title/HeadPoster';
import { StillViewer } from '../features/title/Stills';
import { readSeason, type SeasonSearch } from '../shared/domain/season';
import { TitlePage } from '../features/title/TitlePage';
import { isStatus } from '../shared/domain/labels';
import {
  readFind,
  readKind,
  readList,
  readPerson,
  readSimilar,
  readTop,
} from '../shared/domain/place';
import { similarOptions } from '../shared/similar';
import { hasKeys } from '../shared/keys';
import { tmdbOf } from '../shared/sources';
import type { TmdbClient } from '../shared/tmdb/client';
import { trendingOptions } from '../shared/trending';
import type { Media } from '../shared/domain/types';
import { personOptions, titleOptions } from '../shared/tmdb/windowQueries';
import { Shell } from './App';
import { NotFound } from './NotFound';
import { PageError } from './PageError';
import { STAY } from './pages';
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
  // Упала сама оболочка; у страниц границы свои.
  errorComponent: PageError,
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
  params: {
    parse: ({ status }) => (isStatus(status) ? { status } : false),
  },
  validateSearch: readList,
});

const tagRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tag/$tag',
  validateSearch: readList,
  // Через маршрут, а не из адреса: он меняется раньше, чем страница.
  beforeLoad: ({ location }) => ({ step: location.state.__TSR_index }),
});

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'search',
  validateSearch: readFind,
  // Тренды — с наведения на поле или касания его (`SearchBox`), а не когда страница уже на экране.
  loader: ({ context: { services }, location }) => {
    if (readFind(location.search).q) return;
    askAhead(services, (tmdb) => {
      services.queryClient.query(trendingOptions(tmdb)).catch(ignore);
    });
  },
});

const topRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'top',
  validateSearch: readTop,
});

/** «Ждётся»: у него только тип, ни фильтров, ни порядка. */
const waitRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'wait',
  validateSearch: readKind,
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'settings',
  component: SettingsPage,
  errorComponent: PageError,
});

// `parse` говорит false — адрес не этого маршрута: «Тут ничего нет». `stringify` нет
// нарочно: с ним роутер собирал бы адрес каждой карточки заново на каждом шаге.

/** Номер TMDB в адресе; null — там не номер. */
const tmdbId = (raw: string) => (/^[1-9]\d*$/.test(raw) ? Number(raw) : null);

// Другая запись — новая страница: от прежней ничего не остаётся.
const remountDeps = ({ params }: { params: unknown }) => params;

/** О неудаче говорит сама страница (его запрос), загрузчик молчит. */
const ignore = () => {};

/**
 * Начинает загрузку картинки: `<img>` с тем же адресом и CORS (`TmdbImage`) подхватит её.
 * `fetchPriority` не ставить: без него она уступает остальным, пока её не видно, а на странице
 * браузер поднимает её сам. С `low` она остаётся последней и там.
 */
function preloadImage(src: string) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
}

/**
 * Запросы загрузчика: после копии кэша с диска (`restored`), страницу, которая там есть, заново не
 * спрашивают. До входа загрузчики тоже бегут, а спрашивать нечем: войдут — спросит сама страница.
 */
function askAhead(services: Services, ask: (tmdb: TmdbClient) => void) {
  if (!hasKeys(services.config.get())) return;
  const start = () => ask(tmdbOf(services));
  if (services.restored) void services.restored.then(start);
  else start();
}

/**
 * Загрузчик страницы начинает запрос и не ждёт его: она открывается сразу, с названием от
 * карточки и своим скелетоном. Загруженное заранее (наведение, фокус) остаётся в памяти: на
 * диске — только открытые страницы (queryCache.ts).
 */
function titleParams(raw: {
  media: string;
  id: string;
}): { media: Media; id: number } | false {
  const id = tmdbId(raw.id);
  const { media } = raw;
  return id && (media === 'movie' || media === 'tv') ? { media, id } : false;
}

const titleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$media/$id',
  params: { parse: titleParams },
  validateSearch: readSeason,
  remountDeps,
  staticData: { fullScreen: true },
  loader: ({ context: { services }, params: { media, id } }) => {
    askAhead(services, (tmdb) => {
      services.queryClient
        .query(titleOptions(tmdb, media, id))
        .then(({ backdrop }) => {
          // Кадр шапки — вслед за данными, а не после того, как React нарисует страницу.
          if (backdrop)
            preloadImage(services.backend.imageUrl(backdrop, 'w1280'));
        })
        .catch(ignore);
    });
  },
  component: TitleRoute,
  errorComponent: PageError,
});

/** Всё похожее на фильм: свой список, а не слой над его страницей. Рисует его оболочка. */
const similarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$media/$id/similar',
  params: { parse: titleParams },
  validateSearch: readSimilar,
  // Через маршрут, а не из адреса: спрятанной странице нужны данные её шага, а не нынешнего.
  beforeLoad: ({ location }) => ({
    visit: location.state.visit,
  }),
  loader: ({ context: { services }, params: { media, id } }) => {
    askAhead(services, (tmdb) => {
      const { queryClient } = services;
      // Название, части коллекции и первая двадцатка — из ответа окна.
      queryClient
        .query(titleOptions(tmdb, media, id))
        .then(({ recommendationPages }) =>
          queryClient.query(
            similarOptions(tmdb, media, id, recommendationPages),
          ),
        )
        .catch(ignore);
    });
  },
});

// Кадры, постер и трейлер ложатся поверх страницы, и она остаётся под ними.
function TitleRoute(): ReactNode {
  const { season } = titleRoute.useSearch();
  const navigate = titleRoute.useNavigate();
  // Сезон, как и вкладка человека, — не шаг истории: «Назад» уводит со страницы.
  const setSeason = (n: number | null) =>
    void navigate({
      to: '.',
      search: (s: SeasonSearch) => ({ ...s, season: n ?? undefined }),
      replace: true,
      ...STAY,
    });
  return (
    <>
      <TitlePage
        {...titleRoute.useParams()}
        season={season}
        onSeason={setSeason}
      />
      <Outlet />
    </>
  );
}

/** Картинка, с которой открывается просмотр, с 1: `/movie/603/stills?n=3`. */
export interface StillsSearch {
  n?: number;
}

const readStills = (raw: Record<string, unknown>): StillsSearch => {
  const n = Number(raw.n);
  return Number.isInteger(n) && n > 0 ? { n } : {};
};

/** Кадры поверх страницы фильма, во весь экран: шаг истории. */
const stillsRoute = createRoute({
  getParentRoute: () => titleRoute,
  path: 'stills',
  validateSearch: readStills,
  component: function StillsRoute() {
    return (
      <StillViewer {...titleRoute.useParams()} n={stillsRoute.useSearch().n} />
    );
  },
});

/** Постер поверх страницы фильма, во весь экран: шаг истории. */
const posterRoute = createRoute({
  getParentRoute: () => titleRoute,
  path: 'poster',
  component: function PosterRoute() {
    return <PosterViewer {...titleRoute.useParams()} />;
  },
});

/** Трейлер поверх страницы фильма: шаг истории. */
const trailerRoute = createRoute({
  getParentRoute: () => titleRoute,
  path: 'trailer',
  staticData: { noScreensaver: true },
  component: function TrailerRoute() {
    return <Trailer {...titleRoute.useParams()} />;
  },
});

/** Рецензии поверх страницы фильма: шаг истории. Загрузчика нет нарочно: их просит нажатие. */
const reviewsRoute = createRoute({
  getParentRoute: () => titleRoute,
  path: 'reviews',
  component: function ReviewsRoute() {
    return <ReviewsPanel {...titleRoute.useParams()} />;
  },
});

// Человека, как и каталог, рисует оболочка: под фильмом он спрятан, а не удалён.
const personRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'person/$id',
  params: {
    parse: ({ id: raw }) => {
      const id = tmdbId(raw);
      return id ? { id } : false;
    },
  },
  staticData: { fullScreen: true },
  validateSearch: readPerson,
  loader: ({ context: { services }, params }) => {
    askAhead(services, (tmdb) => {
      services.queryClient.query(personOptions(tmdb, params.id)).catch(ignore);
    });
  },
});

/** Фото человека поверх его страницы: `/person/6384/photos?n=2`. */
const personPhotosRoute = createRoute({
  getParentRoute: () => personRoute,
  path: 'photos',
  validateSearch: readStills,
  component: function PersonPhotos() {
    return (
      <PhotoViewer
        {...personRoute.useParams()}
        n={personPhotosRoute.useSearch().n}
      />
    );
  },
});

const routeTree = rootRoute.addChildren([
  homeRoute,
  listRoute,
  tagRoute,
  searchRoute,
  topRoute,
  waitRoute,
  settingsRoute,
  titleRoute.addChildren([
    stillsRoute,
    posterRoute,
    trailerRoute,
    reviewsRoute,
  ]),
  similarRoute,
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
    // Так же и ряды: под новым запросом близкое, у нового человека главная награда, а у нового
    // фильма главные роли остались бы за краем.
    scrollToTopSelectors: [
      'found-own',
      'found-people',
      'person-awards',
      'cast',
      'person-jobs',
      'person-works',
    ].map((id) => `[data-scroll-restoration-id=${id}]:not(.kept-under *)`),
    defaultNotFoundComponent: NotFound,
    context: { services, queryClient: services.queryClient },
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    /** На телефоне страница во весь экран, без шапки и полосы списков. */
    fullScreen?: true;
    /**
     * Заставки здесь нет: плеер — чужое окно, ввод в нём до сайта не доходит, и смотрящий
     * кажется ушедшим.
     */
    noScreensaver?: true;
  }
  interface Register {
    router: AppRouter;
  }
}
