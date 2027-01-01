// Автопроверки `/refactor`: то, что машина видит сама. Печатает только найденное.
//   node scripts/refactor/checks.mjs
import { execFile, execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { transformAsync } from '@babel/core';
import css from '@eslint/css';
import { ESLint } from 'eslint';

const ROOT = join(import.meta.dirname, '../..');
process.chdir(ROOT);

/** Вывод команды; упавшая — тоже с выводом: в нём и есть найденное. */
const tool = (file, ...args) =>
  new Promise((done) => {
    execFile(
      process.execPath,
      [join('node_modules', file), ...args],
      { maxBuffer: 1e8 },
      (error, stdout, stderr) =>
        done(error ? (stdout + stderr).trim() || String(error) : ''),
    );
  });

/**
 * Стили, которых нет у телевизора пользователя (Chrome 132, январь 2025) или у Safari:
 * проверяется собранный CSS, в нём и классы Tailwind. Эти есть не везде, но без них сайт
 * цел.
 */
const EXTRAS = [
  'box-decoration-break',
  'overscroll-behavior-x',
  'overscroll-behavior-y',
  'reading-flow',
  'resize',
  'scrollbar-color',
  'user-select',
];
async function styles() {
  const out = 'node_modules/.cache/refactor/css';
  const failed = await tool(
    'vite/bin/vite.js',
    'build',
    '--outDir',
    out,
    '--emptyOutDir',
  );
  if (failed) return failed;
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ['**/*.css'],
        plugins: { css },
        language: 'css/css',
        languageOptions: { tolerant: true },
        rules: {
          'css/use-baseline': [
            'error',
            { available: 2024, allowProperties: EXTRAS },
          ],
        },
      },
    ],
  });
  const found = new Set();
  for (const file of readdirSync(join(out, 'assets'))) {
    if (!file.endsWith('.css')) continue;
    const text = readFileSync(join(out, 'assets', file), 'utf8');
    for (const { messages } of await eslint.lintText(text, {
      filePath: 'site.css',
    })) {
      for (const m of messages) found.add(m.message);
    }
  }
  rmSync(out, { recursive: true });
  return [...found].join('\n');
}

/**
 * Имена и пути в `обратных кавычках` из CLAUDE.md и скиллов, которых в коде уже нет. Слово
 * строчными — обычно команда, его не проверить. `ReportFindings` — инструмент, а не наш код.
 */
