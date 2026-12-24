// The Golden Globes and the Annies for the memory file: the ceremonies' pages from the
// Wikipedia, their links into IMDb numbers through Wikidata, by TMDB id in the end. With the
// fetch it is given: tests give a stand-in. Node runs this file as it is.
import {
  ceremonyPages,
  norm,
  readCeremony,
  type CeremonyEntry,
  type PrizeName,
} from './ceremonies.ts';
import { imdbNumber } from './codec.ts';
import { sleep, type Links } from './links.ts';

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php';

export const PRIZES: readonly PrizeName[] = ['globe', 'annie'];

/** One prize in the memory file: categories by their place in `cats`. */
export interface PrizeFile {
  /** In Russian, as shown: «Фильм (драма)». */
  cats: string[];
  /** «m603» a film, «t1399» a series → [won, nominated and not won]. */
  titles: Record<string, [number[], number[]]>;
}
export type PrizesFile = Record<PrizeName, PrizeFile>;

/** A win or a nomination of a title by its IMDb number. */
export interface PrizeEntry {
  imdb: number;
  won: boolean;
  category: string;
}

interface WikiAnswer {
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string; tofragment?: string }[];
    pages?: {
      title: string;
      missing?: boolean;
      revisions?: { slots: { main: { content: string } } }[];
      pageprops?: { wikibase_item?: string };
    }[];
  };
}

function chunks<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Between two questions: the Wikipedia refuses a script that asks without a break. */
const PAUSE = 1500;

type Wait = (ms: number) => Promise<void>;

async function askWikipedia(
  titles: readonly string[],
  params: Record<string, string>,
  agent: string,
  send: typeof fetch,
  wait: Wait,
): Promise<NonNullable<WikiAnswer['query']>> {
  const url = new URL(WIKIPEDIA);
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    redirects: '1',
    titles: titles.join('|'),
    ...params,
  }).toString();
  await wait(PAUSE);
  let r = await send(url.href, { headers: { 'User-Agent': agent } });
  // Too many requests: waits as told, else longer each time.
  for (let tries = 1; r.status === 429 && tries <= 6; tries++) {
    await wait((Number(r.headers.get('Retry-After')) || 5 * tries) * 1000);
    r = await send(url.href, { headers: { 'User-Agent': agent } });
  }
  if (!r.ok) throw new Error(`Wikipedia: ${r.status}`);
  return ((await r.json()) as WikiAnswer).query ?? {};
}

/** Every ceremony's entries up to the year's; a page not written yet gives none. */
export async function readCeremonies(
  prize: PrizeName,
  year: number,
  agent: string,
  send: typeof fetch,
  wait: Wait = sleep,
): Promise<CeremonyEntry[][]> {
  const out: CeremonyEntry[][] = [];
  for (const titles of chunks(ceremonyPages(prize, year), 20)) {
    const { pages = [] } = await askWikipedia(
      titles,
      { prop: 'revisions', rvprop: 'content', rvslots: 'main' },
      agent,
      send,
      wait,
    );
    for (const page of pages) {
      const text = page.revisions?.[0]?.slots.main.content;
      if (text) out.push(readCeremony(prize, text));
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
  agent: string,
  send: typeof fetch,
  wait: Wait = sleep,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const titles of chunks([...new Set(names)], 50)) {
    const {
      normalized = [],
      redirects = [],
      pages = [],
    } = await askWikipedia(
      titles,
      { prop: 'pageprops', ppprop: 'wikibase_item' },
      agent,
      send,
      wait,
    );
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

/** Wikidata's items → IMDb numbers (CSV «item,imdb»), titles only. */
export async function imdbOfItems(
  items: Iterable<string>,
  ask: (query: string) => Promise<string>,
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const some of chunks([...new Set(items)], 250)) {
    const csv = await ask(
      `SELECT ?item ?imdb WHERE { VALUES ?item { ${some.map((q) => `wd:${q}`).join(' ')} } ?item wdt:P345 ?imdb . }`,
    );
    for (const line of csv.split(/\r?\n/)) {
      const m = /entity\/(Q\d+),(tt\d+)$/.exec(line);
      const imdb = imdbNumber(m?.[2]);
      if (m && imdb !== null && !out.has(m[1]!)) out.set(m[1]!, imdb);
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
): PrizeEntry[] {
  return ceremonies.flatMap((entries) => {
    const byName = new Map<string, number>();
    for (const e of entries) {
      const imdb = imdbOf(e.page);
      if (imdb !== undefined) byName.set(norm(e.name), imdb);
    }
    return entries.flatMap(({ page, name, won, category }) => {
      const imdb = imdbOf(page) ?? byName.get(norm(name));
      return imdb === undefined ? [] : [{ imdb, won, category }];
    });
  });
}

/** A prize for the file: by TMDB id, a title TMDB does not know left out. */
export function packPrize(
  entries: readonly PrizeEntry[],
  links: Links,
): PrizeFile {
  const cats: string[] = [];
  const titles: PrizeFile['titles'] = {};
  for (const { imdb, won, category } of entries) {
    const link = links.get(imdb);
    if (!link) continue;
    let cat = cats.indexOf(category);
    if (cat < 0) cat = cats.push(category) - 1;
    const key = `${link.media === 'movie' ? 'm' : 't'}${link.tmdb}`;
    (titles[key] ??= [[], []])[won ? 0 : 1].push(cat);
  }
  return { cats, titles };
}

/**
 * The prize to write: the new one, or last month's when the new holds far fewer titles
 * (the Wikipedia did not answer, or its pages changed their shape).
 */
export function keepPrize(
  next: PrizeFile | null,
  last: PrizeFile | undefined,
): PrizeFile | undefined {
  const size = (p: PrizeFile) => Object.keys(p.titles).length;
  if (!next) return last;
  return last && size(next) < size(last) * 0.8 ? last : next;
}
