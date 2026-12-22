/**
 * The dice: one of the titles at random, each as likely; not the one rolled last (`except`)
 * while there is another. `random` is `Math.random`: a number from 0 up to 1.
 */
/**
 * A title's place in an order of chance: a number from its id and the `seed`, the same for
 * the same two. The order of a list by it does not move as titles come and go.
 */
export function chance(seed: number, id: string): number {
  // FNV-1a over the id, started from the seed.
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < id.length; i += 1) {
    h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  }
  // The last mix: ids that differ in the last digit must not stand side by side.
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

export function roll<T extends { id: string }>(
  items: readonly T[],
  random: () => number = Math.random,
  except?: string,
): T | null {
  const others = items.filter((i) => i.id !== except);
  const pool = others.length ? others : items;
  if (!pool.length) return null;
  return (
    pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))] ?? null
  );
}
