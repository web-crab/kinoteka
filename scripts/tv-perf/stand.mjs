// Стенд замеров на телевизоре. Порядок работы — в .claude/skills/tv-perf/SKILL.md.
//   node scripts/tv-perf/stand.mjs build [real]   собрать варианты из stand.json
//   node scripts/tv-perf/stand.mjs up [real]      поднять стенд; real — с https-туннелем
// Без real — фейковые данные: проверить сценарий на компьютере. С real входит только
// пользователь, своим паролем, на телевизоре. После «Стереть ключи» стенд гаснет сам.
import { execFileSync, spawn } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { Resolver } from 'node:dns/promises';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

const HERE = import.meta.dirname;
const REPO = resolve(HERE, '../..');
const OUT = join(REPO, 'dist-tv');
const LOG = join(OUT, 'log.jsonl');
const PORT = Number(process.env.TV_PERF_PORT ?? 8820);
/** Забытый стенд с туннелем не живёт дольше. */
const LIMIT = 3 * 3600e3;

const [command, modeArg] = process.argv.slice(2);
const MODE = modeArg === 'real' ? 'real' : 'fake';
const stand = JSON.parse(
  readFileSync(process.env.TV_PERF_STAND ?? join(HERE, 'stand.json'), 'utf8'),
);
const refOf = (v) => v.ref ?? '.';
const distOf = (ref) =>
  join(OUT, `${MODE}-${ref === '.' ? 'here' : ref.replace(/\W+/g, '-')}`);

/** Папка с кодом: рабочая копия или выгрузка ветки либо коммита рядом со сборками. */
function sourceOf(ref) {
  if (ref === '.') return REPO;
  const dir = join(OUT, `src-${ref.replace(/\W+/g, '-')}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const tar = execFileSync('git', ['archive', ref], {
    cwd: REPO,
    maxBuffer: 1 << 30,
  });
  execFileSync('tar', ['-x', '-C', dir], { input: tar });
  symlinkSync(join(REPO, 'node_modules'), join(dir, 'node_modules'));
  return dir;
}

function build() {
  mkdirSync(OUT, { recursive: true });
  // Варианты с одними стилями — одна сборка: стили подставляет сервер.
  for (const ref of new Set(Object.values(stand.variants).map(refOf))) {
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
        env: { ...process.env, TV_PERF_ROOT: sourceOf(ref) },
        stdio: 'inherit',
      },
    );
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
    void named(host).then(() => {
      tunnelUrl = `https://${host}`;
      console.log(`[perf] туннель ${tunnelUrl} — можно открывать`);
    });
  });
}

/**
 * Имя туннеля появляется в DNS не сразу. Спросить раньше — и роутер запомнит, что его нет:
 * телевизор тогда не откроет адрес. Поэтому ждём его у DNS Cloudflare, мимо роутера.
 */
async function named(host) {
  const dns = new Resolver();
  dns.setServers(['1.1.1.1']);
  for (let i = 0; i < 60; i++) {
    if (await dns.resolve4(host).catch(() => null)) return;
    await new Promise((done) => setTimeout(done, 1000));
  }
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
  appendFileSync(LOG, `${JSON.stringify(entry)}\n`);
  const line = JSON.stringify(entry);
  console.log(`[perf] ${line.length > 400 ? `${line.slice(0, 400)}…` : line}`);
  // Телевизор забыл вход: туннель больше не нужен.
  if (entry.kind === 'erased' && MODE === 'real') setTimeout(stop, 3000);
}

const tag = (variant) => {
  const v = variant && stand.variants[variant];
  const info = {
    mode: MODE,
    variant,
    name: v?.name,
    steps: stand.steps,
    rounds: stand.rounds,
    start: stand.start ?? '',
    variants: stand.variants,
  };
  const css = v?.css
    ? `<style>${readFileSync(join(HERE, 'css', v.css), 'utf8')}</style>`
    : '';
  // Стили вне слоёв сильнее классов Tailwind, где бы ни стояли.
  return `<script>window.__stand = ${JSON.stringify(info)};</script>${css}`;
};

function serve(req, res) {
  const url = new URL(req.url, 'http://x');
  const path = decodeURIComponent(url.pathname);
  const send = (status, body, type = 'text/plain; charset=utf-8') => {
    res.writeHead(status, {
      'content-type': type,
      'cache-control': 'no-store',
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
  if (path === '/__perf/harness.js')
    return send(200, readFileSync(join(HERE, 'harness.js')), TYPES['.js']);
  const [, key, rest] = /^\/(\w+)\/(.*)$/.exec(path) ?? [];
  const variant = Object.hasOwn(stand.variants, key ?? '')
    ? stand.variants[key]
    : null;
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
  for (const v of Object.values(stand.variants)) {
    if (existsSync(join(distOf(refOf(v)), 'index.html'))) continue;
    console.log(`нет сборки «${v.name}»: сначала build ${modeArg ?? ''}`);
    process.exit(1);
  }
  createServer(serve).listen(PORT, '0.0.0.0', () => {
    console.log(`[perf] режим ${MODE}; на телевизоре: http://${lan()}:${PORT}`);
    if (MODE === 'real') openTunnel();
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
    process.on(signal, () => stop());
  setTimeout(stop, LIMIT);
}

if (command === 'build') build();
else if (command === 'up') up();
else {
  console.log('stand.mjs build|up [real]');
  process.exit(1);
}
