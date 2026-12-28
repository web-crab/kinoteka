import type { Item, Kind, KindFilter, Media } from '../domain/types';
import {
  sortPersonAwards,
  toAward,
  type Award,
  type AwardName,
  type PersonAward,
} from '../domain/awards';
import { KINDS, mediaOf, type TopRef } from './build';
import type { PrizesFile } from './globes';
import {
  readPersonPrizes,
  readRow,
  titleKey,
  unpackTitles,
  type PackedTitles,
  type TitleRow,
  type TitleTable,
} from './codec';

/** Место топа, как его хранит файл памяти: то, что нужно карточке. */
export interface TopEntry {
  imdb: string;
  tmdb: number;
  /** Русское название из TMDB. */
  title: string;
  orig: string;
  year: string;
  /** Путь постера TMDB; '' — постера нет. */
  poster: string;
}

/** `imdb.json` из репозитория с данными, раз в месяц его пишет скрипт сборки. */
export interface MemoryFile {
  /**
   * 3: что карточка показывает о записи, по номеру TMDB. До него: 1 — оценки по номеру
   * IMDb; 2 — одни оценки по номеру TMDB.
   */
  v: 3;
  /** Когда собран: «2026-12-01». */
  date: string;
  /** Записи IMDb по номеру TMDB: фильмы (movie) и сериалы (tv) он нумерует отдельно. */
  titles: Record<Media, PackedTitles>;
  /**
   * «Оскары» с категориями. В файле, собранном до 26.12.2026, — только числа: номер фильма
   * на TMDB → [победы, номинации].
   */
  oscars: PrizesFile | Record<string, [number, number]>;
  /** «Золотые глобусы»; в файле, собранном до 24.12.2026, их нет. */
  globes?: PrizesFile;
  /** «Эмми» с сайта Телеакадемии; в файле, собранном до их появления, нет. */
  emmys?: PrizesFile;
  /** 250 лучших каждого типа и всех вместе (`all`): места четырёх типов, лучшие первыми. */
  tops: Record<Kind, TopEntry[]> & { all: TopRef[] };
}

type Title = Pick<Item, 'media' | 'tmdb'>;