function names() {
  const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const code = files
    .filter(
      (f) =>
        /\.(tsx?|css|html|m?js|json|yml)$/.test(f) && f !== 'package-lock.json',
    )
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
  const known = new Set(code.match(/[\p{L}_][\p{L}\w]*/gu));
  const paths = files.join('\n');
  const found = [];
  for (const file of files.filter((f) => /(CLAUDE|SKILL)\.md$/.test(f))) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        for (const [, word] of line.matchAll(/`([^`]+)`/g)) {
          const name = /^(?=.*[A-Z]|.*\()([A-Za-z_]\w*)(\(\))?$/.exec(
            word,
          )?.[1];
          const path =
            /^(src|e2e|scripts|vite-plugins|docs|deploy)\/[\w./-]+$/.test(word);
          const gone = name
            ? !known.has(name) && !paths.includes(name)
            : path && !paths.includes(word.replace(/\/$/, ''));
          if (gone && word !== 'ReportFindings')
            found.push(`${file}:${i + 1}: ${word}`);
        }
      });
  }
  return found.join('\n');
}

/**
 * Классы мимо `DESIGN.md`: чужой кегль, серый текст не из трёх ступеней, скругление и высота не
 * кратные 4, своя тень, своё нажатие, телевизор по ширине страницы, время движения без
 * `motion-safe:`. Числа в `clamp`, `calc` и `vw` сюда не попадают.
 */
const OFF_SYSTEM = [
  /(?<![\w-])text-\[(?!(?:11|13|15|22|28)px\])\d+px\]/g,
  /(?<![\w-])text-mauve-(?:100|300|500)\b/g,
  /(?<![\w-])rounded(?:-(?:[trbl]|[tb][lr]))?(?:-md|-\[\d+px\])?(?=[\s'"`!])/g,
  /(?<![\w-])(?:h|size)-\[(?:3[0-9]|4[0-9]|5[0-9])px\]/g,
  /(?<![\w-])shadow-(?:\[|sm|lg|2xl)/g,
  /active:scale-(?!\[0\.9(?:4|7|9)\])\S+/g,
  /@min-\[1400px\]:/g,
  // Время без `motion-safe:`, а свойства — с ним: кто просил меньше движения, у того браузер
  // анимирует всё подряд, и кольцо фокуса рисуется заново каждый кадр (30.12.2026).
  /(?<=(?:['"`]|\s)motion-safe:transition[^'"`]*\s)duration-\d+/g,
  /(?<![\w:-])duration-\d+(?=[^'"`]*\smotion-safe:transition)/g,
];
function design() {
  const found = [];
  for (const file of git('ls-files', '-co', '--exclude-standard', 'src').split(
    '\n',
  )) {
    if (!/(?<!\.test)\.tsx?$/.test(file)) continue;
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        // Только строки с классами: в словах комментария и в коде те же буквы — не класс.
        if (/^\s*(?:\*|\/[/*])/.test(line) || !/['"`]/.test(line)) return;
        // Серый 500 — только у счётчика (`COUNT`).
        if (line.includes('COUNT =')) return;
        for (const [name] of OFF_SYSTEM.flatMap((r) => [...line.matchAll(r)]))
          found.push(`${file}:${i + 1}: ${name}`);
      });
  }
  return found.join('\n');
}

const git = (...args) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 1e8,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

/** Сколько кусков React Compiler бросил запоминать в каждой функции файла: имя → строка и число. */
async function dropped(file, code) {
  const found = new Map();
  await transformAsync(code, {
    filename: join(ROOT, file),
    configFile: false,
    babelrc: false,
    code: false,
    parserOpts: { plugins: ['typescript', 'jsx'] },
    plugins: [
      [
        'babel-plugin-react-compiler',
        {
          logger: {
            logEvent(_, { kind, fnName, fnLoc, prunedMemoBlocks: count }) {
              if (kind !== 'CompileSuccess' || !count) return;
              const name = fnName ?? 'без имени';
              const before = found.get(name)?.count ?? 0;
              found.set(name, {
                line: fnLoc?.start.line,
                count: before + count,
              });
            },
          },
        },
      ],
    ],
  });
  return found;
}

/**
 * Функции, где React Compiler запоминает меньше, чем на сайте (`origin/main`): посчитано до хука
 * или из нового пустого объекта (`?? {}`). Такой результат новый на каждую отрисовку, и всё, что
 * из него сделано, рисуется заново. Молча: линтер об этом не говорит.
 */
async function forgotten() {
  const base = git('merge-base', 'origin/main', 'HEAD').trim();
  const files = git('diff', '--name-only', '--diff-filter=d', base, '--', 'src')
    .split('\n')
    .filter((f) => /(?<!\.test)\.tsx?$/.test(f));
  const found = await Promise.all(
    files.map(async (file) => {
      let past = '';
      try {
        past = git('show', `${base}:${file}`);
      } catch {
        // Файла там ещё не было.
      }
      const [was, now] = await Promise.all([
        dropped(file, past),
        dropped(file, readFileSync(file, 'utf8')),
      ]);
      return [...now]
        .filter(([name, { count }]) => count > (was.get(name)?.count ?? 0))
        .map(([name, { line }]) => `${file}:${line}: ${name}`);
    }),
  );
  return found.flat().join('\n');
}

/**
 * Похоже на костыль: не ошибка, а место, где надо доказать, что без этого нельзя. Признаки — из
 * замечаний пользователя 30–31.12.2026: такое он находил глазами уже после `/refactor`.
 */
const PATCHES = [
  [
    'страница узнаётся по адресу',
    /\b(?:routeId|pathname)\b.*(?:===|With\(|includes\()/,
  ],
  ['подогнано под один экран', /(?:min|max)-resolution|devicePixelRatio/],
  [
    'ждёт по часам',
    /\b(?:setTimeout|setInterval|requestAnimationFrame|queueMicrotask)\(/,
  ],
  [
    'в обход React',
    /flushSync|useRef\((?:true|false)\)|MutationObserver|document\.querySelector/,
  ],
  ['фокус руками', /\.focus\(/],
  ['перебивает свой же стиль', /!important|[\w\])]!(?=[\s'"`])/],
  [
    'глушит проверку',
    /eslint-disable|@ts-(?:ignore|expect-error)|\bas (?:unknown|any)\b/,
  ],
  ['подменяет чужое', /\b(?:router|history|window)\.\w+ = /],
];
/** Только строки, которые добавила ветка: старое уже разобрано. */
function patches() {
  const base = git('merge-base', 'origin/main', 'HEAD').trim();
  const found = [];
  let file, line;
  for (const row of git('diff', '-U0', base, '--', 'src', ':!*.test.*').split(
    '\n',
  )) {
    if (row.startsWith('+++ ')) file = row.slice(6);
    else if (row.startsWith('@@')) line = Number(/\+(\d+)/.exec(row)[1]);
    else if (row.startsWith('+')) {
      // В словах комментария признаков не ищем, но проверку глушат как раз комментарием.
      if (!/^\+\s*(?:\*|\/[/*])(?!.*(?:-disable|@ts-))/.test(row))
        for (const [name, sign] of PATCHES)
          if (sign.test(row)) found.push(`${file}:${line}: ${name}`);
      line++;
    }
  }
  return found.join('\n');
}

const CHECKS = {
  Типы: () => tool('typescript/bin/tsc', '--noEmit', '--pretty', 'false'),
  Линтер: () => tool('eslint/bin/eslint.js', '.', '--max-warnings', '0'),
  'React Compiler бросил запоминать': forgotten,
  'Лишний код': () => tool('knip/bin/knip.js', '--no-progress'),
  'Стили не для телевизора или Safari': styles,
  'Устаревшие имена в описаниях': async () => names(),
  'Вид мимо DESIGN.md': async () => design(),
  'Похоже на костыль': async () => patches(),
};
await Promise.all(
  Object.entries(CHECKS).map(async ([title, check]) => {
    const found = await check().catch(String);
    console.log(
      found ? `${title}:\n${found.replace(/^/gm, '  ')}\n` : `${title}: чисто`,
    );
  }),
);
