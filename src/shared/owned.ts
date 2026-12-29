import { useState } from 'react';
import { useCatalog } from '../app/context';

/** Значение, взятое, когда пришёл `answer`: до следующего ответа оно не меняется. */
export function useHeldAt<T>(answer: unknown, take: () => T): T {
  const [kept, setKept] = useState(() => ({ answer, value: take() }));
  if (kept.answer === answer) return kept.value;
  const next = { answer, value: take() };
  setKept(next);
  return next.value;
}

/**
 * Номера записей каталога, какими они были, когда пришёл `answer`: до следующего ответа набор
 * не меняется. Список, который прячет свои записи, по нему и строится: добавили с карточки —
 * на ней меняется только статус, а место то же, карточка не уходит из-под пальца и фокуса
 * пульта.
 */
export function useOwnedAt(answer: unknown): ReadonlySet<string> {
  const { catalog } = useCatalog();
  return useHeldAt(answer, () => new Set(catalog.items.map((i) => i.id)));
}
