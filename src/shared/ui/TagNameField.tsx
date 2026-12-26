import { Check } from 'lucide-react';
import type { Ref } from 'react';
import { cx } from '../lib/cx';

/**
 * Поле названия тега, одно на все места: новый тег в колонке и в меню окна фильма,
 * переименование у названия списка. 40 px в высоту, фон темнее всего вокруг, рамка
 * коралловая: поле встаёт на место пунктирной строки, и без рамки там оставалась пустота
 * (решение пользователя 26.12.2026). Кольца фокуса нет, его роль у рамки. Кнопка
 * сохранения 32 px стоит внутри поля справа и горит, когда есть что сохранять; погасшая
 * щелчок не ловит — он достаётся полю под ней, и фокус из поля не уходит. Поле появляется
 * на месте нажатой кнопки и фокус берёт само.
 */
export function TagNameField({
  value,
  onChange,
  save,
  ready,
  ref,
  className,
}: {
  value: string;
  onChange(value: string): void;
  /** Имя кнопки в поле — что она сделает; `null` — кнопки нет: решают рядом с полем. */
  save: string | null;
  /** Есть что сохранять. */
  ready: boolean;
  ref?: Ref<HTMLInputElement>;
  className?: string;
}) {
  return (
    <div className={cx('relative', className)}>
      <input
        ref={ref}
        autoFocus
        aria-label="Название тега"
        placeholder="Название тега"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={30}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="block h-10 w-full rounded-lg border border-accent bg-mauve-950 pr-11 pl-[11px] text-base font-medium text-mauve-50 caret-accent placeholder:text-mauve-400 focus:outline-none lg:text-[15px]"
      />
      {save !== null && (
        <button
          type="submit"
          aria-label={save}
          disabled={!ready}
          className="absolute top-1 right-1 grid size-8 place-items-center rounded-md bg-accent text-mauve-950 active:scale-[0.97] disabled:pointer-events-none disabled:bg-mauve-800 disabled:text-mauve-500 motion-safe:transition-transform"
        >
          {/* Жирнее остальных значков сайта (2.2): так просил пользователь. */}
          <Check size={16} strokeWidth={3} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
