import { useLocation, useRouter } from '@tanstack/react-router';
import { readCatalogSearch } from '../shared/domain/place';
import type { Item, Media } from '../shared/domain/types';
import type { AppRouter } from './router';

declare module '@tanstack/history' {
  interface HistoryState {
    /** Запись, от карточки: у окна сразу есть название. */
    item?: Item;
    /**
     * Полные id списка, в котором стояла карточка, по порядку: по ним ходят к соседям
     * стрелки окна.
     */
    list?: readonly string[];
  }
}

/** Окно фильма, сериала или человека. */
export interface WindowTo {
  to: '/movie/$id' | '/tv/$id' | '/person/$id';
  params: { id: number };
}

/** Лист: над окном, если оно открыто, иначе над каталогом. */
export interface SheetTo {
  to: '/settings';
}

/** Окно или лист поверх каталога. */
export type Overlay = WindowTo | SheetTo;

const isSheet = (to: Overlay): to is SheetTo => !('params' in to);

/** Окно фильма или сериала. */
export function titleTo(item: Pick<Item, 'media' | 'tmdb'>): WindowTo {
  return {
    to: item.media === 'tv' ? '/tv/$id' : '/movie/$id',
    params: { id: item.tmdb },
  };
}

/** Адрес окна без базового пути: `/movie/603`. */
export const windowPath = (to: WindowTo): string =>
  to.to.replace('$id', String(to.params.id));

/** Окно человека. */
export const personTo = (id: number): WindowTo => ({
  to: '/person/$id',
  params: { id },
});

/** Окно, которое показывает адрес, под листом тоже: `/movie/603` из `/movie/603/settings`. */
function windowAt(pathname: string): WindowTo | undefined {
  const found = /^\/(movie|tv|person)\/(\d+)(\/|$)/.exec(pathname);
  if (!found) return undefined;
  return {
    to: `/${found[1] as 'movie' | 'tv' | 'person'}/$id`,
    params: { id: Number(found[2]) },
  };
}

/** Что шаг поверх окна берёт от него: запись и список. */
const carried = (state: { item?: Item; list?: readonly string[] }) => ({
  ...(state.item ? { item: state.item } : {}),
  ...(state.list ? { list: state.list } : {}),
});

/** Где откроется лист: над открытым окном, а его параметры и запись остаются. */
function sheetNext(router: AppRouter, to: SheetTo) {
  const { pathname, state } = router.state.location;
  const under = windowAt(pathname);
  const kept = {
    search: true as const,
    state: under ? carried(state) : {},
  };
  return under
    ? { to: `${under.to}${to.to}` as const, params: under.params, ...kept }
    : { to: to.to, ...kept };
}

/**
 * Открывает окно или лист шагом истории выше, место каталога не меняется; с `replace` окно
 * встаёт на место открытого, на том же шаге. Уже открытый адрес шага не добавляет. Роутер
 * читается только при вызове: карточка ни на что не подписана.
 */
export function useOpen() {
  const router = useRouter();
  return (
    to: Overlay,
    item?: Item,
    opts: { replace?: boolean; list?: readonly string[] } = {},
  ) => {
    const next = isSheet(to)
      ? sheetNext(router, to)
      : {
          ...to,
          search: readCatalogSearch(router.state.location.search),
          state: carried({ item, list: opts.list }),
          replace: opts.replace,
        };
    // publicHref: в href построенного адреса базовый путь есть, у текущего его нет.
    const here = router.state.location.publicHref;
    if (router.buildLocation(next).publicHref === here) return;
    void router.navigate(next);
  };
}

/** Каталог на своём месте: новым шагом или вместо этого. */
export const toCatalog = (
  router: AppRouter,
  opts: { replace?: boolean } = {},
) =>
  router.navigate({
    to: '/',
    search: readCatalogSearch(router.state.location.search),
    replace: opts.replace,
  });

/**
 * Шаг назад, как «Назад» браузера. На первом шаге (сюда привела ссылка) отступать некуда:
 * лист над окном уступает место окну, всё остальное — каталогу.
 */
export function back(router: AppRouter): void {
  if (router.history.canGoBack()) {
    router.history.back();
    return;
  }
  const { pathname, state } = router.state.location;
  const under = windowAt(pathname);
  if (!under || windowPath(under) === pathname) {
    void toCatalog(router, { replace: true });
    return;
  }
  void router.navigate({
    ...under,
    search: true,
    state: carried(state),
    replace: true,
  });
}

/** Соседи записи в списке, из которого открыто окно. */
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

/** `movie:603` как окно. */
function windowOf(id: string): WindowTo | undefined {
  const found = /^(movie|tv):(\d+)$/.exec(id);
  return found
    ? { to: `/${found[1] as Media}/$id`, params: { id: Number(found[2]) } }
    : undefined;
}

/**
 * Стрелки окна: соседи в списке, где стояла карточка (у окна по внешней ссылке их нет), и
 * переход к соседу — вместо этого окна, на том же шаге истории и с тем же списком: «Назад»
 * и Esc по-прежнему закрывают окно. `ahead` загружает соседа до нажатия стрелки.
 */
export function useNeighbours(id: string) {
  const router = useRouter();
  const list = useLocation({ select: (l) => l.state.list });
  const found = neighboursOf(list, id);
  const target = (to: string) => {
    const window = windowOf(to);
    return (
      window && {
        ...window,
        search: readCatalogSearch(router.state.location.search),
      }
    );
  };
  return {
    neighbours: found,
    go(to: string) {
      const next = target(to);
      if (next)
        void router.navigate({ ...next, state: { list }, replace: true });
    },
    ahead(to: string) {
      const next = target(to);
      if (next) router.preloadRoute(next).catch(() => {});
    },
  };
}

/** Открытый шаг истории: запись от карточки и путь назад. */
export function useOverlay() {
  const router = useRouter();
  const item = useLocation({ select: (l) => l.state.item });
  return { item, back: () => back(router) };
}
