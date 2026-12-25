import { useEffect, useEffectEvent, useRef } from 'react';
import { tagLabel } from '../../shared/domain/filters';
import { cx } from '../../shared/lib/cx';

const BUTTON =
  'flex h-10 w-full flex-none items-center justify-center rounded-xl text-sm font-semibold active:scale-[0.97] motion-safe:transition-transform';

const TAG =
  'max-w-full truncate rounded-lg bg-mauve-800 px-2 text-[13px] leading-6 text-mauve-100';

/**
 * Вопрос на постере: запись убирается вместе с тегами, вот с какими. Все на
 * узкий постер не помещаются, поэтому их число — в самом вопросе. Кнопки внизу, далеко от
 * уголка: случайное двойное касание ничего не удалит. Не шаг истории: «Оставить», Esc,
 * щелчок мимо и ушедший фокус закрывают вопрос и ничего не меняют.
 */
export function RemoveQuestion(props: {
  title: string;
  tags: readonly string[];
  onRemove(): void;
  onKeep(): void;
}) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const keep = useEffectEvent(() => props.onKeep());

  useEffect(() => {
    keepRef.current?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !rootRef.current?.contains(e.target)) {
        keep();
      }
    };
    // Esc закрывает только вопрос, а не окно под ним.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      keep();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);

  const count = props.tags.length;
  const what = count === 1 ? 'тегом' : `${count}\u00a0тегами`;
  return (
    <span
      ref={rootRef}
      role="group"
      aria-label={`Убрать «${props.title}» вместе с ${what}?`}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (to instanceof Node && !e.currentTarget.contains(to)) props.onKeep();
      }}
      className="pointer-events-auto absolute inset-0 flex cursor-default flex-col gap-2 rounded-xl bg-mauve-950/95 p-3 motion-safe:transition-opacity motion-safe:duration-150 starting:opacity-0"
    >
      <span className="flex-none text-sm leading-tight font-semibold">
        Убрать вместе с {what}?
      </span>
      <span className="min-h-0 flex-1">
        {/* Сколько поместится, только целые строки тегов: 24 px и 4 px зазора. */}
        <span className="flex max-h-[round(down,100%+4px,28px)] flex-wrap gap-1 overflow-clip">
          {props.tags.map((tag) => (
            <span key={tag} className={TAG}>
              {tagLabel(tag)}
            </span>
          ))}
        </span>
      </span>
      <button
        type="button"
        onClick={props.onRemove}
        className={cx(BUTTON, 'bg-accent text-mauve-950')}
      >
        Убрать
      </button>
      <button
        ref={keepRef}
        type="button"
        onClick={props.onKeep}
        className={cx(BUTTON, 'border border-mauve-700 text-mauve-100')}
      >
        Оставить
      </button>
    </span>
  );
}
