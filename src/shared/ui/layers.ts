import { createStore } from '../store/store';

/** Id открытых листов, верхний последним: сообщения показывает он. */
export const sheetStack = createStore<readonly string[]>([]);

let modals = 0;

/**
 * Открыт модальный диалог: страница под ним не прокручивается (`html[data-modal]` в
 * index.css). Возвращает то, что его снимает. Не `html:has(dialog[open])`: такое правило
 * браузер проверял бы на каждом новом ряду карточек, обходя весь документ.
 */
export function holdPage(): () => void {
  const page = document.documentElement;
  modals += 1;
  page.toggleAttribute('data-modal', true);
  return () => {
    modals -= 1;
    page.toggleAttribute('data-modal', modals > 0);
  };
}
