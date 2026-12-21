import { useState } from 'react';
import { useCatalog } from '../app/context';

/**
 * The ids of the catalog's titles as they were when `answer` came. A list that leaves out
 * own titles keeps one saved from it in its place, its card now with its list, until the
 * next answer: a card does not move from under the finger or the remote's focus. One taken
 * out of the catalog since is own no more: the list shows it again.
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
