import { countryName, plural, yearsOf } from '../domain/titleMeta';
import type { Item, Media } from '../domain/types';
import {
  ANIMATION,
  briefOf,
  fmtRuntime,
  isMedia,
  ratingOf,
  toItem,
  type PersonRef,
} from './map';
import type {
  TmdbCollection,
  TmdbDetails,
  TmdbListItem,
  TmdbPersonRef,
} from './types';

/** What the window of a film or a series shows beyond its catalog record. */
export interface TitleWindow {
  item: Item;
  /** The frame behind the header; '' without one. */
  backdrop: string;
  /** Frames of the title without words on them, up to 20, the header's one left out. */
  stills: string[];
  /** Years, countries, length (or seasons and episodes, the episode time). */
  facts: string[];
  /** «18+»; '' when TMDB knows no mark. */
  age: string;
  /** «фантастика, боевик», without «мультфильм». */
  genres: string;
  imdb: string | null;
  /** Directors of a film, creators of a series. */
  crew: PersonRef[];
  crewRole: 'Режиссёр' | 'Создатель';
  /** The first 14 (two rows of seven), the character as sub. */
  cast: PersonRef[];
  /** Recommendations, then similar, without repeats: up to 40, a page of each. */
  similar: Item[];
  collection: { id: number; name: string } | null;
  /** The films of the collection by date, the open one too; [] without one. */
  parts: Item[];
  /** The collection did not come: the window is asked again on the next open. */
  partsFailed?: true;
  /** TMDB's own score. */
  rating: number | null;
}

// American marks in Russian terms (films, then series).
const US_AGE: Record<string, string> = {
  G: '0+',
  PG: '6+',
  'PG-13': '12+',
  R: '18+',
  'NC-17': '18+',
  'TV-Y': '0+',
  'TV-G': '0+',
  'TV-Y7': '6+',
  'TV-PG': '6+',
  'TV-14': '16+',
  'TV-MA': '18+',
};

function marks(raw: TmdbDetails, media: Media, country: string): string[] {
  if (media === 'movie') {
    const found = raw.release_dates?.results?.find(
      (r) => r.iso_3166_1 === country,
    );
    return (found?.release_dates ?? []).map((d) => d.certification ?? '');
  }
  const found = raw.content_ratings?.results?.find(
    (r) => r.iso_3166_1 === country,
  );
  return found ? [found.rating ?? ''] : [];
}

/** The Russian age mark, else the American one translated; '' without either. */
export function ageOf(raw: TmdbDetails, media: Media): string {
  const ru = marks(raw, media, 'RU').find((m) => /^\d+\+$/.test(m.trim()));
  if (ru) return ru.trim();
  const us = marks(raw, media, 'US').find((m) => US_AGE[m.trim()]);
  return us ? (US_AGE[us.trim()] ?? '') : '';
}

/** As many frames as a strip of them shows. */
const STILLS = 20;

const ref = (p: TmdbPersonRef, sub = ''): PersonRef => ({
  id: p.id,
  name: p.name,
  photo: p.profile_path || '',
  sub,
});

function lengthFacts(raw: TmdbDetails, media: Media): string[] {
  if (media === 'movie') return [fmtRuntime(raw.runtime)];
  const seasons = raw.number_of_seasons ?? 0;
  const episodes = raw.number_of_episodes ?? 0;
  const parts = seasons
    ? [
        plural(seasons, 'сезон', 'сезона', 'сезонов'),
        ...(episodes ? [plural(episodes, 'серия', 'серии', 'серий')] : []),
      ].join(', ')
    : '';
  // TMDB often leaves the usual length empty: then the last episode's, else the next one's.
  const episode =
    raw.episode_run_time?.[0] ||
    raw.last_episode_to_air?.runtime ||
    raw.next_episode_to_air?.runtime;
  return [
    parts,
    episode ? `серия ≈ ${fmtRuntime(episode).replace(/ 0 мин$/, '')}` : '',
  ];
}

function countriesOf(raw: TmdbDetails, media: Media): string {
  const codes =
    media === 'movie'
      ? (raw.production_countries ?? []).map((c) => c.iso_3166_1)
      : (raw.origin_country ?? []);
  return codes.slice(0, 3).map(countryName).join(', ');
}

export function mapTitleWindow(raw: TmdbDetails, media: Media): TitleWindow {
  const item = toItem(raw, media);
  const years =
    media === 'tv' ? yearsOf(item.year, briefOf(raw, 'tv').ended) : item.year;
  const crew =
    media === 'movie'
      ? (raw.credits?.crew ?? []).filter((c) => c.job === 'Director')
      : (raw.created_by ?? []);
  const seen = new Set<number>();
  const similar = [
    ...(raw.recommendations?.results ?? []),
    ...(raw.similar?.results ?? []),
  ]
    .filter((x) => !seen.has(x.id) && Boolean(seen.add(x.id)))
    .map((x) => toItem(x, isMedia(x.media_type) ? x.media_type : media));
  const imdb =
    (media === 'tv' ? raw.external_ids?.imdb_id : raw.imdb_id) || null;
  const collection = raw.belongs_to_collection;
  const backdrop = raw.backdrop_path || '';
  return {
    item,
    backdrop,
    stills: (raw.images?.backdrops ?? [])
      .filter((b) => !b.iso_639_1 && b.file_path !== backdrop)
      .slice(0, STILLS)
      .map((b) => b.file_path),
    facts: [years, countriesOf(raw, media), ...lengthFacts(raw, media)].filter(
      Boolean,
    ),
    age: ageOf(raw, media),
    genres: (raw.genres ?? [])
      .filter((g) => g.id !== ANIMATION)
      .map((g) => g.name.toLowerCase())
      .join(', '),
    imdb,
    crew: crew.map((p) => ref(p)),
    crewRole: media === 'movie' ? 'Режиссёр' : 'Создатель',
    cast: (raw.credits?.cast ?? [])
      .slice(0, 14)
      .map((p) => ref(p, p.character || '')),
    similar,
    collection: collection
      ? { id: collection.id, name: collection.name }
      : null,
    parts: [],
    rating: ratingOf(raw),
  };
}

const dateOf = (x: TmdbListItem) => x.release_date || '9999';

/** The films of a collection, the first one first. */
export function mapCollection(raw: TmdbCollection): Item[] {
  return [...(raw.parts ?? [])]
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
    .map((x) => toItem(x, 'movie'));
}
