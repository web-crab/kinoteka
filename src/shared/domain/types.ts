export type Status = 'later' | 'liked' | 'watched' | 'dropped';
export type Kind = 'film' | 'series' | 'cartoon' | 'animseries';
export type KindFilter = Kind | 'all';
export type Media = 'movie' | 'tv';

/** A catalog record. Unknown fields (e.g. `from` of HDrezka imports) are kept as is. */
export interface Item {
  id: string;
  tmdb: number;
  media: Media;
  kind: Kind;
  title: string;
  orig: string;
  year: string;
  poster: string;
  status?: Status;
  tags?: string[];
  added?: string;
  updated?: string;
  [extra: string]: unknown;
}

export interface Catalog {
  items: Item[];
  tags: string[];
  /** The last queries of the search, newest first (`queriesOf`); files written before have none. */
  searches?: unknown;
  [extra: string]: unknown;
}

export interface View {
  st: Status;
  kd: KindFilter;
  tg: string[];
  /** «Без тегов»: only titles without tags; never together with tg. */
  nt: boolean;
  /**
   * Every list at once: a tag is a list of its own, its titles come from all of them.
   * `st` is then the last list, which nothing shows.
   */
  all?: boolean;
}

export interface Cfg {
  tmdb: string;
  gh: string;
  repo: string;
  /** OMDb key: a series' Emmys on cards; optional. */
  omdb?: string;
}

/** A change of the catalog; it mutates the copy it is given. */
export type Recipe = (c: Catalog) => void;
