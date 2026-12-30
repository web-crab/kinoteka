/**
 * Прокручивает ряд вбок, если его элемент за краем: новая страница и перезагрузка начинают ряд
 * сначала. Не `scrollIntoView`: он сдвинул бы и страницу, которую «Назад» вернул на место.
 * Поля, px: ближе к краю ряда элемент не стоит.
 */
export function showInRow(
  row: Element | null | undefined,
  item: Element | null | undefined,
  start: number,
  end = start,
) {
  if (!row || !item) return;
  const at = item.getBoundingClientRect();
  const box = row.getBoundingClientRect();
  const left = at.left - box.left - start;
  const right = at.right - box.right + end;
  if (left < 0) row.scrollLeft += left;
  else if (right > 0) row.scrollLeft += right;
}
