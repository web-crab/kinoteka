import { Check } from 'lucide-react';
import type { Ref } from 'react';
import { cleanTag, TAG_LENGTH, tagInput } from '../domain/catalog';
import { cx } from '../lib/cx';

/**
 * Поле названия тега, одно на все места: новый тег в колонке и в меню окна фильма,
 * переименование у названия списка. Фон темнее того, на чём стоит (950, 50 %), тонкая серая
 * рамка; в фокусе — коралловое кольцо 2 px внутри поля, как у поиска (решение пользователя
 * 26.12.2026). Галочка сохранения — значок без подложки, как крестик поиска; коралловая,
 * когда есть что сохранять. Погасшая щелчок не ловит — он достаётся полю под ней, и фокус
 * из поля не уходит. Поле появляется на месте нажатой кнопки и фокус берёт само.
 */
export function TagNameField({
  value,
  onChange,
  save,
  placeholder = 'Название тега',
  ready,
  ref,
  className,
}: {
  value: string;
  onChange(value: string): void;
  /** Имя кнопки в поле — что она сделает; `null` — кнопки нет: решают рядом с полем. */
  save: string | null;
  /** Подсказка в пустом поле; у нового тега — слова кнопки, на месте которой оно встало. */
  placeholder?: string;
  /** Есть что сохранять. */
  ready: boolean;
  ref?: Ref<HTMLInputElement>;
  className?: string;
}) {
  const full = value.length >= TAG_LENGTH;
  return (
    <div className={cx('relative', className)}>
      <input
        ref={ref}
        autoFocus
        aria-label="Название тега"
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="done"
        maxLength={TAG_LENGTH}
        value={value}
        onChange={(e) => onChange(tagInput(e.target.value))}
        // Свой слой — в пару кнопке «Новый тег» (`NewTag`).
        className="block h-10 w-full rounded-lg border border-mauve-700 bg-mauve-950/50 pr-11 pl-[11px] text-base font-medium text-mauve-50 caret-accent will-change-transform placeholder:text-mauve-400 lg:text-[15px] tv:h-11 tv:text-lg"
      />
      {save !== null && (
        <button
          type="submit"
          aria-label={save}
          disabled={!ready}
          className="absolute top-1 right-1 grid size-8 place-items-center rounded-sm text-accent active:scale-[0.94] disabled:pointer-events-none disabled:text-mauve-400 disabled:opacity-50 motion-safe:transition-transform tv:size-9"
        >
          {/* Жирнее остальных значков сайта (2.2): так просил пользователь. */}
          <Check size={18} strokeWidth={2.6} aria-hidden="true" />
        </button>
      )}
      {/* Иначе непонятно, почему «..» не сохраняется. Лишний знак поле просто не принимает, а о
          длине говорит: конец вставленного имени пропадал молча. */}
      <p
        role="status"
        className={cx(
          'm-0 mt-1.5 text-[13px] tv:text-base empty:hidden',
          full ? 'text-mauve-400' : 'text-red-400',
        )}
      >
        {full
          ? 'Длиннее уже нельзя'
          : value.trim() && !cleanTag(value) && 'Нужна буква или цифра'}
      </p>
    </div>
  );
}
