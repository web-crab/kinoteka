/** Поле ряда с краю, px: ближе к краю выбранная вкладка не стоит. */
const EDGE = 16;

/**
 * Прокручивает ряд вкладок, если выбранная за его краем: новая страница и перезагрузка
 * начинают ряд сначала. Не `scrollIntoView`: он сдвинул бы и страницу, которую «Назад» вернул
 * на место. `id` — вкладки; листается родитель её `tablist`.
 */
export function showTab(id: string) {
  const tab = document.getElementById(id);
  const row = tab?.closest('[role=tablist]')?.parentElement;
  if (!tab || !row) return;
  const at = tab.getBoundingClientRect();
  const box = row.getBoundingClientRect();
  const left = at.left - box.left - EDGE;
  const right = at.right - box.right + EDGE;
  if (left < 0) row.scrollLeft += left;
  else if (right > 0) row.scrollLeft += right;
}
