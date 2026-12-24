// Builds imdb.json, the site's memory: IMDb's scores, genres, minutes, a series' years
// and seasons, the four tops and «Всё», the Oscars, Golden Globes and Annies, all by TMDB id. Runs once a month in
// the catalog's data repo (scripts/imdb-memory.yml); Node 24 runs it as it is, without
// npm packages.
//
//   TMDB_KEY=… node scripts/imdb-memory.ts imdb.json [--links=imdb-tmdb.json]
//   node scripts/imdb-memory.ts out.json --no-tmdb --from=<folder with the .tsv.gz>
//
// --links: the IMDb → TMDB links kept between months (read and written back). The first
// run asks TMDB about every rated title, some 210 thousand, for about an hour and a half;
// a month later only the new ones. --no-tmdb: no links asked, the tops with IMDb's English
// names and no TMDB ids, to look at them on real data without a TMDB key. --from: the
// datasets from a folder instead of datasets.imdbws.com.
import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';
import { createGunzip } from 'node:zlib';
import type { Kind } from '../src/shared/domain/types.ts';
import {
  KINDS,
  MIN_VOTES,
  mediaOf,
  oscarsFrom,
  readBasics,
  readEpisode,
  readRatings,
  tallyEpisodes,
  rankTop,
  topOfAll,
  type Title,
} from '../src/shared/memory/build.ts';
import {
  AGENT,
  askWikidata,
  buildMemoryFile,
  fillTop,
  findOnTmdb,
  OSCAR_CATEGORIES,
  oscarQueries,
} from '../src/shared/memory/job.ts';
import { imdbId } from '../src/shared/memory/codec.ts';
import {
  findLink,
  linkAll,
  linksFile,
  readLinks,
  toAsk,
} from '../src/shared/memory/links.ts';
import type { MemoryFile, TopEntry } from '../src/shared/memory/memory.ts';
import {
  imdbOfItems,
  itemsOf,
  keepPrize,
  numbered,
  packPrize,
  PRIZES,
  readCeremonies,
  type PrizeEntry,
} from '../src/shared/memory/prizes.ts';

const DATASETS = 'https://datasets.imdbws.com/';
/** Places a top asks TMDB for: 250 and some for the titles TMDB does not know. */
const CANDIDATES = 280;
/** Titles the scores and the tops are taken from; episodes, shorts and games are left out. */
const TYPES = new Set(['movie', 'tvMovie', 'tvSeries', 'tvMiniSeries']);

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) ?? 'imdb.json';
const noTmdb = args.includes('--no-tmdb');
const from = args.find((a) => a.startsWith('--from='))?.slice('--from='.length);
const linksPath =
  args.find((a) => a.startsWith('--links='))?.slice('--links='.length) ??
  'imdb-tmdb.json';
const key = process.env.TMDB_KEY ?? '';
if (!noTmdb && !key) {
  console.error('Нужен ключ TMDB в TMDB_KEY (или --no-tmdb)');
  process.exit(1);
}

async function* lines(name: string): AsyncGenerator<string> {
  let input: NodeJS.ReadableStream;
  if (from) {
    input = createReadStream(join(from, name));
  } else {
    const r = await fetch(DATASETS + name);
    if (!r.ok || !r.body) throw new Error(`${name}: ${r.status}`);
    input = Readable.fromWeb(r.body as WebStream);
  }
  yield* createInterface({
    input: input.pipe(createGunzip()),
    crlfDelay: Infinity,
  });
}

const started = Date.now();
const took = () => `${Math.round((Date.now() - started) / 1000)} с`;

// title.ratings first: of the eleven million lines of title.basics only the rated are kept.
const rated = new Map<number, [number, number]>();
for await (const line of lines('title.ratings.tsv.gz')) {
  const r = readRatings(line);
  if (r) rated.set(r[0], [r[1], r[2]]);
}
console.log(`title.ratings: ${rated.size} оценок, ${took()}`);

const titles: Title[] = [];
for await (const line of lines('title.basics.tsv.gz')) {
  const b = readBasics(line);
  const r = b && TYPES.has(b.type) ? rated.get(b.imdb) : undefined;
  if (b && r) titles.push({ ...b, score10: r[0], votes: r[1] });
}
console.log(
  `title.basics: ${titles.length} фильмов и сериалов с оценкой, ${took()}`,
);

// title.episode: the seasons and episodes aired (IMDb has a score for them) of each series.
const series = new Set(
  titles
    .filter((t) => t.type === 'tvSeries' || t.type === 'tvMiniSeries')
    .map((t) => t.imdb),
);
const tally = tallyEpisodes(series, (e) => rated.has(e));
if (from && !existsSync(join(from, 'title.episode.tsv.gz'))) {
  console.log('title.episode: нет в папке, сезонов не будет');
} else {
  for await (const line of lines('title.episode.tsv.gz')) {
    const e = readEpisode(line);
    if (e) tally.add(e);
  }
}
const episodes = tally.counts();
rated.clear();
console.log(`title.episode: серии ${episodes.size} сериалов, ${took()}`);

const asIs = (t: Title): TopEntry => ({
  imdb: imdbId(t.imdb),
  tmdb: 0,
  title: t.title,
  orig: t.title,
  year: t.year,
  poster: '',
});

