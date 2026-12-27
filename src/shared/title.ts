import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog, useCfg } from '../app/context';
import { useCards, useTitleCard } from './cards';
import type { Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { comingEpisodes, dayOf } from './domain/schedule';
import { similarOf, similarPool } from './domain/similar';
import type { Item, Kind, Media } from './domain/types';
import { useOwnedAt } from './owned';
import { useTmdb } from './sources';
import type { Episode, SeasonWindow, TitleWindow } from './tmdb/window';
import {
  titleOptions,
  useSeasonWindow,
  useTitleWindow,
} from './tmdb/windowQueries';

const NO_STILLS: readonly string[] = [];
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
  noKey: boolean;
  /** Текст ошибки TMDB. */
  error: string | null;
  /** «Все части», own titles with their lists. */
  parts: readonly Card[];
  /**
   * «Похожее» (`similarOf`), как только прочитана память; без записей каталога, какими они
   * были, когда ответил TMDB.
   */
  similar: readonly Card[];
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
  const noKey = !useCfg().tmdb;
  const details = useTitleWindow(media, id);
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
  // Записи каталога, какими были, когда TMDB ответил: сохранённое из «Похожего» остаётся.
  const owned = useOwnedAt(data);
  const pool = useCards(
    data
      ? similarPool(data.similar, [
          ...data.parts,
          ...[...owned].map((ownId) => ({ id: ownId })),
        ])
      : [],
    { status: true },
  );
  return {
    mine,
    base,
    card,
    data,
    noKey,
    error: details.isError ? details.error.message : null,
    parts,
    similar: pool.ready ? similarOf(pool.cards) : [],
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
  return useTitleWindow(media, id).data?.stills ?? NO_STILLS;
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