/** Что сайт читает из памяти: сразу, по номеру TMDB из любого списка или записи. */
export interface Memory {
  /**
   * Что наборы IMDb знают о записи, как это хранит файл: оценка, жанры, минуты фильма, конец
   * сериала, сезоны и номер IMDb (текст из них делает `toCard`); null — в памяти её нет.
   */
  title(title: Title): TitleRow | null;
  /**
   * «Оскары» (у фильмов), «Эмми» и «Глобусы» записи: у каждой премии победы, а без них —
   * номинации. Отдельно от `title`: у короткометражки «Оскары» есть, а строки нет.
   */
  awards(title: Title): readonly Award[];
  /** Награды человека по его номеру IMDb («nm0000401»): по одной, победы первыми. */
  personAwards(imdb: string): PersonAward[];
  /** По 250 лучших каждого типа и всех вместе («Всё»), лучшие первыми, записями каталога. */
  tops: Record<KindFilter, Item[]>;
  /** Место записи в топе по её полному id, первое — 1; null — её там нет. */
  place(top: KindFilter, title: Pick<Item, 'id'>): number | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isFile(raw: unknown): raw is MemoryFile {
  if (!isRecord(raw) || raw.v !== 3 || typeof raw.date !== 'string') {
    return false;
  }
  const { titles, oscars, tops } = raw;
  const isPacked = (p: unknown) =>
    isRecord(p) &&
    typeof p.ids === 'string' &&
    typeof p.scores === 'string' &&
    typeof p.genres === 'string';
  return (
    isRecord(titles) &&
    isPacked(titles.movie) &&
    isPacked(titles.tv) &&
    isRecord(oscars) &&
    isRecord(tops) &&
    KINDS.every((k) => Array.isArray(tops[k])) &&
    Array.isArray(tops.all)
  );
}

/** Премия записи с категориями; null — её нет. */
function prizeOf(
  name: AwardName,
  file: PrizesFile | undefined,
  title: Title,
): Award | null {
  const [won = [], lost = []] = file?.titles?.[titleKey(title)] ?? [];
  if (!file || !(won.length || lost.length)) return null;
  const counted = won.length ? won : lost;
  return {
    ...toAward(name, won.length > 0, counted.length),
    categories: counted.flatMap((i) => file.cats[i] ?? []),
  };
}

function personPrizes(
  name: AwardName,
  file: PrizesFile | undefined,
  words: string | undefined,
): PersonAward[] {
  return readPersonPrizes(words ?? '').flatMap((p) => {
    const category = file?.cats[p.cat];
    if (!category) return [];
    const work = p.work && {
      media: p.work.startsWith('m') ? ('movie' as const) : ('tv' as const),
      tmdb: Number(p.work.slice(1)),
    };
    return [{ name, won: p.won, year: p.year, category, work: work || null }];
  });
}

/** «Оскары» прежнего файла, без категорий: он лежит на устройстве, пока не придёт новый. */
function oscarCount(
  file: Record<string, [number, number]>,
  title: Title,
): Award | null {
  const [won, noms] = (title.media === 'movie' && file[title.tmdb]) || [0, 0];
  return won || noms ? toAward('oscar', won > 0, won || noms) : null;
}

const hasCategories = (file: MemoryFile['oscars']): file is PrizesFile =>
  'cats' in file;

const toRecord = (e: TopEntry, kind: Kind): Item => {
  const media = mediaOf(kind);
  return {
    id: `${media}:${e.tmdb}`,
    tmdb: e.tmdb,
    media,
    kind,
    title: e.title,
    orig: e.orig,
    year: e.year,
    poster: e.poster,
  };
};

/** Награды людей трёх премий; нужны только странице человека. */
type People = Partial<Record<AwardName, PrizesFile['people']>>;
/** Остальное, кроме строк записей: премии без людей и топы. */
type Rest = Pick<MemoryFile, 'oscars' | 'globes' | 'emmys' | 'tops'>;

/**
 * Память, как её держит устройство: файл разбирается один раз, когда приходит (раз в месяц), а
 * каждый старт читает готовое. Столбцы записей — массивами чисел: их браузер отдаёт копией
 * байтов. Премии и топы — текстом JSON, люди — отдельным: его читает первая страница человека.
 */
export interface DeviceMemory {
  /** Растёт, когда меняется этот вид или то, что кладёт в него `packMemory`. */
  v: 1;
  tables: Record<Media, TitleTable>;
  rest: string;
  people: string;
}

export const isDeviceMemory = (m: unknown): m is DeviceMemory =>
  isRecord(m) && m.v === 1;

const withoutPeople = (file: PrizesFile | undefined) =>
  file && { cats: file.cats, titles: file.titles };

/** Файл с GitHub в вид для устройства; null — файл другого вида. */
export function packMemory(raw: unknown): DeviceMemory | null {
  if (!isFile(raw)) return null;
  const { titles, oscars, globes, emmys, tops } = raw;
  const known = hasCategories(oscars) ? oscars : undefined;
  const rest: Rest = {
    oscars: known ? withoutPeople(known)! : oscars,
    globes: withoutPeople(globes),
    emmys: withoutPeople(emmys),
    tops,
  };
  const people: People = {
    oscar: known?.people,
    globe: globes?.people,
    emmy: emmys?.people,
  };
  return {
    v: 1,
    tables: { movie: unpackTitles(titles.movie), tv: unpackTitles(titles.tv) },
    rest: JSON.stringify(rest),
    people: JSON.stringify(people),
  };
}

/** Память прямо из файла. */
export function readMemory(raw: unknown): Memory | null {
  const packed = packMemory(raw);
  return packed && openMemory(packed);
}

/** Память из того, что лежит на устройстве. */
export function openMemory(device: DeviceMemory): Memory {
  const { tables } = device;
  const raw = JSON.parse(device.rest) as Rest;
  let people: People | undefined;
  const oscars = raw.oscars;
  const four = Object.fromEntries(
    KINDS.map((k) => [k, raw.tops[k].map((e) => toRecord(e, k))]),
  ) as Record<Kind, Item[]>;
  const tops: Record<KindFilter, Item[]> = {
    ...four,
    all: raw.tops.all.flatMap((ref) => {
      const item = Array.isArray(ref)
        ? four[ref[0] as Kind]?.[ref[1] as number]
        : undefined;
      return item ? [item] : [];
    }),
  };
  // Места топа по id: собираются, когда карточка спросит впервые.
  const places = new Map<KindFilter, Map<string, number>>();
  return {
    title: (title) => readRow(tables[title.media], title.tmdb),
    awards(title) {
      return [
        hasCategories(oscars)
          ? prizeOf('oscar', oscars, title)
          : oscarCount(oscars, title),
        prizeOf('emmy', raw.emmys, title),
        prizeOf('globe', raw.globes, title),
      ].filter((a) => a !== null);
    },
    personAwards(imdb) {
      const nm = Number(/^nm(\d+)$/.exec(imdb)?.[1]);
      if (!nm) return [];
      const { oscar, emmy, globe } = (people ??= JSON.parse(
        device.people,
      ) as People);
      return sortPersonAwards([
        ...personPrizes(
          'oscar',
          hasCategories(oscars) ? oscars : undefined,
          oscar?.[nm],
        ),
        ...personPrizes('emmy', raw.emmys, emmy?.[nm]),
        ...personPrizes('globe', raw.globes, globe?.[nm]),
      ]);
    },
    tops,
    place(top, title) {
      let at = places.get(top);
      if (!at) {
        at = new Map(tops[top].map((item, i) => [item.id, i + 1]));
        places.set(top, at);
      }
      return at.get(title.id) ?? null;
    },
  };
}
