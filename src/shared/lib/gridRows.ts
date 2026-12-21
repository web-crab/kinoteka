/**
 * The number of columns of a grid laid out by the browser, from its computed
 * `grid-template-columns` («236px 236px 236px» is three). Nothing laid out (jsdom, or not a
 * grid): 0.
 */
export function columnsOf(template: string): number {
  if (!template || template === 'none') return 0;
  return template.trim().split(/\s+/).length;
}

/**
 * The rows of a grid to draw: those in sight with their margin, and the rows of the items
 * that must stay drawn wherever the page is (the focused card, the address's target), each
 * once, in order. An item not in the list (-1) or past its end keeps nothing.
 */
export function rowsToDraw(
  inSight: readonly number[],
  kept: readonly number[],
  cols: number,
  rows: number,
): number[] {
  const all = new Set(inSight);
  for (const item of kept) {
    const row = Math.floor(item / cols);
    if (item >= 0 && row < rows) all.add(row);
  }
  return [...all].sort((a, b) => a - b);
}
