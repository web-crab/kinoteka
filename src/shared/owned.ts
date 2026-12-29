import { useState } from 'react';
import { useCatalog } from '../app/context';
import { useStart } from '../app/pages';

/**
 * Номера записей каталога, какими они были, когда страницу открыли или пришёл `answer`: до
 * следующего раза набор не меняется. Список, который прячет свои записи, по нему и строится:
 * добавили с карточки — на ней меняется только статус, а место то же, карточка не уходит
 * из-под пальца и фокуса пульта. «Назад» с фильма — та же страница, с другого места каталога —
 * открытая снова (`useStart`).
 */
export function useOwnedAt(answer: unknown): ReadonlySet<string> {
  const { catalog } = useCatalog();
  const start = useStart();
  const now = () => new Set(catalog.items.map((i) => i.id));
  const [kept, setKept] = useState(() => ({ answer, start, ids: now() }));
  if (kept.answer === answer && kept.start === start) return kept.ids;
  const next = { answer, start, ids: now() };
  setKept(next);
  return next.ids;
}
