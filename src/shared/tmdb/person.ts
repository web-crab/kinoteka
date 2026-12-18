import { plural } from '../domain/titleMeta';
import type { Item, Media } from '../domain/types';
import { DEPARTMENTS, isActing, toItem } from './map';
import type { TmdbCredit, TmdbPerson } from './types';

/** A work in a profession tab: the card, the role under it, TMDB's popularity for sorting. */
export interface Work {
  item: Item;
  /** The character, or the job in Russian. */
  role: string;
  popularity: number;
}

export interface PersonTab {
  /** TMDB's department: «Acting», «Directing»… */
  key: string;
  /** «Актёр», «Режиссёр»… */
  name: string;
  works: Work[];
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
  place: string;
  imdb: string | null;
  /** By the number of works, the person's own profession first. */
  tabs: PersonTab[];
  /** 'movie:15765' → the work as the credits give it: an award card's poster and title. */
  known: Record<string, Item>;
}

/** Crew jobs in Russian, lower case: they stand after the year. */
const JOBS: Record<string, string> = {
  Director: 'режиссёр',
  Producer: 'продюсер',
  'Executive Producer': 'исполнительный продюсер',
  Writer: 'сценарист',
  Screenplay: 'сценарист',
  Novel: 'роман',
  Story: 'сюжет',
  'Original Music Composer': 'композитор',
  'Director of Photography': 'оператор',
  Editor: 'монтаж',
  Creator: 'создатель',
};

const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const isMedia = (v: unknown): v is Media => v === 'movie' || v === 'tv';
const LATIN = /^[\p{Script=Latin}\p{N}\s.,'’-]+$/u;
const words = (s: string) => s.trim().split(/\s+/).length;

/**
 * «30 июля 1961, 65 лет»; a person who died: «1931–2020»; '' without the birthday.
 * The age counts whole years by `today`.
 */
export function bornText(
  birthday: string,
  deathday: string,
  today: Date,
): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthday);
  if (!m) return '';
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (deathday) return `${y}–${deathday.slice(0, 4)}`;
  const before =
    today.getMonth() + 1 < mo ||
    (today.getMonth() + 1 === mo && today.getDate() < d);
  const age = today.getFullYear() - y - (before ? 1 : 0);
  return `${d} ${MONTHS[mo - 1]} ${y}, ${plural(age, 'год', 'года', 'лет')}`;
}

function latinName(raw: TmdbPerson): string {
  const latin = (raw.also_known_as ?? []).filter(
    (n) => LATIN.test(n) && n !== raw.name,
  );
  return latin.find((n) => words(n) === words(raw.name)) ?? latin[0] ?? '';
}

function tabsOf(raw: TmdbPerson): PersonTab[] {
  const tabs = new Map<string, PersonTab & { seen: Set<string> }>();
  const add = (key: string, name: string, x: TmdbCredit, role: string) => {
    if (!isMedia(x.media_type)) return;
    let tab = tabs.get(key);
    if (!tab) {
      tab = { key, name, works: [], seen: new Set() };
      tabs.set(key, tab);
    }
    const item = toItem(x);
    if (tab.seen.has(item.id)) return;
    tab.seen.add(item.id);
    tab.works.push({ item, role, popularity: x.popularity ?? 0 });
  };
  const actor = raw.gender === 1 ? 'Актриса' : 'Актёр';
  for (const x of raw.combined_credits?.cast ?? []) {
    if (isActing(x)) add('Acting', actor, x, x.character || '');
  }
  for (const x of raw.combined_credits?.crew ?? []) {
    const dep = x.department ?? '';
    const name = DEPARTMENTS.get(dep);
    if (!name || dep === 'Acting') continue;
    add(dep, name, x, JOBS[x.job ?? ''] ?? x.job ?? '');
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
    place: raw.place_of_birth || '',
    imdb: raw.external_ids?.imdb_id || null,
    tabs: tabsOf(raw),
    known,
  };
}

/** A copy in the chosen order: the most popular first, or the newest first. */
export function sortWorks(
  works: readonly Work[],
  order: 'popular' | 'new',
): Work[] {
  const byPopularity = (a: Work, b: Work) => b.popularity - a.popularity;
  return [...works].sort(
    order === 'popular'
      ? byPopularity
      : (a, b) =>
          (b.item.year || '0').localeCompare(a.item.year || '0') ||
          byPopularity(a, b),
  );
}
