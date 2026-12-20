import { kindOf } from '../shared/domain/catalog';
import type { Kind, Media } from '../shared/domain/types';
import { KINDS, mediaOf } from '../shared/memory/build';
import { packRatings } from '../shared/memory/codec';
import type { MemoryFile, TopEntry } from '../shared/memory/memory';
import { awardOf } from '../shared/omdb/map';
import type { OmdbTitle } from '../shared/omdb/client';
import type { TmdbListItem } from '../shared/tmdb/types';
import omdbFixture from './fixtures/omdb.json';
import topFixture from './fixtures/tmdb/top.json';
import votes from './fixtures/tmdb/votes.json';

// The memory the fake data repo holds, as the monthly build would write it from the
// fixtures: IMDb's scores and Oscars of omdb.json by the TMDB ids of tmdb/votes.json, the
// tops of top.json.

/** The first TMDB id of a top's fillers, and the word of their names: «Мультфильм № 5». */
export const FILLER: Record<Kind, [number, string]> = {
  film: [9_000_000, 'Фильм'],
  cartoon: [9_100_000, 'Мультфильм'],
  series: [8_000_000, 'Сериал'],
  animseries: [8_100_000, 'Мультсериал'],
};

/** A filler of a top: TMDB knows it, there is just nothing to tell. */
export const isFiller = (id: number) => id > 8_000_000 && id <= 9_100_250;

/** Not in the memory: its score comes from OMDb. */
export const NOT_REMEMBERED = 'tt0328832';

type Brief = { imdb_id?: string; external_ids?: { imdb_id?: string } };
const briefs = votes as Record<string, Brief>;

const imdbOf = (media: Media, id: number): string => {
  const brief = briefs[`${media}:${id}`];
  return brief?.imdb_id ?? brief?.external_ids?.imdb_id ?? '';
};

/** IMDb id → the fixture title on TMDB: what the monthly build learns from TMDB's /find. */
const LINKS = new Map(
  Object.keys(briefs).map((key) => {
    const [media, id] = key.split(':') as [Media, string];
    return [imdbOf(media, Number(id)), { media, tmdb: Number(id) }] as const;
  }),
);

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
  const ratings: Record<Media, [number, number][]> = { movie: [], tv: [] };
  const oscars: Record<string, [number, number]> = {};
  for (const [imdb, t] of Object.entries(
    omdbFixture as Record<string, OmdbTitle>,
  )) {
    const link = LINKS.get(imdb);
    if (!link || imdb === NOT_REMEMBERED) continue;
    const score = Number.parseFloat(t.imdbRating ?? '');
    if (Number.isFinite(score)) {
      ratings[link.media].push([link.tmdb, Math.round(score * 10)]);
    }
    const award = awardOf(t.Awards);
    if (award?.name === 'oscar' && link.media === 'movie') {
      oscars[link.tmdb] = award.won ? [award.count, 0] : [0, award.count];
    }
  }
  return {
    v: 2,
    date: '2026-12-01',
    ratings: {
      movie: packRatings(ratings.movie),
      tv: packRatings(ratings.tv),
    },
    oscars,
    tops: Object.fromEntries(KINDS.map((k) => [k, topOf(k)])) as Record<
      Kind,
      TopEntry[]
    >,
  };
}
