// Встраивается в страницу до её скриптов и считает работу: сколько компонентов React
// нарисовал, сколько знаков сайт записал на устройство, что на странице прыгнуло, web vitals.
(function () {
  const c = (window.__count = {
    commits: 0,
    comps: 0,
    by: {},
    written: 0,
    lcp: 0,
    inp: 0,
    cls: 0,
    moved: {},
  });
  window.__countReset = () => {
    Object.assign(c, { commits: 0, comps: 0, by: {}, written: 0 });
    Object.assign(c, { inp: 0, cls: 0, moved: {} });
  };

  // React сам зовёт этот крючок после каждого коммита: он сделан для React DevTools.
  const PERFORMED_WORK = 1;
  // Функция, класс, forwardRef, memo, простой memo.
  const COMPONENT = new Set([0, 1, 11, 14, 15]);
  const nameOf = (fiber) => {
    const t = fiber.type?.type ?? fiber.type?.render ?? fiber.type;
    return typeof t === 'function' ? t.displayName || t.name || '?' : null;
  };
  const count = (fiber) => {
    const name = COMPONENT.has(fiber.tag) && nameOf(fiber);
    if (!name) return;
    c.comps++;
    c.by[name] = (c.by[name] ?? 0) + 1;
  };
  const mounted = (first) => {
    for (let f = first; f; f = f.sibling) {
      count(f);
      if (f.child) mounted(f.child);
    }
  };
  const updated = (next, prev) => {
    if (next === prev) return;
    if (next.flags & PERFORMED_WORK) count(next);
    if (next.child === prev.child) return;
    for (let f = next.child; f; f = f.sibling) {
      if (f.alternate) updated(f, f.alternate);
      else {
        count(f);
        if (f.child) mounted(f.child);
      }
    }
  };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject: () => 1,
    checkDCE() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    onCommitFiberRoot(_id, root) {
      c.commits++;
      const now = root.current;
      if (now.alternate) updated(now, now.alternate);
      else mounted(now);
    },
  };

  /** Ближайший компонент с именем над узлом: по нему прыгнувшее находят в коде. */
  const owner = (node) => {
    const key = Object.keys(node).find((k) => k.startsWith('__reactFiber$'));
    for (let f = node[key]; f; f = f.return) {
      const name = COMPONENT.has(f.tag) && nameOf(f);
      if (name && name !== '?') return name;
    }
    return node.nodeName.toLowerCase();
  };

  const size = (value) =>
    typeof value === 'string'
      ? value.length
      : (JSON.stringify(value)?.length ?? 0);
  const setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    // `remote` — каталог внутри тестового GitHub: у настоящего сайта его на устройстве нет.
    if (!key.endsWith('.remote')) c.written += String(value).length;
    return setItem.call(this, key, value);
  };
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value, ...key) {
    c.written += size(value);
    return put.call(this, value, ...key);
  };

  const observe = (type, on, more) => {
    try {
      new PerformanceObserver((list) => list.getEntries().forEach(on)).observe({
        type,
        buffered: true,
        ...more,
      });
    } catch {
      // Этого вида замеров браузер не знает.
    }
  };
  observe('largest-contentful-paint', (e) => {
    c.lcp = e.startTime;
  });
  observe('layout-shift', (e) => {
    // Полсекунды после нажатия — ответ на него, а не прыжок.
    if (e.hadRecentInput) return;
    c.cls += e.value;
    for (const { node } of e.sources) if (node) c.moved[owner(node)] = true;
  });
  observe(
    'event',
    (e) => {
      if (e.interactionId) c.inp = Math.max(c.inp, e.duration);
    },
    { durationThreshold: 16 },
  );
})();
