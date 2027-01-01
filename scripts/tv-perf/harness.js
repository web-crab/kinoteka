// Встраивается первым в <head> каждого варианта стенда. Идёт замер — сам проходит сценарий и
// переходит к следующему варианту; без замера пишет настоящие нажатия пульта. В отчёт уходят
// только числа: ни названий, ни адресов из каталога. Настоящий каталог только читается.
(function () {
  var STAND = window.__stand;
  var MODE = STAND.mode;
  var BUILD = STAND.variant;
  var RUN_KEY = 'kt-perf.run';
  var run = null;
  try {
    run = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
  } catch (e) {}
  var visit = run && run.plan[run.i];
  // `go` ставит страница между заходами (next.html), она же стёрла прошлый заход. Открыли
  // вариант сами — замера нет.
  var active = visit && visit.build === BUILD && run.go;

  // Без кэша: у каждого захода свои адреса постеров, imageUrl в сборке стенда дописывает
  // kt-perf.visit. У обоих запусков захода они одни.
  try {
    localStorage.setItem(
      'kt-perf.visit',
      active ? run.id + '-' + run.i : 'm' + Date.now(),
    );
    if (active) {
      run.go = false;
      localStorage.setItem(RUN_KEY, JSON.stringify(run));
    }
  } catch (e) {}

  // Что испортило заход: он повторится. Пульт и указатель до сайта не доходят.
  var spoiled = '';
  // Какой шаг не прошёл сам, без помех: дважды подряд — и замер останавливается.
  var broken = '';
  if (active) {
    // Случайное (подборка главной) у всех заходов одно и то же.
    var seed = 20261228;
    Math.random = function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    var size = innerWidth + '×' + innerHeight;
    addEventListener('resize', function () {
      if (innerWidth + '×' + innerHeight !== size)
        spoiled = 'сменился размер окна';
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) spoiled = 'экран погас или страницу закрыли';
    });
    ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(function (type) {
      addEventListener(
        type,
        function (e) {
          // 1536 и дальше телевизор LG шлёт сам: указатель показан или спрятан.
          if (!e.isTrusted || e.keyCode >= 1536) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          spoiled = 'нажали пульт';
        },
        { capture: true, passive: false },
      );
    });
    if (navigator.wakeLock)
      document.addEventListener('DOMContentLoaded', function () {
        navigator.wakeLock.request('screen').catch(function () {});
      });
  }
  // Ответы API — мимо кэша браузера; в GitHub ничего не пишется, что бы ни нажали на стенде.
  var realFetch = window.fetch;
  window.fetch = function (input, init) {
    var url = String(input && input.url ? input.url : input);
    var method = (
      (init && init.method) ||
      (input && input.method) ||
      'GET'
    ).toUpperCase();
    if (/api\.github\.com/.test(url) && method !== 'GET')
      return Promise.reject(
        new Error('Стенд замеров: каталог только для чтения'),
      );
    var answer = realFetch.call(
      window,
      input,
      Object.assign({}, init, { cache: 'no-store' }),
    );
    if (/api\.github\.com.*\/contents\/data\.json/.test(url))
      answer.then(readCatalog, function () {});
    // Дорога до GitHub остаётся настоящей, подменяется только ответ.
    if (/api\.github\.com.*\/contents\/follow\.json/.test(url))
      return Promise.all([answer, catalogItems]).then(function (got) {
        return followAnswer(got[1]);
      });
    return answer;
  };

  // Новости «Ждётся» — условные, из каталога на самом телевизоре: файла follow.json в репозитории
  // может ещё не быть, а с настоящим прогоны разных дней не сравнить. Наружу ничего не уходит.
  var gotItems;
  var catalogItems = new Promise(function (d) {
    gotItems = d;
  });
  function readCatalog(response) {
    response
      .clone()
      .json()
      .then(function (body) {
        // Большой файл приходит вторым запросом, сразу каталогом.
        if (body.items) return gotItems(body.items);
        if (!body.content) return;
        var bytes = Uint8Array.from(
          atob(body.content.replace(/\s/g, '')),
          function (c) {
            return c.charCodeAt(0);
          },
        );
        gotItems(JSON.parse(new TextDecoder().decode(bytes)).items);
      })
      .catch(function () {});
  }
  function followAnswer(items) {
    var day = function (shift) {
      return new Date(Date.now() + shift * 864e5).toISOString().slice(0, 10);
    };
    var titles = {};
    var pick = function (media, status, n) {
      return items
        .filter(function (i) {
          return i.media === media && i.status === status;
        })
        .slice(0, n);
    };
    // Пять новых, пятнадцать с датой, остальные объявлены.
    pick('tv', 'liked', 45).forEach(function (item, i) {
      titles[item.id] =
        i < 5
          ? { now: { kind: 'episode', day: day(0), season: 2, episode: 3 } }
          : i < 20
            ? { next: { kind: 'season', day: day(i), season: 3 } }
            : { later: { kind: 'season', season: 3 } };
    });
    pick('movie', 'later', 15).forEach(function (item, i) {
      titles[item.id] = {
        next: { kind: 'cinema', day: day(10 + i) },
        unreleased: true,
      };
    });
    return new Response(
      JSON.stringify({
        sha: 'stand',
        content: btoa(JSON.stringify({ v: 1, titles: titles })),
        encoding: 'base64',
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }
  try {
    performance.setResourceTimingBufferSize(20000);
  } catch (e) {}

  if (MODE === 'fake') {
    localStorage.setItem(
      'kt-dev.cfg',
      JSON.stringify({
        tmdb: 'fake-tmdb-key',
        gh: 'fake-gh-token',
        repo: 'fake/kinoteka-data',
      }),
    );
  }

  function post(obj) {
    try {
      obj.mode = MODE;
      var x = new XMLHttpRequest();
      x.open('POST', '/__perf/log', true);
      x.send(JSON.stringify(obj));
    } catch (e) {}
  }
  window.addEventListener('error', function (e) {
    post({
      kind: 'error',
      build: BUILD,
      msg: String(e.message).slice(0, 200),
      at: (e.filename || '').split('/').pop() + ':' + e.lineno,
    });
  });

  // --- Наблюдатели ---
  var P = (window.__perf = {
    lt: [],
    loaf: [],
    ev: [],
    paints: [],
    marks: {},
    lcp: 0,
  });
  function observe(type, fn, extra) {
    try {
      var opts = { type: type, buffered: true };
      for (var k in extra || {}) opts[k] = extra[k];
      new PerformanceObserver(function (l) {
        l.getEntries().forEach(fn);
      }).observe(opts);
    } catch (e) {}
  }
  observe('longtask', function (e) {
    P.lt.push([e.startTime, e.duration]);
  });
  observe('long-animation-frame', function (e) {
    var end = e.startTime + e.duration;
    var script = 0,
      forced = 0;
    (e.scripts || []).forEach(function (s) {
      script += s.duration;
      forced += s.forcedStyleAndLayoutDuration || 0;
    });
    // Что работало в кадре: имена браузера (Response.json.then, IDBRequest.onsuccess) и файл,
    // без адреса и без данных каталога.
    var top = (e.scripts || [])
      .slice()
      .sort(function (a, b) {
        return b.duration - a.duration;
      })
      .slice(0, 3)
      .map(function (s) {
        return [
          String(s.invoker || '')
            .split('?')[0]
            .split('/')
            .pop()
            .slice(0, 60),
          Math.round(s.duration),
        ];
      });
    P.loaf.push({
      t: e.startTime,
      d: e.duration,
      script: script,
      forced: forced,
      styleLayout: e.styleAndLayoutStart ? end - e.styleAndLayoutStart : 0,
      render: e.renderStart ? end - e.renderStart : 0,
      top: top,
    });
  });
  observe('largest-contentful-paint', function (e) {
    P.lcp = e.renderTime || e.startTime;
  });
  // Настоящие нажатия пульта: время до следующего кадра и что нажали (не в настоящем режиме).
  observe(
    'event',
    function (e) {
      if (!e.interactionId) return;
      var t = e.target;
      P.ev.push({
        name: e.name,
        t: Math.round(e.startTime),
        d: e.duration,
        delay: Math.round(e.processingStart - e.startTime),
        work: Math.round(e.processingEnd - e.processingStart),
        paint: Math.round(e.startTime + e.duration - e.processingEnd),
        what:
          MODE === 'real'
            ? t
              ? t.tagName
              : ''
            : t
              ? (t.getAttribute('aria-label') || t.textContent || t.tagName)
                  .trim()
                  .slice(0, 40)
              : '',
        where:
          location.pathname.replace(/\d+/g, 'N') +
          (location.search.match(/[?&](st|top)=\w+/) || [''])[0],
      });
    },
    { durationThreshold: 16 },
  );

  // Картинки на экране: какие <img> на виду и какие из них ещё не пришли.
  var watched = new WeakSet();
  var inView = new Set();
  var io = null;
  try {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) inView.add(e.target);
        else inView.delete(e.target);
      });
    });
  } catch (e) {}
  function watchImgs() {
    if (!io) return;
    document.querySelectorAll('main img, .window img').forEach(function (img) {
      if (!watched.has(img)) {
        watched.add(img);
        io.observe(img);
      }
    });
  }
  // Варианты бывают и прежние, где фильм — окно (`.window`) поверх каталога, и нынешние, где
  // он — страница, а каталог и человек под ней спрятаны (display: none).
  /** Что на экране сверху: окно, если оно есть, иначе страница, которая не спрятана. */
  function onTopPage() {
    return document.querySelector('.window') || shown('main');
  }
  /** Картинки на виду, которые ещё не пришли: только того, что сверху. */
  function missing() {
    var top = onTopPage();
    var n = 0,
      all = 0;
    inView.forEach(function (img) {
      if (!img.isConnected) return inView.delete(img);
      if (!top || !top.contains(img)) return;
      all++;
      if (!img.complete) n++;
    });
    return { n: n, all: all };
  }

  var MARKS = {
    cards: 'main a[href*="/movie/"], main a[href*="/tv/"]',
    title: '#title-name, #window-title',
    head: '[data-testid="window-poster"], [data-testid="title-poster"]',
    lower:
      'section[aria-label="В ролях"], section[aria-label="Все части"], section[aria-label="Похожие"]',
    name: '#person-name',
    works: 'main:has(#person-name) [data-row] a',
  };
  var pending = false;
  function onMutation() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      setTimeout(function () {
        pending = false;
        var t = performance.now();
        P.paints.push(t);
        watchImgs();
        for (var k in MARKS) if (!P.marks[k] && shown(MARKS[k])) P.marks[k] = t;
        if (P.marks.armGone && !P.marks.gone && !onFilm()) P.marks.gone = t;
        if (P.next && P.next.test()) {
          P.first = t;
          P.next = null;
        }
      }, 0);
    });
  }
  document.addEventListener('DOMContentLoaded', function () {
    // И классы: «Назад» между спрятанными страницами узлов не трогает, только `.kept-under`.
    new MutationObserver(onMutation).observe(document.body, {
      childList: true,
      subtree: true,
      attributeFilter: ['class'],
    });
  });

  // --- Помощники ---
  var sleep = function (ms) {
    return new Promise(function (d) {
      setTimeout(d, ms);
    });
  };
  var frame = function () {
    return new Promise(function (d) {
      requestAnimationFrame(function () {
        d(performance.now());
      });
    });
  };
  async function settle(ms) {
    await frame();
    await frame();
    await sleep(ms || 700);
  }
  async function waitFor(test, ms) {
    var until = performance.now() + (ms || 20000);
    while (performance.now() < until) {
      if (test()) return true;
      await sleep(50);
    }
    throw new Error('не дождался: ' + test.toString().slice(0, 100));
  }
  function shownAll(sel) {
    return Array.prototype.filter.call(
      document.querySelectorAll(sel),
      function (e) {
        // Спрятанная страница помнит раскладку (`.kept-under`): размеры у неё есть, а на экране её нет.
        return e.checkVisibility() && e.getClientRects().length > 0;
      },
    );
  }
  function shown(sel) {
    return shownAll(sel)[0];
  }
  var r1 = function (x) {
    return Math.round(x);
  };
  /** От `t0`, пока не придут все картинки на виду (три кадра подряд), не дольше 20 с. */
  async function postersBy(t0) {
    var calm = 0;
    var until = performance.now() + 20000;
    await frame();
    await frame();
    while (performance.now() < until) {
      watchImgs();
      var m = missing();
      if (m.n === 0) {
        if (++calm >= 3)
          return { toPosters: r1(performance.now() - t0), posters: m.all };
      } else calm = 0;
      await frame();
    }
    var left = missing();
    return { toPosters: -1, posters: left.all, postersLeft: left.n };
  }
  function requests(t0, host) {
    var rs = performance.getEntriesByType('resource').filter(function (r) {
      return r.startTime >= t0 && r.name.indexOf(host) >= 0;
    });
    // Прежний код спрашивает постер по два раза: второй раз — из памяти браузера.
    var names = new Set(
      rs.map(function (r) {
        return r.name;
      }),
    );
    return {
      n: names.size,
      // Последний ответ, от `t0`.
      last: r1(
        Math.max.apply(
          null,
          [0].concat(
            rs.map(function (r) {
              return r.responseEnd - t0;
            }),
          ),
        ),
      ),
      slowest: r1(
        Math.max.apply(
          null,
          [0].concat(
            rs.map(function (r) {
              return r.responseEnd - r.startTime;
            }),
          ),
        ),
      ),
    };
  }
  function since(t0) {
    var lt = P.lt.filter(function (x) {
      return x[0] >= t0;
    });
    var lf = P.loaf.filter(function (x) {
      return x.t >= t0;
    });
    var sum = function (xs, f) {
      return r1(
        xs.reduce(function (a, x) {
          return a + f(x);
        }, 0),
      );
    };
    var paints = P.paints.filter(function (p) {
      return p >= t0;
    });
    return {
      last: paints.length ? Math.max.apply(null, paints) : -1,
      longTasks: sum(lt, function (x) {
        return x[1];
      }),
      longMax: r1(
        Math.max.apply(
          null,
          [0].concat(
            lt.map(function (x) {
              return x[1];
            }),
          ),
        ),
      ),
      frames: lf.length,
      frameSum: sum(lf, function (x) {
        return x.d;
      }),
      script: sum(lf, function (x) {
        return x.script - x.forced;
      }),
      forcedLayout: sum(lf, function (x) {
        return x.forced;
      }),
      styleLayout: sum(lf, function (x) {
        return x.styleLayout;
      }),
      paintCommit: sum(lf, function (x) {
        return x.render - x.styleLayout;
      }),
    };
  }

  // --- Прогон ---
  // Полоса внизу справа: непрозрачная, своего размера и меняется только между шагами, у всех
  // вариантов одна. Невидимый щит под ней не пускает к карточкам указатель: наведение рисует.
  var strip;
  function say(text) {
    if (!strip) {
      var shield = document.createElement('div');
      shield.style.cssText =
        'position:fixed;inset:0;z-index:2147483646;cursor:none';
      var box = document.createElement('div');
      box.style.cssText =
        'position:fixed;right:20px;bottom:20px;z-index:2147483647;width:520px;height:90px;box-sizing:border-box;padding:12px 18px;background:#1b151b;border:2px solid #4a3f4a;border-radius:14px;color:#fff;font:600 21px/1.35 system-ui,sans-serif;contain:strict';
      strip = document.createElement('div');
      strip.style.cssText = 'white-space:pre;overflow:hidden';
      var bar = document.createElement('div');
      bar.style.cssText =
        'position:absolute;left:0;bottom:0;height:8px;background:#ff5a4e;width:' +
        (100 * (run.i + run.phase / 2)) / run.plan.length +
        '%';
      box.append(strip, bar);
      // Вне <body>: наблюдатель за страницей их не видит.
      document.documentElement.append(shield, box);
    }
    strip.textContent =
      'Заход ' +
      (run.i + 1) +
      ' из ' +
      run.plan.length +
      (visit.round
        ? ' · круг ' + visit.round + ' из ' + run.rounds
        : ' · разминка') +
      '\n' +
      STAND.name +
      ': ' +
      text;
  }
  /** Число захода уходит с его местом в плане: испорченный отчёт пропустит. */
  function record(name, v) {
    post({
      kind: 'step',
      run: run.id,
      at: run.i,
      build: visit.build,
      round: visit.round,
      step: name,
      v: v,
    });
  }
  async function step(name, fn) {
    say(name);
    // Полоса дорисовалась и сайт успокоился раньше, чем шаг начнёт счёт.
    await settle(500);
    try {
      record(name, await fn());
    } catch (e) {
      spoiled = name + ': ' + String(e && e.message).slice(0, 160);
      broken = name;
    }
  }

  /** Через сколько после `t0` кадр впервые нарисован с тем, что ищет `test`; -1 — за 20 с нет. */
  async function watchFrames(test, t0) {
    while (performance.now() < t0 + 20000) {
      await frame();
      if (test()) {
        await sleep(0);
        return r1(performance.now() - t0);
      }
    }
    return -1;
  }

  /**
   * Нажимает то, что нашёл `sel` (с `dwell` сперва фокус, как у пульта), и ждёт `ready`.
   * `each` — каждый кадр до конца шага, со временем от нажатия.
   */
  async function timed(sel, ready, extra) {
    extra = extra || {};
    await settle();
    var el = typeof sel === 'string' ? shown(sel) : sel();
    if (!el) throw new Error('нет элемента');
    var focusAt = performance.now();
    if (extra.dwell !== undefined) {
      el.focus({ preventScroll: true });
      if (extra.dwell) await sleep(extra.dwell);
    }
    P.marks = extra.armGone ? { armGone: true } : {};
    P.first = 0;
    P.next = null;
    if (extra.cards) {
      var before = face();
      P.next = {
        test: function () {
          return ready() && face() !== before;
        },
      };
    }
    var t0 = performance.now();
    var watched = extra.watch ? watchFrames(extra.watch, t0) : null;
    var going = true;
    if (extra.each)
      (async function () {
        while (going) {
          await frame();
          extra.each(r1(performance.now() - t0));
        }
      })();
    el.click();
    await waitFor(ready);
    var pics = await postersBy(t0);
    await settle(700);
    going = false;
    var s = since(t0);
    var out = { toLastFrame: r1(s.last - t0) };
    if (P.first) out.toFirst = r1(P.first - t0);
    if (watched) {
      out.toCard = await watched;
    }
    for (var k in P.marks)
      if (k !== 'armGone' && k !== 'cards')
        out['to_' + k] = r1(P.marks[k] - t0);
    delete s.last;
    for (var j in s) out[j] = s[j];
    for (var p in pics) out[p] = pics[p];
    out.images = requests(t0, 'image.tmdb.org').n;
    var api = requests(focusAt - 20, 'api.themoviedb.org');
    if (api.n) {
      out.tmdbRequests = api.n;
      out.tmdbSlowest = api.slowest;
      // Ответ мог прийти ещё до нажатия, пока карточка была в фокусе.
      out.toAnswer = Math.max(0, r1(api.last - (t0 - focusAt + 20)));
    }
    return out;
  }

  var CARD = 'a[href*="/movie/"], a[href*="/tv/"]';
  /** Карточки того, что сверху. */
  function cardsOnTop() {
    var top = onTopPage();
    return shownAll(CARD).filter(function (a) {
      return top && top.contains(a);
    });
  }
  /** Какие карточки на экране: сменились — новый список виден. */
  function face() {
    return cardsOnTop().slice(0, 10).map(pathOf).join();
  }
  var hasCard = function () {
    return cardsOnTop().length > 0;
  };
  function onFilm() {
    return /\/(movie|tv)\/\d/.test(location.pathname);
  }
  /** Список, на который ведёт ссылка: `/liked`, у прежних вариантов `/?st=liked`. */
  function listOf(href) {
    return (href.match(/[?&]st=(\w+)/) ||
      href.match(/\/(later|liked|watched|dropped)(\?|$)/) ||
      [])[1];
  }
  var onList = function (st) {
    return (
      !onFilm() &&
      listOf(location.pathname + location.search) === st &&
      hasCard()
    );
  };
  // Второе имя — у вариантов до 31.12.2026.
  var LISTS = ':is(nav[aria-label="Списки"], nav[aria-label="Статусы"]) a';
  function statusLink(st) {
    return function () {
      return shownAll(LISTS).find(function (a) {
        return listOf(a.getAttribute('href')) === st;
      });
    };
  }
  /** Списки, сначала самые большие, по числам в колонке слева. */
  function lists() {
    return Array.prototype.map
      .call(document.querySelectorAll(LISTS), function (a) {
        var st = listOf(a.getAttribute('href'));
        var n = parseInt((a.textContent.match(/(\d+)\s*$/) || [0, 0])[1], 10);
        return { st: st, n: n };
      })
      .filter(function (l) {
        return l.st;
      })
      .sort(function (a, b) {
        return b.n - a.n;
      });
  }
  async function goList(st) {
    if (onList(st)) return;
    statusLink(st)().click();
    await waitFor(function () {
      return onList(st);
    });
    await settle();
  }
  /** Плавно листает вниз, как стрелка пульта: паузы между кадрами, пустые ряды и картинки. */
  // Все карточки сетки как виденные: те же свойства, что у TitleCard dimSeen. Свой слой слабее
  // стилей вариантов, поэтому вариант «без filter и opacity» снимает приглушение и тут.
  var ALL_SEEN = 'kt-all-seen';
  function dimAll() {
    var style = document.createElement('style');
    style.textContent =
      '@layer kt-stand{.' +
      ALL_SEEN +
      ' main [data-row] a:is([href*="/movie/"],[href*="/tv/"])>*{opacity:.5;filter:grayscale(100%)}}';
    document.head.append(style);
    document.documentElement.classList.add(ALL_SEEN);
  }
  /** Медленные, худший и 95-й процентиль среди промежутков между кадрами. */
  function gapStats(gaps) {
    var sorted = gaps.slice().sort(function (a, b) {
      return a - b;
    });
    return {
      slowFrames: sorted.filter(function (g) {
        return g > 34;
      }).length,
      worstFrame: r1(sorted[sorted.length - 1] || 0),
      p95: r1(sorted[Math.floor(sorted.length * 0.95)] || 0),
    };
  }
  async function scrollTest(steps) {
    scrollTo(0, 0);
    await settle(1200);
    await postersBy(performance.now());
    var t0 = performance.now();
    var gaps = [],
      empty = 0,
      bare = 0,
      bareMax = 0,
      last = performance.now(),
      going = true;
    // Сколько карточек прошло по экрану и сколько из них приглушено: без этого не понять,
    // видел ли замер цену приглушения.
    var passed = new Set(),
      dimmed = new Set();
    function countCards() {
      var all = document.documentElement.classList.contains(ALL_SEEN);
      cardsOnTop().forEach(function (a) {
        passed.add(a.href);
        // Приглушение — на ссылке карточки, а с 28.12.2026 внутри неё.
        if (all || a.matches('.grayscale') || a.querySelector('.grayscale'))
          dimmed.add(a.href);
      });
    }
    countCards();
    var row = onTopPage().querySelector('[data-row]');
    var grid = row && row.parentElement;
    (async function watch() {
      while (going) {
        var t = await frame();
        gaps.push(t - last);
        last = t;
        watchImgs();
        var m = missing();
        if (m.n) bare++;
        bareMax = Math.max(bareMax, m.n);
        if (grid) {
          // Спрятанный ряд (`content-visibility`) на экране пустой.
          var rows = Array.prototype.filter.call(
            grid.querySelectorAll(':scope > [data-row]'),
            function (r) {
              return r.style.contentVisibility !== 'hidden';
            },
          );
          if (rows.length) {
            var top = grid.getBoundingClientRect().top;
            var y = function (r) {
              return parseFloat(
                (r.style.transform.match(/translateY\(([-\d.]+)px\)/) || [
                  0, 0,
                ])[1],
              );
            };
            var from = top + y(rows[0]);
            var to = top + y(rows[rows.length - 1]) + rows[0].offsetHeight;
            var bottom = Math.min(
              innerHeight,
              grid.getBoundingClientRect().bottom,
            );
            if (from > Math.max(0, top) + 1 || to < bottom - 1) empty++;
          }
        }
      }
    })();
    // Место каждого шага задано числом: от нынешнего (scrollBy) страница, пропустившая кадры,
    // прошла бы меньше и рисовала бы меньше.
    for (var i = 1; i <= steps; i++) {
      scrollTo({ top: Math.round(innerHeight * 0.6) * i, behavior: 'smooth' });
      await sleep(450);
      countCards();
    }
    var end = performance.now();
    going = false;
    var behind = r1(Math.round(innerHeight * 0.6) * steps - scrollY);
    var pics = await postersBy(end);
    var s = since(t0);
    return {
      frames: gaps.length,
      behind: behind,
      cardsPassed: passed.size,
      cardsDimmed: dimmed.size,
      ...gapStats(gaps),
      emptyFrames: empty,
      framesWithoutPictures: bare,
      picturesMissingMax: bareMax,
      picturesAfterStop: pics.toPosters,
      images: requests(t0, 'image.tmdb.org').n,
      longTasks: s.longTasks,
      longMax: s.longMax,
      loafScript: s.script,
      loafStyleLayout: s.styleLayout,
      loafPaint: s.paintCommit,
    };
  }

  function openReady() {
    // У топа фейка нет ответов TMDB (404): там ждём один заголовок.
    if (MODE === 'fake')
      return P.marks.title && performance.now() - P.marks.title > 1500;
    return (
      P.marks.head && (P.marks.lower || performance.now() - P.marks.head > 4000)
    );
  }
  /** «Назад» пульта: у фильма нет своей кнопки. */
  function goBack(watch) {
    return timed(
      function () {
        return {
          click: function () {
            history.back();
          },
        };
      },
      function () {
        return P.marks.gone;
      },
      { armGone: true, watch: watch },
    );
  }
  /** Фильм топа по его месту. У всех заходов фильмы одни, у каждого шага свои. */
  async function openTop(k, dwell) {
    scrollTo(0, 0);
    await settle(800);
    var cards = cardsOnTop();
    var card = cards[k % cards.length];
    var href = pathOf(card);
    var o = await timed(
      function () {
        return cardsOnTop().find(function (a) {
          return pathOf(a) === href;
        });
      },
      openReady,
      { dwell: dwell },
    );
    var c = await goBack();
    return { open: o, close: c };
  }
  var pathOf = function (a) {
    return a.getAttribute('href').split('?')[0];
  };
  /** Карточки, которые видны целиком; широкий кадр карусели — не карточка. */
  function cardsInSight() {
    return cardsOnTop().filter(function (a) {
      var r = a.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight && r.width < innerWidth / 3;
    });
  }
  /**
   * Открывает карточку страницы, прокрученной на `screens` экранов, и возвращается «Назад».
   * toCard — когда та же карточка снова на экране, shift — на сколько она сдвинулась.
   */
  async function thereAndBack(k, screens, shelf) {
    // Прежнее окно человека прокручивалось само, а не страницей.
    var pane = document.querySelector('.window') || document.scrollingElement;
    pane.scrollTop = 0;
    await settle(400);
    pane.scrollTop = Math.round(innerHeight * screens);
    await settle(600);
    // Карточки на телевизоре высокие: целиком на экране может не быть ни одной. Ставим посередине
    // первую с полки или первую, что начинается на экране.
    var middle = shelf
      ? shown(shelf)
      : cardsOnTop().find(function (a) {
          return a.getBoundingClientRect().top >= 0;
        });
    if (middle) middle.scrollIntoView({ block: 'center' });
    await settle(600);
    await postersBy(performance.now());
    var cards = cardsInSight();
    var card = cards[k % cards.length];
    if (!card) throw new Error('нет карточки на экране');
    var path = pathOf(card);
    var was = card.getBoundingClientRect().top;
    var same = function () {
      return cardsInSight().find(function (a) {
        return pathOf(a) === path;
      });
    };
    var o = await timed(
      function () {
        return card;
      },
      openReady,
      { dwell: 500 },
    );
    var c = await goBack(same);
    var now = same();
    c.shift = now ? r1(Math.abs(now.getBoundingClientRect().top - was)) : -1;
    return { open: o, close: c };
  }
  async function goHome() {
    var base = '/' + BUILD;
    Array.prototype.find
      .call(document.querySelectorAll('header a'), function (a) {
        return a.getAttribute('href').replace(/\/$/, '') === base;
      })
      .click();
    await waitFor(function () {
      return (
        location.pathname.replace(/\/$/, '') === base &&
        !location.search &&
        hasCard()
      );
    });
    await settle();
  }

  var topLink = function () {
    // У прежних вариантов топы — свой блок меню.
    return shown('header a[href*="/top"], nav[aria-label="Топы"] a');
  };
  var onTop = function () {
    return (
      !onFilm() &&
      (/\/top$/.test(location.pathname) || /[?&]top=/.test(location.search)) &&
      hasCard()
    );
  };
  async function goTop() {
    if (onTop()) return;
    topLink().click();
    await waitFor(onTop);
    await settle();
  }

  var pressedChips = function () {
    return shownAll('[aria-label="Фильтры"] button[aria-pressed="true"]')
      .length;
  };
  /** Держит стрелку: `count` рядов вниз (`way` 1) или вверх (-1), нажатие каждые `pace` мс. */
  async function walk(count, way, pace) {
    var moved = [];
    var late = 0;
    for (var i = 0; i < count; i++) {
      var at = document.activeElement.getBoundingClientRect();
      var next = cardsOnTop()
        .map(function (a) {
          return [a, a.getBoundingClientRect()];
        })
        .filter(function (c) {
          var further =
            way > 0 ? c[1].top > at.bottom - 5 : c[1].bottom < at.top + 5;
          return further && Math.abs(c[1].left - at.left) < 5;
        })
        .sort(function (a, b) {
          return way * (a[1].top - b[1].top);
        })[0];
      if (!next) break;
      var t = performance.now();
      next[0].focus({ preventScroll: true });
      next[0].scrollIntoView({ block: 'center' });
      await frame();
      await sleep(0);
      moved.push(performance.now() - t);
      watchImgs();
      await sleep(pace);
      if (missing().n) late++;
    }
    var n = moved.length;
    moved.sort(function (a, b) {
      return a - b;
    });
    return {
      rows: n,
      mid: r1(moved[n >> 1] || -1),
      worst: r1(moved[n - 1] || -1),
      late: late,
    };
  }
  /** К числам шага — чем был занят главный поток с `t0`. */
  function withWork(out, t0) {
    var s = since(t0);
    out.longTasks = s.longTasks;
    out.longMax = s.longMax;
    out.loafScript = s.script;
    out.loafStyleLayout = s.styleLayout;
    out.loafPaint = s.paintCommit;
    return out;
  }
  var leadIn = function () {
    // У фейковых похожих нет кадра, и баннера нет: страница готова с карточками.
    if (MODE === 'fake')
      return /\/similar$/.test(location.pathname) && hasCard();
    // Второе — баннер до 30.12.2026: у него первым шёл размытый фон.
    var img = shown('.lead > img, .lead .lead-frame');
    return img && img.complete && img.naturalWidth > 0;
  };
  /**
   * Страница похожего с баннером, со страницы фильма. Фильм в круге у всех вариантов один:
   * баннеры разные, и сравнивать их между собой нельзя.
   */
  async function openSimilar() {
    if (MODE === 'fake') await goList('liked');
    else await goTop();
    var cards = cardsOnTop();
    var card =
      MODE === 'fake'
        ? cards.find(function (a) {
            return /\/movie\/603$/.test(pathOf(a));
          })
        : cards[visit.round % cards.length];
    card.click();
    var link = 'main section :is(h2, h3) a[href*="/similar"]';
    await waitFor(function () {
      return shown(link);
    });
    await settle(1500);
    shown(link).scrollIntoView({ block: 'center' });
    return timed(link, leadIn, { dwell: 500, watch: leadIn });
  }
  async function atLead() {
    if (!leadIn()) await openSimilar();
    scrollTo(0, 0);
    await settle(1200);
    await postersBy(performance.now());
  }
  /** Кадры, пока идёт `fn`. */
  async function framesOf(fn) {
    var gaps = [],
      going = true,
      t0 = performance.now(),
      last = t0;
    (async function watch() {
      while (going) {
        var t = await frame();
        gaps.push(t - last);
        last = t;
      }
    })();
    await fn();
    going = false;
    var ms = performance.now() - t0;
    var s = since(t0);
    return Object.assign(
      { fps: Math.round((gaps.length / ms) * 10000) / 10 },
      gapStats(gaps),
      { longTasks: s.longTasks, loafPaint: s.paintCommit },
    );
  }

  // --- Страница фильма ---
  var FILM = 'main:has([data-testid="title-poster"])';
  /** Раздел страницы фильма, `sel` внутри него. */
  function inSection(name, sel) {
    return FILM + ' section[aria-label="' + name + '"] ' + sel;
  }
  /** Открывает карточку и ждёт всю страницу. */
  async function openCard(card) {
    var path = pathOf(card);
    P.marks = {};
    card.focus({ preventScroll: true });
    await sleep(300);
    card.click();
    await waitFor(function () {
      return location.pathname === path && openReady();
    });
    await settle(1200);
    await postersBy(performance.now());
  }
  /** Фильм, с которого идут шаги: у всех вариантов один, в каждом круге свой. */
  async function openFilm(k) {
    if (MODE === 'fake') await goList('liked');
    else await goTop();
    scrollTo(0, 0);
    await settle(400);
    var cards = cardsOnTop();
    await openCard(
      MODE === 'fake'
        ? cards.find(function (a) {
            return /\/movie\/603$/.test(pathOf(a));
          })
        : cards[(visit.round * 3 + k) % cards.length],
    );
  }
  /** «Назад» пульта; `ready` — и адрес, и страница прежние. */
  function backTo(ready) {
    return timed(
      function () {
        return {
          click: function () {
            history.back();
          },
        };
      },
      ready,
      { watch: ready },
    );
  }
  /**
   * Со страницы фильма по ссылке `sel` и «Назад» к нему. toCard — когда та же ссылка снова на
   * экране: страница и нарисована, и прокручена на место.
   */
  async function awayAndBack(sel, there) {
    var film = location.pathname;
    var link = shown(sel);
    if (!link) throw new Error('на странице нет: ' + sel);
    link.scrollIntoView({ block: 'center' });
    await settle(600);
    await postersBy(performance.now());
    var href = pathOf(link);
    link.focus({ preventScroll: true });
    await sleep(500);
    link.click();
    await waitFor(there);
    await settle(1500);
    await postersBy(performance.now());
    return backTo(function () {
      if (location.pathname !== film) return false;
      return shownAll(sel).some(function (a) {
        var r = a.getBoundingClientRect();
        return pathOf(a) === href && r.top >= 0 && r.top < innerHeight;
      });
    });
  }

  /** «Назад» с трёх фильмов списка, кадр за кадром. */
  async function backFrames() {
    var st = lists()[0].st;
    var out = [];
    for (var i = 0; i < 3; i++) {
      await goList(st);
      scrollTo(0, 0);
      await settle(400);
      await openCard(cardsOnTop()[i]);
      out.push(
        await framesOf(async function () {
          history.back();
          await waitFor(function () {
            return onList(st);
          });
          await sleep(600);
        }),
      );
    }
    return out;
  }

  // --- Страница человека ---
  var PERSON = 'main:has(#person-name)';
  var FACES = inSection(
    'В ролях',
    // На фейке ответы есть только о двух актёрах «Матрицы».
    MODE === 'fake'
      ? 'a:is([href$="/person/6384"], [href$="/person/2975"])'
      : 'a[href*="/person/"]',
  );
  /** Кого заход уже открывал, и сколько у него работ: второй раз ответ TMDB был бы из кэша. */
  var met = {};
  function onPerson() {
    return /\/person\/\d+$/.test(location.pathname) && P.marks.works;
  }
  /**
   * Следит за фото в шапке, пока идёт шаг. toPhoto — первый кадр с фото этого человека, хоть
   * мелким, с карточки: браузер рисует его, пока качается крупное, но сам `img` тогда говорит
   * «не загружено». toSharp — кадр, с которого файл уже не менялся; photoFile — какой он
   * (ширина у TMDB: 185 или 421).
   */
  function photoWatch(face) {
    var file = function (url) {
      return url.replace(/[?#].*/, '').replace(/.*\//, '');
    };
    var mine = file(face.querySelector('img').currentSrc);
    var out = { toPhoto: -1, toSharp: -1, photoFile: 0 };
    var was = '';
    return {
      out: out,
      each: function (ms) {
        // Верхняя из загруженных: в одном из вариантов под крупной лежит мелкая.
        var img = shownAll(PERSON + ' [data-testid="person-photo"] img')
          .filter(function (i) {
            return (
              i.complete && i.naturalWidth > 0 && file(i.currentSrc) === mine
            );
          })
          .pop();
        var now = img ? img.currentSrc : '';
        if (now && out.toPhoto < 0) out.toPhoto = ms;
        if (now && now !== was) {
          out.toSharp = ms;
          out.photoFile = /\/w185\//.test(now) ? 185 : 421;
        }
        was = now;
      },
    };
  }
  /** Первый ряд фильмографии: сменился — новые карточки на экране. */
  function firstRow() {
    var row = document.querySelector(PERSON + ' [data-row="0"]');
    return row
      ? Array.prototype.map.call(row.querySelectorAll('a'), pathOf).join()
      : '';
  }
  /** Открывает актёра фильма. */
  async function openPerson(face, dwell) {
    var path = pathOf(face);
    face.scrollIntoView({ block: 'center' });
    await settle(400);
    await postersBy(performance.now());
    var photo = photoWatch(face);
    var o = await timed(
      function () {
        return face;
      },
      onPerson,
      { dwell: dwell, each: photo.each },
    );
    Object.assign(o, photo.out);
    var tabs = shownAll(PERSON + ' [role="tab"]');
    // Вкладок нет — профессия одна, и число в заголовке фильмографии; у наград заголовок свой.
    var count =
      tabs[0] || shown(PERSON + ' section:not([aria-label]) :is(h2, h3)');
    met[path] = {
      tabs: tabs.length,
      works: parseInt((count.textContent.match(/(\d+)\s*$/) || [0, 0])[1], 10),
    };
    return o;
  }
  /** Актёры фильма с фото: без него ждать в шапке нечего. */
  function facesWithPhoto() {
    return shownAll(FACES).filter(function (a) {
      return a.querySelector('img');
    });
  }
  /**
   * Фильм, где актёров с фото хватит на оба шага по трое: в топе бывают и документальные, в них
   * один рассказчик. Второй по счёту оставлен прокрутке фильма.
   */
  async function openCast() {
    for (var k = 0; k < 8; k++) {
      if (k === 1) continue;
      await openFilm(k);
      if (MODE === 'fake' || facesWithPhoto().length >= 6) return;
    }
    throw new Error('нет фильма, где шестеро актёров с фото');
  }
  /** «Назад» с человека к фильму, без счёта. */
  async function backToFilm() {
    history.back();
    await waitFor(function () {
      return onFilm() && shown(FACES);
    });
    await settle(1000);
  }
  /** Трёх актёров, которых заход ещё не видел (`seen` — виденных), по очереди. */
  async function openThree(dwell, seen) {
    if (!shown(FACES)) await openCast();
    var out = [];
    for (var i = 0; i < 3; i++) {
      var face = facesWithPhoto().filter(function (a) {
        return Boolean(met[pathOf(a)]) === Boolean(seen);
      })[seen ? i : 0];
      if (!face) break;
      out.push(await openPerson(face, dwell));
      await backToFilm();
    }
    return out;
  }
  /** Человек с самой длинной фильмографией среди открытых; `tabs` — и с несколькими вкладками. */
  async function goRichest(tabs) {
    if (!shown(FACES)) await openCast();
    var known = function () {
      return shownAll(FACES)
        .filter(function (a) {
          var m = met[pathOf(a)];
          return m && (!tabs || m.tabs > 1);
        })
        .sort(function (a, b) {
          return met[pathOf(b)].works - met[pathOf(a)].works;
        });
    };
    if (!known().length) await openThree(500);
    var face = known()[0];
    if (!face) return false;
    await openPerson(face, 500);
    return true;
  }

  var waitLink = function () {
    return shown('a[href$="/wait"]');
  };
  var onWait = function () {
    return /\/wait$/.test(location.pathname) && hasCard();
  };

  // Шаги сценария: какие идут и в каком порядке, говорит steps в stand.json.
  var STEPS = {
    'назад к фильму от актёра': async function () {
      await openFilm(0);
      return awayAndBack(
        inSection('В ролях', 'a[href*="/person/"]'),
        function () {
          return /\/person\//.test(location.pathname) && hasCard();
        },
      );
    },
    'назад к фильму от похожего': async function () {
      if (!shown(FILM)) await openFilm(0);
      var film = location.pathname;
      return awayAndBack(
        // Первыми в топе бывают сериалы, похожие у них — тоже сериалы.
        inSection(
          'Похожие',
          ':is(a[href*="/movie/"], a[href*="/tv/"]):not([href$="/similar"])',
        ),
        function () {
          return location.pathname !== film && onFilm() && shown(FILM);
        },
      );
    },
    // Сосед по стрелке: страница встаёт на место прежней.
    'стрелка к соседу': async function () {
      await openFilm(1);
      scrollTo(0, 0);
      var out = [];
      for (var i = 0; i < 3; i++) {
        var was = location.pathname;
        var name = shown(MARKS.title).textContent;
        var other = function () {
          var h = shown(MARKS.title);
          return Boolean(h) && h.textContent !== name;
        };
        out.push(
          await timed(
            'a[aria-label="Следующая в списке"]',
            function () {
              return location.pathname !== was && other() && openReady();
            },
            { dwell: 500, watch: other },
          ),
        );
      }
      return out;
    },
    'открыть похожее': openSimilar,
    // Фокус приближает кадр, уход возвращает: обе анимации баннера.
    'баннер в фокусе': async function () {
      await atLead();
      var button = shown('.lead a:not([tabindex="-1"])');
      var lit = 0;
      var out = await framesOf(async function () {
        for (var i = 0; i < 8; i++) {
          button.focus({ preventScroll: true });
          if (button.matches(':focus-visible')) lit++;
          await sleep(450);
          button.blur();
          await sleep(450);
        }
      });
      if (!lit) throw new Error('баннер не ответил на фокус');
      return out;
    },
    // Вверх и вниз на треть экрана: баннер всё время на виду.
    'прокрутка у баннера': async function () {
      await atLead();
      return framesOf(async function () {
        for (var i = 0; i < 12; i++) {
          scrollTo({
            top: i % 2 ? 0 : Math.round(innerHeight * 0.35),
            behavior: 'smooth',
          });
          await sleep(500);
        }
      });
    },
    'прокрутка похожего': async function () {
      await atLead();
      return scrollTest(12);
    },
    // Фильм, которого шаги человека не открывали: кадр, актёры, кадры, похожее.
    'прокрутка фильма': async function () {
      await openFilm(1);
      return scrollTest(6);
    },
    // Слайды главной листаются стрелкой: едет ряд широких кадров.
    карусель: async function () {
      await goHome();
      scrollTo(0, 0);
      await settle(1200);
      await postersBy(performance.now());
      return framesOf(async function () {
        for (var i = 0; i < 6; i++) {
          shown('button[aria-label="Следующий"]').click();
          await sleep(1200);
        }
      });
    },
    // У вариантов без «Ждётся» эти два шага пустые: сравнивать с «топ-250» и «прокрутка списка».
    'открыть Ждётся': async function () {
      if (!waitLink()) return {};
      await goList(lists()[0].st);
      return timed(waitLink, onWait);
    },
    'прокрутка Ждётся': async function () {
      if (!waitLink()) return {};
      if (!onWait()) {
        waitLink().click();
        await waitFor(onWait);
      }
      return scrollTest(6);
    },
    'смена списка': async function () {
      var ls = lists();
      await goList(ls[0].st);
      var out = [];
      for (var i = 0; i < 4; i++) {
        var st = ls[(i + 1) % 2].st;
        out.push(
          await timed(
            statusLink(st),
            function () {
              return onList(st);
            },
            { cards: true },
          ),
        );
      }
      return out;
    },
    // Другой список, когда нынешний прокручен на четыре экрана: сетка не должна рисоваться дважды.
    'список из глубины': async function () {
      var ls = lists();
      await goList(ls[0].st);
      var out = [];
      for (var i = 0; i < 3; i++) {
        var st = ls[(i + 1) % 2].st;
        scrollTo(0, innerHeight * 4);
        await settle(600);
        out.push(
          await timed(
            statusLink(st),
            function () {
              return onList(st);
            },
            { cards: true },
          ),
        );
      }
      return out;
    },
    // Первые два чипа: включить и снять. toChip — когда ответил сам чип.
    фильтр: async function () {
      await goList(lists()[0].st);
      scrollTo(0, 0);
      var out = [];
      for (var i = 0; i < 4; i++) {
        var chip = function () {
          // Снимаем тот, что нажат: от выбора другие чипы гаснут, и счёт по порядку сбился бы.
          return i % 2
            ? shown('[aria-label="Фильтры"] button[aria-pressed="true"]')
            : shownAll('[aria-label="Фильтры"] button:enabled')[i >> 1];
        };
        if (!chip()) break;
        var was = location.search;
        var pressed = pressedChips();
        var o = await timed(
          chip,
          function () {
            return location.search !== was;
          },
          {
            cards: true,
            watch: function () {
              return pressedChips() !== pressed;
            },
          },
        );
        o.toChip = o.toCard;
        delete o.toCard;
        out.push(o);
      }
      return out;
    },
    // Стрелка вниз на пульте: фокус на карточку под этой, страница догоняет. moved — от фокуса
    // до кадра, где новый ряд на месте; late — сколько нажатий застали на экране пустой постер
    // через четверть секунды. Начинает с десятого экрана: ряды выше уже прошла «прокрутка топа»,
    // и их постеры загружены.
    'пульт по топу': async function () {
      await goTop();
      scrollTo(0, innerHeight * 10);
      await settle(800);
      await postersBy(performance.now());
      var t0 = performance.now();
      cardsInSight()[0].focus();
      await sleep(250);
      var o = await walk(12, 1, 250);
      return withWork(
        {
          rows: o.rows,
          moved: o.mid,
          movedWorst: o.worst,
          late: o.late,
          images: requests(t0, 'image.tmdb.org').n,
        },
        t0,
      );
    },
    // Стрелку держат: 14 рядов вниз по непройденным, потом столько же обратно.
    'пульт быстро': async function () {
      await goTop();
      scrollTo(0, innerHeight * 17);
      await settle(800);
      await postersBy(performance.now());
      var t0 = performance.now();
      cardsInSight()[0].focus();
      await sleep(250);
      var down = await walk(14, 1, 150);
      var api = requests(t0, 'api.themoviedb.org').n;
      var up = await walk(14, -1, 150);
      return withWork(
        {
          rows: down.rows,
          moved: down.mid,
          movedWorst: down.worst,
          late: down.late,
          upRows: up.rows,
          upMoved: up.mid,
          upWorst: up.worst,
          tmdbRequests: api,
        },
        t0,
      );
    },
    'топ-250': function () {
      return timed(topLink, onTop, { cards: true });
    },
    'прокрутка топа': async function () {
      await goTop();
      return scrollTest(12);
    },
    // Предел приглушения: виденных в топе может быть мало. Ставь последним шагом: не снимается.
    'прокрутка топа, всё виденное': async function () {
      await goTop();
      dimAll();
      return scrollTest(12);
    },
    'прокрутка списка': async function () {
      await goList(lists()[0].st);
      return scrollTest(12);
    },
    // Полсекунды в фокусе, как с пульта: окно начинает грузиться заранее.
    'окно фильма': async function () {
      await goTop();
      return [
        await openTop(0, 500),
        await openTop(1, 500),
        await openTop(2, 500),
      ];
    },
    // «Назад» на страницу, прокрученную вниз: где каталога под фильмом нет, он рисуется заново.
    'назад в список': async function () {
      await goList(lists()[0].st);
      return [await thereAndBack(0, 4), await thereAndBack(3, 2)];
    },
    'назад в топ': async function () {
      await goTop();
      return [await thereAndBack(0, 6), await thereAndBack(3, 3)];
    },
    // «Назад» с одного списка на другой, прокрученный: фильма между ними нет.
    'назад между списками': async function () {
      var ls = lists();
      var a = ls[0].st;
      var out = [];
      for (var i = 0; i < 3; i++) {
        await goList(a);
        scrollTo(0, innerHeight * 2);
        await settle(600);
        if (i % 2) await goTop();
        else await goList(ls[1].st);
        scrollTo(0, innerHeight);
        await settle(600);
        out.push(
          await timed(
            function () {
              return {
                click: function () {
                  history.back();
                },
              };
            },
            function () {
              return onList(a);
            },
            { cards: true },
          ),
        );
      }
      return out;
    },
    // Кадры, пока «Назад» с фильма возвращает список: постер летит на свою карточку.
    'полёт назад': backFrames,
    // Тот же путь при «меньше движения», полёта там нет: разница — его цена.
    'назад без полёта': async function () {
      var ask = window.matchMedia;
      window.matchMedia = function (query) {
        return /reduced-motion/.test(query)
          ? { matches: true }
          : ask.call(window, query);
      };
      try {
        return await backFrames();
      } finally {
        window.matchMedia = ask;
      }
    },
    'назад на главную': async function () {
      await goHome();
      var shelf = 'main section :is(h2, h3) ~ div a[href*="/movie/"]';
      return [await thereAndBack(0, 0, shelf), await thereAndBack(2, 0, shelf)];
    },
    // Человек → фильм из его работ → «Назад»: фильмография длинная, и её может не быть под фильмом.
    'назад к человеку': async function () {
      // На фейке актёры есть только у «Матрицы».
      if (MODE === 'fake') await goList('liked');
      else await goTop();
      scrollTo(0, 0);
      await settle();
      cardsOnTop()
        .find(function (el) {
          return MODE !== 'fake' || /\/movie\/603$/.test(pathOf(el));
        })
        .click();
      var face = 'section[aria-label="В ролях"] a[href*="/person/"]';
      await waitFor(function () {
        return shown(face);
      });
      await settle();
      shown(face).click();
      await waitFor(function () {
        return /\/person\//.test(location.pathname) && hasCard();
      });
      return [await thereAndBack(0, 3), await thereAndBack(3, 2)];
    },
    // Из фильма, полсекунды в фокусе: ответ TMDB обычно уже есть.
    'открыть человека': function () {
      return openThree(500);
    },
    // Фокус и OK сразу: toAnswer — ответ TMDB, to_works — фильмография, toPhoto — фото в шапке.
    'человек сразу': function () {
      return openThree(0);
    },
    // Ответ и фото уже на устройстве: остаются наш код и раскладка. После двух шагов выше.
    'открыть виденного': function () {
      return openThree(500, true);
    },
    'вкладка человека': async function () {
      if (!(await goRichest(true))) return [];
      var out = [];
      for (var i = 0; i < 4; i++) {
        var tab = shownAll(PERSON + ' [role="tab"]')[i % 2 ? 0 : 1];
        var was = firstRow();
        var other = function () {
          return firstRow() !== was;
        };
        out.push(
          await timed(
            function () {
              return tab;
            },
            other,
            { watch: other },
          ),
        );
      }
      await backToFilm();
      return out;
    },
    'порядок человека': async function () {
      await goRichest();
      var out = [];
      for (var i = 0; i < 4; i++) {
        var was = firstRow();
        var other = function () {
          return firstRow() !== was;
        };
        var choose = function () {
          return {
            click: function () {
              var el = shown(PERSON + ' select');
              // Мимо React: он помнит прежнее значение и иначе не заметил бы смены.
              Object.getOwnPropertyDescriptor(
                HTMLSelectElement.prototype,
                'value',
              ).set.call(el, i % 2 ? 'best' : 'new');
              el.dispatchEvent(new Event('change', { bubbles: true }));
            },
          };
        };
        out.push(await timed(choose, other, { watch: other }));
      }
      await backToFilm();
      return out;
    },
    'прокрутка фильмографии': async function () {
      await goRichest();
      var out = await scrollTest(12);
      await backToFilm();
      return out;
    },
    // Стрелка вниз по рядам, которые «прокрутка фильмографии» уже прошла: постеры загружены.
    'пульт по фильмографии': async function () {
      await goRichest();
      var first = shown(PERSON + ' [data-row="0"] a');
      first.focus({ preventScroll: true });
      first.scrollIntoView({ block: 'center' });
      await settle(600);
      await postersBy(performance.now());
      var t0 = performance.now();
      var o = await walk(12, 1, 250);
      var out = withWork(
        { rows: o.rows, moved: o.mid, movedWorst: o.worst, late: o.late },
        t0,
      );
      await backToFilm();
      return out;
    },
    // Открыть фото, следующее, закрыть; у кого фото одно, тех пропускаем.
    'фото человека': async function () {
      if (!shown(FACES)) await openCast();
      if (!Object.keys(met).length) await openThree(500);
      var faces = shownAll(FACES).map(pathOf);
      var big = function () {
        var img = shown(
          'dialog.sheet .snap-start:first-child img:last-of-type',
        );
        return img && img.complete && img.naturalWidth > 0;
      };
      var button = PERSON + ' button[aria-label^="Фото: "]:enabled';
      for (var i = 0; i < faces.length; i++) {
        if (!met[faces[i]]) continue;
        var face = shownAll(FACES).find(function (a) {
          return pathOf(a) === faces[i];
        });
        await openPerson(face, 500);
        if (!shown(button)) {
          await backToFilm();
          continue;
        }
        scrollTo(0, 0);
        var o = await timed(button, big, { watch: big });
        var c = await timed(
          function () {
            return {
              click: function () {
                history.back();
              },
            };
          },
          function () {
            return !document.querySelector('dialog.sheet');
          },
          {
            watch: function () {
              return !document.querySelector('dialog.sheet');
            },
          },
        );
        await backToFilm();
        return { open: o, close: c };
      }
      return {};
    },
    // Указатель треть секунды над полем, потом нажатие; toCard — карточки «Сейчас ищут». Ставь
    // раньше набора: второй раз ответ уже на устройстве.
    'открыть поиск': async function () {
      await goList(lists()[0].st);
      // Экранная клавиатура телевизора не нужна: она держит свой текст и, похоже, возвращала его
      // поверх букв следующего шага (02.01.2027).
      shown('input[type="search"]').setAttribute('inputmode', 'none');
      var ready = function () {
        return shown(
          'main section[aria-label="Сейчас ищут"] a[href*="/movie/"]',
        );
      };
      return timed('input[type="search"]', ready, { dwell: 300, watch: ready });
    },
    // Три слова по букве и обратно. letter — от буквы до кадра с ней: нарисуй сайт выдачу раньше
    // кадра, буква ждала бы. typed — от первой буквы до последней перемены на экране: одну букву
    // TMDB не спрашивают, и меняет она всегда — тренды на свои карточки.
    'набор в поиске': async function () {
      var field = shown('input[type="search"]');
      var write = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      ).set;
      field.setAttribute('inputmode', 'none');
      field.blur();
      var waits = [];
      var typed = [];
      var lost = 0;
      var type = async function (text) {
        var t0 = performance.now();
        // Мимо React: он помнит прежнее значение и иначе не заметил бы смены.
        write.call(field, text);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await frame();
        await sleep(0);
        waits.push(performance.now() - t0);
        await sleep(Math.max(0, 180 - (performance.now() - t0)));
        // Буква дошла до сайта, если она в адресе.
        var q = new URLSearchParams(location.search).get('q') || '';
        if (field.value !== text || q !== text) lost++;
        return t0;
      };
      // Слова разные: ответ на прежнее уже на устройстве, и паузы у него нет.
      var words =
        MODE === 'fake'
          ? ['матрица', 'форрест', 'дюна']
          : ['человек', 'любовь', 'звезда'];
      var begun = performance.now();
      for (var k = 0; k < words.length; k++) {
        var word = words[k];
        var first = await type(word.slice(0, 1));
        await sleep(700);
        var drawn = P.paints.filter(function (p) {
          return p >= first;
        });
        if (drawn.length) typed.push(drawn[drawn.length - 1] - first);
        for (var i = 2; i <= word.length; i++) await type(word.slice(0, i));
        // Ответ пришёл. Карточек «В каталоге» не ждать: под своими и людьми они ниже экрана, и
        // сетка их не рисует.
        await waitFor(function () {
          return shownAll('main [role="status"]').some(function (e) {
            return /^Нашлось/.test(e.textContent);
          });
        }, 8000).catch(function () {
          // Числа букв годятся и без ответа: заход не портим, а причину пишем в журнал.
          // Названий здесь нет: разделы, счётчики и коды ответов.
          post({
            kind: 'stuck',
            at: run.i,
            build: BUILD,
            word: k,
            lost: lost,
            field: field.value.length,
            fieldLive: field.isConnected,
            q: (new URLSearchParams(location.search).get('q') || '').length,
            page: location.pathname.split('/').pop(),
            mains: document.querySelectorAll('main').length,
            sections: shownAll('main section').map(function (x) {
              return [
                x.getAttribute('aria-label'),
                x.querySelectorAll('a').length,
                x.getAttribute('aria-busy'),
              ];
            }),
            status: shownAll('main [role="status"]').map(function (x) {
              return x.textContent.slice(0, 60);
            }),
            asked: performance
              .getEntriesByType('resource')
              .filter(function (r) {
                return r.startTime >= begun && /themoviedb\.org/.test(r.name);
              })
              .map(function (r) {
                return [
                  new URL(r.name).pathname.replace(/\d+/g, 'N').slice(0, 40),
                  r.responseStatus,
                  r1(r.startTime - begun),
                  r1(r.duration),
                ];
              })
              .slice(-12),
            online: navigator.onLine,
          });
        });
        await postersBy(performance.now());
        for (i = word.length - 1; i >= 0; i--) await type(word.slice(0, i));
        await settle(900);
      }
      if (lost > waits.length / 4)
        throw new Error('до сайта не дошло букв: ' + lost);
      var mid = function (xs) {
        return xs.slice().sort(function (a, b) {
          return a - b;
        })[xs.length >> 1];
      };
      return withWork(
        {
          letters: waits.length,
          lost: lost,
          letter: r1(mid(waits)),
          letterWorst: r1(Math.max.apply(null, waits)),
          typed: typed.length ? r1(mid(typed)) : -1,
        },
        begun,
      );
    },
    // Фокус и OK сразу: видно, сколько висит скелетон.
    'окно сразу': async function () {
      await goTop();
      // Не первые три: их открывает «окно фильма», а стрелки доходят до пятого, и ответ был бы в кэше.
      return [await openTop(5, 0), await openTop(6, 0), await openTop(7, 0)];
    },
  };

  /** Запуск сайта: до карточек, до постеров, работа главного потока. */
  async function startTest() {
    await waitFor(hasCard, 90000);
    var pics = await postersBy(0);
    await settle(1500);
    var nav = performance.getEntriesByType('navigation')[0];
    var s = since(0);
    // Когда пришёл код сайта: дорога до компьютера идёт через туннель, и её время случайно.
    var code = Math.max.apply(
      null,
      [0].concat(
        performance
          .getEntriesByType('resource')
          .filter(function (r) {
            return (
              /\.js$/.test(r.name) && r.name.indexOf('/' + BUILD + '/') >= 0
            );
          })
          .map(function (r) {
            return r.responseEnd;
          }),
      ),
    );
    return {
      toCards: r1(P.marks.cards),
      codeToCards: r1(P.marks.cards - code),
      toPosters: pics.toPosters,
      posters: pics.posters,
      lcp: r1(P.lcp),
      domReady: nav ? r1(nav.domContentLoadedEventEnd) : -1,
      longTasks: s.longTasks,
      longMax: s.longMax,
      script: s.script,
      styleLayout: s.styleLayout,
      cards: document.querySelectorAll(CARD).length,
      nodes: document.getElementsByTagName('*').length,
      images: requests(0, 'image.tmdb.org').n,
      top: P.loaf
        .slice()
        .sort(function (a, b) {
          return b.d - a.d;
        })
        .slice(0, 5)
        .map(function (f) {
          return { t: r1(f.t), d: r1(f.d), top: f.top };
        }),
    };
  }
  /** Ждёт секунду без долгих задач, не дольше `ms`. */
  async function quiet(ms) {
    var until = performance.now() + ms;
    while (performance.now() < until) {
      var last = P.lt[P.lt.length - 1];
      if (!last || performance.now() - last[0] - last[1] > 1000) return;
      await sleep(100);
    }
  }
  /** Сколько записей сайт положил на устройство. */
  function onDisk() {
    return new Promise(function (done) {
      var ask = indexedDB.open('keyval-store');
      ask.onerror = function () {
        done(-1);
      };
      ask.onsuccess = function () {
        var db = ask.result;
        var end = function (n) {
          db.close();
          done(n);
        };
        if (!db.objectStoreNames.contains('keyval')) return end(0);
        var count = db.transaction('keyval').objectStore('keyval').count();
        count.onsuccess = function () {
          end(count.result);
        };
        count.onerror = function () {
          end(-1);
        };
      };
    });
  }

  /**
   * Заход — два запуска. Первый — на пустом устройстве: сайт скачивает каталог и память и кладёт их
   * на диск. Второй — обычный, каким сайт открывают каждый день, и все шаги идут в нём: иначе запись
   * на диск попадала бы в первый шаг у тех вариантов, что откладывают её на потом.
   */
  async function runVisit() {
    if (run.phase === 0) {
      say('первый запуск');
      record('первый запуск', await startTest());
      say('сайт кладёт своё на устройство');
      // Отложенное сайт делает не позже чем через 5 с (`idle`).
      await sleep(5500);
      await quiet(8000);
      run.phase = 1;
      run.disk = MODE === 'real' ? await onDisk() : 0;
      return;
    }
    say('обычный запуск');
    record('обычный запуск', await startTest());
    await sleep(2000);
    await quiet(8000);
    for (var i = 0; i < STAND.steps.length && !spoiled; i++)
      await step(STAND.steps[i], STEPS[STAND.steps[i]]);
  }

  /** Обратно на страницу между заходами; `over` — заход кончился, она запишет его итог. */
  function next(over) {
    if (spoiled || over)
      run.result = {
        broken: broken,
        ms: Date.now() - run.startedAt,
        spoiled: spoiled,
        clean: run.clean,
        calm: run.calm,
        disk: run.disk,
        size: innerWidth + '×' + innerHeight + ' · ' + devicePixelRatio,
      };
    localStorage.setItem(RUN_KEY, JSON.stringify(run));
    location.replace('/__perf/next');
  }

  if (active) {
    document.addEventListener('DOMContentLoaded', function () {
      var steps = run.phase === 1;
      runVisit().then(
        function () {
          next(steps);
        },
        function (e) {
          spoiled = String(e && e.message).slice(0, 200);
          next(steps);
        },
      );
    });
  } else if (BUILD) {
    var sent = 0;
    setInterval(function () {
      if (P.ev.length > sent) {
        var events = P.ev.slice(sent);
        sent = P.ev.length;
        post({ kind: 'manual', build: BUILD, events: events });
      }
    }, 4000);
  }
})();
