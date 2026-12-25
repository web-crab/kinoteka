import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../lib/cx';
import { ICON_BUTTON, ICON_BUTTON_IDLE } from './buttonClass';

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
        ICON_BUTTON,
        'gap-1.5 text-sm font-semibold whitespace-nowrap',
        armed ? 'bg-red-400 px-4 text-mauve-950' : ICON_BUTTON_IDLE,
      )}
    >
      <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
      {armed && props.question}
    </button>
  );
}
