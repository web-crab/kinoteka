import {
  useLocation,
  useMatches,
  useNavigate,
  useRouter,
  type AnyRouteMatch,
} from '@tanstack/react-router';
import { isStatus } from '../shared/domain/labels';
import type { CatalogPage } from '../shared/domain/place';
import type { Item, Media } from '../shared/domain/types';
import type { AppRouter, PersonSearch } from './router';

declare module '@tanstack/history' {
  interface HistoryState {
    /** Запись, от карточки: у страницы сразу есть название. */
    item?: Item;
    /**
     * Полные id списка, в котором стояла карточка, по порядку: по ним ходят к соседям
     * стрелки страницы фильма.
     */
    list?: readonly string[];
  }
}

/** Полный id записи, чья страница открыта, под кадрами и трейлером тоже. */
export function openTitleId(router: AppRouter): string | undefined {
  for (const { routeId, params } of router.state.matches) {
    if (routeId === '/movie/$id') return `movie:${params.id}`;
    if (routeId === '/tv/$id') return `tv:${params.id}`;
  }
  return undefined;
}

/** Страница фильма или сериала. */
export function titleTo(item: Pick<Item, 'media' | 'tmdb'>) {
  return {
    to: item.media === 'tv' ? ('/tv/$id' as const) : ('/movie/$id' as const),
    params: { id: item.tmdb },
  };
}

function catalogPage(match: AnyRouteMatch | undefined): CatalogPage | null {
  switch (match?.routeId) {
    case '/':
      return { at: 'home' };
    case '/$status':
      return isStatus(match.params.status)
        ? { at: 'list', status: match.params.status, search: match.search }
        : null;
    case '/tag/$tag':
      return { at: 'tag', tag: match.params.tag, search: match.search };
    case '/search':
      return { at: 'search', search: match.search };
    case '/top':
      return { at: 'top', search: match.search };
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

/** Человек, которого показывает адрес, под его фото тоже; null — там другая страница. */
export const usePersonOnPage = (): ({ id: number } & PersonSearch) | null =>
  useMatches({
    select: (matches): ({ id: number } & PersonSearch) | null => {
      const match = matches.find((m) => m.routeId === '/person/$id');
      if (!match) return null;
      const { sort, tab } = match.search as PersonSearch;
      return {
        id: (match.params as { id: number }).id,
        ...(sort && { sort }),
        ...(tab && { tab }),
      };
    },
    structuralSharing: true,
  });

/** Открывает страницу записи не ссылкой: кубик, заставка. */
export function useOpenTitle() {
  const navigate = useNavigate();
  return (item: Item) => void navigate({ ...titleTo(item), state: { item } });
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
        state: true,
        replace: true,
        resetScroll: false,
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

/** Что карточка передала странице: у открытой по внешней ссылке ни записи, ни списка нет. */
export const useFromCard = () => ({
  item: useLocation({ select: (l) => l.state.item }),
  list: useLocation({ select: (l) => l.state.list }),
});
