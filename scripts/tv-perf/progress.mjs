// Что видно с дивана: сколько заходов прошло, какой идёт, сколько осталось.
import { minutesLeft } from './run.mjs';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export const leftText = (run) => {
  const n = minutesLeft(run);
  return n > 0 ? `осталось около ${n} мин` : 'готово';
};

/** Рисует ход замера в `box`; `names` — названия вариантов по ключу. */
export function drawProgress(box, run, names) {
  const of = run.plan.length;
  const over = run.i >= of;
  const visit = run.plan[run.i];
  const count = el('div', 'count');
  count.append(
    el('strong', '', over ? 'Замер закончен' : `Заход ${run.i + 1} из ${of}`),
    el(
      'span',
      '',
      over
        ? `${of} из ${of}`
        : `${visit.round ? `круг ${visit.round} из ${run.rounds}` : 'разминка'}, ${leftText(run)}`,
    ),
  );
  const bar = el('div', 'bar');
  const fill = el('i');
  // Половина захода — первый запуск, половина — шаги.
  fill.style.width = `${(100 * (run.i + (over ? 0 : run.phase / 2))) / of}%`;
  bar.append(fill);

  const table = el('table');
  const head = el('tr');
  head.append(el('th', '', 'Вариант'));
  for (let r = 1; r <= run.rounds; r++) head.append(el('th', '', `круг ${r}`));
  table.append(head);
  for (const key of run.keys) {
    const row = el('tr', visit?.build === key ? 'now' : '');
    row.append(el('td', '', names[key] ?? key));
    for (let r = 1; r <= run.rounds; r++) {
      const at = run.plan
        .map((v, i) => ({ ...v, i }))
        .filter((v) => v.build === key && v.round === r);
      const last = at.at(-1);
      const state =
        last.i === run.i
          ? 'now'
          : last.i < run.i
            ? last.spoiled
              ? 'again'
              : 'done'
            : at.length > 1
              ? 'again'
              : '';
      const cell = el('td');
      cell.append(el('span', `cell ${state}`));
      row.append(cell);
    }
    table.append(row);
  }
  box.replaceChildren(count, bar, table);
}
