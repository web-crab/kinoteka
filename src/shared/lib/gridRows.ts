/**
 * Сколько столбцов у сетки, разложенной браузером, по её вычисленному `grid-template-columns`
 * («236px 236px 236px» — три). Раскладки нет (jsdom или не сетка) — 0.
 */
export function columnsOf(template: string): number {
  if (!template || template === 'none') return 0;
  return template.trim().split(/\s+/).length;
}

/** Где лежат ряды сетки, все одной высоты. */
export interface RowsLayout {
  row: number;
  /** Зазор между рядами. */
  gap: number;
  /** Где сетка начинается на странице. */
  top: number;
}

/**
 * Первый и последний ряд сетки, видные на экране высоты `height` с прокруткой `y`, и ещё
 * `spare` за каждым краем. Сетка вся выше или ниже экрана — её ближайший к нему ряд.
 */
export function rowsInSight(
  { y, height }: { y: number; height: number },
  { row, gap, top }: RowsLayout,
  rows: number,
  spare: number,
): [from: number, to: number] {
  if (!rows) return [0, -1];
  const step = row + gap;
  const inside = (index: number) => Math.min(Math.max(index, 0), rows - 1);
  const first = inside(Math.floor((y - top - row) / step) + 1);
  const last = inside(Math.ceil((y + height - top) / step) - 1);
  return [inside(first - spare), inside(last + spare)];
}

/**
 * Какие ряды рисовать: видные с запасом и ряды записей, которые остаются, где бы ни была
 * страница (карточка в фокусе, цель адреса), каждый один раз, по порядку. Записи, которой в
 * списке нет (-1) или которая за его концом, ряд не нужен.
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
