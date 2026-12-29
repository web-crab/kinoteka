// Сравнивает два коммита: что стало тяжелее и где изменился вид.
//   node scripts/refactor/measure.mjs origin/main HEAD [--all]
// Каждый коммит собирается и проходит путь по сайту (scenario.mjs) один раз, потом берётся из
// node_modules/.cache/refactor. Данные — снимок dev-сервера, нет его — фикстуры. Снимки экрана
// в кэше показывают личный каталог: никуда их не переносить.
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { devAnswers, devDataDir } from '../../vite-plugins/devData.ts';
import { chromeVersion, differ, walk } from './scenario.mjs';

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, '../..');
const git = (...args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

const all = process.argv.includes('--all');
const refs = process.argv.slice(2).filter((a) => a !== '--all');
if (refs.length !== 2) {
  console.error(
    'Нужны два коммита: node scripts/refactor/measure.mjs origin/main HEAD',
  );
  process.exit(1);
}
if (refs.includes('HEAD') && git('status', '--porcelain', '-uno')) {
  console.log('Незакоммиченные правки в сравнение не попадут.');
}

const DATA = devDataDir(ROOT);
/** Поменялся путь, снимок данных или Chrome — прошлые числа с новыми не сравнить. */
const version = createHash('sha256');
version.update(await chromeVersion());
const snapshot = statSync(join(DATA, 'catalog.json'), {
  throwIfNoEntry: false,
});
version.update(String(snapshot?.mtimeMs));
for (const file of ['counters.js', 'scenario.mjs']) {
  version.update(readFileSync(join(import.meta.dirname, file)));
}
const VERSION = version.digest('hex').slice(0, 6);
const CACHE = join(ROOT, 'node_modules/.cache/refactor');
for (const old of existsSync(CACHE) ? readdirSync(CACHE) : []) {
  if (!old.endsWith(VERSION)) rmSync(join(CACHE, old), { recursive: true });
}

async function measured(ref) {
  const sha = git('rev-parse', '--short', `${ref}^{commit}`);
  const home = join(CACHE, `${sha}-${VERSION}`);
  const shots = join(home, 'снимки');
  const saved = join(home, 'result.json');
  if (existsSync(saved)) {
    const result = JSON.parse(readFileSync(saved, 'utf8'));
    return { sha, shots, result, finish() {} };
  }
  rmSync(home, { recursive: true, force: true });
  mkdirSync(shots, { recursive: true });
  // Не в node_modules: там React Compiler и Tailwind код пропускают.
  const work = mkdtempSync(join(tmpdir(), 'refactor-'));
  process.on('exit', () => rmSync(work, { recursive: true }));
  const [src, dist, site] = ['src', 'dist', 'site'].map((d) => join(work, d));
  mkdirSync(src);
  await run('sh', ['-c', `git archive ${sha} | tar -x -C '${src}'`], {
    cwd: ROOT,
  });
  symlinkSync(join(ROOT, 'node_modules'), join(src, 'node_modules'));
  const vite = (...args) =>
    run(
      process.execPath,
      ['node_modules/vite/bin/vite.js', 'build', '--emptyOutDir', ...args],
      { cwd: src },
    );
  await Promise.all([
    // Имена компонентов целы: видно, что именно рисуется. Своих адресов у снимка данных нет,
    // их перехватывает scenario.mjs.
    vite('--mode', 'development', '--minify', 'false', '--outDir', dist),
    vite('--outDir', site),
  ]);
  const { stdout } = await run(process.execPath, [
    join(ROOT, 'scripts/check-size.mjs'),
    site,
  ]);
  const [js, css] = [...stdout.matchAll(/: ([\d.]+) КБ/g)].map((m) =>
    Number(m[1]),
  );
  const path = walk({
    dist,
    answer: devAnswers(DATA),
    shots,
  });
  const result = { size: { js, css }, ...(await path.count()) };
  return {
    sha,
    shots,
    result,
    async finish() {
      result.vitals = await path.rate();
      // Шаг мог не успеть случайно: такой замер в следующий раз повторится.
      const passes = [
        result.steps,
        ...Object.values(result.screens).map((s) => s.jumps),
      ].flatMap(Object.values);
      if (passes.some((step) => step.failed)) return;
      writeFileSync(saved, JSON.stringify(result));
    },
  };
}

const both = await Promise.all(refs.map(measured));
// Web vitals — это время: по очереди, когда больше ничего не работает.
for (const { finish } of both) await finish();
const [a, b] = both.map(({ sha, shots, result }) => ({
  sha,
  shots,
  ...result,
}));
const num = (n) => String(n).replace('.', ',');
const turn = (x, y) => (x === y ? num(x) : `${num(x)} → ${num(y)}`);
/** На сколько числа расходятся сами у одного и того же кода; остальным хватает пяти процентов. */
const NOISE = {
  раскладок: 4,
  'пересчётов стиля': 10,
  перерисовок: 20,
  'запросов TMDB': 0,
  картинок: 2,
};
/**
 * Эти шаги идут по часам: волна на экране загрузки, карточки, которые успели побыть под мышью,
 * паузы между буквами.
 */
const BY_CLOCK = {
  'открыть сайт': { раскладок: 6, перерисовок: 90 },
  'прокрутка, 3 экрана': {
    'пересчётов стиля': 15,
    перерисовок: 30,
    'запросов TMDB': 2,
  },
  'набрать запрос': { компонентов: 40, 'запросов TMDB': 1 },
};
const moved = (x, y, noise = 2) =>
  Math.abs(x - y) > Math.max(noise, noise && Math.max(x, y) * 0.05);

console.log(`\nбыло ${a.sha} → стало ${b.sha}\n\nРабота на одно действие`);
let same = 0;
for (const [step, was] of Object.entries(a.steps)) {
  const now = b.steps[step] ?? {};
  if (was.failed || now.failed) {
    console.log(
      `  ${step}: шаг не прошёл — ${was.failed ?? ''} ${now.failed ?? ''}`,
    );
    continue;
  }
  const noise = { ...NOISE, ...BY_CLOCK[step] };
  const keys = Object.keys(was).filter(
    (k) => k !== 'by' && (all || moved(was[k], now[k], noise[k])),
  );
  if (!keys.length) {
    same++;
    continue;
  }
  console.log(
    `  ${step}: ${keys.map((k) => `${k} ${turn(was[k], now[k])}`).join(', ')}`,
  );
  const names = [...new Set([...Object.keys(was.by), ...Object.keys(now.by)])]
    .map((n) => [n, was.by[n] ?? 0, now.by[n] ?? 0])
    .filter(([, x, y]) => moved(x, y))
    .sort((p, q) => Math.abs(q[2] - q[1]) - Math.abs(p[2] - p[1]))
    .slice(0, 5);
  if (names.length) {
    console.log(
      `    ${names.map(([n, x, y]) => `${n} ${x} → ${y}`).join(', ')}`,
    );
  }
}
if (same) console.log(`  остальные шаги (${same}) — без разницы`);

const leak = (m) => m.узлов > 0 || m.подписок > 0;
console.log(
  `\nПамять, прибавка на круг «фильм → назад»: узлов ${turn(a.memory.узлов, b.memory.узлов)}, подписок ${turn(a.memory.подписок, b.memory.подписок)}, ${turn(a.memory.КБ, b.memory.КБ)} КБ${leak(b.memory) ? ' ← копится' : ''}`,
);

console.log('\nСтраница: память под картинки и слои');
for (const [screen, { pages }] of Object.entries(b.screens)) {
  const found = [];
  for (const [name, now] of Object.entries(pages)) {
    const was = a.screens[screen].pages[name];
    const keys = Object.keys(now).filter((k) => all || moved(was[k], now[k]));
    if (keys.length)
      found.push(
        `${name} — ${keys.map((k) => `${k} ${turn(was[k], now[k])}`).join(', ')}`,
      );
  }
  console.log(`  ${screen}: ${found.join('; ') || 'без разницы'}`);
}

console.log('\nПрыжки вёрстки на медленной сети (CLS, норма до 0,1)');
let calm = 0;
for (const [screen, { jumps }] of Object.entries(b.screens)) {
  for (const [name, now] of Object.entries(jumps)) {
    const was = a.screens[screen].jumps[name];
    if (was.failed || now.failed) {
      console.log(
        `  ${screen}, ${name}: шаг не прошёл — ${was.failed ?? ''} ${now.failed ?? ''}`,
      );
    } else if (all || now.cls > 0.1 || Math.abs(now.cls - was.cls) > 0.02) {
      const who = now.cls ? ` — ${now.moved.join(', ')}` : '';
      console.log(`  ${screen}, ${name}: ${turn(was.cls, now.cls)}${who}`);
    } else calm++;
  }
}
if (calm) console.log(`  остальные переходы (${calm}) — в норме, без разницы`);

const v = b.vitals;
console.log(
  `\nWeb vitals, худшее при процессоре вчетверо медленнее: LCP ${Math.round(v.LCP)} мс (${v['LCP где']}), INP ${v.INP} мс${v.LCP > 2500 || v.INP > 200 ? ' ← хуже нормы 2500 / 200' : ' — в норме'}`,
);
console.log(
  `Размер gzip, КБ: JS ${turn(a.size.js, b.size.js)}, CSS ${turn(a.size.css, b.size.css)}`,
);

const names = readdirSync(b.shots).filter((f) => existsSync(join(a.shots, f)));
const changed = await differ(
  names.map((f) => ({ name: f, a: join(a.shots, f), b: join(b.shots, f) })),
);
console.log(
  `Вид: ${names.length - changed.length} из ${names.length} снимков совпали`,
);
for (const { name, points } of changed) {
  console.log(
    `  ${name}: ${points === null ? 'другой размер' : `${points} точек`}`,
  );
}
if (changed.length) console.log(`  было: ${a.shots}\n  стало: ${b.shots}`);
