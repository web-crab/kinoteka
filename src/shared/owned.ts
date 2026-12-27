import { useState } from 'react';
import { useCatalog } from '../app/context';

/**
 * Номера записей каталога, какими они были, когда пришёл `answer`. Список, который прячет
 * свои записи или ставит их после новых, держит добавленную с карточки на её месте, уже с её
 * списком, до следующего ответа: карточка не уходит из-под пальца и фокуса пульта. Убранная с
 * тех пор из каталога — больше не своя.
 */
export function useOwnedAt(answer: unknown): ReadonlySet<string> {
  const { catalog } = useCatalog();
  const [kept, setKept] = useState<{
    answer: unknown;
    ids: ReadonlySet<string>;
  } | null>(null);
  const now = new Set(catalog.items.map((i) => i.id));
  const same = kept !== null && kept.answer === answer;
  const ids = same ? new Set([...kept.ids].filter((id) => now.has(id))) : now;
  if (same && ids.size === kept.ids.size) return kept.ids;
  setKept({ answer, ids });
  return ids;
}
