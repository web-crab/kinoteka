// Собирает imdb.json, память сайта: оценки IMDb, жанры, минуты, годы и сезоны сериалов,
// четыре топа и «Всё», «Оскары», «Эмми» и «Золотые глобусы», всё по номерам TMDB. Запускается
// раз в месяц в репозитории с данными каталога (scripts/imdb-memory.yml); Node 24 выполняет
// его как есть, без пакетов npm.
//
//   TMDB_KEY=… node scripts/imdb-memory.ts imdb.json [--links=imdb-tmdb.json]
//   node scripts/imdb-memory.ts out.json --no-tmdb --from=<папка с .tsv.gz>
//
// --links: связи IMDb → TMDB, которые хранятся между месяцами (читаются и пишутся обратно).
// Первый запуск спрашивает TMDB обо всех названиях с оценкой, их около 210 тысяч, это часа
// полтора, и о людях с наградами, их 12 тысяч; через месяц — только о новых и о
// мультсериалах, где сезонов больше одного (`findCuts`). --no-tmdb: связей не спрашивает, топы —
// с английскими названиями IMDb и без номеров TMDB: посмотреть на них на настоящих данных без
// ключа TMDB. --from: наборы из папки, а не с datasets.imdbws.com.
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
  readBasics,
  readEpisode,
  readRatings,
  tallyEpisodes,
  tallySeasons,
  topCandidates,
  topOfAll,
  type Title,
} from '../src/shared/memory/build.ts';
import { findPeople, peopleIndex } from '../src/shared/memory/emmyPeople.ts';
import {
  gatherEmmys,
  nameIndex,
  numberedEmmys,
  packEmmys,
  unpackEmmys,
} from '../src/shared/memory/emmys.ts';
import {
  gatherGlobes,
  keepPrizes,
  packPrizes,
  type PrizeEntry,
} from '../src/shared/memory/globes.ts';
import {
  buildMemoryFile,
  fillTop,
  findCuts,
  findOnTmdb,
} from '../src/shared/memory/job.ts';
import { gatherOscars } from '../src/shared/memory/oscars.ts';
import { imdbId } from '../src/shared/memory/codec.ts';
import { own } from '../src/shared/memory/names.ts';
import {
  findLink,
  findPerson,
  linkAll,
  linksFile,
  readLinks,
  readPeople,
  toAsk,
} from '../src/shared/memory/links.ts';
import type { MemoryFile, TopEntry } from '../src/shared/memory/memory.ts';

const DATASETS = 'https://datasets.imdbws.com/';
/** О скольких местах топа спрашивать TMDB: 250 и запас на тех, кого TMDB не знает. */
const CANDIDATES = 280;
/** Откуда берутся оценки и топы; серии, короткометражки и игры не нужны. */
const TYPES = new Set(['movie', 'tvMovie', 'tvSeries', 'tvMiniSeries']);

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) ?? 'imdb.json';
const noTmdb = args.includes('--no-tmdb');
const from = args.find((a) => a.startsWith('--from='))?.slice('--from='.length);
const linksPath =
  args.find((a) => a.startsWith('--links='))?.slice('--links='.length) ??
  'imdb-tmdb.json';
const emmysPath =
  args.find((a) => a.startsWith('--emmys='))?.slice('--emmys='.length) ??
  'emmys.json';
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

// Сначала title.ratings: из одиннадцати миллионов строк title.basics нужны только с оценкой.
const rated = new Map<number, [number, number]>();
for await (const line of lines('title.ratings.tsv.gz')) {
  const r = readRatings(line);
  if (r) rated.set(r[0], [r[1], r[2]]);
}
console.log(`title.ratings: ${rated.size} оценок, ${took()}`);

// «Эмми»: страницы сериалов у Телеакадемии. До title.basics: по их названиям там ищутся
// номера IMDb. Академия не ответила — остаётся то, что известно с прошлого месяца.
const known = unpackEmmys(
  existsSync(emmysPath) ? JSON.parse(await readFile(emmysPath, 'utf8')) : null,
);
let shows = known;
let emmysFailed = false;
try {
  shows = await gatherEmmys(known, new Date().getUTCFullYear(), fetch);
  if (shows.size) {
    writeFileSync(emmysPath, JSON.stringify(packEmmys(shows)) + '\n');
  }
  console.log(`«Эмми»: ${shows.size} сериалов и передач, ${took()}`);
} catch (e) {
  emmysFailed = true;
  console.log(`«Эмми»: не вышло (${String(e)}), остаётся прошлый месяц`);
}
const names = nameIndex(shows.values());

