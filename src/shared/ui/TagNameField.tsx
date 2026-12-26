import { Check } from 'lucide-react';
import type { Ref } from 'react';
import { cx } from '../lib/cx';

/**
 * Поле названия тега, одно на все места: новый тег в колонке и в меню окна фильма,
 * переименование у названия списка и в листе тегов. 40 px в высоту, без рамки и кольца фокуса: тёмная
 * плашка, фокус виден по курсору (вид выбран пользователем из десяти, 25.12.2026). Кнопка
 * сохранения 32 px стоит внутри поля справа и горит, когда есть что сохранять; погасшая
 * щелчок не ловит — он достаётся полю под ней, и фокус из поля не уходит. Поле появляется
 * на месте нажатой кнопки и фокус берёт само; в листе тегов поля стоят сразу все
 * (`standing`): фокус не берут, а выбранное обведено, чтобы пульт его не терял.
 */
export function TagNameField({
  value,
  onChange,
  save,
  ready,
  panel,
  round,
  standing,
  ref,
  className,
}: {
  value: string;
  onChange(value: string): void;
  /** Имя кнопки в поле — что она сделает; `null` — кнопки нет: решают рядом с полем. */
  save: string | null;
  /** Есть что сохранять. */
  ready: boolean;
  /** Стоит на светлой панели (меню, лист), а не на странице или колонке. */
  panel?: boolean;
  /** Встаёт на место круглой кнопки: в меню тегов окна фильма. */
  round?: boolean;
  /** Одно из многих, стоит всегда. */
  standing?: boolean;
  ref?: Ref<HTMLInputElement>;
  className?: string;
}) {
  return (
    <div className={cx('relative', className)}>
      <input
        ref={ref}
        autoFocus={!standing}
        aria-label="Название тега"
        placeholder="Название тега"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={30}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          'block h-10 w-full pr-11 text-base font-medium text-mauve-50 caret-accent placeholder:text-mauve-400 lg:text-[15px]',
          round ? 'rounded-full pl-4' : 'rounded-lg pl-3',
          panel ? 'bg-mauve-950' : 'bg-mauve-800/60',
          !standing && 'focus:outline-none',
        )}
      />
      {save !== null && (
        <button
          type="submit"
          aria-label={save}
          disabled={!ready}
          className={cx(
            'absolute top-1 right-1 grid size-8 place-items-center bg-accent text-mauve-950 active:scale-[0.97] disabled:pointer-events-none disabled:bg-mauve-800 disabled:text-mauve-500 motion-safe:transition-transform',
            round ? 'rounded-full' : 'rounded-md',
          )}
        >
          {/* Жирнее остальных значков сайта (2.2): так просил пользователь. */}
          <Check size={16} strokeWidth={3} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
