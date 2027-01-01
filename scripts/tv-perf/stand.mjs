// Стенд замеров на телевизоре. Порядок работы — в .claude/skills/tv-perf/SKILL.md.
//   node scripts/tv-perf/stand.mjs build [real]   собрать варианты из stand.json
//   node scripts/tv-perf/stand.mjs up [real]      поднять стенд; real — с https-туннелем
//   node scripts/tv-perf/stand.mjs up real local  настоящая сборка без туннеля, для rehearse.mjs
// Без real — фейковые данные: проверить сценарий на компьютере. С real входит только
// пользователь, своим паролем, на телевизоре. После «Стереть ключи» стенд гаснет сам.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { Resolver } from 'node:dns/promises';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { unpack } from '../unpack.mjs';

const HERE = import.meta.dirname;
const REPO = resolve(HERE, '../..');
const OUT = join(REPO, 'dist-tv');
const LOG = join(OUT, 'log.jsonl');
const PORT = Number(process.env.TV_PERF_PORT ?? 8820);
/** Забытый стенд с туннелем не живёт дольше. */
const LIMIT = 3 * 3600e3;

const [command, modeArg, localArg] = process.argv.slice(2);
/** Настоящая сборка без туннеля: проверить её на компьютере с подставленными ответами. */
const LOCAL = localArg === 'local';
const MODE = modeArg === 'real' ? 'real' : 'fake';
/** Читается на каждый запрос: варианты меняются, не поднимая стенд заново, и вход остаётся. */
const readStand = () =>
  JSON.parse(
    readFileSync(process.env.TV_PERF_STAND ?? join(HERE, 'stand.json'), 'utf8'),
  );
const refOf = (v) => v.ref ?? '.';
const distOf = (ref) =>
  join(OUT, `${MODE}-${ref === '.' ? 'here' : ref.replace(/\W+/g, '-')}`);

/** Папка с кодом: рабочая копия или выгрузка ветки либо коммита рядом со сборками. */
async function sourceOf(ref) {
  if (ref === '.') return REPO;
  const dir = join(OUT, `src-${ref.replace(/\W+/g, '-')}`);
  rmSync(dir, { recursive: true, force: true });
  await unpack(ref, dir);
  return dir;
}

/** Из чего собран сайт: у сборки, чей код с тех пор сменился, отпечаток другой. */
const SITE = [
  'src',
  'index.html',
  'public',
  'vite.config.ts',
  'vite-plugins',
  '.env',
  '.env.development',
  '.env.production',
];
const git = (...args) =>
  execFileSync('git', args, { cwd: REPO, maxBuffer: 1 << 30 });
function printOf(ref) {
  const hash = createHash('sha1').update(
    git('ls-tree', ref === '.' ? 'HEAD' : ref, ...SITE, 'package-lock.json'),
  );
  if (ref === '.') {
    hash.update(git('diff', 'HEAD', '--', ...SITE));
    // Новых файлов, которых ещё нет в git, `diff` не видит.
    const added = git('ls-files', '-oz', '--exclude-standard', '--', ...SITE);
    for (const file of String(added).split('\0').filter(Boolean))
      hash.update(file).update(readFileSync(join(REPO, file)));
  }
  // Сама сборка стенда — одна на все варианты.
  hash.update(readFileSync(join(HERE, 'vite.config.ts')));
  return hash.digest('hex');
}
const markOf = (ref) => join(distOf(ref), '.built');
const isFresh = (ref) =>
  existsSync(markOf(ref)) && readFileSync(markOf(ref), 'utf8') === printOf(ref);

async function build() {
  mkdirSync(OUT, { recursive: true });
  // Варианты с одними стилями — одна сборка: стили подставляет сервер.
  for (const ref of new Set(Object.values(readStand().variants).map(refOf))) {
    if (isFresh(ref)) {
      console.log(`${ref} (${MODE}): сборка свежая`);
      continue;
    }
    console.log(`собираю ${ref} (${MODE})`);
    execFileSync(
      join(REPO, 'node_modules/.bin/vite'),
      [
        'build',
        '--config',
        join(HERE, 'vite.config.ts'),
        // development: большой фейковый каталог и постеры с CDN; React всё равно боевой.
        '--mode',
        MODE === 'real' ? 'production' : 'development',
        '--outDir',
        distOf(ref),
        '--emptyOutDir',
        '--logLevel',
        'warn',
      ],
      {
        cwd: REPO,
        env: { ...process.env, TV_PERF_ROOT: await sourceOf(ref) },
        stdio: 'inherit',
      },
    );
    writeFileSync(markOf(ref), printOf(ref));
  }
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};
const TEXT = new Set(['.html', '.js', '.css']);

