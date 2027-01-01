// Сводка прогона: каждый вариант против первого, внутри круга, и были ли условия равными.
//   node scripts/tv-perf/report.mjs [номер прогона]   последний прогон или этот
//   … --all     все числа по кругам, а не только главные
//   … --wait    дождаться конца прогона, который начнётся или уже идёт, до 3 часов; замолчал на
//               три минуты — сказать, где, и выйти с ошибкой
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { baseOf, compare, median, noiseOf } from './compare.mjs';

const args = process.argv.slice(2);
const LOG =
  process.env.TV_PERF_LOG ??
  join(import.meta.dirname, '../../dist-tv/log.jsonl');
const read = () =>
  existsSync(LOG)
    ? readFileSync(LOG, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];

if (args.includes('--wait')) {
  const SILENCE = 3 * 60e3;
  const since = Date.now();
  for (;;) {
    const log = read();
    if (log.some((l) => l.kind === 'done' && l.time > since)) break;
    if (Date.now() - since > 3 * 3600e3) {
      console.log('не дождался');
      process.exit(1);
    }
    // Прогон идёт, если после его начала конца нет. Давно брошенный не в счёт.
    const last = log.at(-1);
    const begun = log.findLastIndex((l) => l.kind === 'start');
    const going =
      begun >= 0 &&
      last.time > since - SILENCE &&
      !log.slice(begun).some((l) => l.kind === 'done' || l.kind === 'erased');
    if (going && Date.now() - last.time > SILENCE) {
      const { v, ...where } = last;
      console.log(`прогон замолчал, последнее: ${JSON.stringify(where)}`);
      process.exit(2);
    }
    await new Promise((d) => setTimeout(d, 5000));
  }
}

const lines = read();
const wanted = Number(args.find((a) => /^\d+$/.test(a)));
const start = lines.findLast(
  (l) => l.kind === 'start' && l.names && (!wanted || l.run === wanted),
);
if (!start) {
  console.log('прогонов нет');
  process.exit(1);
}
const mine = lines.filter((l) => l.run === start.run);
const { names } = start;
const keys = Object.keys(names);
const [main] = keys;
// Точная копия основного варианта: разница с ней — шум самого замера.
const copy = keys.find((k) => k !== main && /контроль/i.test(names[k]));

const visits = new Map();
for (const l of mine) if (l.kind === 'visit') visits.set(l.at, l);
const good = [...visits.values()].filter((v) => v.round > 0 && !v.spoiled);
const goodAt = new Set(good.map((v) => v.at));

console.log(
  `прогон ${start.run}, ${start.mode}: ${start.screen}, dpr ${start.dpr}, ${start.ua}`,
);
for (const key of keys) console.log(`  ${key}: ${names[key]}`);

// --- Равные ли условия ---
const troubles = [];
const bad = [...visits.values()].filter((v) => v.spoiled);
for (const v of bad)
  troubles.push(
    `круг ${v.round}, ${v.build}: заход испорчен (${v.spoiled}), в счёт не идёт`,
  );
for (const v of good) {
  const left = Object.entries(v.clean ?? {}).filter(([, n]) => n !== 0);
  if (left.length)
    troubles.push(
      `круг ${v.round}, ${v.build}: до захода не стёрто: ${left.map(([k, n]) => `${k} ${n}`).join(', ')}`,
    );
}
const sizes = new Set(good.map((v) => v.size));
for (const l of lines)
  if (l.kind === 'stuck' && l.time >= start.time)
    troubles.push(
      `заход ${l.at}, ${l.build}: выдачи не дождались, подробности в журнале`,
    );
for (const l of mine)
  if (l.kind === 'done' && l.stopped)
    troubles.push(
      `замер остановлен: дважды подряд не прошёл шаг «${l.stopped}»`,
    );
if (sizes.size > 1)
  troubles.push(`размер окна менялся: ${[...sizes].join('; ')}`);
const perKey = keys.map((k) => good.filter((v) => v.build === k).length);
if (new Set(perKey).size > 1)
  troubles.push(`кругов у вариантов не поровну: ${perKey.join(', ')}`);
for (const l of lines)
  if (l.kind === 'error' && l.time >= start.time)
    troubles.push(`ошибка на странице ${l.build}: ${l.msg} (${l.at})`);
const time = [...visits.values()].reduce((a, v) => a + v.ms, 0) / 60e3;
const place = (k) => {
  const at = good
    .filter((v) => v.build === k)
    .map((v) => {
      const round = good.filter((o) => o.round === v.round);
      return round.filter((o) => o.at < v.at).length + 1;
    });
  return (at.reduce((a, b) => a + b, 0) / at.length).toFixed(1);
};
console.log(
  `\nусловия: заходов ${good.length}, кругов ${Math.max(0, ...perKey)}, ${time.toFixed(0)} мин; среднее место в круге: ${keys.map((k) => `${k} ${place(k)}`).join(', ')}; отдых перед заходом ${Math.round(median(good.map((v) => v.calm ?? -1)) ?? 0)} мс; записей на диске: ${keys.map((k) => `${k} ${[...new Set(good.filter((v) => v.build === k).map((v) => v.disk))].join('/')}`).join(', ')}`,
);
console.log(
  troubles.length
    ? troubles.map((t) => `  !! ${t}`).join('\n')
    : '  у всех одинаковые: устройство пустое, окно одно, ошибок и нажатий не было',
);

