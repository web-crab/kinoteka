/**
 * Заголовок раздела: «В ролях», «Похожие», «Награды», полка главной. Один на весь сайт. На
 * телевизоре растёт вместе с подписями карточек (`CARD_NAME`), иначе был бы с ними вровень.
 */
export const HEAD_TEXT =
  'text-lg leading-7 font-semibold text-mauve-50 tv:text-[22px]';
/** Он же с отступами: под ним 12 px, над ним больше — он держится своего раздела. */
export const SECTION_HEAD = `m-0 mb-3 flex items-center gap-2 pt-1 lg:pt-3 ${HEAD_TEXT}`;
/** Тихие слова на месте списка: пусто, ошибка, загрузка. */
export const NOTE = 'm-0 text-base leading-tight text-mauve-400 tv:text-xl';
