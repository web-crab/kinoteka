import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog } from '../app/context';
import { useCards, useTitleCard } from './cards';
import type { Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { comingEpisodes, dayOf } from './domain/schedule';
import type { Item, Kind, Media } from './domain/types';
import { useMemory } from './memory/queries';
import { useTmdb } from './sources';
import type { Episode, SeasonWindow, TitleWindow } from './tmdb/window';
import {
  titleOptions,
  useSeasonWindow,
  useTitleWindow,
} from './tmdb/windowQueries';
import { useTrouble, type Trouble } from './trouble';

const NO_PICTURES: readonly string[] = [];
const NO_EPISODES: readonly Episode[] = [];

/** Всё, что показывает окно фильма, готовым к отрисовке. */
export interface Title {
  /** Запись каталога со списком и тегами; у несохранённого её нет. */
  mine: Item | undefined;
  /**
   * Запись, которую показывает окно: из каталога; после корзины — последняя, что была (список
   * вернёт фильм таким же); от карточки, с которой окно открыли, — с типом TMDB, когда он
   * ответит; от самого TMDB.
   */
  base: Item | undefined;
  /** То же, что на карточке: оценка, награда, место в топе, годы, длина, жанры. */
  card: Card | null;
  /** Ответ TMDB: нет, пока он не пришёл, без ключа и после ошибки. */
  data: TitleWindow | undefined;
  /** Почему его нет и не будет; null — он есть или ещё в пути. */
  trouble: Trouble | null;
  /** «Все части»; у своих записей — их список. */
  parts: readonly Card[];
  /** Память прочитана, или её нет: «Похожее» можно выбирать по оценкам. */
  ready: boolean;
  /** У идущего сериала — серии впереди, ближайшая первой; иначе []. */
  coming: readonly Episode[];
}

/**
 * Окно фильма или сериала: запись, её карточка, ответ TMDB и карточки разделов.
 * `passed` — запись от карточки, с которой окно открыли.
 */
export function useTitle(media: Media, id: number, passed?: Item): Title {
  const itemId = `${media}:${id}`;
  const { catalog } = useCatalog();
  const details = useTitleWindow(media, id);
  const trouble = useTrouble(details);
  const data = details.data;
  const mine = itemOf(catalog, itemId);
  const [kept, setKept] = useState(mine);
  if (mine && mine !== kept) setKept(mine);
  const fromCard = passed?.id === itemId ? passed : undefined;
  // Новая запись берёт тип TMDB, откуда бы её ни открыли: карточка топа даёт тип своего
  // топа, по жанрам IMDb (21.12). Пока TMDB не ответил или без него — тип карточки.
  const typed =
    fromCard && data && fromCard.kind !== data.item.kind
      ? { ...fromCard, kind: data.item.kind }
      : fromCard;
  const base = mine ?? kept ?? typed ?? data?.item;
  const card = useTitleCard(base);
  const parts = useCards(data?.parts ?? [], { status: true }).cards;
  const ready = useMemory().settled;
  return {
    mine,
    base,
    card,
    data,
    trouble,
    parts,
    ready,
    coming: data?.episodes.length
      ? comingEpisodes(data.episodes, dayOf(new Date()))
      : NO_EPISODES,
  };
}

/**
 * Выбранный в окне сериала сезон: его описание и актёры. null, пока сезон не выбран, пока он
 * в пути и если не пришёл: на экране остаётся то, что у самого сериала.
 */
export function useSeason(
  id: number,
  season: number | null,
): SeasonWindow | null {
  return useSeasonWindow(id, season).data ?? null;
}

/** Кадры фильма для их просмотра: только ответ TMDB, без карточек. */
export function useStills(media: Media, id: number): readonly string[] {
  return useTitleWindow(media, id).data?.stills ?? NO_PICTURES;
}

/**
 * Постеры фильма для их просмотра, главный первым. Постер шапки — из каталога или от карточки
 * (`passed`) — у TMDB мог смениться или не войти в список: тогда первым стоит он, чтобы
 * просмотр открывался с него.
 */
export function usePosters(
  media: Media,
  id: number,
  passed?: Item,
): readonly string[] {
  const itemId = `${media}:${id}`;
  const mine = itemOf(useCatalog().catalog, itemId);
  const posters = useTitleWindow(media, id).data?.posters;
  if (!posters) return NO_PICTURES;
  const shown = (mine ?? (passed?.id === itemId ? passed : undefined))?.poster;
  return shown && !posters.includes(shown) ? [shown, ...posters] : posters;
}

/** Номер трейлера на YouTube; '' — его нет или TMDB ещё не ответил. */
export function useTrailer(media: Media, id: number): string {
  return useTitleWindow(media, id).data?.trailer ?? '';
}

/**
 * Тип, с которым карточка сохраняет фильм: тип TMDB, откуда бы ни сохраняли (21.12). У
 * карточки топа он от IMDb (`imdbKind`), поэтому спрашивается окно фильма — из кэша, если его
 * уже загрузили наведение или фокус (тогда и окно откроется сразу). Без TMDB или при его
 * ошибке — тип карточки.
 */
export function useSavedKind(): (card: Card) => Promise<Kind> {
  const client = useQueryClient();
  const tmdb = useTmdb();
  return async ({ item, imdbKind }) => {
    if (!imdbKind || !tmdb) return item.kind;
    try {
      const answer = await client.fetchQuery(
        titleOptions(tmdb, item.media, item.tmdb),
      );
      return answer.item.kind;
    } catch {
      return item.kind;
    }
  };
}
