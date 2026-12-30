import { useState } from 'react';
import { useCatalog } from '../app/context';
import { useStart } from '../app/pages';

/**
 * Значение, взятое, когда страницу открыли или пришёл `answer`: до следующего раза оно не
 * меняется. «Назад» с фильма — та же страница, с другого места каталога — открытая снова
 * (`useStart`).
 */
export function useHeldAt<T>(answer: unknown, take: () => T): T {
  const start = useStart();
  const [kept, setKept] = useState(() => ({ answer, start, value: take() }));
  if (kept.answer === answer && kept.start === start) return kept.value;
  const next = { answer, start, value: take() };
  setKept(next);
  return next.value;
}

/**
 * Номера записей каталога, какими они были (`useHeldAt`). Список, который прячет свои записи, по
 * ним и строится: добавили с карточки — на ней меняется только статус, а место то же, карточка не
 * уходит из-под пальца и фокуса пульта. На новом устройстве страница нарисована раньше, чем каталог
 * пришёл с GitHub: тогда свои — и те, что пришли, но не добавленные отсюда за это время.
 */
export function useOwnedAt(): ReadonlySet<string> {
  const { catalog, firstIds } = useCatalog();
  const opened = useHeldAt(null, () => ({
    ids: catalog.items.map((i) => i.id),
    pulled: !!firstIds,
  }));
  const came = opened.pulled ? [] : (firstIds ?? []);
  return new Set([...opened.ids, ...came]);
}
