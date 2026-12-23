import type { Item } from '../domain/types';
import { DEPARTMENTS, isActing, isMedia, toItem } from './map';
import type { TmdbCredit, TmdbPerson } from './types';

export interface PersonTab {
  /** TMDB's department: «Acting», «Directing»… */
  key: string;
  /** «Актёр», «Режиссёр»… */
  name: string;
  /** The works as catalog records, in TMDB's order. */
  works: Item[];
}

/** A link out of a person's window. */
export interface PersonLink {
  name: string;
  url: string;
}

/** What the window of a person shows. */
export interface PersonWindow {
  id: number;
  name: string;
  /** The Latin name from also_known_as; '' without one. */
  orig: string;
  photo: string;
  birthday: string;
  deathday: string;
  /** TMDB's gender 1: «Актриса», «умерла». */
  female: boolean;
  place: string;
  imdb: string | null;
  /** All the photos, the main one first; [] without any. */
  photos: string[];
  /** The person elsewhere: IMDb, Instagram, the own site. */
  links: PersonLink[];
  /**
   * 'movie:603' → a frame of the film: the films of the person's own profession, an
   * actor's among the first three roles. The window's backdrop is one of them.
   */
  scenes: Record<string, string>;
  /** By the number of works, the person's own profession first. */
  tabs: PersonTab[];
  /** 'movie:15765' → the work as the credits give it: an award card's poster and title. */
  known: Record<string, Item>;
}

/** Besides the roles, a person's window shows only the directing and the writing. */
const isTabWork = (x: TmdbCredit) =>
  x.department === 'Writing' ||
  (x.department === 'Directing' && x.job === 'Director');

const LATIN = /^[\p{Script=Latin}\p{N}\s.,'’-]+$/u;
const words = (s: string) => s.trim().split(/\s+/).length;

function latinName(raw: TmdbPerson): string {
  const latin = (raw.also_known_as ?? []).filter(
    (n) => LATIN.test(n) && n !== raw.name,
  );
  return latin.find((n) => words(n) === words(raw.name)) ?? latin[0] ?? '';
}

// A tab holds the works of `known`, not copies: the window, in memory and on the disk,
// keeps each work once.
function tabsOf(raw: TmdbPerson, known: Record<string, Item>): PersonTab[] {
  const tabs = new Map<string, PersonTab & { seen: Set<string> }>();
  const add = (key: string, name: string, x: TmdbCredit) => {
    if (!isMedia(x.media_type)) return;
    let tab = tabs.get(key);
    if (!tab) {
      tab = { key, name, works: [], seen: new Set() };
      tabs.set(key, tab);
    }
    const item = known[`${x.media_type}:${x.id}`] ?? toItem(x);
    if (tab.seen.has(item.id)) return;
    tab.seen.add(item.id);
    tab.works.push(item);
  };
  const actor = raw.gender === 1 ? 'Актриса' : 'Актёр';
  for (const x of raw.combined_credits?.cast ?? []) {
    if (isActing(x)) add('Acting', actor, x);
  }
  for (const x of raw.combined_credits?.crew ?? []) {
    const dep = x.department ?? '';
    const name = DEPARTMENTS.get(dep);
    if (!name || !isTabWork(x)) continue;
    add(dep, name, x);
  }
  const list = [...tabs.values()]
    .map((tab): PersonTab => ({
      key: tab.key,
      name: tab.name,
      works: tab.works,
    }))
    .sort((a, b) => b.works.length - a.works.length);
  const own = list.findIndex((t) => t.key === raw.known_for_department);
  if (own > 0) list.unshift(...list.splice(own, 1));
  return list;
}

/** A role this high in the credits is a leading one. */
const LEAD = 2;

function scenesOf(raw: TmdbPerson): Record<string, string> {
  const own = raw.known_for_department;
  const credits =
    own === 'Directing' || own === 'Writing'
      ? (raw.combined_credits?.crew ?? []).filter(
          (x) => x.department === own && isTabWork(x),
        )
      : (raw.combined_credits?.cast ?? []).filter(
          (x) => isActing(x) && x.order !== undefined && x.order <= LEAD,
        );
  const scenes: Record<string, string> = {};
  for (const x of credits) {
    if (x.media_type === 'movie' && x.backdrop_path) {
      scenes[`movie:${x.id}`] ??= x.backdrop_path;
    }
  }
  return scenes;
}

function photosOf(raw: TmdbPerson): string[] {
  const all = [
    raw.profile_path,
    ...(raw.images?.profiles ?? []).map((p) => p.file_path),
  ].filter((p): p is string => Boolean(p));
  return [...new Set(all)];
}

const IMDB_ID = /^nm\d+$/;
const INSTAGRAM_ID = /^[\w.]+$/;

// Only what is surely a page of the web: TMDB's fields are typed in by anyone.
function linksOf(raw: TmdbPerson): PersonLink[] {
  const links: PersonLink[] = [];
  const imdb = raw.external_ids?.imdb_id ?? '';
  if (IMDB_ID.test(imdb)) {
    links.push({ name: 'IMDb', url: `https://www.imdb.com/name/${imdb}/` });
  }
  const instagram = raw.external_ids?.instagram_id ?? '';
  if (INSTAGRAM_ID.test(instagram)) {
    links.push({
      name: 'Instagram',
      url: `https://www.instagram.com/${instagram}/`,
    });
  }
  const site = raw.homepage ?? '';
  if (/^https?:\/\/\S+$/.test(site)) links.push({ name: 'Сайт', url: site });
  return links;
}

export function mapPersonWindow(raw: TmdbPerson): PersonWindow {
  const known: Record<string, Item> = {};
  for (const x of [
    ...(raw.combined_credits?.cast ?? []),
    ...(raw.combined_credits?.crew ?? []),
  ]) {
    if (!isMedia(x.media_type)) continue;
    const item = toItem(x);
    known[item.id] ??= item;
  }
  return {
    id: raw.id,
    name: raw.name,
    orig: latinName(raw),
    photo: raw.profile_path || '',
    birthday: raw.birthday || '',
    deathday: raw.deathday || '',
    female: raw.gender === 1,
    place: raw.place_of_birth || '',
    imdb: raw.external_ids?.imdb_id || null,
    photos: photosOf(raw),
    links: linksOf(raw),
    scenes: scenesOf(raw),
    tabs: tabsOf(raw, known),
    known,
  };
}
