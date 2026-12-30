import { ChevronDown, ChevronUp } from 'lucide-react';
import { buttonClass } from './buttonClass';

/** Кнопка под первыми рядами сетки. */
const UNDER = 'mt-4 text-sm';

/**
 * «Все N» под первыми рядами сетки, «Свернуть» — когда показано остальное: актёры, сезоны,
 * найденное поиском в каталоге.
 */
export function FoldButton(props: {
  open: boolean;
  /** Сколько всего. */
  count: number;
  onClick: () => void;
  /** id сетки, которую она раскрывает. */
  controls?: string;
}) {
  const Icon = props.open ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      aria-expanded={props.open}
      aria-controls={props.controls}
      onClick={props.onClick}
      className={buttonClass('ghost', UNDER)}
    >
      {props.open ? (
        'Свернуть'
      ) : (
        <span>
          Все <span className="text-mauve-400">{props.count}</span>
        </span>
      )}
      <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}

/**
 * «Дальше» под длинным текстом или списком, «Свернуть» — когда он раскрыт: рецензия, описание,
 * категории наград. Во всю ширину текста: пульт берёт то, что ровно под ним, и узкую кнопку
 * слева проскакивал бы.
 */
export function FoldRow(props: {
  open: boolean;
  /** Слово свёрнутого. */
  more?: string;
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
      className="-mx-2 flex h-11 w-[calc(100%+16px)] items-center gap-1.5 rounded-lg px-2 font-semibold text-mauve-300 hover:text-mauve-50"
    >
      {props.open ? 'Свернуть' : (props.more ?? 'Дальше')}
      <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
