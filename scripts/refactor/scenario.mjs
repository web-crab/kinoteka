// Один и тот же путь по сайту для каждого сравниваемого коммита: шаги со счётчиками, круги на
// память, прыжки вёрстки, web vitals и снимки экрана. Сервера нет: собранный сайт, снимок данных
// и картинки отдаёт сам скрипт, остальные адреса отрезаны.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const ORIGIN = 'http://localhost';
const BASE = `${ORIGIN}/kinoteka/`;
const COUNTERS = readFileSync(
  new URL('./counters.js', import.meta.url),
  'utf8',
);
/** Телевизор и телефон пользователя. */
const TV = {
  userAgent:
    'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.6834.207 Safari/537.36',
  viewport: { width: 1536, height: 856 },
  deviceScaleFactor: 1.25,
};
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};
const PAGES = {
  главная: '',
  список: 'liked',
  топ: 'top',
  ждётся: 'wait',
  фильм: 'movie/603',
  сериал: 'tv/1399',
  человек: 'person/6384',
  похожее: 'movie/603/similar',
  рецензии: 'movie/603/reviews',
  поиск: 'search?q=матрица',
  настройки: 'settings',
};

/** Постер из шума: ровную картинку Chrome не считает содержимым страницы (LCP). */
const PICTURE = (() => {
  const [w, h, head] = [60, 90, 54];
  const bmp = Buffer.alloc(head + w * h * 3);
  bmp.write('BM');
  bmp.writeUInt32LE(bmp.length, 2);
  bmp.writeUInt32LE(head, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(w, 18);
  bmp.writeInt32LE(h, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  let seed = 7;
  for (let i = head; i < bmp.length; i++) {
    seed = (seed * 48271) % 2147483647;
    bmp[i] = 40 + (seed % 120);
  }
  return bmp;
})();

const TYPES = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  svg: 'image/svg+xml',
  png: 'image/png',
  woff2: 'font/woff2',
};

/** Медленная сеть, мс: ответ позже, чем полсекунды после нажатия, — видно, что от него прыгает. */
const SLOW = { tmdb: 700, pictures: 300 };

/** Вкладка с сайтом: вход уже сделан, случай и часы у всех прогонов одни. */
async function tab(browser, screen, dist, answer) {
  const context = await browser.newContext({
    ...screen,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    locale: 'ru-RU',
  });
  const net = { tmdb: 0, pictures: 0, waiting: 0, slow: false };
  const late = async (kind) => {
    net[kind]++;
    if (net.slow) await sleep(SLOW[kind]);
  };
  const serve = async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'image.tmdb.org') {
      await late('pictures');
      return route.fulfill({
        body: PICTURE,
        contentType: 'image/bmp',
        headers: { 'access-control-allow-origin': '*' },
      });
    }
    if (url.origin !== ORIGIN) return route.abort();
    const path = decodeURI(url.pathname).replace(/^\/kinoteka/, '');
    if (path.startsWith('/dev-data/')) {
      if (path.startsWith('/dev-data/tmdb/')) await late('tmdb');
      const at = new URL(path.slice('/dev-data'.length) + url.search, ORIGIN);
      const body = await answer(at).catch(() => null);
      return route.fulfill({
        status: body ? 200 : 404,
        contentType: 'application/json',
        body: body ?? '{}',
      });
    }
    const file = join(dist, path);
    const found = existsSync(file) && statSync(file).isFile();
    return route.fulfill({
      body: readFileSync(found ? file : join(dist, 'index.html')),
      contentType: TYPES[found ? file.split('.').pop() : 'html'] ?? '',
    });
  };
  await context.route('**/*', async (route) => {
    net.waiting++;
    // Вкладку закрыли, а запрос ещё ждал: отвечать некому.
    await serve(route).catch(() => {});
    net.waiting--;
  });
  await context.addInitScript(() => {
    localStorage.setItem(
      'kt-dev.cfg',
      JSON.stringify({ tmdb: 'fake', gh: 'fake', repo: 'fake/fake' }),
    );
    let seed = 7;
    Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  });
  await context.addInitScript(COUNTERS);
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date('2027-01-15T19:00:00'));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  return { browser, page, cdp, net };
}

