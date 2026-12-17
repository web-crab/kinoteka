export type Status = 'later' | 'liked' | 'meh' | 'disliked' | 'dropped';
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
  overview: string;
  status?: Status;
  tags?: string[];
  added?: string;
  updated?: string;
  /** The TMDB score a TMDB list result carries; never saved in the catalog. */
  rating?: number;
  [extra: string]: unknown;
}

export interface Catalog {
  items: Item[];
  tags: string[];
  [extra: string]: unknown;
}

export interface View {
  st: Status;
  kd: KindFilter;
  tg: string[];
  /** «Без тегов»: only titles without tags; never together with tg. */
  nt: boolean;
}

export interface Cfg {
  tmdb: string;
  gh: string;
  repo: string;
  /** OMDb key: the IMDb score and the Oscar or Emmy on cards; optional. */
  omdb?: string;
}

/** A change of the catalog; it mutates the copy it is given. */
export type Recipe = (c: Catalog) => void;
