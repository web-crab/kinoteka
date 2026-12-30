/** Поле ряда с краю, px: ближе к краю показанное не стоит. Справа — своё поле ряда: там бывает кнопка. */
const EDGE = 16;

/** Ряд, который листается вбок (`overflow-x-auto`), вокруг элемента. */
const rowOf = (el: Element) => el.closest('.overflow-x-auto');

/** Насколько элемент за краем своего ряда, px: слева меньше нуля, справа больше, на виду — 0. */
function beyond(el: Element, row: Element, cover: number): number {
  const at = el.getBoundingClientRect();
  const box = row.getBoundingClientRect();
  const left = at.left - box.left - EDGE;
  const pad = parseFloat(getComputedStyle(row).paddingRight) || EDGE;
  const right = at.right - box.right + Math.max(pad, cover);
  return left < 0 ? left : Math.max(right, 0);
}

/**
 * Прокручивает ряд к первому из элементов, если ни одного из них не видно. `cover` — сколько
 * места у правого края ряда закрыто. Не `scrollIntoView`: он сдвинул бы и страницу, которую
 * «Назад» вернул на место.
 */
export function showInRow(els: readonly Element[], cover = 0) {
  const row = els[0] && rowOf(els[0]);
  if (!row) return;
  const off = els.map((el) => beyond(el, row, cover));
  if (!off.includes(0)) row.scrollLeft += off[0]!;
}