const cards = (page) =>
  page.getByRole('main').locator('a[href*="/movie/"], a[href*="/tv/"]');

/** Ждёт, пока страница перестанет меняться. */
async function settled({ page, net }) {
  let last = '';
  for (let i = 0; i < 20; i++) {
    const now = await page
      .evaluate(
        () =>
          `${window.__count.commits} ${document.getElementsByTagName('*').length}`,
      )
      .catch(() => '');
    const state = `${now} ${net.tmdb} ${net.pictures}`;
    if (now && state === last && !net.waiting) return;
    last = state;
    await page.waitForTimeout(250);
  }
}

async function open(t, path) {
  // Экран загрузки сам ждёт до 13 секунд, а компьютер бывает занят другими сессиями.
  const long = { timeout: 30_000 };
  await t.page.goto(BASE + path, long);
  await t.page.waitForFunction(
    () => !document.getElementById('loader'),
    null,
    long,
  );
  await settled(t);
}

const metrics = async ({ cdp }) =>
  Object.fromEntries(
    (await cdp.send('Performance.getMetrics')).metrics.map((m) => [
      m.name,
      m.value,
    ]),
  );

/**
 * Память под картинки на странице, МБ: после раскодирования — ширина × высота × 4 байта.
 * Кадр у TMDB 16:9, постер и фото — 2:3.
 */
const pictureMemory = ({ page }) =>
  page.evaluate(() => {
    let sum = 0;
    for (const img of document.images) {
      const size = /\/t\/p\/(?:([wh])(\d+)|original)/.exec(img.currentSrc);
      if (!size || !img.checkVisibility()) continue;
      const side = Number(size[2] ?? 3840);
      const w = size[1] === 'h' ? side / 1.5 : side;
      const upright = w < 1280 && img.clientHeight > img.clientWidth;
      sum += w * w * 4 * (upright ? 3 / 2 : 9 / 16);
    }
    return Math.round(sum / 1e5) / 10;
  });

/** Слои страницы: каждый браузер хранит отдельной картинкой и сводит на каждом кадре. */
async function layerCount({ page, cdp }) {
  let layers = [];
  const note = (e) => (layers = e.layers ?? layers);
  cdp.on('LayerTree.layerTreeDidChange', note);
  await cdp.send('LayerTree.enable');
  // О слоях браузер говорит, только когда они меняются: ставим лишнюю точку и убираем.
  for (let i = 0; i < 10 && !layers.length; i++) {
    await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      const dot = document.body.appendChild(document.createElement('div'));
      dot.style.cssText =
        'position:fixed;width:1px;height:1px;background:#000;will-change:transform';
      await frame();
      await frame();
      dot.remove();
      await frame();
      await frame();
    });
    await page.waitForTimeout(100);
  }
  await cdp.send('LayerTree.disable');
  cdp.off('LayerTree.layerTreeDidChange', note);
  return layers.filter((l) => l.drawsContent).length;
}

/** Первая карточка, которая видна целиком. */
const inSight = async ({ page }) => {
  const href = await page.evaluate(() => {
    const links = document.querySelectorAll(
      'main a[href*="/movie/"], main a[href*="/tv/"]',
    );
    for (const a of links) {
      const box = a.getBoundingClientRect();
      if (box.height && box.top > 80 && box.bottom < innerHeight)
        return a.getAttribute('href');
    }
    return links[0]?.getAttribute('href');
  });
  return cards(page)
    .and(page.locator(`[href="${href}"]`))
    .first();
};

const list = ({ page }, name) =>
  page.getByRole('link', { name: new RegExp(`^${name} \\d+$`) }).first();

