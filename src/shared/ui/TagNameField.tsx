import { Check } from 'lucide-react';
import type { Ref } from 'react';
import { cx } from '../lib/cx';

/**
 * Поле названия тега, одно на все места: новый тег в колонке и в меню окна фильма,
 * переименование у названия списка. 40 px в высоту, без рамки и кольца фокуса: тёмная
 * плашка, фокус виден по курсору (вид выбран пользователем из десяти, 25.12.2026). Кнопка
 * сохранения 32 px стоит внутри поля справа и горит, когда есть что сохранять; погасшая
 * щелчок не ловит — он достаётся полю под ней, и фокус из поля не уходит. Поле появляется
 * на месте нажатой кнопки и фокус берёт само.
 */
export function TagNameField({
  value,
  onChange,
  save,
  placeholder = 'Название тега',
  ready,
  panel,
  ref,
  className,
}: {
  value: string;
  onChange(value: string): void;
  /** Имя кнопки в поле — что она сделает; `null` — кнопки нет: решают рядом с полем. */
  save: string | null;
  /** Подсказка в пустом поле; в меню — слова кнопки, на месте которой оно встало. */
  placeholder?: string;
  /** Есть что сохранять. */
  ready: boolean;
  /** Стоит на светлой панели (меню), а не на странице или колонке. */
  panel?: boolean;
  ref?: Ref<HTMLInputElement>;
  className?: string;
}) {
  return (
    <div className={cx('relative', className)}>
      <input
        ref={ref}
        autoFocus
        aria-label="Название тега"
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="done"
        maxLength={30}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          'block h-10 w-full rounded-lg pr-11 pl-3 text-base font-medium text-mauve-50 caret-accent placeholder:text-mauve-400 focus:outline-none lg:text-[15px]',
          panel ? 'bg-mauve-950' : 'bg-mauve-800/60',
        )}
      />
      {save !== null && (
        <button
          type="submit"
          aria-label={save}
          disabled={!ready}
          className="absolute top-1 right-1 grid size-8 place-items-center rounded-md bg-accent text-mauve-950 active:scale-[0.97] disabled:pointer-events-none disabled:bg-mauve-800 disabled:text-mauve-500 motion-safe:transition-transform"
        >
          {/* Жирнее остальных значков сайта (2.2): так просил пользователь. */}
          <Check
            size={16}
            strokeWidth={3}
            aria-hidden="true"
            // В меню галочка проступает на месте плюса кнопки.
            className={cx(
              panel &&
                'duration-200 motion-safe:transition motion-safe:starting:scale-50 motion-safe:starting:opacity-0',
            )}
          />
        </button>
      )}
    </div>
  );
}
