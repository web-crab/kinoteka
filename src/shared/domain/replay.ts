import { replaceEqualDeep } from '@tanstack/react-query';
import { held, itemOf } from './catalog';
import type { Catalog, Recipe } from './types';

/**
 * Что правка изменила: записи и поля каталога, которых она коснулась, до неё и после. Рецепт —
 * функция, на диск его не положить; по этой разнице правку повторяет `replay`.
 */
export interface Changes {
  before: Catalog;
  after: Catalog;
}

export const same = (a: unknown, b: unknown): boolean =>
  replaceEqualDeep(a, b) === a;

/** Из `a` — только то, что в `b` другое или чего там нет. */
function unlike({ items, tags, ...rest }: Catalog, b: Catalog): Catalog {
  return {
    ...Object.fromEntries(
      Object.entries(rest).filter(([key, value]) => !same(value, b[key])),
    ),
    items: items.filter((i) => !same(i, itemOf(b, i.id))),
    tags: same(tags, b.tags) ? [] : tags,
  };
}

export const changesOf = (before: Catalog, after: Catalog): Changes => ({
  before: unlike(before, after),
  after: unlike(after, before),
});

const isList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Список `now`, в котором убрано, добавлено и переставлено то же, что между `was` и `is`. */
function redoList(was: string[], is: string[], now: string[]): string[] {
  const gone = new Set(was.filter((x) => !is.includes(x) || !now.includes(x)));
  const moved = !same(
    was.filter((x) => is.includes(x)),
    is.filter((x) => was.includes(x)),
  );
  // Порядок — свой, если переставляли здесь, иначе тот, что там. С другой стороны приходят
  // только новые строки, и каждая встаёт перед той, перед которой стояла.
  const [order, other] = moved ? [is, now] : [now, is];
  const list = order.filter((x) => !gone.has(x));
  let place = list.length;
  for (const x of [...other].reverse()) {
    if (gone.has(x)) continue;
    const at = list.indexOf(x);
    if (at < 0) list.splice(place, 0, x);
    else place = at;
  }
  return list;
}

type Fields = Record<string, unknown>;

/** Повторяет в `now` то, чем `is` отличается от `was`: списки — построчно, остальное — целиком. */
function redo(was: Fields, is: Fields, now: Fields): void {
  const list = (v: unknown) => (isList(v) ? v : []);
  for (const key of new Set([...Object.keys(was), ...Object.keys(is)])) {
    const next = is[key];
    if (same(was[key], next)) continue;
    if (next === undefined) delete now[key];
    else if (isList(next)) {
      now[key] = redoList(list(was[key]), next, list(now[key]));
    } else now[key] = next;
  }
}

/**
 * Рецепт, который повторяет правку, сделанную в `at`, на том, что лежит на GitHub теперь;
 * повторить её дважды — то же, что один раз. Сделанное там тем временем остаётся: теги —
 * и те и другие, а из двух статусов — поздний: время есть только у него.
 */
export function replay({ before, after }: Changes, at: string): Recipe {
  const { items: old, ...was } = before;
  const { items: fresh, ...is } = after;
  const ids = new Set([...old, ...fresh].map((i) => i.id));
  return (c) => {
    redo(was, is, c);
    for (const id of ids) {
      const a = itemOf(before, id);
      const b = itemOf(after, id);
      const now = c.items.find((i) => i.id === id);
      if (!now) {
        // Там записи уже нет: статус её возвращает, как и рецепт, а тег — нет.
        if (b && (!a || a.updated !== b.updated)) c.items.push({ ...b });
        continue;
      }
      // Отметка, которую здесь уже видели, не поздняя: часы устройств могут расходиться.
      const later = now.updated !== a?.updated && (now.updated ?? '') > at;
      // Записи не стало: её убрали из списка и сняли теги. Чужой тег оставит её и здесь.
      const next = b ?? {
        ...a,
        status: undefined,
        follow: undefined,
        tags: [],
      };
      // Новой записи здесь дали только тег, а там она уже есть: остальное у неё своё.
      const was = a ?? (next.status ? {} : { ...next, tags: [] });
      const { status, kind, updated } = now;
      redo(was, later ? { ...next, status, kind, updated } : next, now);
      if (!held(now)) c.items = c.items.filter((i) => i !== now);
    }
  };
}

/** Рецепт, который возвращает правку назад; сделанное после неё остаётся. */
export const undo = (before: Catalog, after: Catalog, at: string): Recipe =>
  replay(changesOf(after, before), at);
