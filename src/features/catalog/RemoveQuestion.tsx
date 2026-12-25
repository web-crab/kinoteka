import { useEffect, useEffectEvent, useRef } from 'react';
import { tagLabel } from '../../shared/domain/filters';
import { cx } from '../../shared/lib/cx';

const BUTTON =
  'flex h-10 w-full items-center justify-center rounded-xl text-sm font-semibold active:scale-[0.97] motion-safe:transition-transform';

/** Столько вопрос сворачивается (`FOLD`), потом его можно убрать со страницы. */
const FOLD_MS = 200;

/** Сперва сжимается к уголку, непрозрачный, и тает только в конце: иначе сжатия не видно. */
const FOLD =
  'opacity-0 motion-safe:scale-x-20 motion-safe:scale-y-13 motion-safe:[transition:scale_200ms_ease-in-out,opacity_60ms_linear_140ms]';

/**
 * Вопрос на постере: запись убирается вместе с тегами, вот с какими. Он раскрывается из
 * уголка, который нажали, и сворачивается в него же. Все теги на узкий постер не помещаются,
 * поэтому их число — в самом вопросе; они строками, а не чипами: чипы на сайте нажимаются.
 * Кнопки внизу, далеко от уголка: случайное двойное касание ничего не удалит. Не шаг
 * истории: «Оставить», Esc, щелчок мимо и ушедший фокус закрывают вопрос и ничего не меняют.
 */
export function RemoveQuestion(props: {
  title: string;
  tags: readonly string[];
  /** Закрытый вопрос сворачивается: его уже не нажать и не услышать. */
  open: boolean;
  onRemove(): void;
  onKeep(): void;
  /** Вопрос свернулся. */
  onFolded(): void;
}) {
  const { open } = props;
  const rootRef = useRef<HTMLSpanElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const keep = useEffectEvent(() => props.onKeep());
  const folded = useEffectEvent(() => props.onFolded());

  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => folded(), FOLD_MS);
      return () => clearTimeout(timer);
    }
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
  }, [open]);

  const count = props.tags.length;
  const what = count === 1 ? 'с\u00a0тегом' : `с\u00a0${count}\u00a0тегами`;
  return (
    <span
      ref={rootRef}
      role="group"
      aria-label={`Убрать «${props.title}» вместе ${what}?`}
      aria-hidden={!open}
      inert={!open}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (open && to instanceof Node && !e.currentTarget.contains(to)) {
          props.onKeep();
        }
      }}
      className={cx(
        '@container absolute inset-0 cursor-default',
        open ? 'pointer-events-auto' : 'pointer-events-none',
      )}
    >
      {/* Растёт только фон, от размера уголка; слова не растягиваются, а проступают. */}
      <span
        className={cx(
          'absolute inset-0 origin-top-right rounded-xl bg-mauve-900/97',
          open
            ? 'motion-safe:transition-[scale] motion-safe:duration-150 motion-safe:ease-out motion-safe:starting:scale-x-20 motion-safe:starting:scale-y-13'
            : FOLD,
        )}
      />
      <span
        className={cx(
          'relative flex h-full flex-col gap-2 p-3 motion-safe:transition-opacity motion-safe:starting:opacity-0',
          open
            ? 'motion-safe:delay-75 motion-safe:duration-150'
            : 'opacity-0 motion-safe:duration-75',
        )}
      >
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