/** Шаги по порядку: каждый начинается там, где закончился прошлый. */
const STEPS = [
  ['открыть сайт', (t) => open(t, 'liked')],
  ['смена списка', (t) => list(t, 'Смотрено').click()],
  ['смена типа', ({ page }) => page.getByRole('tab').nth(1).click()],
  [
    'прокрутка, 3 экрана',
    async ({ page }) => {
      await page.mouse.move(800, 500);
      for (let i = 0; i < 24; i++) {
        await page.mouse.wheel(0, 107);
        await page.waitForTimeout(30);
      }
    },
  ],
  [
    'пульт, 5 рядов вниз',
    async (t) => {
      await (await inSight(t)).focus();
      for (let i = 0; i < 5; i++) {
        await t.page.keyboard.press('ArrowDown');
        await t.page.waitForTimeout(120);
      }
    },
  ],
  ['открыть фильм', async (t) => (await inSight(t)).click()],
  ['«Назад»', ({ page }) => page.goBack()],
  [
    'открыть топ',
    ({ page }) =>
      page
        .getByRole('link', { name: /^Топ-250/ })
        .first()
        .click(),
  ],
  [
    '«Напотом» с карточки',
    async ({ page }) => {
      const corner = page
        .getByRole('main')
        .getByRole('button', { name: /Напотом/ })
        .first();
      await corner.hover({ force: true });
      await corner.click();
    },
  ],
  [
    'возврат во вкладку',
    ({ page }) =>
      page.evaluate(() =>
        document.dispatchEvent(new Event('visibilitychange')),
      ),
  ],
  [
    'набрать запрос',
    async ({ page }) => {
      await page.getByRole('searchbox').first().click();
      await page.keyboard.type('матрица', { delay: 60 });
      // TMDB спрашивают не сразу, а когда набор остановился.
      await page.waitForTimeout(700);
    },
  ],
  [
    'открыть «Ждётся»',
    ({ page }) => page.locator('a[href$="/wait"]:visible').first().click(),
  ],
  // Первая карточка там — новое: её страница тут же отмечает его увиденным, а это правка каталога.
  ['открыть фильм с новостью', async (t) => (await inSight(t)).click()],
];

/** Страница фильма вниз до конца, колесом. */
const toBottom = async ({ page }) => {
  await page.mouse.move(800, 500);
  for (let i = 0; i < 30; i++) {
    await page.mouse.wheel(0, 107);
    await page.waitForTimeout(30);
  }
};

const back = ({ page }) => page.goBack();

/** Список записи, который не стоит: нажатие меняет одну отметку. */
const pick = async ({ page }) => {
  const row = page.locator('main [role="group"][aria-label="Список"]');
  await row.locator('button[aria-pressed="false"]').first().click();
};

/** Карточка «Похожих» на странице фильма: в отличие от «Всех частей», это шаг истории. */
const similarCard = ({ page }) =>
  page.locator('main section[aria-label="Похожие"] a[href]:visible').nth(1);

