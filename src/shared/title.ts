import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog, useCfg } from '../app/context';
import { useCards, useTitleCard } from './cards';
import type { Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { comingEpisodes, dayOf } from './domain/schedule';
import { similarOf, similarPool } from './domain/similar';
import type { Item, Kind, Media } from './domain/types';
import { newsOf, type News } from './follow/news';
import { useFollowFile } from './follow/queries';
import {
  awaited,
  closed,
  follows,
  hasNews,
  isNew,
  newsFor,
} from './follow/rule';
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
const NO_NEWS: News = {};

/** Всё, что показывает окно фильма или сериала, готовое к отрисовке. */
export interface Title {
  /** Запись каталога со списком и тегами; у несохранённой — нет. */
  mine: Item | undefined;
  /**
   * Запись, которую показывает окно: из каталога; после корзины — последняя из него (список
   * вернёт её такой же); запись карточки, с которой открыли окно, с типом TMDB, когда он
   * ответит; запись из ответа TMDB.
   */
  base: Item | undefined;
  /** Что показывает карточка записи: оценка, награда, место в топе, годы, длина, жанры. */
  card: Card | null;
  /** Ответ TMDB: нет, пока не пришёл, без ключа и после ошибки. */
  data: TitleWindow | undefined;
  noKey: boolean;
  /** Текст ошибки TMDB. */
  error: string | null;
  /** «Все части», свои записи — со списками. */
  parts: readonly Card[];
  /**
   * «Похожее»: как только прочитана память, сразу в своём порядке; без записей, которые были в
   * каталоге, когда ответил TMDB.
   */
  similar: readonly Card[];
  /** Идущий сериал: серии, что впереди сегодня, ближайшая первой; иначе []. */
  coming: readonly Episode[];
  /** Что вышло и что впереди — из ответа окна, свежее файла; без ответа пусто. */
  news: News;
  /** Под слежкой ли запись каталога; записи не из каталога — нет. */
  followed: boolean;
  /** Показывать ли выключатель «Следить». */
  switchable: boolean;
  /** У записи под слежкой есть новость, которую ещё не видели. */
  fresh: boolean;
  /**
   * День последней новости по файлу и по ответу окна: им пишется «увидено». Не сегодня: у файла
   * свой календарь, и серия с сегодняшней датой должна остаться новой, пока не пришла.
   */
  newsDay: string | undefined;
}

/**
 * Окно фильма или сериала: запись, её карточка, ответ TMDB и карточки блоков. `passed` —
 * запись, которую передала открывшая окно карточка.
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
  // Новая запись берёт тип TMDB, откуда бы её ни открыли: карточка топа даёт тип своего топа,
  // по жанрам IMDb (21.12). Пока TMDB не ответил или без него — тип карточки.
  const typed =
    fromCard && data && fromCard.kind !== data.item.kind
      ? { ...fromCard, kind: data.item.kind }
      : fromCard;
  const base = mine ?? kept ?? typed ?? data?.item;
  const card = useTitleCard(base);
  const parts = useCards(data?.parts ?? [], { status: true }).cards;
  // Записи каталога на момент ответа TMDB: сохранённая из «Похожего» остаётся на месте.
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
  const today = dayOf(new Date());
  const news = data ? newsOf(media, data.dates, today) : NO_NEWS;
  const filed = useFollowFile().file?.titles[itemId];
  // Дождавшееся помнит только файл (`waited`, а в день выхода — ещё вчерашнее `unreleased`),
  // как и список «Ждётся».
  const followed = mine
    ? follows(mine, awaited(news) || awaited(filed))
    : false;
  // Что из новостей касается записи: у «Смотрено» — только сезоны.
  const told = mine ? newsFor(mine, news) : news;
  const toldFiled = mine ? newsFor(mine, filed) : filed;
  // Законченный сериал без новостей: следить не за чем, хоть правило и держит его.
  // Пока окно не ответило, о конце говорит память: выключатель не должен мелькнуть и исчезнуть.
  const over = data
    ? closed(news.status) && !hasNews(told) && !toldFiled?.now
    : media === 'tv' && card?.facts.ended != null && !hasNews(toldFiled);
  // Выбор самого пользователя выключатель не прячет: иначе его не отменить.
  const switchable = Boolean(
    mine?.follow !== undefined ||
    (followed && !over) ||
    // Идущий сериал: следующий сезон TMDB заведёт позже, подписаться можно уже сейчас.
    (media === 'tv' && news.status && !closed(news.status)) ||
    news.next ||
    news.later ||
    news.unreleased,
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
      ? comingEpisodes(data.episodes, today)
      : NO_EPISODES,
    news,
    followed,
    switchable,
    // Новое по файлу (его плашка на карточке) или по ответу окна.
    fresh: Boolean(
      mine && followed && (isNew(mine, toldFiled) || isNew(mine, told)),
    ),
    newsDay: [filed?.now?.day, news.now?.day]
      .flatMap((day) => day ?? [])
      .sort()
      .at(-1),
  };
}

/**
 * Сезон, выбранный в окне сериала: его описание и состав. null, пока никакой не выбран, пока он
 * в пути и если не пришёл: на экране остаётся сериальное.
 */
export function useSeason(
  id: number,
  season: number | null,
): SeasonWindow | null {
  return useSeasonWindow(id, season).data ?? null;
}

/** Кадры записи для их просмотрщика: только ответ TMDB, без карточек. */
export function useStills(media: Media, id: number): readonly string[] {
  return useTitleWindow(media, id).data?.stills ?? NO_STILLS;
}

/** Номер трейлера на YouTube; '' — нет его или TMDB ещё не ответил. */
export function useTrailer(media: Media, id: number): string {
  return useTitleWindow(media, id).data?.trailer ?? '';
}

/**
 * Тип, с которым карточка сохраняет свою запись: тип TMDB, откуда бы ни сохраняли (21.12). У
 * карточки топа тип IMDb (`imdbKind`): спрашивается окно записи — из кэша, если наведение или
 * фокус его уже загрузили (окно тогда открывается сразу). Без TMDB или при его ошибке — тип
 * карточки.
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
