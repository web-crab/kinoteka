import type { Item } from '../domain/types';
import { BOOK, DIRECTING, HEAD, MUSIC, SCRIPT } from './jobs';
import {
  departmentOf,
  isActing,
  isMedia,
  sexOf,
  toItem,
  type Sex,
} from './map';
import type { TmdbCredit, TmdbPerson } from './types';

export interface PersonTab {
  /** «Acting», ключ из `CREW_TABS` или, когда для главной профессии вкладки нет, «All». */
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
  /** Имя, под которым человека знают в мире, латиницей; '' — нет или то же, что `name`. */
  orig: string;
  photo: string;
  birthday: string;
  deathday: string;
  /** «Актриса», «умерла» и заглушка вместо фото; undefined — TMDB не знает. */
  sex: Sex | undefined;
  place: string;
  /** «Композитор»: главная профессия, если своей вкладки у неё нет; '' — есть или не названа. */
  job: string;
  /** Все фото, главное первым; [] — ни одного. */
  photos: string[];
  /** Человек в других местах: IMDb, Instagram, свой сайт. */
  links: PersonLink[];
  /** По числу работ, своя профессия первой. */
  tabs: PersonTab[];
  /** Id работ, где человек мелькнул (`minorOf`): в «Лучших» они после остальных. */
  minor: string[];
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

/**
 * Имя из английского перевода. Не из `also_known_as`: известного имени там обычно нет, зато
 * есть паспортное — «Mary Louise Streep».
 */
function latinName(raw: TmdbPerson): string {
  const name = raw.translations?.translations?.find(
    (t) => t.iso_639_1 === 'en' && t.data?.name,
  )?.data?.name;
  return name && name !== raw.name && LATIN.test(name) ? name : '';
}

const mainOf = (raw: TmdbPerson) => raw.known_for_department || 'Acting';

/** Вкладки, под которыми стоит главная профессия. */
const ownKeys = (main: string) =>
  main === 'Writing' ? ['Writing', 'Author', 'Creator'] : [main];

/**
 * Главная профессия словом, когда вкладки с её именем нет: иначе страница не говорила бы, кто это.
 * Не «Актёр»: им TMDB зовёт и ведущего без единой роли. В отделе звука не только композиторы.
 */
function jobOf(raw: TmdbPerson, tabs: readonly PersonTab[]): string {
  const main = mainOf(raw);
  if (main === 'Acting') return '';
  if (tabs.some((t) => ownKeys(main).includes(t.key))) return '';
  const crew = raw.combined_credits?.crew ?? [];
  if (main === 'Sound' && !crew.some((x) => MUSIC.includes(x.job ?? '')))
    return '';
  return departmentOf(raw);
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
  // Композитор, оператор, монтажёр: у главной профессии вкладки нет, и остались бы одни роли, где
  // он мелькнул. Тогда ещё одна — на всё, что он делал за кадром. Автор и создатель для TMDB —
  // тоже сценаристы: их вкладки свои. Продюсеру хватает режиссуры и сценариев: первой у него
  // встали бы сотни чужих работ.
  const main = mainOf(raw);
  const { cast = [], crew = [] } = raw.combined_credits ?? {};
  if (
    !tabs.size ||
    (!['Acting', 'Production'].includes(main) &&
      !ownKeys(main).some((key) => tabs.has(key)))
  ) {
    for (const x of crew) add('All', 'Все работы', x);
  }
  // Ведущий: ни ролей, ни работ за кадром, только появления.
  if (!tabs.size) for (const x of cast) add('All', 'Все работы', x);
  const list = [...tabs.values()]
    .map((tab): PersonTab => ({
      key: tab.key,
      name: tab.name,
      works: tab.works,
    }))
    .sort((a, b) => b.works.length - a.works.length);
  // Для TMDB автор — тоже сценарист: первой идёт вкладка, где работ больше.
  const first = list.findIndex(
    (t) => t.key === 'All' || (t.key === 'Author' ? 'Writing' : t.key) === main,
  );
  if (first > 0) list.unshift(...list.splice(first, 1));
  return list;
}

const DOCUMENTARY = 99;
/** Столько серий — ещё гость, а не роль. */
const GUEST_EPISODES = 2;

/**
 * Где человек только мелькнул: документальное (обычно голос за кадром) и гость одной-двух
 * серий. Иначе первыми у актёра стояли бы чужие сериалы с высокой оценкой. Что он сам снял
 * или написал, сюда не входит.
 */
function minorOf(raw: TmdbPerson, tabs: readonly PersonTab[]): string[] {
  const made = new Set(
    tabs
      .filter((t) => t.key !== 'Acting')
      .flatMap((t) => t.works.map((w) => w.id)),
  );
  const documentary = new Set<string>();
  // Разные роли в одном сериале TMDB пишет порознь: серии складываются. Не сказал,
  // сколько их (поля нет или в нём ноль), — роль.
  const episodes = new Map<string, number>();
  for (const x of raw.combined_credits?.cast ?? []) {
    if (!isMedia(x.media_type) || !isActing(x)) continue;
    const id = `${x.media_type}:${x.id}`;
    if (made.has(id)) continue;
    if (x.genre_ids?.includes(DOCUMENTARY)) documentary.add(id);
    else if (x.media_type === 'tv') {
      const count = x.episode_count || Infinity;
      episodes.set(id, (episodes.get(id) ?? 0) + count);
    }
  }
  const guest = [...episodes].filter(([, n]) => n <= GUEST_EPISODES);
  return [...documentary, ...guest.map(([id]) => id)];
}

/** Пути фото: главное, за ним остальные, каждое один раз. */
const photosOf = (raw: TmdbPerson): string[] => [
  ...new Set(
    [
      raw.profile_path,
      ...(raw.images?.profiles ?? []).map((p) => p.file_path),
    ].filter((p): p is string => Boolean(p)),
  ),
];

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
  const tabs = tabsOf(raw, known);
  return {
    id: raw.id,
    name: raw.name,
    orig: latinName(raw),
    photo: raw.profile_path || '',
    birthday: raw.birthday || '',
    deathday: raw.deathday || '',
    sex: sexOf(raw.gender),
    place: raw.place_of_birth || '',
    job: jobOf(raw, tabs),
    photos: photosOf(raw),
    links: linksOf(raw),
    tabs,
    minor: minorOf(raw, tabs),
    known,
  };
}
