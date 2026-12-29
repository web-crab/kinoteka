import {
  useMatch,
  useMatches,
  useRouter,
  type AnyRouteMatch,
} from '@tanstack/react-router';
import { createContext, use, useState } from 'react';
import type { CatalogPage, SimilarPage } from '../shared/domain/place';
import type { SeasonSearch } from '../shared/domain/season';
import type { Item, Media } from '../shared/domain/types';
import type { PersonRef } from '../shared/tmdb/map';
import type { AppRouter, PersonSearch } from './router';

declare module '@tanstack/history' {
  interface HistoryState {
    /** Запись, от карточки: у страницы сразу есть название. */
    item?: Item;
    /** Человек, от карточки: у страницы сразу есть имя и фото. */
    person?: PersonRef;
    /**
     * Полные id списка, в котором стояла карточка, по порядку: по ним ходят к соседям
     * стрелки страницы фильма.
     */
    list?: readonly string[];
    /**
     * Каким по счёту шагом истории открыли фильм или похожее: по нему «Назад» находит
     * спрятанную страницу (`Kept`). Сосед по стрелке, сезон и кадры его не меняют.
     */
    visit?: number;
  }
}

/**
 * Что передала странице карточка, с которой её открыли. Читается один раз, при открытии: адрес
 * меняется раньше страницы, и, уходя, она осталась бы без названия, картинки и стрелок.
 */
export function useHanded() {
  const router = useRouter();
  const [state] = useState(() => router.state.location.state);
  return state;
}

/** Куда встанет прокрутка страницы, которую рисуют: у каждого её места — новый объект. */
export interface Start {
  y: number;
}

/** Место от `Kept`: длинная сетка сразу рисует ряды, которые там будут на экране. */
export const StartContext = createContext<Start>({ y: 0 });
export const useStart = () => use(StartContext);

/** Полный id записи, чья страница открыта, под кадрами и трейлером тоже. */
export function openTitleId(router: AppRouter): string | undefined {
  const title = router.state.matches.find((m) => m.routeId === '/$media/$id');
  return title && `${title.params.media}:${title.params.id}`;
}

type Now = { __TSR_index: number };
/** Номер шага, который сделает ссылка. Номер нынешнего ведёт роутер: на нём его `useCanGoBack`. */
export const nextVisit = (now: Now) => now.__TSR_index + 1;

/** Страница фильма или сериала. */
export function titleTo(item: Pick<Item, 'media' | 'tmdb'>) {
  return {
    to: '/$media/$id' as const,
    params: { media: item.media, id: item.tmdb },
  };
}

/** Всё похожее на запись; она же даёт странице название. */
export const similarTo = (item: Item) => ({
  to: '/$media/$id/similar' as const,
  params: { media: item.media, id: item.tmdb },
  state: (now: Now) => ({ item, visit: nextVisit(now) }),
  // Наведение и фокус начинают запрос заранее, как у ссылки на фильм.
  preload: 'intent' as const,
});

/**
 * Что ложится поверх страницы или меняет её часть (кадры, сезон, вкладка), оставляет её где
 * была: и прокрутку, и то, что передала карточка.
 */
export const STAY = { state: true, resetScroll: false } as const;

function catalogPage(match: AnyRouteMatch | undefined): CatalogPage | null {
  switch (match?.routeId) {
    case '/':
      return { at: 'home' };
    case '/$status':
      return { at: 'list', status: match.params.status, search: match.search };
    case '/tag/$tag':
      return {
        at: 'tag',
        tag: match.params.tag,
        search: match.search,
        step: match.context.step,
      };
    case '/search':
      return { at: 'search', search: match.search };
    case '/top':
      return { at: 'top', search: match.search };
    case '/wait':
      return { at: 'wait', search: match.search };
    default:
      return null;
  }
}

