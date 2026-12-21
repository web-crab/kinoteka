import { toAward, type Award } from '../domain/awards';
import type { OmdbTitle } from './client';

// IMDb puts the main award first: «Won 4 Oscars.», «Nominated for 3 Primetime Emmys.»
const MAIN = /^(Won|Nominated for) (\d+) (Oscar|Primetime Emmy)s?\./;

/** What a card takes from OMDb: the main award, a series' Emmys; null without one. */
export function omdbAward(raw: OmdbTitle): Award | null {
  const m = raw.Response === 'True' ? MAIN.exec(raw.Awards ?? '') : null;
  if (!m) return null;
  return toAward(
    m[3] === 'Oscar' ? 'oscar' : 'emmy',
    m[1] === 'Won',
    Number(m[2]),
  );
}
