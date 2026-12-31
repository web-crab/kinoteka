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
  /** Под списком: размером как его строки и ближе к ним. */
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
        props.small ? '-mt-2 font-medium' : ACTION,
        '-mx-2 flex h-11 w-[calc(100%+16px)] items-center gap-1.5 rounded-lg px-2 tv:h-14',
        props.quiet
          ? // Нажатое гаснет, а под пальцем, где наведения нет, светлеет.
            'text-mauve-400 group-hover:text-mauve-50 group-active:text-mauve-400 hover:text-mauve-50 active:text-mauve-400 pointer-coarse:group-active:text-mauve-50 pointer-coarse:active:text-mauve-50 motion-safe:transition-colors'
          : 'text-mauve-400 hover:text-mauve-50 active:opacity-70 motion-safe:transition-opacity',
      )}
    >
      {props.open ? (props.less ?? 'Свернуть') : (props.more ?? 'Дальше')}
      {!props.quiet && (
        // Серый шеврон рядом со словом покрупнее казался тонким.
        <Icon
          size={18}
          strokeWidth={props.small ? 2.2 : 3}
          aria-hidden="true"
        />
      )}
    </button>
  );
}