const lan = () =>
  Object.values(networkInterfaces())
    .flat()
    .find((n) => n.family === 'IPv4' && !n.internal)?.address;

let tunnelUrl = '';
let tunnel = null;

/** Где стенд открыт и где тот же стенд — другой сайт: домашний адрес, на фейке — номер вместо имени. */
const siteUrl = () => tunnelUrl || `http://localhost:${PORT}`;
const apartUrl = () =>
  `http://${MODE === 'real' ? lan() : '127.0.0.1'}:${PORT}/__perf/apart`;

function openTunnel() {
  tunnel = spawn(
    'cloudflared',
    ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  tunnel.on('error', () => {
    console.log('[perf] нет cloudflared: brew install cloudflared');
    stop(1);
  });
  tunnel.on('exit', () => {
    console.log('[perf] туннель закрыт');
    stop(1);
  });
  let host = '';
  tunnel.stderr.on('data', (chunk) => {
    const found = /https:\/\/([\w-]+\.trycloudflare\.com)/.exec(String(chunk));
    if (!found || host) return;
    host = found[1];
    void named(host).then((found) => {
      tunnelUrl = `https://${host}`;
      console.log(
        found
          ? `[perf] туннель ${tunnelUrl} — можно открывать`
          : `[perf] туннель ${tunnelUrl} открыт, но его имени в DNS всё нет: поднимите стенд заново`,
      );
    });
  });
}

/**
 * Имя туннеля появляется в DNS не сразу. Спросить раньше — и роутер запомнит, что его нет:
 * телевизор тогда не откроет адрес. Поэтому ждём его у DNS Cloudflare, мимо роутера, до сорока
 * минут: одно имя появилось на третьей, другое — на двадцать пятой (29.12.2026). Перезапуск не
 * ускоряет: новое имя ждать с начала, а частые попытки Cloudflare отклоняет.
 */
async function named(host) {
  const dns = new Resolver();
  dns.setServers(['1.1.1.1']);
  for (let i = 0; i < 2400; i++) {
    if (i === 180)
      console.log(
        '[perf] Cloudflare медлит с именем адреса, жду (до 40 минут)',
      );
    if (await dns.resolve4(host).catch(() => null)) return true;
    await new Promise((done) => setTimeout(done, 1000));
  }
  return false;
}

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  tunnel?.kill();
  console.log('[perf] стенд остановлен');
  process.exit(code);
}

function record(body) {
  let entry;
  try {
    entry = JSON.parse(body);
  } catch {
    return;
  }
  entry.time = Date.now();
  appendFileSync(LOG, `${JSON.stringify(entry)}\n`);
  const line = JSON.stringify(entry);
  console.log(`[perf] ${line.length > 400 ? `${line.slice(0, 400)}…` : line}`);
  // Телевизор забыл вход: туннель больше не нужен.
  if (entry.kind === 'erased' && MODE === 'real') setTimeout(stop, 3000);
}

/** Что сейчас меряется: варианты, шаги, круги. */
function infoNow() {
  const stand = readStand();
  return {
    mode: MODE,
    names: Object.fromEntries(
      Object.entries(stand.variants).map(([key, v]) => [key, v.name]),
    ),
    steps: stand.steps,
    rounds: stand.rounds,
    start: stand.start ?? '',
    apart: apartUrl(),
  };
}

/** То же и готовы ли сборки: другая `version` значит, что нужен другой прогон. */
function planNow() {
  const stand = readStand();
  const refs = [...new Set(Object.values(stand.variants).map(refOf))];
  return {
    ...infoNow(),
    // Другой прогон начнётся сам, когда закончится этот.
    auto: !!stand.auto,
    ready: refs.every(isFresh),
    version: createHash('sha1')
      .update(JSON.stringify([stand, refs.map(printOf)]))
      .digest('hex')
      .slice(0, 12),
  };
}

