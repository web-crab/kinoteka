import type { SealedBox } from '../shared/crypto/seal';
import type { Cfg } from '../shared/domain/types';
import type { GithubClient } from '../shared/github/client';
import type { OmdbClient } from '../shared/omdb/client';
import type { TmdbClient } from '../shared/tmdb/client';
import type { WikidataClient } from '../shared/wikidata/client';

/** Posters come in widths; a person's photo, beyond w185, only 632 px high. */
export type ImageSize =
  | 'w92'
  | 'w185'
  | 'w300'
  | 'w342'
  | 'w500'
  | 'w780'
  | 'w1280'
  | 'h632'
  | 'original';

/** Everything that talks to the outside world, behind one interface. */
export interface Backend {
  mode: 'real' | 'fake';
  kvPrefix: 'kt.' | 'kt-dev.';
  /** null without cfg.gh */
  github(cfg: Cfg): GithubClient | null;
  /** null without cfg.tmdb */
  tmdb(cfg: Cfg): TmdbClient | null;
  /** null without cfg.omdb */
  omdb(cfg: Cfg): OmdbClient | null;
  /** Oscars and Emmys; Wikidata needs no key. */
  wikidata(): WikidataClient;
  /** null when the login file is missing or unreadable */
  accessBox(): Promise<SealedBox | null>;
  imageUrl(path: string, size: ImageSize): string;
  /** Fake mode only: a hint on the login form. */
  testPassword?: string;
}
