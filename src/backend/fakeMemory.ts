import { kindOf } from '../shared/domain/catalog';
import type { Kind, Media } from '../shared/domain/types';
import {
  KINDS,
  MIN_VOTES,
  mediaOf,
  topOfAll,
  type Title,
} from '../shared/memory/build';
import { imdbNumber } from '../shared/memory/codec';
import { buildMemoryFile } from '../shared/memory/job';
import type { Link } from '../shared/memory/links';
import type { MemoryFile, TopEntry } from '../shared/memory/memory';
import type { PrizesFile } from '../shared/memory/globes';
import type { TmdbListItem } from '../shared/tmdb/types';
import devImdb from './fixtures/dev/imdb.json';
import devEmmys from './fixtures/dev/emmys.json';
import devGlobes from './fixtures/dev/globes.json';
import devOscars from './fixtures/dev/oscars.json';
import devScores from './fixtures/dev/scores.json';
import emmysFixture from './fixtures/emmys.json';
import imdbFixture from './fixtures/imdb.json';
import oscarsFixture from './fixtures/oscars.json';
import scoresFixture from './fixtures/scores.json';
import topFixture from './fixtures/tmdb/top.json';

// Память в фейковом репозитории с данными, собранная тем же кодом, что и настоящая: что
// наборы IMDb говорят о фильмах из фикстур (imdb.json: тип, годы, минуты, жанры, сезоны и
// номер TMDB, который сборка узнаёт у TMDB), их оценки (scores.json), «Оскары» и «Эмми»
// (oscars.json, emmys.json), топы из top.json. «Аниматрица» на IMDb — видео: в памяти
// её нет. У dev-сервера — ещё 41 запись большого каталога и «Глобусы» всех (fixtures/dev);
// топы те же.

interface ScoreFixture {
  title: string;
  score: number;
}

interface ImdbFixture {
  /** «m603» — фильм, «t1399» — сериал. */
  tmdb: string;
  type: string;
  year: string;
  end?: string;
  runtime: number;
  genres: string;
  seasons?: number;
  episodes?: number;
}

const SMALL = {
  imdb: imdbFixture as Record<string, ImdbFixture>,
  scores: scoresFixture as Record<string, ScoreFixture>,
};
const BIG = {
  imdb: { ...SMALL.imdb, ...(devImdb as Record<string, ImdbFixture>) },
  scores: { ...SMALL.scores, ...(devScores as Record<string, ScoreFixture>) },
};

const linkOf = (f: ImdbFixture): Link => ({
  media: f.tmdb.startsWith('t') ? 'tv' : 'movie',
  tmdb: Number(f.tmdb.slice(1)),
});

const imdbOf = (media: Media, id: number): string =>
  Object.keys(SMALL.imdb).find((imdb) => {
    const link = linkOf(SMALL.imdb[imdb]!);
    return link.media === media && link.tmdb === id;
  }) ?? '';

/** Первый номер TMDB у заполнителей топа и слово их названий: «Мультфильм № 5». */
export const FILLER: Record<Kind, [number, string]> = {
  film: [9_000_000, 'Фильм'],
  cartoon: [9_100_000, 'Мультфильм'],
  series: [8_000_000, 'Сериал'],
  animseries: [8_100_000, 'Мультсериал'],
};

function topOf(kind: Kind): TopEntry[] {
  const media = mediaOf(kind);
  const placed = (topFixture as Record<Media, Record<string, TmdbListItem>>)[
    media
  ];
  const [base, word] = FILLER[kind];
  return Array.from({ length: 250 }, (_, i) => {
    const place = i + 1;
    const t = placed[place];
    if (t && kindOf(media, t.genre_ids ?? []) === kind) {
      return {
        imdb: imdbOf(media, t.id),
        tmdb: t.id,
        title: t.title || t.name || '',
        orig: t.original_title || t.original_name || '',
        year: (t.release_date || t.first_air_date || '').slice(0, 4),
        poster: t.poster_path || '',
      };
    }
    return {
      imdb: '',
      tmdb: base + place,
      title: `${word} № ${place}`,
      orig: '',
      year: String(1950 + ((place * 7) % 75)),
      poster: '',
    };
  });
}

export function fakeMemoryFile(big = false): MemoryFile {
  const { imdb: known, scores } = big ? BIG : SMALL;
  const titles: Title[] = [];
  for (const [id, f] of Object.entries(known)) {
    const imdb = imdbNumber(id)!;
    const given = scores[id];
    if (!given) continue;
    titles.push({
      imdb,
      type: f.type,
      title: id,
      year: f.year,
      end: f.end ?? '',
      runtime: f.runtime,
      adult: false,
      genres: f.genres.split(','),
      score10: Math.round(given.score * 10),
      votes: MIN_VOTES,
    });
  }
  const four = Object.fromEntries(KINDS.map((k) => [k, topOf(k)])) as Record<
    Kind,
    TopEntry[]
  >;
  return buildMemoryFile({
    date: '2026-12-01',
    titles,
    links: new Map(
      Object.entries(known).map(([id, f]) => [imdbNumber(id)!, linkOf(f)]),
    ),
    episodes: new Map(
      Object.entries(known).flatMap(([id, f]) =>
        f.seasons ? [[imdbNumber(id)!, [f.seasons, f.episodes ?? 0]]] : [],
      ),
    ),
    // JSON не знает пар: списков у записи всегда два.
    oscars: (big ? devOscars : oscarsFixture) as unknown as PrizesFile,
    emmys: (big ? devEmmys : emmysFixture) as unknown as PrizesFile,
    globes: big ? (devGlobes as unknown as PrizesFile) : undefined,
    // Лоренс Фишбёрн, единственный в фикстурах с наградами.
    people: new Map([[401, 2975]]),
    // «Всё»: четыре топа по очереди: «Аркейн» 12-й, «Унесённые призраками» 43-й.
    tops: {
      ...four,
      all: topOfAll(four, (_, place) => ({ score10: -place, votes: 0 })),
    },
  });
}
