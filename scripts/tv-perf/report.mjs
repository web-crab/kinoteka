// Сводка последнего прогона: медианы по вариантам и все значения, чтобы видеть разброс.
//   node scripts/tv-perf/report.mjs [номер прогона]
//   node scripts/tv-perf/report.mjs --wait   ждёт конца прогона с телевизора, до 3 часов
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LOG = join(import.meta.dirname, '../../dist-tv/log.jsonl');
const read = () =>
  existsSync(LOG)
    ? readFileSync(LOG, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];

if (process.argv[2] === '--wait') {
  const since = Date.now();
  let start;
  for (;;) {
    const lines = read();
    start = lines.findLast((l) => l.kind === 'start' && l.run > since - 60e3);
    const visit =
      start && lines.findLast((l) => l.kind === 'visit' && l.run === start.run);
    if (visit && visit.done === visit.of) break;
    if (Date.now() - since > 3 * 3600e3) {
      console.log('не дождался');
      process.exit(1);
    }
    await new Promise((d) => setTimeout(d, 5000));
  }
}

const lines = read();
const wanted = Number(process.argv[2]);
const start = lines.findLast(
  (l) => l.kind === 'start' && (!wanted || l.run === wanted),
);
if (!start) {
  console.log('прогонов нет');
  process.exit(1);
}
const mine = lines.filter((l) => l.run === start.run);
console.log(
  `прогон ${start.run}, ${start.mode}: ${start.screen}, dpr ${start.dpr}, ${start.ua}`,
);
for (const e of mine.filter((l) => l.kind.endsWith('error')))
  console.log('!!', JSON.stringify(e));

const median = (xs) => {
  const s = xs.filter((x) => x >= 0).sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : '—';
};
const LABELS = {
  toCards: 'до карточек',
  toLastFrame: 'клик → последний кадр',
  toPosters: 'все постеры',
  longTasks: 'долгие задачи, сумма',
  longMax: 'самая долгая задача',
  slowFrames: 'медленных кадров (> 34 мс)',
  frames: 'всего кадров',
  cardsPassed: 'карточек прошло',
  cardsDimmed: 'из них приглушено',
  p95: 'кадр, 95-й процентиль',
  worstFrame: 'худший кадр',
  emptyFrames: 'кадров с пустым рядом',
  framesWithoutPictures: 'кадров без постеров',
  picturesAfterStop: 'постеры после остановки',
  rows: 'рядов пройдено пультом',
  moved: 'нажатие → новый ряд',
  movedWorst: 'нажатие → новый ряд, худшее',
  late: 'нажатий с пустыми постерами',
  images: 'картинок скачано',
  loafScript: 'скрипт в долгих кадрах',
  loafStyleLayout: 'стили и раскладка',
  loafPaint: 'отрисовка',
  to_title: 'заголовок',
  to_head: 'шапка',
  to_lower: 'всё окно',
  to_gone: 'закрыто',
  toCard: 'та же карточка на экране',
  shift: 'сдвиг карточки, px',
  tmdbSlowest: 'ответ TMDB',
};
const rows = new Map();
const add = (name, build, v) => {
  for (const [key, label] of Object.entries(LABELS)) {
    if (typeof v?.[key] !== 'number') continue;
    if (name.startsWith('прокрутка') === false && key === 'frames') continue;
    const row = `${name}: ${label}`;
    if (!rows.has(row)) rows.set(row, {});
    (rows.get(row)[build] ??= []).push(v[key]);
  }
};
for (const { step, build, v } of mine.filter((l) => l.kind === 'step')) {
  for (const x of Array.isArray(v) ? v : [v]) {
    if (x.open) {
      add(`${step}, открыть`, build, x.open);
      add(`${step}, закрыть`, build, x.close);
    } else add(step, build, x);
  }
}
for (const [key, v] of Object.entries(start.variants))
  console.log(`  ${key}: ${v.name}`);
for (const [row, by] of rows) {
  console.log(row);
  for (const [build, xs] of Object.entries(by))
    console.log(
      `    ${build} ${String(median(xs)).padStart(5)}   (${xs.join(', ')})`,
    );
}
