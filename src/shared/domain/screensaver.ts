import type { Item } from './types';

/**
 * The titles whose frames the screensaver shows: «Напотом» alone (what waits to be watched);
 * when it is empty, «Топчик»; when that is empty too, the top 250.
 */
export function screensaverTitles(
  catalog: readonly Item[],
  top: readonly Item[],
): readonly Item[] {
  const later = catalog.filter((i) => i.status === 'later');
  if (later.length) return later;
  const liked = catalog.filter((i) => i.status === 'liked');
  return liked.length ? liked : top;
}

/** A copy in the order `random` deals (Fisher–Yates). */
export function shuffled<T>(list: readonly T[], random = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