/** Страница фильма: свой путь в своей вкладке. */
const FILM_STEPS = [
  ['фильм: открыть сайт на нём', (t) => open(t, 'movie/603')],
  ['фильм: прокрутка до конца', toBottom],
  ['фильм: открыть похожий', (t) => similarCard(t).click()],
  ['фильм: «Назад» с похожего', back],
  ['фильм: открыть актёра', (t) => link(t, '/person/').click()],
  ['фильм: «Назад» от актёра', back],
  ['фильм: открыть похожее', (t) => link(t, '/similar').click()],
  ['фильм: «Назад» от похожего', back],
  ['фильм: другой список', pick],
  [
    'фильм: меню тегов',
    ({ page }) =>
      page.locator('main button[aria-haspopup="true"]:visible').first().click(),
  ],
  [
    'фильм: тег из меню',
    ({ page }) => page.locator('[data-menu] [aria-pressed]').first().click(),
  ],
  [
    'фильм: открыть кадры',
    async ({ page }) => {
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /^Кадр 1 из/ }).click();
    },
  ],
  ['фильм: следующий кадр', ({ page }) => page.keyboard.press('ArrowRight')],
  ['фильм: закрыть кадры', ({ page }) => page.keyboard.press('Escape')],
  [
    'фильм: открыть рецензии',
    ({ page }) => page.getByRole('button', { name: 'Рецензии' }).click(),
  ],
  [
    'фильм: рецензия дальше',
    ({ page }) => page.getByRole('button', { name: 'Дальше' }).first().click(),
  ],
  [
    'фильм: ещё рецензии',
    ({ page }) => page.getByRole('button', { name: 'Ещё' }).click(),
  ],
  ['фильм: закрыть рецензии', ({ page }) => page.keyboard.press('Escape')],
];

/** Страница сериала и стрелки к соседям списка: ещё одна вкладка. */
const SERIES_STEPS = [
  ['сериал: открыть сайт на нём', (t) => open(t, 'tv/1399')],
  [
    'сериал: выбрать сезон',
    ({ page }) =>
      page.locator('section[aria-label="Сезоны"] button').nth(1).click(),
  ],
  [
    'сериал: снять сезон',
    ({ page }) =>
      page.locator('section[aria-label="Сезоны"] button').nth(1).click(),
  ],
  [
    'сосед: фильм из списка',
    async (t) => {
      await open(t, 'liked');
      await (await inSight(t)).click();
    },
  ],
  [
    'сосед: стрелка',
    ({ page }) =>
      page.getByRole('link', { name: 'Следующая в списке' }).first().click(),
  ],
];

const tabAt = ({ page }, n) =>
  page
    .locator('main [role="tablist"][aria-label="Профессии"] [role="tab"]')
    .nth(n);
const reorder = async ({ page }, name) => {
  await page.locator('main button[aria-haspopup]:visible').click();
  await page
    .locator('main [role="group"][aria-label="Порядок"] a')
    .filter({ hasText: name })
    .click();
};

/** Страница человека: свой путь в своей вкладке. */
const PERSON_STEPS = [
  ['человек: открыть сайт на нём', (t) => open(t, 'person/6384')],
  ['человек: другая профессия', (t) => tabAt(t, 1).click()],
  ['человек: своя профессия', (t) => tabAt(t, 0).click()],
  ['человек: сначала новые', (t) => reorder(t, 'По году')],
  ['человек: сначала лучшие', (t) => reorder(t, 'Лучшие')],
  // До прокрутки: потом первая карточка лежит за краем, и к ней пришлось бы прокручивать.
  [
    'человек: «Напотом» с карточки',
    async ({ page }) => {
      const corner = page
        .getByRole('main')
        .getByRole('button', { name: /Напотом/ })
        .first();
      await corner.hover({ force: true });
      await corner.click();
    },
  ],
  ['человек: прокрутка', toBottom],
  ['человек: открыть фильм', async (t) => (await inSight(t)).click()],
  ['человек: «Назад» от фильма', back],
  [
    'человек: открыть фото',
    async ({ page }) => {
      await page.evaluate(() => scrollTo(0, 0));
      await page.getByRole('button', { name: /^Фото: / }).click();
    },
  ],
  ['человек: следующее фото', ({ page }) => page.keyboard.press('ArrowRight')],
  ['человек: закрыть фото', ({ page }) => page.keyboard.press('Escape')],
];