const titles: Title[] = [];
for await (const line of lines('title.basics.tsv.gz')) {
  const b = readBasics(line);
  const r = b ? rated.get(b.imdb) : undefined;
  if (r) names.add(line, r[1]);
  if (b && r && TYPES.has(b.type))
    titles.push(own({ ...b, score10: r[0], votes: r[1] }));
}
console.log(
  `title.basics: ${titles.length} фильмов и сериалов с оценкой, ${took()}`,
);

// title.episode: сезоны и вышедшие серии (с оценкой IMDb) каждого сериала.
const series = new Set(
  titles
    .filter((t) => t.type === 'tvSeries' || t.type === 'tvMiniSeries')
    .map((t) => t.imdb),
);
const tally = tallyEpisodes(series, (e) => rated.has(e));
const bySeason = tallySeasons(
  new Set(
    titles
      .filter((t) => t.genres.includes('Animation') && t.votes >= MIN_VOTES)
      .map((t) => t.imdb),
  ),
);
if (from && !existsSync(join(from, 'title.episode.tsv.gz'))) {
  console.log('title.episode: нет в папке, сезонов не будет');
} else {
  for await (const line of lines('title.episode.tsv.gz')) {
    const e = readEpisode(line);
    if (!e) continue;
    tally.add(e);
    bySeason.add(e);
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
/** Номер IMDb («tt0111161») → название с оценкой и голосами, по которым оно стоит в топе. */
const ranked = new Map<string, Title>();
for (const kind of KINDS) {
  const candidates = topCandidates(titles, kind, CANDIDATES);
  for (const t of candidates) ranked.set(imdbId(t.imdb), t);
  four[kind] = noTmdb
    ? candidates.slice(0, 250).map(asIs)
    : await fillTop(candidates, (imdb) =>
        findOnTmdb(imdb, mediaOf(kind), key, fetch),
      );
  console.log(`\nТоп ${kind}: ${four[kind].length}, ${took()}`);
  four[kind].slice(0, 30).forEach((e, i) => {
    const { score10, votes } = ranked.get(e.imdb)!;
    console.log(
      `${String(i + 1).padStart(3)}. ${e.title} (${e.year}) ${(score10 / 10).toFixed(1)} / ${votes}`,
    );
  });
}

const tops = {
  ...four,
  all: topOfAll(four, (kind, place) => ranked.get(four[kind][place]!.imdb)!),
};
console.log('\nТоп «Всё»:');
tops.all.slice(0, 30).forEach(([kind, place], i) => {
  const e = four[kind][place]!;
  console.log(`${String(i + 1).padStart(3)}. ${e.title} (${e.year}) ${kind}`);
});

const emmys = numberedEmmys(shows.values(), names.get);
console.log(
  `«Эмми»: ${emmys.entries.length} наград и номинаций с номером IMDb, без него ${emmys.lost.length} сериалов и передач. Больше всего наград у: ${emmys.lost
    .sort((a, b) => b.count - a.count)
    .slice(0, 30)
    .map((s) => `${s.title} ${s.count}`)
    .join('; ')}`,
);

// «Оскары» из таблицы Академии (запас — Википедия) и «Глобусы» из Википедии. Они не должны сорвать оценки месяца: не вышло —
// в файле остаётся премия прошлого месяца.
async function gathered(
  name: string,
  gather: typeof gatherGlobes,
): Promise<PrizeEntry[] | null> {
  try {
    const { ceremonies, read, entries } = await gather(
      new Date().getUTCFullYear(),
      fetch,
    );
    console.log(
      `${name}: ${ceremonies} церемоний, ${entries.length} из ${read} записей с номером IMDb, ${took()}`,
    );
    return entries;
  } catch (e) {
    console.log(`${name}: не вышло (${String(e)}), остаётся прошлый месяц`);
    return null;
  }
}
// По очереди: Википедия не любит частых запросов.
const oscars = await gathered('«Оскары»', gatherOscars);
const globes = await gathered('«Глобусы»', gatherGlobes);

// name.basics: кто на IMDb носит имена людей «Эмми».
const prizes = [...emmys.entries, ...emmys.rest];
let ofPeople: PrizeEntry[] = emmys.entries;
if (from && !existsSync(join(from, 'name.basics.tsv.gz'))) {
  console.log('name.basics: нет в папке, людей «Эмми» не будет');
} else if (prizes.length) {
  const people = peopleIndex(prizes.flatMap((p) => p.bios.map((b) => b[1])));
  for await (const line of lines('name.basics.tsv.gz')) people.add(line);
  const { found, lost } = findPeople(
    prizes,
    people.get,
    new Set(
      [...(oscars ?? []), ...(globes ?? [])].flatMap((e) => e.people ?? []),
    ),
  );
  ofPeople = prizes.map((p) => ({
    ...p,
    people: p.bios.flatMap(([bio]) => found.get(bio) ?? []),
  }));
  console.log(
    `«Эмми»: ${found.size} людей с номером IMDb, без него ${lost.length}. Больше всего наград у: ${lost
      .sort((a, b) => b.count - a.count)
      .slice(0, 30)
      .map((p) => `${p.name} ${p.count}`)
      .join('; ')}, ${took()}`,
  );
}

// IMDb → TMDB: названия с оценкой и с наградами; спрашиваем раз и храним между месяцами.
const linked: unknown = existsSync(linksPath)
  ? JSON.parse(await readFile(linksPath, 'utf8'))
  : null;
const links = readLinks(linked);
const people = readPeople(linked);
const kept = new Set(titles.map((t) => t.imdb));
const wanted = [
  ...titles.filter((t) => t.votes >= MIN_VOTES),
  ...[
    ...new Set([
      ...[...(oscars ?? []), ...(globes ?? []), ...emmys.entries].flatMap(
        (e) => e.imdb ?? [],
      ),
    ]),
  ]
    .filter((imdb) => !kept.has(imdb))
    .map((imdb) => ({ imdb, type: 'movie', year: '' })),
];
const asking = noTmdb ? [] : toAsk(wanted, links, new Date().getUTCFullYear());
console.log(
  `\nСвязи IMDb → TMDB: ${links.size} известно, спрашиваю ${asking.length}, ${took()}`,
);
// Сохраняются и каждые 10 000 ответов: если задаче не хватит времени, узнанное останется,
// задача его закоммитит, и следующий запуск спросит только остальное.
const saveLinks = () =>
  writeFileSync(linksPath, JSON.stringify(linksFile(links, people)) + '\n');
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

// Люди с наградами: спрашиваем так же, раз, а кого TMDB не знал — каждый месяц.
const awarded = new Set(
  [...(oscars ?? []), ...(globes ?? []), ...ofPeople].flatMap(
    (e) => e.people ?? [],
  ),
);
if (!noTmdb) {
  const strangers = [...awarded].filter((nm) => !people.get(nm));
  const answer = await linkAll(
    strangers.map((imdb) => ({ imdb })),
    people,
    (p) => findPerson(p.imdb, key, fetch),
  );
  saveLinks();
  const unknown = strangers.filter((nm) => people.get(nm) === null).length;
  console.log(
    `Люди с наградами: ${awarded.size}, спрошено ${answer.asked}, TMDB не знает ${unknown}, не ответил ${answer.failed}, ${took()}`,
  );
}

const last = (
  existsSync(out) ? JSON.parse(await readFile(out, 'utf8')) : {}
) as Partial<MemoryFile>;

// Аниме, у которого TMDB слил сезоны в один: где его резать.
const seasons = noTmdb
  ? { cuts: last.cuts, failed: 0 }
  : await findCuts(bySeason.counts(), links, key, fetch, last.cuts);
console.log(
  `Сезоны слиты у ${Object.keys(seasons.cuts ?? {}).length} мультсериалов, TMDB не ответил о ${seasons.failed}, ${took()}`,
);
const file = buildMemoryFile({
  date: new Date().toISOString().slice(0, 10),
  titles,
  links,
  episodes,
  oscars: keepPrizes(oscars && packPrizes(oscars, links, people), last.oscars),
  globes: keepPrizes(globes && packPrizes(globes, links, people), last.globes),
  emmys: keepPrizes(
    emmys.entries.length ? packPrizes(ofPeople, links, people) : null,
    last.emmys,
  ),
  cuts: seasons.cuts,
  tops,
});
const text = JSON.stringify(file);
await writeFile(out, text + '\n');
const count = (p: { ids: string }) => (p.ids ? p.ids.split(',').length : 0);
console.log(
  `\n${out}: ${count(file.titles.movie)} фильмов, ${count(file.titles.tv)} сериалов, ${Math.round(text.length / 1024)} КБ, ${took()}`,
);
// Премия с прошлого месяца: источник не ответил или поменял вид (`keepPrizes`). Файл записан, задача
// его закоммитит; упавшую задачу GitHub показывает красной и пишет письмо.
const stale = [
  file.oscars === last.oscars && '«Оскары»',
  file.globes === last.globes && '«Глобусы»',
  (emmysFailed || file.emmys === last.emmys) && '«Эмми»',
].filter(Boolean);
if (stale.length) {
  console.log(`::error::Остались с прошлого месяца: ${stale.join(', ')}`);
  process.exitCode = 1;
}
