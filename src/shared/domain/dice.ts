/**
 * The dice: one of the titles at random, each as likely; not the one rolled last (`except`)
 * while there is another. `random` is `Math.random`: a number from 0 up to 1.
 */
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