async function steps(t, path = STEPS) {
  const result = {};
  for (const [name, act] of path) {
    const before = await metrics(t);
    Object.assign(t.net, { tmdb: 0, pictures: 0 });
    await t.page.evaluate(() => window.__countReset?.());
    await t.browser.startTracing(t.page, { categories: ['devtools.timeline'] });
    let failed = '';
    try {
      await act(t);
      await settled(t);
    } catch (e) {
      failed = String(e).split('\n')[0];
    }
    const { traceEvents } = JSON.parse(String(await t.browser.stopTracing()));
    if (failed) {
      result[name] = { failed };
      continue;
    }
    const after = await metrics(t);
    const c = await t.page.evaluate(() => structuredClone(window.__count));
    result[name] = {
      компонентов: c.comps,
      раскладок: after.LayoutCount - before.LayoutCount,
      'пересчётов стиля': after.RecalcStyleCount - before.RecalcStyleCount,
      перерисовок: traceEvents.filter((e) => e.name === 'Paint').length,
      'запросов TMDB': t.net.tmdb,
      картинок: t.net.pictures,
      'КБ на устройство': Math.round(c.written / 1024),
      by: c.by,
    };
  }
  return result;
}

/** Что остаётся после каждого круга «фильм → назад»: у здоровой страницы — ничего. */
async function memory(t, rounds = 15) {
  await open(t, 'liked');
  const go = async (n) => {
    for (let i = 0; i < n; i++) {
      await cards(t.page)
        .nth(i % 3)
        .click();
      await t.page.waitForURL(/\/(movie|tv)\//);
      await t.page.waitForTimeout(40);
      await t.page.goBack();
      await t.page.waitForURL(/\/liked$/);
    }
    await settled(t);
    for (let i = 0; i < 3; i++) await t.cdp.send('HeapProfiler.collectGarbage');
    return metrics(t);
  };
  const warm = await go(6);
  const end = await go(rounds);
  const per = (key) => Math.round((end[key] - warm[key]) / rounds);
  return {
    узлов: per('Nodes'),
    подписок: per('JSEventListeners'),
    КБ: Math.round((end.JSHeapUsedSize - warm.JSHeapUsedSize) / 1024 / rounds),
  };
}

const link = ({ page }, part) =>
  page.locator(`main a[href*="${part}"]:visible`).first();

/** Переходы, где страница видна раньше ответа. Первую загрузку закрывает экран загрузки. */
const ARRIVALS = [
  ['список → фильм', async (t) => (await inSight(t)).click()],
  ['фильм → человек', (t) => link(t, '/person/').click()],
  ['человек → фильм', async (t) => (await inSight(t)).click()],
  ['фильм → похожее', (t) => link(t, '/similar').click()],
  [
    'поиск',
    ({ page }) =>
      page.locator('input[type="search"]:visible').first().fill('матрица'),
  ],
];

/** Прыжки вёрстки (CLS) на медленной сети и компоненты, которые сдвинулись. */
async function jumps(t) {
  await open(t, 'liked');
  t.net.slow = true;
  const result = {};
  for (const [name, act] of ARRIVALS) {
    await t.page.evaluate(() => window.__countReset());
    try {
      await act(t);
      await sleep(SLOW.tmdb);
      await settled(t);
    } catch (e) {
      result[name] = { failed: String(e).split('\n')[0] };
      continue;
    }
    const { cls, moved } = await t.page.evaluate(() => window.__count);
    result[name] = {
      cls: Math.round(cls * 1000) / 1000,
      moved: Object.keys(moved),
    };
  }
  return result;
}

/** Процессор вчетверо медленнее: похоже на слабый телефон. */
async function vitals(t) {
  await t.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const result = { LCP: 0, INP: 0 };
  const note = async (where) => {
    const c = await t.page.evaluate(() => structuredClone(window.__count));
    for (const [key, value] of [
      ['LCP', c.lcp],
      ['INP', c.inp],
    ]) {
      if (value > result[key]) {
        result[key] = value;
        result[`${key} где`] = where;
      }
    }
  };
  for (const name of ['главная', 'список', 'топ', 'фильм']) {
    await open(t, PAGES[name]);
    await note(name);
  }
  await open(t, 'top');
  await (await inSight(t)).click();
  await settled(t);
  await note('открыть фильм');
  return result;
}

async function shoot(t, shots, screen) {
  const result = {};
  for (const [name, path] of Object.entries(PAGES)) {
    await open(t, path);
    // Рецензии приходят только на нажатие: без него снимок показал бы пустую панель.
    const ask = t.page.getByRole('button', { name: 'Показать рецензии' });
    if (await ask.isVisible()) {
      await ask.click();
      await settled(t);
    }
    result[name] = {
      'МБ картинок': await pictureMemory(t),
      слоёв: await layerCount(t),
    };
    await t.page.screenshot({
      path: join(shots, `${name}, ${screen}.png`),
      animations: 'disabled',
      timeout: 30_000,
    });
  }
  return result;
}

export async function chromeVersion() {
  const browser = await chromium.launch({ channel: 'chrome' });
  await browser.close();
  return browser.version();
}

/** Путь по собранному сайту `dist`: `count` — счётчики и снимки, `rate` — web vitals. */
export function walk({ dist, answer, shots }) {
  const on = async (screen, work) => {
    const browser = await chromium.launch({
      channel: 'chrome',
      args: [
        // Стрелки ходят по странице, как у пульта.
        '--enable-spatial-navigation',
        // Из `srcSet` Chrome 132 телевизора берёт ближайший размер, а Safari телефона и новый
        // Chrome — первый не меньше места.
        ...(screen === TV
          ? ['--disable-blink-features=SrcsetSelectionMatchesImageSet']
          : []),
      ],
    });
    try {
      return await work(await tab(browser, screen, dist, answer));
    } finally {
      await browser.close();
    }
  };
  return {
    async count() {
      const look = (screen, name) =>
        on(screen, async (t) => ({
          pages: await shoot(t, shots, name),
          jumps: await jumps(t),
        }));
      const [counted, film, series, person, tv, phone] = await Promise.all([
        on(TV, async (t) => ({
          steps: await steps(t),
          memory: await memory(t),
        })),
        on(TV, (t) => steps(t, FILM_STEPS)),
        on(TV, (t) => steps(t, SERIES_STEPS)),
        on(TV, (t) => steps(t, PERSON_STEPS)),
        look(TV, 'телевизор'),
        look(PHONE, 'телефон'),
      ]);
      return {
        steps: { ...counted.steps, ...film, ...series, ...person },
        memory: counted.memory,
        screens: { телевизор: tv, телефон: phone },
      };
    },
    rate: () => on(TV, vitals),
  };
}

/**
 * Пары снимков, которые разошлись, и на сколько точек; null — у них разный размер. Меньше сотни
 * точек — край буквы, сдвинутый на долю точки: так расходится и один и тот же код.
 */
export async function differ(pairs) {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    const result = [];
    for (const { name, a, b } of pairs) {
      const urls = [a, b].map(
        (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`,
      );
      const points = await page.evaluate(async (from) => {
        const [x, y] = await Promise.all(
          from.map(async (url) => {
            const image = await createImageBitmap(
              await (await fetch(url)).blob(),
            );
            const canvas = new OffscreenCanvas(image.width, image.height);
            const at = canvas.getContext('2d');
            at.drawImage(image, 0, 0);
            return at.getImageData(0, 0, image.width, image.height);
          }),
        );
        if (x.width !== y.width || x.height !== y.height) return null;
        let n = 0;
        for (let i = 0; i < x.data.length; i += 4) {
          const far =
            Math.abs(x.data[i] - y.data[i]) +
            Math.abs(x.data[i + 1] - y.data[i + 1]) +
            Math.abs(x.data[i + 2] - y.data[i + 2]);
          // Глазом не видно: сглаживание букв и краёв.
          if (far > 24) n++;
        }
        return n;
      }, urls);
      if (points === null || points > 100) result.push({ name, points });
    }
    return result;
  } finally {
    await browser.close();
  }
}
