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
  var active = visit && visit.build === BUILD;

  // Без кэша: у каждого захода свои адреса постеров (imageUrl в сборке стенда дописывает
  // kt-perf.visit), а перед замером стирается всё, что сайт хранит на устройстве, кроме входа.
  // Удаление базы встаёт в очередь раньше, чем сайт её откроет: скрипты сайта идут позже.
  try {
    localStorage.setItem(
      'kt-perf.visit',
      active ? run.id + '-' + run.i : 'm' + Date.now(),
    );
    if (active) {
      indexedDB.deleteDatabase('keyval-store');
      Object.keys(localStorage).forEach(function (k) {
        if (/^kt(-dev)?\./.test(k) && !/^kt(-dev)?\.(cfg|remote)$/.test(k))
          localStorage.removeItem(k);
      });
    }
  } catch (e) {}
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

  // --- Observers ---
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
    // What ran in the frame: platform names (Response.json.then, IDBRequest.onsuccess) and
    // the file, no address, nothing of the catalog.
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
  // Real presses of the remote: time to the next painted frame, what was pressed (not in real mode).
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

  // Pictures on the screen: which <img> are in sight, and which of them have not arrived.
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
      'section[aria-label="В ролях"], section[aria-label="Все части"], section[aria-label="Похожее"]',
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
      }, 0);
    });
  }
  document.addEventListener('DOMContentLoaded', function () {
    new MutationObserver(onMutation).observe(document.body, {
      childList: true,
      subtree: true,
    });
  });

  // --- Helpers ---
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
        return e.getClientRects().length > 0;
      },
    );
  }
  function shown(sel) {
    return shownAll(sel)[0];
  }
  var r1 = function (x) {
    return Math.round(x);
  };
  /** From `t0` until every picture in sight has arrived (three frames in a row), at most 20 s. */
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
    return {
      n: rs.length,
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

  // --- The run ---
  var overlay;
  function say(text) {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.style.cssText =
        'position:fixed;right:16px;bottom:16px;z-index:2147483647;pointer-events:none;background:#000c;color:#fff;font:600 20px/1.3 system-ui,sans-serif;padding:10px 16px;border-radius:10px;max-width:40vw';
      // Outside <body>: the DOM watch does not see it.
      document.documentElement.appendChild(overlay);
    }
    overlay.textContent = text;
  }
  async function step(name, fn) {
    say(
      STAND.name +
        ' · круг ' +
        visit.round +
        ' из ' +
        run.rounds +
        ' · ' +
        name +
        ' — пульт не трогать',
    );
    try {
      var v = await fn();
      post({
        kind: 'step',
        run: run.id,
        build: visit.build,
        round: visit.round,
        step: name,
        v: v,
      });
    } catch (e) {
      post({
        kind: 'step-error',
        run: run.id,
        build: visit.build,
        round: visit.round,
        step: name,
        msg: String(e && e.message).slice(0, 200),
      });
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

  /** Presses what `sel` finds (with `dwell`, focused first, as the remote does) and waits for `ready`. */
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
    var t0 = performance.now();
    var watched = extra.watch ? watchFrames(extra.watch, t0) : null;
    el.click();
    await waitFor(ready);
    var pics = await postersBy(t0);
    await settle(700);
    var s = since(t0);
    var out = { toLastFrame: r1(s.last - t0) };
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
  function statusLink(st) {
    return function () {
      return shownAll('nav[aria-label="Статусы"] a').find(function (a) {
        return listOf(a.getAttribute('href')) === st;
      });
    };
  }
  /** The status lists, biggest first, by the counts the left column shows. */
  function lists() {
    return Array.prototype.map
      .call(
        document.querySelectorAll('nav[aria-label="Статусы"] a'),
        function (a) {
          var st = listOf(a.getAttribute('href'));
          var n = parseInt((a.textContent.match(/(\d+)\s*$/) || [0, 0])[1], 10);
          return { st: st, n: n };
        },
      )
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
  /** Smooth scrolls down the list, as the remote's arrow does: frame gaps, rows not drawn, pictures not there. */
  // Все карточки сетки как виденные: те же свойства, что у TitleCard dimSeen. Свой слой слабее
  // стилей вариантов, поэтому вариант «без filter и opacity» снимает приглушение и тут.
  var ALL_SEEN = 'kt-all-seen';
  function dimAll() {
    var style = document.createElement('style');
    style.textContent =
      '@layer kt-stand{.' +
      ALL_SEEN +
      ' main [data-row] a:is([href*="/movie/"],[href*="/tv/"]){opacity:.5;filter:grayscale(100%)}}';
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
        if (all || a.classList.contains('grayscale')) dimmed.add(a.href);
      });
    }
    countCards();
    var row = document.querySelector('main [data-row]');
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
          var rows = grid.querySelectorAll(':scope > [data-row]');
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
    for (var i = 0; i < steps; i++) {
      scrollBy({ top: Math.round(innerHeight * 0.6), behavior: 'smooth' });
      await sleep(450);
      countCards();
    }
    var end = performance.now();
    going = false;
    var pics = await postersBy(end);
    var s = since(t0);
    return {
      frames: gaps.length,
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
  /** Фильм топа, который ещё не открывали: у каждого захода свои три места. */
  async function openTop(k, dwell) {
    scrollTo(0, 0);
    await settle(800);
    var cards = cardsOnTop();
    var card = cards[(run.i * 3 + k) % cards.length];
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
    var card = cards[(run.i + k) % cards.length];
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
    return document.querySelector('nav[aria-label="Топы"] a');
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

  var leadIn = function () {
    var img = shown('.lead .lead-frame');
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
    var link = 'main section h3 a[href*="/similar"]';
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

  var waitLink = function () {
    return shown('a[href$="/wait"]');
  };
  var onWait = function () {
    return /\/wait$/.test(location.pathname) && hasCard();
  };

  // Шаги сценария: какие идут и в каком порядке, говорит steps в stand.json.
  var STEPS = {
    'открыть похожее': openSimilar,
    // Фокус зажигает кадр и фон, уход гасит: обе анимации баннера.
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
      if (!lit) throw new Error('баннер не зажёгся');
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
          await timed(statusLink(st), function () {
            return onList(st);
          }),
        );
      }
      return out;
    },
    'топ-250': function () {
      return timed(topLink, onTop);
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
    'назад на главную': async function () {
      await goHome();
      var shelf = 'main section h3 ~ div a[href*="/movie/"]';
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
    // Фокус и OK сразу: видно, сколько висит скелетон.
    'окно сразу': async function () {
      await goTop();
      return [await openTop(0, 0), await openTop(1, 0), await openTop(2, 0)];
    },
  };

  async function runVisit() {
    say(STAND.name + ' · запуск — пульт не трогать');
    await waitFor(hasCard, 90000);
    var pics = await postersBy(0);
    await settle(1500);
    var nav = performance.getEntriesByType('navigation')[0];
    var s0 = since(0);
    var v = {
      toCards: r1(P.marks.cards),
      toPosters: pics.toPosters,
      posters: pics.posters,
      lcp: r1(P.lcp),
      domReady: nav ? r1(nav.domContentLoadedEventEnd) : -1,
      longTasks: s0.longTasks,
      longMax: s0.longMax,
      script: s0.script,
      styleLayout: s0.styleLayout,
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
    post({
      kind: 'step',
      run: run.id,
      build: visit.build,
      round: visit.round,
      step: 'старт',
      v: v,
    });
    for (var i = 0; i < STAND.steps.length; i++)
      await step(STAND.steps[i], STEPS[STAND.steps[i]]);
  }

  function next() {
    run.i++;
    localStorage.setItem(RUN_KEY, JSON.stringify(run));
    var to = run.plan[run.i];
    post({ kind: 'visit', run: run.id, done: run.i, of: run.plan.length });
    setTimeout(function () {
      location.href = to
        ? '/' + to.build + '/' + STAND.start
        : '/?done=' + run.id;
    }, 1000);
  }

  if (active) {
    document.addEventListener('DOMContentLoaded', function () {
      runVisit().then(next, function (e) {
        post({
          kind: 'visit-error',
          run: run.id,
          build: BUILD,
          msg: String(e && e.message).slice(0, 200),
        });
        say('Замер: ошибка — ' + (e && e.message) + '. Дальше через 3 с');
        setTimeout(next, 1500);
      });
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
