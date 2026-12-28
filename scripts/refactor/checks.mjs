// Автопроверки `/refactor`: то, что машина видит сама. Печатает только найденное.
//   node scripts/refactor/checks.mjs
import { execFile, execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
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
 * проверяется собранный CSS, в нём и классы Tailwind. Эти пять есть не везде, но без них сайт
 * цел.
 */
const EXTRAS = [
  'box-decoration-break',
  'overscroll-behavior-x',
  'overscroll-behavior-y',
  'resize',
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

const CHECKS = {
  Типы: () => tool('typescript/bin/tsc', '--noEmit', '--pretty', 'false'),
  Линтер: () => tool('eslint/bin/eslint.js', '.', '--max-warnings', '0'),
  'Лишний код': () => tool('knip/bin/knip.js', '--no-progress'),
  'Стили не для телевизора или Safari': styles,
  'Устаревшие имена в описаниях': async () => names(),
};
await Promise.all(
  Object.entries(CHECKS).map(async ([title, check]) => {
    const found = await check().catch(String);
    console.log(
      found ? `${title}:\n${found.replace(/^/gm, '  ')}\n` : `${title}: чисто`,
    );
  }),
);
