import type { OmdbTitle } from './client';

/** The one award a card shows: the Oscar for films, the Primetime Emmy for series. */
export interface Award {
  name: 'oscar' | 'emmy';
  /** true: «Won N», false: «Nominated for N» */
  won: boolean;
  count: number;
}

/** What a card takes from OMDb: a few bytes per title in the saved cache. */
export interface OmdbInfo {
  /** IMDb score out of 10; null when IMDb has none. */
  imdb: number | null;
  award: Award | null;
}

// IMDb puts the main award first: «Won 4 Oscars.», «Nominated for 3 Primetime Emmys.»
const MAIN = /^(Won|Nominated for) (\d+) (Oscar|Primetime Emmy)s?\./;

export function awardOf(text: string | undefined): Award | null {
  const m = MAIN.exec(text ?? '');
  if (!m) return null;
  return {
    name: m[3] === 'Oscar' ? 'oscar' : 'emmy',
    won: m[1] === 'Won',
    count: Number(m[2]),
  };
}

export function omdbInfo(raw: OmdbTitle): OmdbInfo {
  if (raw.Response !== 'True') return { imdb: null, award: null };
  const score = Number.parseFloat(raw.imdbRating ?? '');
  return {
    imdb: Number.isFinite(score) ? score : null,
    award: awardOf(raw.Awards),
  };
}
