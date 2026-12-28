// The Golden Globes for the memory file: the ceremonies' pages from the Wikipedia, their
// links into IMDb numbers through Wikidata, by TMDB id in the end. With the fetch it is
// given: tests give a stand-in. Node runs this file as it is.
import {
  globeCeremonies,
  norm,
  readCeremony,
  type Ceremony,
  type CeremonyEntry,
} from './ceremonies.ts';
import { packPersonPrize, titleKey } from './codec.ts';
import { AGENT, askWikidata } from './job.ts';
import { linkByHand } from './byHand.ts';
import type { MemoryFile } from './memory.ts';
import { sleep } from '../lib/sleep.ts';
import type { Link, Links } from './links.ts';

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php';

/** Премия в файле памяти: категории — местами в `cats`. */
export interface PrizesFile {
  /** In Russian, as shown: «Фильм (драма)». */
  cats: string[];
  /** «m603» a film, «t1399» a series → [won, nominated and not won]. */
  titles: Record<string, [number[], number[]]>;
  /**
   * Номер IMDb человека («nm» и нули отброшены) → его награды (`packPersonPrize`). В файле,
   * собранном до 27.12.2026, нет.
   */
  people?: Record<string, string>;
}

/** A win or a nomination of a title: by its IMDb number, or linked to TMDB by hand. */
export interface PrizeEntry {
  imdb?: number;
  link?: Link;
  won: boolean;
  category: string;
  /** Год церемонии. */
  year?: number;
  /** Чья награда: номера IMDb людей, «nm» отброшено. */
  people?: number[];
}

type Rules = Parameters<typeof readCeremony>[1];

interface WikiAnswer {
  normalized?: { from: string; to: string }[];
  redirects?: { from: string; to: string; tofragment?: string }[];
  pages?: {
    title: string;
    revisions?: { slots: { main: { content: string } } }[];
    pageprops?: { wikibase_item?: string };
  }[];
}

function chunks<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Between two questions: the Wikipedia refuses a script that asks without a break. */
const PAUSE = 1500;

type AskWikipedia = (
  titles: readonly string[],
  params: Record<string, string>,
) => Promise<WikiAnswer>;

/** The Wikipedia's answers about pages by their names. */
export function wikipedia(
  send: typeof fetch,
  wait: (ms: number) => Promise<void> = sleep,
): AskWikipedia {
  return async (titles, params) => {
    const url = new URL(WIKIPEDIA);
    url.search = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      redirects: '1',
      titles: titles.join('|'),
      ...params,
    }).toString();
    const init = { headers: { 'User-Agent': AGENT } };
    await wait(PAUSE);
    let r = await send(url.href, init);
    // Too many requests: waits as told, else longer each time.
    for (let tries = 1; r.status === 429 && tries <= 6; tries++) {
      await wait((Number(r.headers.get('Retry-After')) || 5 * tries) * 1000);
      r = await send(url.href, init);
    }
    if (!r.ok) throw new Error(`Wikipedia: ${r.status}`);
    return ((await r.json()) as { query?: WikiAnswer }).query ?? {};
  };
}

/** Every ceremony's entries up to the year's; a page not written yet gives none. */
async function readCeremonies(
  ceremonies: readonly Ceremony[],
  rules: Rules,
  ask: AskWikipedia,
): Promise<CeremonyEntry[][]> {
  const out: CeremonyEntry[][] = [];
  const years = new Map(ceremonies.map((c) => [c.page, c.year]));
  for (const titles of chunks([...years.keys()], 20)) {
    const { pages = [] } = await ask(titles, {
      prop: 'revisions',
      rvprop: 'content',
      rvslots: 'main',
    });
    for (const page of pages) {
      const text = page.revisions?.[0]?.slots.main.content;
      const year = years.get(page.title);
      if (text) {
        out.push(readCeremony(text, rules).map((e) => ({ ...e, year })));
      }
    }
  }
  return out;
}

/**
 * The Wikidata items of the Wikipedia's pages by the name a link gives. A link that leads
 * into a part of another page (an episode into its series) is not that page's title.
 */
