export type Status = 'later' | 'liked' | 'watched' | 'dropped';
export type Kind = 'film' | 'series' | 'cartoon' | 'animseries';
export type KindFilter = Kind | 'all';
export type Media = 'movie' | 'tv';

/** Запись каталога. Незнакомые поля (например, `from` у импорта из HDrezka) остаются как есть. */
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
  /** Слово пользователя о слежке; без него решает правило (`follows`). */
  follow?: boolean;
  /** День последней увиденной новости («ГГГГ-ММ-ДД»). */
  seen?: string;
  [extra: string]: unknown;
}

export interface Catalog {
  items: Item[];
  tags: string[];
  /** Последние запросы поиска, новые первыми (`queriesOf`); в старых файлах их нет. */
  searches?: unknown;
  [extra: string]: unknown;
}

/** Список и тип: что каталог показывает или показывал последним. */
export interface View {
  st: Status;
  kd: KindFilter;
}

export interface Cfg {
  tmdb: string;
  gh: string;
  repo: string;
  /** Ключ OMDb: «Эмми» сериалов на карточках; необязателен. */
  omdb?: string;
}

/** Правка каталога; меняет копию, которую ей дали. */
export type Recipe = (c: Catalog) => void;
