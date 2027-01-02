import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useCatalog, useServices, useToday } from '../app/context';
import { useCards, useTitleCard } from './cards';
import { cardWith, type Card } from './domain/card';
import { itemOf } from './domain/catalog';
import { partNames } from './domain/partNames';
import { withStart } from './domain/cuts';
import { comingEpisodes, longDay } from './domain/schedule';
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
  withAnnounced,
} from './follow/rule';
import { useMemory } from './memory/queries';
import { useTmdb } from './sources';
import type { ChosenSeason, Episode, Part, TitleWindow } from './tmdb/window';
import {
  titleOptions,
  useSeasonWindow,
  useTitleWindow,
} from './tmdb/windowQueries';
import { troubleOf, type Trouble } from './trouble';

const NO_PICTURES: readonly string[] = [];
const NO_EPISODES: readonly Episode[] = [];
const NO_NEWS: News = {};
const NO_PARTS: readonly Part[] = [];

/** Всё, что показывает окно фильма, готовым к отрисовке. */
export interface Title {
  /** Запись каталога со списком и тегами; у несохранённого её нет. */
  mine: Item | undefined;
  /**
   * Запись, которую показывает окно: из каталога; ушла из него — последняя, что была; от
   * карточки, с которой окно открыли, — с типом TMDB, когда он ответит; от самого TMDB.
   */
  base: Item | undefined;
  /** Какой запись была в своём последнем списке, пока открыта страница. */
  was: Item | undefined;
  /** То же, что на карточке: оценка, награда, место в топе, годы, длина, жанры. */
  card: Card | null;
  /** Ответ TMDB: нет, пока он не пришёл и после ошибки. */
  data: TitleWindow | undefined;
  /** Почему его нет; null — он есть или ещё в пути. */
  trouble: Trouble | null;
  /** «Все части», названия без имени серии; у своих записей — их список. */
  parts: readonly Card[];
  /** Память прочитана, или её нет: «Похожие» можно выбирать по оценкам. */
  ready: boolean;
  /** У идущего сериала — серии впереди, ближайшая первой; иначе []. */
  coming: readonly Episode[];
  /** Что вышло и что впереди: из ответа окна, он свежее файла, а пока его нет — из файла. */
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

/** Фильмы коллекции карточками: своё имя части, а у невышедшей вместо года день выхода. */
function usePartCards(parts: readonly Part[]): readonly Card[] {
  const today = useToday();
  const { cards } = useCards(
    parts.map((p) => p.item),
    { status: true },
  );
  const names = partNames(parts.map((p) => p.item.title));
  return cards.map((card, i) => {
    const { day } = parts[i]!;
    return cardWith(card, {
      part: names[i],
      ...(day > today && { line: longDay(day, today) }),
    });
  });
}

/**
 * Окно фильма или сериала: запись, её карточка, ответ TMDB и карточки разделов.
 * `passed` — запись от карточки, с которой окно открыли.
 */
export function useTitle(media: Media, id: number, passed?: Item): Title {
  const itemId = `${media}:${id}`;
  const { catalog } = useCatalog();
  const today = useToday();
  const { memory, settled: ready } = useMemory();
  const filed = useFollowFile().file?.titles[itemId];
  const cuts =
    media === 'tv' ? withStart(memory?.cuts(id), filed?.start) : undefined;
  // Резать в `select` запроса, а не здесь: иначе «Новые серии» рисовались бы от каждой отметки.
  const details = useTitleWindow(media, id, cuts);
  const trouble = troubleOf(details);
  const { data } = details;
  const mine = itemOf(catalog, itemId);
  // Последняя запись каталога, пока она была в списке: по ней третье нажатие возвращает всё как
  // было (`returnToList`). Не было ни в одном — просто последняя.
  const [kept, setKept] = useState(mine);
  if (mine && mine !== kept && (mine.status || !kept?.status)) setKept(mine);
  const fromCard = passed?.id === itemId ? passed : undefined;
  // Новая запись берёт тип TMDB, откуда бы её ни открыли: карточка топа даёт тип своего
  // топа, по жанрам IMDb (21.12). Пока TMDB не ответил или без него — тип карточки.
  const typed =
    fromCard && data && fromCard.kind !== data.item.kind
      ? { ...fromCard, kind: data.item.kind }
      : fromCard;
  const base = mine ?? kept ?? typed ?? data?.item;
  const card = useTitleCard(base);
  const parts = usePartCards(data?.parts ?? NO_PARTS);
  // Что объявил AniList, знает только файл.
  const news = data
    ? withAnnounced(
        newsOf(media, data.dates, today),
        filed?.later,
        data.dates.last,
      )
    : (filed ?? NO_NEWS);
  // Дождавшееся помнит только файл (`waited`, а в день выхода — ещё вчерашнее `unreleased`),
  // как и список «Ждётся».
  const followed = mine
    ? follows(mine, awaited(news) || awaited(filed))
    : false;
  // Что из новостей касается записи: у «Смотрено» — только сезоны.
  const told = mine ? newsFor(mine, news) : news;
  const toldFiled = mine ? newsFor(mine, filed) : filed;
  // Закончен ли сериал: undefined — не знаем. Пока TMDB не ответил, говорит файл, а нет в нём —
  // память: выключатель не должен мелькнуть и исчезнуть или, появившись, сдвинуть теги.
  const lastYear = card?.facts.ended;
  const ended = news.status
    ? closed(news.status)
    : lastYear === undefined
      ? undefined
      : lastYear !== null;
  // Законченный сериал без новостей: следить не за чем, хоть правило и держит его.
  const over = ended && !hasNews(told) && !toldFiled?.now;
  // Выбор самого пользователя выключатель не прячет: иначе его не отменить.
  const switchable = Boolean(
    mine?.follow !== undefined ||
    (followed && !over) ||
    // Идущий сериал: следующий сезон TMDB заведёт позже, подписаться можно уже сейчас.
    (media === 'tv' && ended === false) ||
    news.next ||
    news.later ||
    news.unreleased,
  );
  return {
    mine,
    base,
    was: kept,
    card,
    data,
    trouble,
    parts,
    ready,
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
 * Выбранный в окне сериала сезон: его описание и актёры. Пока он в пути, на экране прежний
 * сезон, а если его не было — сам сериал. null, пока сезон не выбран и если не пришёл: почему,
 * говорит `trouble`.
 */
export function useSeason(
  id: number,
  n: number | null,
): { season: ChosenSeason | null; trouble: Trouble | null } {
  const answer = useSeasonWindow(id, n);
  const trouble = troubleOf(answer);
  return {
    // Сбойный просят ещё раз, и Query снова даёт прежний: он вернулся бы на миг.
    season: trouble ? null : (answer.data ?? null),
    trouble,
  };
}

/** Кадры фильма для их просмотра: только ответ TMDB, без карточек. null — ответ в пути. */
export function useStills(media: Media, id: number): readonly string[] | null {
  const { data, isPending } = useTitleWindow(media, id);
  return isPending ? null : (data?.stills ?? NO_PICTURES);
}

/**
 * Запись, чей постер открыт во весь экран: переданная шапкой, а по прямой ссылке — из каталога
 * или от TMDB. Главный постер у TMDB мог с тех пор смениться, поэтому он последний. null — ответ
 * ещё в пути, undefined — его не будет.
 */
export function usePosterItem(
  media: Media,
  id: number,
  passed?: Item,
): Item | null | undefined {
  const { catalog } = useCatalog();
  const { data, isPending } = useTitleWindow(media, id);
  return (
    passed ??
    itemOf(catalog, `${media}:${id}`) ??
    (isPending ? null : data?.item)
  );
}

/** Номер трейлера на YouTube; '' — его нет, null — ответ TMDB ещё в пути. */
export function useTrailer(media: Media, id: number): string | null {
  const { data, isPending } = useTitleWindow(media, id);
  return isPending ? null : (data?.trailer ?? '');
}

/**
 * Тип, с которым карточка сохраняет фильм: у записи каталога — её, у новой — тип TMDB, откуда бы
 * ни сохраняли (21.12). У карточки топа он от IMDb (`imdbKind`), поэтому спрашивается окно фильма — из кэша, если его
 * уже загрузили наведение или фокус (тогда и окно откроется сразу). Без TMDB или при его
 * ошибке — тип карточки.
 */
export function useSavedKind(): (card: Card) => Promise<Kind> {
  const client = useQueryClient();
  const tmdb = useTmdb();
  const services = useServices();
  return async ({ item, imdbKind }) => {
    const mine = itemOf(services.catalog.get().catalog, item.id);
    if (mine) return mine.kind;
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