export async function itemsOf(
  names: Iterable<string>,
  ask: AskWikipedia,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const titles of chunks([...new Set(names)], 50)) {
    const {
      normalized = [],
      redirects = [],
      pages = [],
    } = await ask(titles, {
      prop: 'pageprops',
      ppprop: 'wikibase_item',
    });
    const next = new Map(normalized.map((n) => [n.from, n.to]));
    const moved = new Map(redirects.map((r) => [r.from, r]));
    const items = new Map(
      pages.map((p) => [p.title, p.pageprops?.wikibase_item]),
    );
    for (const name of titles) {
      const title = next.get(name) ?? name;
      const to = moved.get(title);
      const item = to?.tofragment ? undefined : items.get(to?.to ?? title);
      if (item) out.set(name, item);
    }
  }
  return out;
}

/** Адрес страницы, каким его пишет Wikidata: «'» и «?» кодами, скобки и запятые как есть. */
const addressOf = (page: string) => {
  const name = page.charAt(0).toUpperCase() + page.slice(1);
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(
    name.replace(/ /g, '_'),
  )
    .replace(/%(3B|40|24|2C|2F|3A)/g, decodeURIComponent)
    .replace(/'/g, '%27')}`;
};

/**
 * Страницы Википедии → номера IMDb одним вопросом к Wikidata. Переадресаций она не знает:
 * о ненайденных спрашивают саму Википедию (`itemsOf`), а та пускает десяток раз в минуту.
 */
export async function imdbOfPages(
  pages: Iterable<string>,
  ask: (query: string) => Promise<string>,
  kind: 'tt' | 'nm' = 'tt',
): Promise<Map<string, number>> {
  const byAddress = new Map([...new Set(pages)].map((p) => [addressOf(p), p]));
  const out = new Map<string, number>();
  for (const some of chunks([...byAddress.keys()], 500)) {
    const csv = await ask(
      `SELECT ?page ?imdb WHERE { VALUES ?page { ${some.map((a) => `<${a}>`).join(' ')} } ?page schema:about ?item . ?item wdt:P345 ?imdb . }`,
    );
    for (const line of csv.split(/\r?\n/)) {
      const m = /^"?(.+?)"?,(tt|nm)(\d+)$/.exec(line);
      const page = m?.[2] === kind && byAddress.get(m[1]!);
      if (page && !out.has(page)) out.set(page, Number(m![3]));
    }
  }
  return out;
}

/** Wikidata's items → IMDb numbers (CSV «item,imdb»), titles only. */
export async function imdbOfItems(
  items: Iterable<string>,
  ask: (query: string) => Promise<string>,
  kind: 'tt' | 'nm' = 'tt',
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const some of chunks([...new Set(items)], 250)) {
    const csv = await ask(
      `SELECT ?item ?imdb WHERE { VALUES ?item { ${some.map((q) => `wd:${q}`).join(' ')} } ?item wdt:P345 ?imdb . }`,
    );
    for (const line of csv.split(/\r?\n/)) {
      const m = /entity\/(Q\d+),(tt|nm)(\d+)$/.exec(line);
      if (m?.[2] === kind && !out.has(m[1]!)) out.set(m[1]!, Number(m[3]));
    }
  }
  return out;
}

/**
 * The entries with IMDb numbers. A link that is no title (a book, a series of films) takes
 * the number of another link of the same ceremony with the same name; else it is left out.
 */
export function numbered(
  ceremonies: readonly (readonly CeremonyEntry[])[],
  imdbOf: (page: string) => number | undefined,
  personOf: (page: string) => number | undefined = () => undefined,
): PrizeEntry[] {
  return ceremonies.flatMap((entries) => {
    const byName = new Map<string, number>();
    for (const e of entries) {
      const imdb = imdbOf(e.page);
      if (imdb !== undefined) byName.set(norm(e.name), imdb);
    }
    return entries.flatMap(({ page, name, people, ...rest }): PrizeEntry[] => {
      const { won, category, year } = rest;
      const prize = {
        won,
        category,
        year,
        people: people.flatMap((p) => personOf(p) ?? []),
      };
      const link = linkByHand(page);
      if (link) return [{ link, ...prize }];
      const imdb = imdbOf(page) ?? byName.get(norm(name));
      return imdb === undefined ? [] : [{ imdb, ...prize }];
    });
  });
}