// --- Числа ---
// true — чем больше, тем лучше; остальное — чем меньше.
const HEADLINE = {
  codeToCards: ['код пришёл → карточки', false],
  toChip: ['нажатие → чип ответил', false],
  toFirst: ['нажатие → новое на экране', false],
  toLastFrame: ['нажатие → последний кадр', false],
  to_title: ['нажатие → заголовок', false],
  to_name: ['нажатие → имя', false],
  toAnswer: ['нажатие → ответ TMDB', false],
  to_works: ['нажатие → фильмография', false],
  toPhoto: ['нажатие → фото в шапке, хоть мелкое', false],
  toSharp: ['нажатие → фото в шапке, окончательное', false],
  toCard: ['нажатие → нужное на экране', false],
  toPosters: ['все постеры', false],
  longTasks: ['главный поток занят', false],
  frames: ['кадров за прокрутку', true],
  worstFrame: ['самый долгий кадр', false],
  fps: ['кадров в секунду', true],
  moved: ['нажатие → новый ряд', false],
  movedWorst: ['нажатие → новый ряд, худшее', false],
  upMoved: ['обратно, нажатие → ряд', false],
  upWorst: ['обратно, нажатие → ряд, худшее', false],
  letter: ['буква → она на экране', false],
  letterWorst: ['буква → она на экране, худшее', false],
  typed: ['первая буква → свои карточки', false],
  late: ['нажатий с пустыми постерами', false],
};
const MORE = {
  toCards: ['до карточек', false],
  longMax: ['самая долгая задача', false],
  p95: ['кадр, 95-й процентиль', false],
  slowFrames: ['медленных кадров (> 34 мс)', false],
  emptyFrames: ['кадров с пустым рядом', false],
  framesWithoutPictures: ['кадров без постеров', false],
  loafScript: ['скрипт в долгих кадрах', false],
  loafStyleLayout: ['стили и раскладка', false],
  loafPaint: ['отрисовка', false],
  cardsPassed: ['карточек прошло', true],
  behind: ['не докрутил, px', false],
  rows: ['рядов пройдено пультом', true],
  images: ['разных картинок скачано', false],
  to_lower: ['вся страница фильма', false],
  shift: ['сдвиг карточки, px', false],
  upRows: ['рядов пройдено обратно', true],
  photoFile: ['ширина файла в шапке', true],
  tmdbRequests: ['запросов к TMDB', false],
  tmdbSlowest: ['ответ TMDB', false],
};
const all = args.includes('--all');
const LABELS = all ? { ...HEADLINE, ...MORE } : HEADLINE;

/** Число шага за заход: середина повторов внутри него. */
const table = new Map();
const put = (row, better, build, round, value) => {
  if (value === null) return;
  if (!table.has(row)) table.set(row, { better, by: {} });
  (table.get(row).by[build] ??= new Map()).set(round, value);
};
for (const l of mine) {
  if (l.kind !== 'step' || !goodAt.has(l.at)) continue;
  const parts = Array.isArray(l.v) ? l.v : [l.v];
  const groups = parts[0]?.open
    ? [
        [`${l.step}, открыть`, parts.map((x) => x.open)],
        [`${l.step}, закрыть`, parts.map((x) => x.close)],
      ]
    : [[l.step, parts]];
  for (const [name, xs] of groups)
    for (const [key, [label, better]] of Object.entries(LABELS)) {
      const values = xs
        .map((x) => x?.[key])
        .filter((x) => typeof x === 'number');
      if (values.length)
        put(`${name}: ${label}`, better, l.build, l.round, median(values));
    }
}

const round = (x) => Math.round(x);
console.log(
  `\nпротив «${names[main]}»: ✓ лучше, ✗ хуже, · разницы нет (круги спорят или она не больше шума), = шум: копия против сайта`,
);
for (const [row, { better, by }] of table) {
  const base = by[main];
  if (!base) continue;
  if (
    !all &&
    [...Object.values(by)].every((m) => [...m.values()].every((x) => !x))
  )
    continue;
  const noise = noiseOf(base, by[copy]);
  const both = baseOf(base, by[copy]);
  console.log(`\n${row}${copy ? `   (шум ±${round(noise)})` : ''}`);
  for (const key of keys) {
    if (!by[key]) continue;
    const mid = String(round(median([...by[key].values()]))).padStart(6);
    if (key === main) {
      console.log(`  ${key.padEnd(4)}${mid}`);
    } else {
      // Сама копия — против основного, остальные — против обоих.
      const c = compare(by[key], key === copy ? base : both, noise);
      const mark =
        key === copy ? '=' : !c?.sure ? '·' : c.diff > 0 === better ? '✓' : '✗';
      const sign = (x) => (x > 0 ? '+' : '') + round(x);
      console.log(
        `  ${key.padEnd(4)}${mid}  ${mark} ${c ? `${sign(c.diff)} (${sign(c.from)}…${sign(c.to)})` : ''}`,
      );
    }
    if (all)
      console.log(
        `            по кругам: ${[...by[key]]
          .sort(([a], [b]) => a - b)
          .map(([, x]) => round(x))
          .join(', ')}`,
      );
  }
}
