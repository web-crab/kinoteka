import { cx } from '../lib/cx';

// Общий вид всего, что нажимают. Правила и числа — `DESIGN.md`.

/** Текст всего, что нажимают: светлые буквы на тёмном. */
export const ACTION = 'text-[15px] font-medium tv:text-lg';

/**
 * Тёмные буквы на светлом или цветном: на вид они тоньше светлых, поэтому жирнее. Стоит поверх
 * `ACTION`. Слово от этого шире меньше чем на пиксель: выбранный чип соседей не сдвигает.
 */
export const INK = 'font-semibold text-mauve-950';

/** Счётчик рядом со словом. На плашке 800 — на ступень светлее, иначе в ней тонет. */
export const COUNT = 'font-medium text-mauve-500 tabular-nums';

const VARIANTS = {
  primary: cx('bg-accent', INK),
  ghost: 'bg-mauve-800 text-mauve-200 hover:bg-mauve-700',
  /** Две кнопки на кадре (баннер похожего): светлая и тихая. */
  light: cx('bg-mauve-100 hover:bg-mauve-200', INK),
  veil: 'bg-mauve-50/14 text-mauve-50 hover:bg-mauve-50/22',
  /** Ведёт к удалению, а `remove` удаляет: стоит в самом вопросе. */
  danger: 'bg-mauve-800 text-red-400 hover:bg-mauve-700',
  remove: cx('on-fill bg-red-400', INK),
};

export type ButtonVariant = keyof typeof VARIANTS;

/** Вид кнопки: для <button> и для ссылок, которые ведут себя как кнопки. */
export function buttonClass(variant: ButtonVariant, className?: string) {
  return cx(
    ACTION,
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 no-underline active:scale-[0.97] disabled:opacity-50 aria-busy:cursor-progress motion-safe:transition-transform tv:h-14 tv:px-6',
    VARIANTS[variant],
    className,
  );
}

/** Кнопка пониже: вровень с полем названия тега. */
export const LOW = 'h-10! px-4! tv:h-11!';

/**
 * Телефон: видно 40 px, а нажимается 44 — невидимое поле вокруг. Кнопке нужно своё место
 * (`relative`, `absolute` или стекло). Для плашек 36 px — {@link TAP}.
 */
export const TAP_40 = 'max-lg:after:absolute max-lg:after:-inset-0.5';

/** Выход со страницы, где ничего нет: ссылка или кнопка. */
export const WAY_OUT = buttonClass('ghost', cx('relative', TAP_40, LOW));

/** Подложка кнопок на картинке: размытое стекло (`.glass` в index.css). */
export const TOOL = 'glass rounded-full';

/**
 * Круглая кнопка-значок на таком стекле: крестики, «На главную», стрелки карусели. На телефоне
 * видно 40 px, а нажимается 44: невидимое поле держится за стекло, место ему задавать не нужно.
 */
export const ICON_BUTTON = cx(
  TOOL,
  TAP_40,
  'flex size-10 flex-none items-center justify-center active:scale-[0.94] motion-safe:transition-transform tv:size-12',
);

/**
 * Телефон: плашка 36 px, а нажимается 44 px — невидимое поле сверху и снизу. Просвет между
 * рядами оно закрывает целиком.
 */
export const TAP =
  'relative max-lg:after:absolute max-lg:after:inset-x-0 max-lg:after:-inset-y-1';

/** Кнопка в шапке окна: «Трейлер», ссылка наружу. Плашка без рамки. */
export const CHIP = cx(
  TAP,
  ACTION,
  'inline-flex h-9 flex-none items-center gap-1.5 rounded-full bg-mauve-800 px-3.5 text-mauve-200 no-underline hover:bg-mauve-700 active:scale-[0.97] motion-safe:transition-transform tv:h-12 tv:gap-2 tv:px-5',
);

/**
 * Подложка переключателя, несколько кнопок рядом: одна плашка без рамки ({@link segmentClass}).
 * Поле 4 px: внутри скругления 12 ровно ложится 8.
 */
export const SEGMENTS = 'gap-1 rounded-xl bg-mauve-900 p-1';

/**
 * Кнопка переключателя: списки записи, профессии человека. Выбранную подсвечивает тот, кто
 * зовёт; остальные светлеют под указателем, как строки левой колонки, и поддаются нажатию.
 */
export function segmentClass(on: boolean, className?: string) {
  return cx(
    TAP,
    ACTION,
    'inline-flex h-9 items-center rounded-lg px-3 whitespace-nowrap max-sm:px-2.5 active:scale-[0.97] motion-safe:transition-transform tv:h-12',
    !on && 'text-mauve-200 hover:bg-mauve-800 hover:text-mauve-50',
    className,
  );
}

/**
 * Кнопка меню словом: порядок и типы у списков. Пока меню открыто, светится изнутри. Слово стоит
 * по краю страницы, поле кнопки — за ним (`outer` у `Dropdown`).
 */
export const menuClass = (open: boolean) =>
  cx(
    ACTION,
    'relative inline-flex h-9 items-center gap-2 rounded-lg px-3 whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform max-lg:before:absolute max-lg:before:inset-x-0 max-lg:before:-inset-y-1 tv:h-12',
    open
      ? 'bg-mauve-800 text-mauve-50'
      : 'text-mauve-200 hover:bg-mauve-800/60 hover:text-mauve-50',
  );

/** Пункт меню: строка 40 px (под палец 44) со значком или галочкой; цвет текста — у самого пункта. */
export const MENU_ITEM = cx(
  ACTION,
  'flex h-10 flex-none items-center gap-3 rounded-lg px-3 whitespace-nowrap max-lg:h-11 hover:bg-mauve-800 active:scale-[0.97] motion-safe:transition-transform tv:h-12 tv:[&>svg]:size-5',
);
