import { plural } from '../domain/titleMeta';
import type { Item } from '../domain/types';
import { DEPARTMENTS, isActing, isMedia, toItem } from './map';
import type { TmdbCredit, TmdbPerson } from './types';

/** A work in a profession tab: the card and the role under it. */
export interface Work {
  item: Item;
  /** The character, or the job in Russian. */
  role: string;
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
  /** TMDB's gender 1: «Актриса», «умерла». */
  female: boolean;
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
  Writer: 'сценарист',
  Screenplay: 'сценарист',
  Teleplay: 'сценарист',
  Novel: 'роман',
  Book: 'книга',
  'Comic Book': 'комикс',
  Story: 'сюжет',
  'Original Story': 'сюжет',
  Characters: 'персонажи',
  Author: 'автор',
};

/** Besides the roles, a person's window shows only the directing and the writing. */
const isTabWork = (x: TmdbCredit) =>
  x.department === 'Writing' ||
  (x.department === 'Directing' && x.job === 'Director');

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

const LATIN = /^[\p{Script=Latin}\p{N}\s.,'’-]+$/u;
const words = (s: string) => s.trim().split(/\s+/).length;

const DATE = /^(\d{4})-(\d{2})-(\d{2})/;

const dateOf = (s: string) => {
  const m = DATE.exec(s);
  return m ? { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) } : null;
};

/**
 * «30 июля 1961, 65 лет»; a person who died: «8 февраля 1931 — 5 марта 2020, умер в 89
 * лет», «умер 5 марта 2020» without the birthday; '' with neither. The age counts whole
 * years by `today`, or by the day of death.
 */
export function bornText(
  birthday: string,
  deathday: string,
  today: Date,
  female = false,
): string {
  const born = dateOf(birthday);
  const died = dateOf(deathday);
  const text = (x: { y: number; mo: number; d: number }) =>
    `${x.d} ${MONTHS[x.mo - 1]} ${x.y}`;
  const verb = female ? 'умерла' : 'умер';
  if (!born) return died ? `${verb} ${text(died)}` : '';
  const end = died ?? {
    y: today.getFullYear(),
    mo: today.getMonth() + 1,
    d: today.getDate(),
  };
  const before = end.mo < born.mo || (end.mo === born.mo && end.d < born.d);
  const age = end.y - born.y - (before ? 1 : 0);
  const years = plural(age, 'год', 'года', 'лет');
  return died
    ? `${text(born)} — ${text(died)}, ${verb} в ${years}`
    : `${text(born)}, ${years}`;
}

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
  const add = (key: string, name: string, x: TmdbCredit, role: string) => {
    if (!isMedia(x.media_type)) return;
    let tab = tabs.get(key);
    if (!tab) {
      tab = { key, name, works: [], seen: new Set() };
      tabs.set(key, tab);
    }
    const item = known[`${x.media_type}:${x.id}`] ?? toItem(x);
    if (tab.seen.has(item.id)) return;
    tab.seen.add(item.id);
    tab.works.push({ item, role });
  };
  const actor = raw.gender === 1 ? 'Актриса' : 'Актёр';
  for (const x of raw.combined_credits?.cast ?? []) {
    if (isActing(x)) add('Acting', actor, x, x.character || '');
  }
  for (const x of raw.combined_credits?.crew ?? []) {
    const dep = x.department ?? '';
    const name = DEPARTMENTS.get(dep);
    if (!name || !isTabWork(x)) continue;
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
    female: raw.gender === 1,
    place: raw.place_of_birth || '',
    imdb: raw.external_ids?.imdb_id || null,
    tabs: tabsOf(raw, known),
    known,
  };
}

/**
 * A copy in the chosen order. Popular: the most known on IMDb first (its votes, from the
 * memory); what the memory does not hold after them, the newest first. New: the newest
 * first, a year's works in TMDB's order. The sort is stable.
 */
export function sortWorks(
  works: readonly Work[],
  order: 'popular' | 'new',
  votes: (item: Item) => number | null,
): Work[] {
  const byYear = (a: Work, b: Work) =>
    (b.item.year || '0').localeCompare(a.item.year || '0');
  return [...works].sort(
    order === 'popular'
      ? (a, b) =>
          (votes(b.item) ?? -1) - (votes(a.item) ?? -1) || byYear(a, b)
      : byYear,
  );
}
