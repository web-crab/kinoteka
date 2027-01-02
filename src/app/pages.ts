import {
  useMatch,
  useMatches,
  useRouter,
  type AnyRouteMatch,
} from '@tanstack/react-router';
import { createContext, use, useState } from 'react';
import {
  readFind,
  readKind,
  readList,
  readPerson,
  readSimilar,
  readTop,
  type CatalogPage,
  type PersonSearch,
  type SimilarPage,
} from '../shared/domain/place';
import type { Item, Media } from '../shared/domain/types';
import type { PersonRef } from '../shared/tmdb/map';
import type { AppRouter } from './router';

/** Свёрнуто, раскрыто или «как решит страница»; у сюжета — своё слово. */
type FoldValue = string | boolean | null;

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
    /** Открыл кубик: на телефоне он стоит и на самой странице. */
    dice?: boolean;
    /** Открытие страницы похожего: у нового перехода своё, «Назад» возвращает прежнее. */
    visit?: number;
    /** Что на странице раскрыто, по именам мест ({@link useFold}). */
    folds?: Readonly<Record<string, FoldValue>>;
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
  // Функция: номер открытия — у каждого нажатия свой, а не один на ссылку.
  state: () => ({ item, visit: Date.now() }),
  // Наведение и фокус начинают запрос заранее, как у ссылки на фильм.
  preload: 'intent' as const,
});

/**
 * Что ложится поверх страницы или меняет её часть (кадры, сезон, вкладка), оставляет её где
 * была: и прокрутку, и то, что передала карточка.
 */
export const STAY = { state: true, resetScroll: false } as const;

/**
 * `useState` для раскрытого на странице фильма («Дальше», «Ещё N», «Все N»): значение лежит и в
 * шаге истории, поэтому «Назад» показывает страницу той же высоты и на том же месте. Нового шага
 * нет, а новое открытие начинается свёрнутым. `name` — своё у каждого места страницы; без имени
 * это обычный `useState`: спрятанную страницу (поиск) помнит сама оболочка.
 */
export function useFold<T extends FoldValue>(
  name: string | undefined,
  first: T,
): [T, (value: T) => void] {
  const router = useRouter();
  const [value, setValue] = useState(() => {
    const folds = name && router.state.location.state.folds;
    return folds && name in folds ? (folds[name] as T) : first;
  });
  const set = (next: T) => {
    if (next === value) return;
    setValue(next);
    if (name === undefined) return;
    void router.navigate({
      to: '.',
      search: true,
      hash: true,
      replace: true,
      resetScroll: false,
      state: (s) => ({ ...s, folds: { ...s.folds, [name]: next } }),
    });
  };
  return [value, set];
}

/**
 * Роутер кладёт в `search` и то, что `validateSearch` маршрута отбросил, поэтому параметры адреса
 * читаются здесь ещё раз: незнакомый тип (`?kind=tv`) ронял страницу.
 */
function catalogPage(match: AnyRouteMatch | undefined): CatalogPage | null {
  switch (match?.routeId) {
    case '/':
      return { at: 'home' };
    case '/$status':
      return {
        at: 'list',
        status: match.params.status,
        search: readList(match.search),
      };
    case '/tag/$tag':
      return {
        at: 'tag',
        tag: match.params.tag,
        search: readList(match.search),
        step: match.context.step,
      };
    case '/search':
      return { at: 'search', search: readFind(match.search) };
    case '/top':
      return { at: 'top', search: readTop(match.search) };
    case '/wait':
      return { at: 'wait', search: readKind(match.search) };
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
      search: readSimilar(search),
      visit: context.visit,
    }),
    structuralSharing: true,
  }) ?? null;

/** Человек и то, что выбрано на его странице. */
export interface PersonOnPage {
  id: number;
  search: PersonSearch;
}

/** Человек, которого показывает адрес, под его фото тоже; null — там другая страница. */
export const usePersonOnPage = (): PersonOnPage | null =>
  useMatch({
    from: '/person/$id',
    shouldThrow: false,
    // Номер фото (`n`) в адресе — не для самой страницы.
    select: ({ params: { id }, search }) => ({
      id,
      search: readPerson(search),
    }),
    structuralSharing: true,
  }) ?? null;

/** Открывает страницу записи не ссылкой: кубик, заставка. */
export function useOpenTitle() {
  const router = useRouter();
  return (item: Item, by?: { dice: boolean }) => {
    // Уже открыта: второй такой же шаг увёл бы её наверх и лишил стрелок к соседям.
    if (openTitleId(router) === item.id) return;
    void router.navigate({ ...titleTo(item), state: { item, ...by } });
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

/** Со слоя поверх страницы — на неё саму, на том же шаге истории. */
export const TO_PAGE = {
  to: '..',
  // Номер картинки остаётся с ней; у страницы свои параметры, как сезон.
  search: (s: object) => ({ ...s, n: undefined }),
  replace: true,
  ...STAY,
} as const;

/**
 * Закрывает то, что лежит поверх страницы своим адресом (кадры, трейлер, фото): «Назад»
 * браузера, а по прямой ссылке — сама страница на том же шаге.
 */
export function useClose() {
  const router = useRouter();
  return () => {
    if (router.history.canGoBack()) router.history.back();
    else void router.navigate(TO_PAGE);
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
