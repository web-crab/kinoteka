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
import { awardOf } from '../shared/omdb/map';
import type { OmdbTitle } from '../shared/omdb/client';
import type { TmdbListItem } from '../shared/tmdb/types';
import imdbFixture from './fixtures/imdb.json';
import omdbFixture from './fixtures/omdb.json';
import topFixture from './fixtures/tmdb/top.json';

// The memory the fake data repo holds, built as the monthly build builds it: what IMDb's
// datasets say of the fixture titles (imdb.json: type, years, minutes, genres, seasons, and
// the TMDB id the build learns from TMDB's /find), their scores and Oscars as OMDb gives
// them (omdb.json), the tops of top.json. «Аниматрица» is a video on IMDb: not remembered.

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
}

const IMDB = imdbFixture as Record<string, ImdbFixture>;
const OMDB = omdbFixture as Record<string, OmdbTitle>;

const linkOf = (f: ImdbFixture): Link => ({
  media: f.tmdb.startsWith('t') ? 'tv' : 'movie',
  tmdb: Number(f.tmdb.slice(1)),
});

const imdbOf = (media: Media, id: number): string =>
  Object.keys(IMDB).find((imdb) => {
    const link = linkOf(IMDB[imdb]!);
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

export function fakeMemoryFile(): MemoryFile {
  const titles: Title[] = [];
  const oscars: Record<string, [number, number]> = {};
  for (const [id, f] of Object.entries(IMDB)) {
    const imdb = imdbNumber(id)!;
    const omdb = OMDB[id];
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
    const award = awardOf(omdb?.Awards);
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
      Object.entries(IMDB).map(([id, f]) => [imdbNumber(id)!, linkOf(f)]),
    ),
    episodes: new Map(
      Object.entries(IMDB).flatMap(([id, f]) =>
        f.seasons ? [[imdbNumber(id)!, [f.seasons, f.episodes ?? 0]]] : [],
      ),
    ),
    oscars,
    // «Всё»: the four in turn, a place of each: «Аркейн» 12th, «Унесённые призраками» 43rd.
    tops: { ...four, all: topOfAll(four, (_, place) => -place) },
  });
}
