import type { Item } from '../domain/types';
import { BOOK, DIRECTING, HEAD, SCRIPT } from './jobs';
import { isActing, isMedia, sexOf, toItem, type Sex } from './map';
import type { TmdbCredit, TmdbPerson } from './types';

export interface PersonTab {
  /** «Acting» или ключ из `CREW_TABS`. */
  key: string;
  /** «Актёр», «Режиссёр»… */
  name: string;
  /** Работы записями каталога, в порядке TMDB. */
  works: Item[];
}

/** Ссылка наружу из окна человека. */
export interface PersonLink {
  name: string;
  url: string;
}

/** Что показывает окно человека. */
export interface PersonWindow {
  id: number;
  name: string;
  /** Имя латиницей из also_known_as; '' — нет. */
  orig: string;
  photo: string;
  birthday: string;
  deathday: string;
  /** «Актриса», «умерла» и заглушка вместо фото; undefined — TMDB не знает. */
  sex: Sex | undefined;
  place: string;
  imdb: string | null;
  /** Все фото, главное первым; [] — ни одного. */
  photos: string[];
  /** Человек в других местах: IMDb, Instagram, свой сайт. */
  links: PersonLink[];
  /** По числу работ, своя профессия первой. */
  tabs: PersonTab[];
  /** 'movie:15765' → работа, какой её дают титры: постер и название для карточки награды. */
  known: Record<string, Item>;
}

/** Вкладки помимо ролей и работы каждой. */
const CREW_TABS = [
  { key: 'Creator', name: 'Создатель', jobs: ['Creator'] },
  { key: 'Directing', name: 'Режиссёр', jobs: DIRECTING },
  { key: 'Writing', name: 'Сценарист', jobs: [...SCRIPT, ...HEAD] },
  { key: 'Author', name: 'Автор книг', jobs: BOOK },
];

const LATIN = /^[\p{Script=Latin}\p{N}\s.,'’-]+$/u;
const words = (s: string) => s.trim().split(/\s+/).length;

function latinName(raw: TmdbPerson): string {
  const latin = (raw.also_known_as ?? []).filter(
    (n) => LATIN.test(n) && n !== raw.name,
  );
  return latin.find((n) => words(n) === words(raw.name)) ?? latin[0] ?? '';
}

// Во вкладке — работы из `known`, а не копии: окно, в памяти и на диске, держит каждую
// работу один раз.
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
  const actor = sexOf(raw.gender) === 'woman' ? 'Актриса' : 'Актёр';
  for (const x of raw.combined_credits?.cast ?? []) {
    if (isActing(x)) add('Acting', actor, x);
  }
  for (const { key, name, jobs } of CREW_TABS) {
    for (const x of raw.combined_credits?.crew ?? []) {
      if (jobs.includes(x.job ?? '')) add(key, name, x);
    }
  }
  const list = [...tabs.values()]
    .map((tab): PersonTab => ({
      key: tab.key,
      name: tab.name,
      works: tab.works,
    }))
    .sort((a, b) => b.works.length - a.works.length);
  // Для TMDB автор — тоже сценарист: первой идёт вкладка, где работ больше.
  const own = list.findIndex(
    (t) =>
      (t.key === 'Author' ? 'Writing' : t.key) === raw.known_for_department,
  );
  if (own > 0) list.unshift(...list.splice(own, 1));
  return list;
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

// Только то, что точно страница в сети: поля TMDB заполняет кто угодно.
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
    sex: sexOf(raw.gender),
    place: raw.place_of_birth || '',
    imdb: raw.external_ids?.imdb_id || null,
    photos: photosOf(raw),
    links: linksOf(raw),
    tabs: tabsOf(raw, known),
    known,
  };
}
