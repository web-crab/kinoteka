import { createStore } from '../store/store';

/** Id открытых листов, верхний последним: сообщения показывает он. */
export const sheetStack = createStore<readonly string[]>([]);

let modals = 0;

/**
 * Открыт модальный диалог: страница под ним не прокручивается (`html[data-modal]` в
 * index.css). Возвращает то, что его снимает. Не `html:has(dialog[open])`: такое правило
 * браузер проверял бы на каждом новом ряду карточек, обходя весь документ. Место под полосу
 * прокрутки диалог забирает у окна, а страница его держит отступом: став шире, она сдвинулась
 * бы на глазах, и браузер раскладывал бы её заново. Звать до `showModal`: он раскладывает
 * диалог сразу, и потом пришлось бы ещё раз.
 */
export function holdPage(): () => void {
  const page = document.documentElement;
  if (!modals) {
    const bar = window.innerWidth - page.clientWidth;
    document.body.style.paddingRight = `${bar}px`;
  }
  modals += 1;
  page.toggleAttribute('data-modal', true);
  return () => {
    modals -= 1;
    page.toggleAttribute('data-modal', modals > 0);
    if (!modals) document.body.style.paddingRight = '';
  };
}
