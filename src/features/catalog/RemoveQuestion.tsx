import { useEffect, useRef } from 'react';
import { tagLabel } from '../../shared/domain/filters';
import { cx } from '../../shared/lib/cx';
import { useDismiss } from '../../shared/lib/useDismiss';

const BUTTON =
  'flex h-10 w-full items-center justify-center rounded-xl text-sm font-semibold active:scale-[0.97] motion-safe:transition-transform';

/**
 * Вопрос на постере: запись убирается вместе с тегами, вот с какими. Все теги на узкий постер
 * не помещаются, поэтому их число — в самом вопросе. Кнопки внизу, далеко от уголка: случайное
 * двойное касание ничего не удалит. Не шаг истории: «Оставить», Esc, щелчок мимо и ушедший
 * фокус закрывают вопрос и ничего не меняют. Движение — `question-*` в index.css.
 */
export function RemoveQuestion(props: {
  title: string;
  tags: readonly string[];
  onRemove(): void;
  onKeep(): void;
}) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  useDismiss(rootRef, props.onKeep);

  useEffect(() => {
    keepRef.current?.focus({ preventScroll: true });
  }, []);

  const count = props.tags.length;
  const what = count === 1 ? 'с\u00a0тегом' : `с\u00a0${count}\u00a0тегами`;
  return (
    <span
      ref={rootRef}
      role="group"
      aria-label={`Убрать «${props.title}» вместе ${what}?`}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (to instanceof Node && !e.currentTarget.contains(to)) {
          props.onKeep();
        }
      }}
      className="@container pointer-events-auto absolute inset-0 cursor-default"
    >
      <span className="question-back absolute inset-0 bg-mauve-900/97" />
      <span className="question-words relative flex h-full flex-col gap-2 p-3">
        <span className="flex-none text-[15px] leading-tight font-semibold text-balance">
          Убрать вместе {what}?
        </span>
        <span className="min-h-0 flex-1">
          {/* Сколько поместится, только целые строки по 20 px. */}
          <span className="flex max-h-[round(down,100%,20px)] flex-col overflow-clip text-sm leading-5 text-mauve-300">
            {props.tags.map((tag) => (
              <span key={tag} className="flex-none truncate">
                {tagLabel(tag)}
              </span>
            ))}
          </span>
        </span>
        <span className="flex flex-none flex-col gap-1 @min-[240px]:flex-row @min-[240px]:gap-2">
          <button
            type="button"
            onClick={props.onRemove}
            className={cx(
              BUTTON,
              'bg-accent text-mauve-950 hover:bg-accent/90',
            )}
          >
            Убрать
          </button>
          <button
            ref={keepRef}
            type="button"
            onClick={props.onKeep}
            className={cx(BUTTON, 'text-mauve-100 hover:bg-mauve-800')}
          >
            Оставить
          </button>
        </span>
      </span>
    </span>
  );
}
