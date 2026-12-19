// Builds imdb.json, the site's memory: IMDb's scores, the four tops, the Oscars.
// Runs once a month in the catalog's data repo (scripts/imdb-memory.yml); Node 24 runs it
// as it is, without npm packages.
//
//   TMDB_KEY=… node scripts/imdb-memory.ts imdb.json
//   node scripts/imdb-memory.ts out.json --no-tmdb --from=<folder with the two .tsv.gz>
//
// --no-tmdb: the tops with IMDb's English names and no TMDB ids, to look at them on real
// data without a TMDB key. --from: the datasets from a folder instead of datasets.imdbws.com.
import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';
import { createGunzip } from 'node:zlib';
import type { Kind } from '../src/shared/domain/types.ts';
import {
  KINDS,
  mediaOf,
  oscarsFrom,
  readBasics,
  readRatings,
  topCandidates,
  type Title,
} from '../src/shared/memory/build.ts';
import {
  askWikidata,
  buildMemoryFile,
  fillTop,
  findOnTmdb,
  OSCAR_CATEGORIES,
  oscarQueries,
} from '../src/shared/memory/job.ts';
import type { TopEntry } from '../src/shared/memory/memory.ts';

const DATASETS = 'https://datasets.imdbws.com/';
/** Places a top asks TMDB for: 250 and some for the titles TMDB does not know. */
const CANDIDATES = 280;
/** Titles the scores and the tops are taken from; episodes, shorts and games are left out. */
const TYPES = new Set(['movie', 'tvMovie', 'tvSeries', 'tvMiniSeries']);

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) ?? 'imdb.json';
const noTmdb = args.includes('--no-tmdb');
const from = args.find((a) => a.startsWith('--from='))?.slice('--from='.length);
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
rated.clear();
console.log(
  `title.basics: ${titles.length} фильмов и сериалов с оценкой, ${took()}`,
);

const asIs = (t: Title): TopEntry => ({
  imdb: `tt${String(t.imdb).padStart(7, '0')}`,
  tmdb: 0,
  title: t.title,
  orig: t.title,
  year: t.year,
  poster: '',
});

const tops = {} as Record<Kind, TopEntry[]>;
for (const kind of KINDS) {
  const candidates = topCandidates(titles, kind, CANDIDATES);
  tops[kind] = noTmdb
    ? candidates.slice(0, 250).map(asIs)
    : await fillTop(candidates, (imdb) =>
        findOnTmdb(imdb, mediaOf(kind), key, fetch),
      );
  console.log(`\nТоп ${kind}: ${tops[kind].length}, ${took()}`);
  tops[kind].slice(0, 30).forEach((e, i) => {
    const t = candidates.find((c) => asIs(c).imdb === e.imdb);
    const score = t ? `${(t.score10 / 10).toFixed(1)} / ${t.votes}` : '';
    console.log(
      `${String(i + 1).padStart(3)}. ${e.title} (${e.year}) ${score}`,
    );
  });
}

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

const file = buildMemoryFile({
  date: new Date().toISOString().slice(0, 10),
  titles,
  oscars,
  tops,
});
const text = JSON.stringify(file);
await writeFile(out, text + '\n');
console.log(
  `\n${out}: ${file.ratings.scores.length} оценок, ${Math.round(text.length / 1024)} КБ, ${took()}`,
);
