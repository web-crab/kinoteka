import { ChevronDown, ChevronUp } from 'lucide-react';
import { cx } from '../lib/cx';
import { ACTION, buttonClass, COUNT } from './buttonClass';

/**
 * Кнопка словом справа от названия раздела (`SECTION_HEAD`), на одной линии с ним: 44 px под
 * палец, а строка выше не становится.
 */
const BESIDE = cx(
  ACTION,
  '-mt-1 inline-flex h-11 flex-none items-center gap-1.5 pl-4 active:opacity-70 motion-safe:transition-opacity lg:mt-1',
);

/**
 * «Все N» под первыми рядами сетки или рядом с названием, «Свернуть» — когда показано остальное:
 * актёры, сезоны, найденное поиском в каталоге.
 */
export function FoldButton(props: {
  open: boolean;
  /** Сколько всего. */
  count: number;
  onClick: () => void;
  /** id сетки, которую она раскрывает. */
  controls?: string;
  /** Не под сеткой, а в строке названия раздела. */
  beside?: boolean;
}) {
  const Icon = props.open ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      aria-expanded={props.open}
      aria-controls={props.controls}
      onClick={props.onClick}
      className={props.beside ? BESIDE : buttonClass('ghost', 'mt-4')}
    >
      {props.open ? (
        'Свернуть'
      ) : (
        <span>
          Все{' '}
          <span className={props.beside ? COUNT : 'text-mauve-400'}>
            {props.count}
          </span>
        </span>
      )}
      <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}

/**
 * «Дальше» под длинным текстом или списком, «Свернуть» — когда он раскрыт: рецензия, категории
 * наград; под описанием — «Показать». Во всю ширину текста: пульт берёт то, что ровно под ним, и
 * узкую кнопку слева проскакивал бы.
 */
export function FoldRow(props: {
  open: boolean;
  /** Слово свёрнутого. */
  more?: string;
  /** Слово раскрытого. */
  less?: string;
  /** Тише и без шеврона; плавно светлеет вместе со всем, что в одной `group` с ней. */
  quiet?: boolean;
  /** 14 px, тише и ближе к строкам: стоит под списком такого же размера. */
  small?: boolean;
  onClick: () => void;
  /** id названия того, что она раскрывает. */
  describedBy?: string;
}) {
  const Icon = props.open ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      aria-expanded={props.open}
      aria-describedby={props.describedBy}
      onClick={props.onClick}
      className={cx(
        props.small ? '-mt-2 text-sm font-medium tv:text-lg' : ACTION,
        '-mx-2 flex h-11 w-[calc(100%+16px)] items-center gap-1.5 rounded-lg px-2 tv:h-14 active:opacity-70 motion-safe:transition-opacity',
        props.quiet
          ? // 65 % — на вид `mauve-400`. С фокусом — целиком: иначе бледнела бы и рамка. Нажатое
            // гаснет, а под пальцем, где наведения нет, светлеет. Нажимается и 16 px под словом.
            'relative text-mauve-50 opacity-65 after:absolute after:inset-x-0 after:top-0 after:-bottom-4 group-hover:opacity-100 group-active:opacity-70 hover:opacity-100 focus-visible:opacity-100 active:opacity-70 pointer-coarse:group-active:opacity-100 pointer-coarse:active:opacity-100'
          : cx(
              props.small ? 'text-mauve-400' : 'text-mauve-200',
              'hover:text-mauve-50',
            ),
      )}
    >
      {props.open ? (props.less ?? 'Свернуть') : (props.more ?? 'Дальше')}
      {!props.quiet && <Icon size={18} strokeWidth={2.2} aria-hidden="true" />}
    </button>
  );
}