/** Премия со страниц церемоний; `read` counts the entries before the numbering. */
export async function gatherPrizes(
  list: readonly Ceremony[],
  rules: Rules,
  send: typeof fetch,
): Promise<{ ceremonies: number; read: number; entries: PrizeEntry[] }> {
  const ask = wikipedia(send);
  const ceremonies = await readCeremonies(list, rules, ask);
  const read = ceremonies.flat();
  const sparql = (query: string) => askWikidata(query, send);
  const numbersOf = async (pages: string[], kind: 'tt' | 'nm') => {
    const direct = await imdbOfPages(pages, sparql, kind);
    const items = await itemsOf(
      pages.filter((page) => !direct.has(page)),
      ask,
    );
    const numbers = await imdbOfItems(items.values(), sparql, kind);
    return (page: string) =>
      direct.get(page) ?? numbers.get(items.get(page) ?? '');
  };
  const entries = numbered(
    ceremonies,
    await numbersOf(
      read.map((e) => e.page),
      'tt',
    ),
    await numbersOf(
      read.flatMap((e) => e.people),
      'nm',
    ),
  );
  return { ceremonies: ceremonies.length, read: read.length, entries };
}

/** «Глобусы» всех церемоний по год включительно. */
export const gatherGlobes = (year: number, send: typeof fetch) =>
  gatherPrizes(globeCeremonies(year), undefined, send);

/**
 * Премия для файла, по номерам TMDB. Фильма, которого TMDB не знает, в нём нет, но людям его
 * награда остаётся, без ссылки. Две одинаковые (две серии одного сезона) — одна.
 */
export function packPrizes(
  entries: readonly PrizeEntry[],
  links: Links,
): PrizesFile {
  const cats: string[] = [];
  const titles: PrizesFile['titles'] = {};
  const people = new Map<number, Set<string>>();
  for (const entry of entries) {
    const { imdb, link: byHand, won, category, year } = entry;
    const link = byHand ?? (imdb && links.get(imdb));
    if (!link && !entry.people?.length) continue;
    let cat = cats.indexOf(category);
    if (cat < 0) cat = cats.push(category) - 1;
    if (link) (titles[titleKey(link)] ??= [[], []])[won ? 0 : 1].push(cat);
    if (!year) continue;
    const work = link ? titleKey(link) : '';
    const word = packPersonPrize({ cat, won, year, work });
    for (const person of entry.people ?? []) {
      people.set(person, (people.get(person) ?? new Set()).add(word));
    }
  }
  return {
    cats,
    titles,
    ...(people.size && {
      people: Object.fromEntries(
        [...people].map(([nm, words]) => [nm, [...words].join(' ')]),
      ),
    }),
  };
}

/**
 * Какую премию записать: новую или прошлого месяца, если в новой намного меньше фильмов или
 * людей (источник не ответил или его страницы поменяли вид).
 */
export function keepPrizes(
  next: PrizesFile | null,
  last: PrizesFile | undefined,
): PrizesFile | undefined {
  if (!next || !last) return next ?? last;
  const fewer = (field: 'titles' | 'people') =>
    Object.keys(next[field] ?? {}).length <
    Object.keys(last[field] ?? {}).length * 0.8;
  return fewer('titles') || fewer('people') ? last : next;
}

/** «Оскары» так же; прежний файл хранил одни числа, с ними размер не сравнить. */
export function keepOscars(
  next: PrizesFile | null,
  last: MemoryFile['oscars'] | undefined,
): MemoryFile['oscars'] {
  if (last && !('cats' in last)) return next ?? last;
  return keepPrizes(next, last as PrizesFile | undefined) ?? {};
}
