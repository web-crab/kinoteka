/** A box on the screen, as `getBoundingClientRect` gives it. */
export type Box = { left: number; top: number; right: number; bottom: number };

export type Direction = 'left' | 'right' | 'up' | 'down';

/** Borders that touch or overlap this much still count as beside. */
const SLACK = 2;

/**
 * The box an arrow goes to from `from`, as a TV's remote moves the focus: of the boxes
 * that lie that way, the one with the smallest gap, a box out of line paying double for
 * the distance to it across; then the one most in line. -1 if none lies that way.
 */
export function nearest(
  from: Box,
  boxes: readonly Box[],
  dir: Direction,
): number {
  const across = dir === 'left' || dir === 'right' ? 'y' : 'x';
  const lo = (b: Box) => (across === 'y' ? b.top : b.left);
  const hi = (b: Box) => (across === 'y' ? b.bottom : b.right);
  const mid = (b: Box) => (lo(b) + hi(b)) / 2;
  const gap = (b: Box) => {
    switch (dir) {
      case 'right':
        return b.left - from.right;
      case 'left':
        return from.left - b.right;
      case 'down':
        return b.top - from.bottom;
      case 'up':
        return from.top - b.bottom;
    }
  };
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((b, i) => {
    const g = gap(b);
    if (g < -SLACK) return;
    const out = Math.max(0, lo(b) - hi(from), lo(from) - hi(b));
    const score = Math.max(0, g) + 2 * out + 0.1 * Math.abs(mid(b) - mid(from));
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}
