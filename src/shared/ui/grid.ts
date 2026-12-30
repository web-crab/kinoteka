/**
 * Страница, на которой стоят сетки: каталог и части окна. Не шире пяти самых широких
 * карточек (`--page`, index.css); на более широком экране стоит посередине. Контейнер: сетки
 * считают колонки по его ширине, а не по ширине экрана.
 */
export const PAGE = '@container mx-auto w-full max-w-(--page) px-4 lg:px-6';

/** Страница каталога и такие же, как настройки: верх вровень с логотипом колонки. */
export const PLACE = `${PAGE} pt-4 pb-28 lg:pt-5 lg:pb-20`;

/**
 * Сетка карточек (и кадров, и шапки окна: постер в её первой колонке) по ширине страницы
 * без полей. Ступени — заданные пользователем 640, 1200 и 1280 px экрана без полей и левой
 * колонки, поэтому колонка на 1024 px забирает у сетки столбец, а не сужает карточки;
 * третий столбец появляется, когда карточкам хватает 140 px:
 *   ширина < 444  2 столбца, 10 px между ними
 *   444 – 607     3, 12 px
 *   608 – 903     4, 16 px
 *   904 – 1143    5, 20 px
 *   от 1144       5, 24 px: экран от 1440 px (карточка не шире 390 px, `--page`)
 * Между рядами просторнее, чем между столбцами: подпись держится своего постера, а не
 * следующего под ней.
 */
export const GRID =
  'grid grid-cols-2 gap-x-2.5 gap-y-5 @min-[444px]:grid-cols-3 @min-[444px]:gap-x-3 @min-[608px]:grid-cols-4 @min-[608px]:gap-x-4 @min-[608px]:gap-y-7 @min-[904px]:grid-cols-5 @min-[904px]:gap-x-5 @min-[1144px]:gap-x-6 @min-[1144px]:gap-y-9';

/** Подпись карточки: название или имя. Растёт вместе с карточкой, на телевизоре тоже. */
export const CARD_NAME =
  'truncate text-sm leading-tight font-semibold @min-[1144px]:text-[15px] @min-[1400px]:text-lg';

/** Строка под подписью карточки. */
export const CARD_LINE =
  'text-[13px] leading-tight text-mauve-400 @min-[1400px]:text-base';

/** Столбцы людей и сезонов на широкой странице. */
const WIDER =
  '@min-[664px]:grid-cols-5 @min-[800px]:grid-cols-6 @min-[936px]:grid-cols-7';

/** Общее у сеток людей и сезонов: зазоры как у `GRID`, до 16 px, и столбцы от 664 px. */
const SMALL = `grid gap-x-2.5 gap-y-5 @min-[444px]:gap-x-3 @min-[608px]:gap-x-4 @min-[608px]:gap-y-6 ${WIDER}`;

/**
 * Сетка людей (состав, люди из поиска): карточка не уже 120 px, до семи в ряд, зазоры —
 * как у `GRID`, до 16 px:
 *   ширина < 380 2 столбца, 380 3, 516 4, 664 5, 800 6, 936 7
 */
export const PEOPLE = `${SMALL} grid-cols-2 @min-[380px]:grid-cols-3 @min-[516px]:grid-cols-4`;

/**
 * Ряд карточек, который листается вбок и уходит под края страницы (`CardRow`, `PEOPLE_ROW`).
 * Поле и отступ против него — место для рамки фокуса: ряд с прокруткой её срезает.
 */
export const SCROLL_ROW =
  '-mx-4 -my-1.5 flex scroll-px-4 gap-2.5 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-width:none] @min-[444px]:gap-3 [&::-webkit-scrollbar]:hidden';

/**
 * Люди из поиска одним рядом. Пока страница уже 608 px, ряд листается вбок и край следующей
 * карточки говорит, что он продолжается; шире — первый ряд `PEOPLE` с «Все N». Столбцы названы
 * только там: без них `useColumns` отвечает 0, и показаны все.
 */
export const PEOPLE_ROW = `${SCROLL_ROW} relative *:w-[26%] *:flex-none @min-[444px]:*:w-[20%] @min-[608px]:m-0 @min-[608px]:grid @min-[608px]:grid-cols-4 @min-[608px]:gap-x-4 @min-[608px]:gap-y-6 @min-[608px]:overflow-visible @min-[608px]:p-0 @min-[608px]:*:w-auto ${WIDER}`;

/** Сетка сезонов: мелкие постеры, на телефоне четыре в ряд, дальше — столбцы `PEOPLE`. */
export const SEASONS = `${SMALL} grid-cols-4`;

/**
 * Ширина карточки для выбора картинки в браузерах, которые не измеряют её сами (`auto`):
 * ширина страницы по экрану (без 32 px полей, от 1024 px без левой колонки и 48 px) без
 * зазоров, поделённая на столбцы `GRID`.
 */
const CARD_WIDTH = [
  '(max-width: 475px) calc(50vw - 21px)',
  '(max-width: 639px) calc(33.3vw - 19px)',
  '(max-width: 935px) calc(25vw - 20px)',
  '(max-width: 1023px) calc(20vw - 22px)',
  '(max-width: 1199px) calc(25vw - 86px)',
  '(max-width: 1439px) calc(20vw - 75px)',
  '(min-width: 2342px) 390px',
  'calc(20vw - 78px)',
].join(', ');

/** То же для карточки человека, в столбцах `PEOPLE`. */
const PERSON_WIDTH = [
  '(max-width: 411px) calc(50vw - 21px)',
  '(max-width: 547px) calc(33.3vw - 19px)',
  '(max-width: 695px) calc(25vw - 20px)',
  '(max-width: 831px) calc(20vw - 19px)',
  '(max-width: 967px) calc(16.7vw - 19px)',
  '(max-width: 1023px) calc(14.3vw - 18px)',
  '(max-width: 1095px) calc(20vw - 72px)',
  '(max-width: 1231px) calc(16.7vw - 63px)',
  '(min-width: 2342px) 279px',
  'calc(14.3vw - 56px)',
].join(', ');

/** `sizes` картинки в `GRID`: с `auto` браузер измеряет карточку сам. */
export const GRID_SIZES = `auto, ${CARD_WIDTH}`;

/** `sizes` фото в `PEOPLE`. */
export const PEOPLE_SIZES = `auto, ${PERSON_WIDTH}`;