const four = {} as Record<Kind, TopEntry[]>;
/** IMDb id («tt0111161») → the weighted score it stands by in its top. */
const weighted = new Map<string, number>();
for (const kind of KINDS) {
  const ranked = rankTop(titles, kind, CANDIDATES);
  const candidates = ranked.map((r) => r.title);
  for (const r of ranked) weighted.set(asIs(r.title).imdb, r.score);
  four[kind] = noTmdb
    ? candidates.slice(0, 250).map(asIs)
    : await fillTop(candidates, (imdb) =>
        findOnTmdb(imdb, mediaOf(kind), key, fetch),
      );
  console.log(`\nТоп ${kind}: ${four[kind].length}, ${took()}`);
  four[kind].slice(0, 30).forEach((e, i) => {
    const t = candidates.find((c) => asIs(c).imdb === e.imdb);
    const score = t ? `${(t.score10 / 10).toFixed(1)} / ${t.votes}` : '';
    console.log(
      `${String(i + 1).padStart(3)}. ${e.title} (${e.year}) ${score}`,
    );
  });
}

const tops = {
  ...four,
  all: topOfAll(
    four,
    (kind, place) => weighted.get(four[kind][place]!.imdb) ?? 0,
  ),
};
console.log('\nТоп «Всё»:');
tops.all.slice(0, 30).forEach(([kind, place], i) => {
  const e = four[kind][place]!;
  console.log(`${String(i + 1).padStart(3)}. ${e.title} (${e.year}) ${kind}`);
});

const categories = (await askWikidata(OSCAR_CATEGORIES, fetch))
  .split(/\r?\n/)
  .flatMap((l) => {
    const m = /entity\/(Q\d+)/.exec(l);
    return m ? [`wd:${m[1]}`] : [];
  });
const [wonQuery, nominatedQuery] = oscarQueries(categories);
const oscars = oscarsFrom(
  await askWikidata(wonQuery, fetch),
  await askWikidata(nominatedQuery, fetch),
);
console.log(
  `\n«Оскары»: ${categories.length} категорий, ${Object.keys(oscars).length} фильмов, ${took()}`,
);

// The Golden Globes and the Annies. The Wikipedia is not to stop the month's scores: when it
// fails, last month's prizes stay in the file.
const prizes = new Map<(typeof PRIZES)[number], PrizeEntry[]>();
for (const prize of PRIZES) {
  try {
    const ceremonies = await readCeremonies(
      prize,
      new Date().getUTCFullYear(),
      AGENT,
      fetch,
    );
    const items = await itemsOf(
      ceremonies.flat().map((e) => e.page),
      AGENT,
      fetch,
    );
    const numbers = await imdbOfItems(items.values(), (q) =>
      askWikidata(q, fetch),
    );
    const entries = numbered(ceremonies, (page) =>
      numbers.get(items.get(page) ?? ''),
    );
    prizes.set(prize, entries);
    console.log(
      `${prize}: ${ceremonies.length} церемоний, ${entries.length} из ${ceremonies.flat().length} записей с номером IMDb, ${took()}`,
    );
  } catch (e) {
    console.log(`${prize}: не вышло (${String(e)}), остаётся прошлый месяц`);
  }
}

// IMDb → TMDB: the rated titles and those with prizes, asked once and kept between months.
const links = readLinks(
  existsSync(linksPath) ? JSON.parse(await readFile(linksPath, 'utf8')) : null,
);
const kept = new Set(titles.map((t) => t.imdb));
const wanted = [
  ...titles.filter((t) => t.votes >= MIN_VOTES),
  ...[
    ...new Set([
      ...Object.keys(oscars).map(Number),
      ...[...prizes.values()].flat().map((e) => e.imdb),
    ]),
  ]
    .filter((imdb) => !kept.has(imdb))
    .map((imdb) => ({ imdb, type: 'movie', year: '' })),
];
const asking = noTmdb ? [] : toAsk(wanted, links, new Date().getUTCFullYear());
console.log(
  `\nСвязи IMDb → TMDB: ${links.size} известно, спрашиваю ${asking.length}, ${took()}`,
);
// Kept every 10 000 answers too: a run cut short by the job's time limit keeps what it
// learned, and the job commits it; the next run asks only the rest.
const saveLinks = () =>
  writeFileSync(linksPath, JSON.stringify(linksFile(links)) + '\n');
const { failed } = await linkAll(
  asking,
  links,
  (t) => findLink(t.imdb, t.type, key, fetch),
  20,
  (done, total) => {
    saveLinks();
    console.log(`  ${done} из ${total}, ${took()}`);
  },
);
if (noTmdb) {
  console.log(`Без TMDB: связи только из ${linksPath}, файл не меняется`);
} else {
  saveLinks();
  console.log(
    `${linksPath}: ${links.size} связей, не ответил TMDB: ${failed} (спрошу в следующий раз), ${took()}`,
  );
}

const last = (
  existsSync(out) ? JSON.parse(await readFile(out, 'utf8')) : {}
) as Partial<MemoryFile>;
const file = buildMemoryFile({
  date: new Date().toISOString().slice(0, 10),
  titles,
  links,
  episodes,
  oscars,
  prizes: Object.fromEntries(
    PRIZES.flatMap((prize) => {
      const entries = prizes.get(prize);
      const kept = keepPrize(
        entries ? packPrize(entries, links) : null,
        last.prizes?.[prize],
      );
      return kept ? [[prize, kept]] : [];
    }),
  ),
  tops,
});
const text = JSON.stringify(file);
await writeFile(out, text + '\n');
const count = (p: { ids: string }) => (p.ids ? p.ids.split(',').length : 0);
console.log(
  `\n${out}: ${count(file.titles.movie)} фильмов, ${count(file.titles.tv)} сериалов, ${Object.keys(file.oscars).length} фильмов с «Оскарами», ${Math.round(text.length / 1024)} КБ, ${took()}`,
);
