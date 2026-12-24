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
import type { GlobesFile } from '../shared/memory/globes';
import { omdbAward } from '../shared/omdb/map';
import type { OmdbTitle } from '../shared/omdb/client';
import type { TmdbListItem } from '../shared/tmdb/types';
import devImdb from './fixtures/dev/imdb.json';
import devOmdb from './fixtures/dev/omdb.json';
import devGlobes from './fixtures/dev/globes.json';
import imdbFixture from './fixtures/imdb.json';
import omdbFixture from './fixtures/omdb.json';
import topFixture from './fixtures/tmdb/top.json';

// The memory the fake data repo holds, built as the monthly build builds it: what IMDb's
// datasets say of the fixture titles (imdb.json: type, years, minutes, genres, seasons, and
// the TMDB id the build learns from TMDB's /find), their scores and Oscars as OMDb gives
// them (omdb.json), the tops of top.json, the ages of the animated ones as TMDB would mark
// them. «Аниматрица» is a video on IMDb: not remembered.
// The dev server's big catalog adds its 41 titles and the Golden Globes of all
// (fixtures/dev); the tops stay the same.

/** OMDb's answers of the fixtures; the site reads only the awards, the fake memory the score too. */
type OmdbFixture = OmdbTitle & { imdbRating?: string };

interface ImdbFixture {
  /** «m603» a film, «t1399» a series. */
  tmdb: string;
  type: string;
  year: string;
  end?: string;
  runtime: number;
  genres: string;
  seasons?: number;
  episodes?: number;
  /** The age TMDB marks an animated title with, as the build asks it (`ages.ts`). */
  age?: number;
}

const SMALL = {
  imdb: imdbFixture as Record<string, ImdbFixture>,
  omdb: omdbFixture as Record<string, OmdbFixture>,
};
const BIG = {
  imdb: { ...SMALL.imdb, ...(devImdb as Record<string, ImdbFixture>) },
  omdb: { ...SMALL.omdb, ...(devOmdb as Record<string, OmdbFixture>) },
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

/** The first TMDB id of a top's fillers, and the word of their names: «Мультфильм № 5». */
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
  const { imdb: known, omdb: scores } = big ? BIG : SMALL;
  const titles: Title[] = [];
  const oscars: Record<string, [number, number]> = {};
  for (const [id, f] of Object.entries(known)) {
    const imdb = imdbNumber(id)!;
    const omdb = scores[id];
    const score = Number.parseFloat(omdb?.imdbRating ?? '');
    if (!Number.isFinite(score)) continue;
    titles.push({
      imdb,
      type: f.type,
      title: id,
      year: f.year,
      end: f.end ?? '',
      runtime: f.runtime,
      adult: false,
      genres: f.genres.split(','),
      score10: Math.round(score * 10),
      votes: MIN_VOTES,
    });
    const award = omdb ? omdbAward(omdb) : null;
    if (award?.name === 'oscar') {
      oscars[imdb] = award.won ? [award.count, 0] : [0, award.count];
    }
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
    ages: new Map(
      Object.values(known).flatMap((f) =>
        f.age === undefined ? [] : [[f.tmdb, f.age]],
      ),
    ),
    episodes: new Map(
      Object.entries(known).flatMap(([id, f]) =>
        f.seasons ? [[imdbNumber(id)!, [f.seasons, f.episodes ?? 0]]] : [],
      ),
    ),
    oscars,
    // JSON knows no pairs: the lists of a title are always two.
    globes: big ? (devGlobes as unknown as GlobesFile) : undefined,
    // «Всё»: the four in turn, a place of each: «Аркейн» 12th, «Унесённые призраками» 43rd.
    tops: { ...four, all: topOfAll(four, (_, place) => -place) },
  });
}
