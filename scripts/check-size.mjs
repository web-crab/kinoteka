// Gzip budget for what the first screen loads, and a guard against the fake
// backend in a real build. Usage: node scripts/check-size.mjs dist
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = process.argv[2] ?? 'dist';
const JS_LIMIT = 122_880;
const CSS_LIMIT = 15_360;
const LEAKS = ['kinoteka-test', 'kt-dev.'];
const TEXT = /\.(js|mjs|css|html|json|webmanifest|txt)$/;

const html = readFileSync(join(dir, 'index.html'), 'utf8');
const tags = [...html.matchAll(/<(script|link)\b[^>]*>/g)].map((m) => m[0]);
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const local = (url) => url && !/^(https?:)?\/\//.test(url);

const js = tags
  .filter(
    (t) =>
      (t.startsWith('<script') && attr(t, 'type') === 'module') ||
      (t.startsWith('<link') && attr(t, 'rel') === 'modulepreload'),
  )
  .map((t) => attr(t, 'src') ?? attr(t, 'href'))
  .filter(local);
const css = tags
  .filter((t) => t.startsWith('<link') && attr(t, 'rel') === 'stylesheet')
  .map((t) => attr(t, 'href'))
  .filter(local);

// URLs start with the base path (/kinoteka/); files sit at the root of dir.
const fileOf = (url) => join(dir, url.replace(/^\/[^/]+\//, ''));
const gz = (urls) =>
  urls.reduce(
    (sum, url) =>
      sum + gzipSync(readFileSync(fileOf(url)), { level: 9 }).length,
    0,
  );
const kb = (n) => `${(n / 1024).toFixed(1)} КБ`;

const jsSize = gz(js);
const cssSize = gz(css);
console.log(
  `JS  (gzip): ${kb(jsSize)} из ${kb(JS_LIMIT)} — ${js.length} файлов`,
);
console.log(
  `CSS (gzip): ${kb(cssSize)} из ${kb(CSS_LIMIT)} — ${css.length} файлов`,
);

const problems = [];
if (!js.length) problems.push('в index.html нет стартового JS');
if (jsSize > JS_LIMIT) problems.push('стартовый JS больше бюджета');
if (cssSize > CSS_LIMIT) problems.push('CSS больше бюджета');

const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)],
  );
for (const file of walk(dir).filter((f) => TEXT.test(f))) {
  const text = readFileSync(file, 'utf8');
  for (const leak of LEAKS) {
    if (text.includes(leak)) {
      problems.push(`${file}: «${leak}» — тестовый бэкенд попал в сборку`);
    }
  }
}

if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(1);
}
console.log('✓ бюджет соблюдён, тестового бэкенда в сборке нет');