/** Страница каталога, которую показывает адрес; null — там фильм, человек или настройки. */
export const useCatalogPage = (): CatalogPage | null =>
  useMatches({
    select: (matches): CatalogPage | null => catalogPage(matches.at(-1)),
    structuralSharing: true,
  });

/** Страница похожего, которую показывает адрес; null — там другая. */
export const useSimilarOnPage = (): SimilarPage | null =>
  useMatch({
    from: '/$media/$id/similar',
    shouldThrow: false,
    select: ({ params: { media, id }, search, context }) => ({
      media,
      id,
      search,
      visit: context.visit,
    }),
    structuralSharing: true,
  }) ?? null;

/**
 * Фильм или сериал, который показывает адрес, под его кадрами, постерами и трейлером тоже;
 * null — там другая страница.
 */
export const useTitleOnPage = ():
  ({ media: Media; id: number; visit?: number } & SeasonSearch) | null =>
  useMatch({
    from: '/$media/$id',
    shouldThrow: false,
    // Номер кадра (`n`) в адресе — не для самой страницы.
    select: ({ params: { media, id }, search: { season }, context }) => ({
      media,
      id,
      visit: context.visit,
      ...(season && { season }),
    }),
    structuralSharing: true,
  }) ?? null;

/** Человек, которого показывает адрес, под его фото тоже; null — там другая страница. */
export const usePersonOnPage = (): ({ id: number } & PersonSearch) | null =>
  useMatch({
    from: '/person/$id',
    shouldThrow: false,
    // Номер фото (`n`) в адресе — не для самой страницы.
    select: ({ params: { id }, search: { sort, tab } }) => ({
      id,
      ...(sort && { sort }),
      ...(tab && { tab }),
    }),
    structuralSharing: true,
  }) ?? null;

/** Открывает страницу записи не ссылкой: кубик, заставка. */
export function useOpenTitle() {
  const router = useRouter();
  return (item: Item) => {
    // Уже открыта: второй такой же шаг увёл бы её наверх и лишил стрелок к соседям.
    if (openTitleId(router) === item.id) return;
    void router.navigate({
      ...titleTo(item),
      state: (now) => ({ item, visit: nextVisit(now) }),
    });
  };
}

/** «Назад» браузера; на первом шаге, куда привела ссылка, — на главную. */
export function useBack() {
  const router = useRouter();
  return () => {
    if (router.history.canGoBack()) router.history.back();
    else void router.navigate({ to: '/', replace: true });
  };
}

/**
 * Закрывает то, что лежит поверх страницы своим адресом (кадры, трейлер, фото): «Назад»
 * браузера, а по прямой ссылке — сама страница на том же шаге.
 */
export function useClose() {
  const router = useRouter();
  return () => {
    if (router.history.canGoBack()) router.history.back();
    else {
      void router.navigate({
        to: '..',
        // Номер картинки остаётся с ней; у страницы свои параметры, как сезон.
        search: (s: object) => ({ ...s, n: undefined }),
        replace: true,
        ...STAY,
      });
    }
  };
}

/** Соседи записи в списке, из которого открыта её страница. */
export interface Neighbours {
  /** Место записи в списке, с 1, и длина списка. */
  at: number;
  of: number;
  /** Полные id записей до и после неё; на краях списка их нет. */
  prev?: string;
  next?: string;
}

/** Соседи записи в списке полных id; null, если её там нет. */
export function neighboursOf(
  list: readonly string[] | undefined,
  id: string,
): Neighbours | null {
  const i = list ? list.indexOf(id) : -1;
  if (!list || i < 0 || list.length < 2) return null;
  return { at: i + 1, of: list.length, prev: list[i - 1], next: list[i + 1] };
}

/** `movie:603` как запись для `titleTo`. */
export function titleOfId(id: string): { media: Media; tmdb: number } {
  const [media, tmdb] = id.split(':');
  return { media: media === 'tv' ? 'tv' : 'movie', tmdb: Number(tmdb) };
}