const tag = (variant) => {
  const v = variant && readStand().variants[variant];
  const info = { ...infoNow(), variant, name: v?.name };
  const css = v?.css
    ? `<style>${readFileSync(join(HERE, 'css', v.css), 'utf8')}</style>`
    : '';
  // Стили вне слоёв сильнее классов Tailwind, где бы ни стояли.
  return `<script>window.__stand = ${JSON.stringify(info)};</script>${css}`;
};

function serve(req, res) {
  const url = new URL(req.url, 'http://x');
  const path = decodeURIComponent(url.pathname);
  const send = (status, body, type = 'text/plain; charset=utf-8', more) => {
    res.writeHead(status, {
      'content-type': type,
      'cache-control': 'no-store',
      ...more,
    });
    res.end(body);
  };
  if (req.method === 'POST' && path === '/__perf/log') {
    let body = '';
    req.on('data', (c) => {
      body += c;
      if (body.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      record(body);
      send(204, '');
    });
    return;
  }
  if (req.method !== 'GET') return send(405, '');
  // Встал прогон — по журналу видно, на какой странице.
  if (path === '/__perf/apart' || path === '/__perf/next')
    record(JSON.stringify({ kind: 'page', page: path + url.search }));
  if (path === '/__perf/apart') {
    const page = readFileSync(join(HERE, 'apart.html'), 'utf8');
    return send(
      200,
      page.replace('__BACK__', `${siteUrl()}/__perf/next?apart`),
      TYPES['.html'],
    );
  }
  const from = req.socket.remoteAddress ?? '';
  const here = from === '::1' || from.endsWith('127.0.0.1');
  if (MODE === 'real' && !here) {
    // Из дома набирают короткий адрес, а вход работает только по https.
    if (!tunnelUrl)
      return send(503, 'Туннель ещё открывается, обновите страницу');
    res.writeHead(302, {
      location: `${tunnelUrl}/`,
      'cache-control': 'no-store',
    });
    return res.end();
  }
  if (path === '/') {
    const page = readFileSync(join(HERE, 'start.html'), 'utf8');
    return send(200, page.replace('<head>', `<head>${tag()}`), TYPES['.html']);
  }
  if (path === '/__perf/next') {
    const page = readFileSync(join(HERE, 'next.html'), 'utf8');
    return send(200, page.replace('<head>', `<head>${tag()}`), TYPES['.html']);
  }
  if (path === '/__perf/stand')
    return send(200, JSON.stringify(planNow()), TYPES['.json']);
  const own = /^\/__perf\/(harness\.js|run\.mjs|progress\.mjs|page\.css)$/.exec(
    path,
  );
  if (own)
    return send(
      200,
      readFileSync(join(HERE, own[1])),
      TYPES[extname(own[1]).replace('.mjs', '.js')],
    );
  const { variants } = readStand();
  const [, key, rest] = /^\/(\w+)\/(.*)$/.exec(path) ?? [];
  const variant = Object.hasOwn(variants, key ?? '') ? variants[key] : null;
  if (!variant) return send(404, 'нет такого варианта');
  const dist = distOf(refOf(variant));
  const wanted = join(dist, normalize(`/${rest}`));
  const isFile =
    rest !== 'index.html' && existsSync(wanted) && statSync(wanted).isFile();
  const file = isFile ? wanted : join(dist, 'index.html');
  const ext = extname(file);
  if (!TEXT.has(ext)) return send(200, readFileSync(file), TYPES[ext]);
  let text = readFileSync(file, 'utf8').replaceAll('/__base__/', `/${key}/`);
  if (!isFile)
    text = text.replace(
      '<head>',
      `<head>${tag(key)}<script src="/__perf/harness.js"></script>`,
    );
  send(200, text, TYPES[ext]);
}

function up() {
  for (const v of Object.values(readStand().variants)) {
    if (isFresh(refOf(v))) continue;
    console.log(
      `сборки «${v.name}» нет или она старая: сначала build ${modeArg ?? ''}`,
    );
    process.exit(1);
  }
  createServer(serve).listen(PORT, '0.0.0.0', () => {
    console.log(`[perf] режим ${MODE}; на телевизоре: http://${lan()}:${PORT}`);
    if (MODE === 'real' && !LOCAL) openTunnel();
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
    process.on(signal, () => stop());
  setTimeout(stop, LIMIT);
}

if (command === 'build') await build();
else if (command === 'up') up();
else {
  console.log('stand.mjs build|up [real]');
  process.exit(1);
}
