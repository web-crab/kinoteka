import { useState } from 'react';
import { useCatalog } from '../app/context';

/**
 * Номера записей каталога, какими они были, когда пришёл `answer`: до следующего ответа набор
 * не меняется. Список, который прячет свои записи или ставит их после новых, по нему и
 * строится: добавили с карточки или убрали — на ней меняется только статус, а место то же,
 * карточка не уходит из-под пальца и фокуса пульта.
 */
export function useOwnedAt(answer: unknown): ReadonlySet<string> {
  const { catalog } = useCatalog();
  const now = () => new Set(catalog.items.map((i) => i.id));
  const [kept, setKept] = useState(() => ({ answer, ids: now() }));
  if (kept.answer === answer) return kept.ids;
  const next = { answer, ids: now() };
  setKept(next);
  return next.ids;
}
