import { useState } from 'react';
import { useCatalog } from '../app/context';

/**
 * The ids of the catalog's titles as they were when `answer` came. A list that leaves out
 * own titles keeps one saved from it in its place, its card now with its list, until the
 * next answer: a card does not move from under the finger or the remote's focus.
 */
export function useOwnedAt(answer: unknown): ReadonlySet<string> {
  const { catalog } = useCatalog();
  const [kept, setKept] = useState<{
    answer: unknown;
    ids: ReadonlySet<string>;
  } | null>(null);
  if (kept && kept.answer === answer) return kept.ids;
  const ids = new Set(catalog.items.map((i) => i.id));
  setKept({ answer, ids });
  return ids;
}
