// Репетиция настоящей сборки на компьютере: без пароля, туннеля и сети. Ответы GitHub и TMDB —
// из фикстур, всё остальное наружу закрыто. Тестовый бэкенд отвечает сразу и мало, поэтому
// сценарий, который на нём проходит, на телевизоре может встать (02.01.2027).
//   TV_PERF_PORT=8824 node scripts/tv-perf/stand.mjs up real local
//   TV_PERF_PORT=8824 node scripts/tv-perf/rehearse.mjs [вариант …]   по заходу, все рядом
//   KEYBOARD=1 …  поле само стирает буквы, как чужая клавиатура: замер должен остановиться сам
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.env.TV_PERF_PORT ?? 8824;
const SITE = `http://localhost:${PORT}`;
const FIX = join(import.meta.dirname, '../../src/backend/fixtures');
const json = (name) => JSON.parse(readFileSync(join(FIX, name), 'utf8'));
const plan = await (await fetch(`${SITE}/__perf/stand`)).json();
const wanted = process.argv.slice(2);
const builds = wanted.length ? wanted : Object.keys(plan.names);

const files = {
  'data.json': json('dev/catalog.json'),
  'imdb.json': json('dev/imdb.json'),
  'follow.json': json('dev/follow.json'),
};
const trending = {
  movie: json('tmdb/trending-movie.json'),
  tv: json('tmdb/trending-tv.json'),
};
const film = json('tmdb/search-dune.json').results.find(
  (r) => r.media_type === 'movie',
);
const person = json('tmdb/search.json').results.find(
  (r) => r.media_type === 'person',
);
/** Страница поиска как у TMDB: двадцать записей, среди них люди. */
const found = (query) => ({
  page: 1,
  total_pages: 9,
  total_results: 180,
  results: Array.from({ length: 20 }, (_, i) =>
    i % 7 === 3
      ? { ...person, id: 9e6 + i }
      : { ...film, id: 8e6 + i, title: `${query} ${i + 1}` },
  ),
});

async function answer(route) {
  const url = new URL(route.request().url());
  if (url.origin === SITE || url.port === String(PORT)) return route.continue();
  const give = async (body, ms) => {
    await new Promise((d) => setTimeout(d, ms));
    return route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*' },
      json: body,
    });
  };
  if (route.request().method() === 'OPTIONS')
    return route.fulfill({
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
      },
    });
  const file = url.pathname.split('/contents/')[1];
  if (url.hostname === 'api.github.com' && files[file])
    return give(
      {
        sha: file,
        encoding: 'base64',
        content: Buffer.from(JSON.stringify(files[file])).toString('base64'),
      },
      200,
    );
  if (url.hostname === 'api.themoviedb.org') {
    if (url.pathname.includes('/search/'))
      return give(found(url.searchParams.get('query')), 220);
    if (url.pathname.includes('/trending/'))
      return give(trending[url.pathname.split('/')[3]], 220);
  }
  return route.abort();
}

const browser = await chromium.launch({ channel: 'chrome' });
const fails = await Promise.all(
  builds.map(async (build) => {
    const context = await browser.newContext({
      viewport: { width: 1536, height: 785 },
      deviceScaleFactor: 1.25,
    });
    await context.route('**/*', answer);
    const page = await context.newPage();
    if (process.env.KEYBOARD)
      await page.addInitScript(() =>
        addEventListener('input', (e) => {
          if (e.target.value)
            setTimeout(() => {
              e.target.value = '';
              e.target.dispatchEvent(new Event('input', { bubbles: true }));
            }, 30);
        }),
      );
    await page.goto(`${SITE}/`);
    await page.evaluate(
      ([key, visits]) => {
        // Слова вместо ключей: до настоящих серверов они не дойдут.
        localStorage.setItem(
          'kt.cfg',
          JSON.stringify({ tmdb: 'none', gh: 'none', repo: 'none/none' }),
        );
        localStorage.setItem(
          'kt-perf.run',
          JSON.stringify({
            id: Date.now(),
            keys: [key],
            rounds: 1,
            plan: Array.from({ length: visits }, () => ({
              build: key,
              round: 1,
            })),
            i: 0,
            phase: 0,
            times: [],
          }),
        );
      },
      [build, process.env.KEYBOARD ? 5 : 1],
    );
    let why = '';
    page.on('request', (r) => {
      if (!r.url().endsWith('/__perf/log') || r.method() !== 'POST') return;
      const line = JSON.parse(r.postData());
      if (line.kind === 'step') console.log(build, line.step, line.v);
      if (line.kind === 'stuck') console.log(build, line);
      if (line.kind === 'visit') why = line.spoiled;
      if (line.kind === 'done' && line.stopped)
        console.log(build, 'замер остановлен:', line.stopped);
    });
    await page.goto(`${SITE}/__perf/next`);
    await page
      .waitForURL(/\?done/, { timeout: 180e3 })
      .catch(() => (why ||= `встал на ${page.url()}`));
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
    return why && `${build}: ${why}`;
  }),
);
await browser.close();
const bad = fails.filter(Boolean);
console.log(bad.length ? bad.join('\n') : 'все заходы прошли');
process.exit(bad.length ? 1 : 0);
