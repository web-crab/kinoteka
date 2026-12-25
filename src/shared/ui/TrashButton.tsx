import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../lib/cx';

/**
 * Корзина: первое нажатие спрашивает, второе убирает; ушедший фокус забывает вопрос. В окне
 * фильма стоит справа в строке тегов, а не в углу, где ищут «закрыть»; в листе тегов — у
 * каждого тега.
 */
export function TrashButton(props: {
  /** Что она делает: «Убрать из кинотеки». */
  label: string;
  /** Вопрос после первого нажатия. */
  question: string;
  onConfirm(): void;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      aria-label={armed ? undefined : props.label}
      title={props.label}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        props.onConfirm();
      }}
      className={cx(
        'flex h-10 min-w-10 flex-none items-center justify-center gap-1.5 rounded-[10px] border bg-mauve-950/85 text-sm font-semibold active:scale-[0.97] motion-safe:transition-transform',
        armed
          ? 'border-accent px-3 text-accent'
          : 'border-mauve-800 text-mauve-400 hover:text-mauve-200',
      )}
    >
      <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
      {armed && props.question}
    </button>
  );
}
