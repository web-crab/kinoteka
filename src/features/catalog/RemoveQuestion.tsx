import { useEffect, useRef, type RefObject } from 'react';
import { useCatalog, useServices } from '../../app/context';
import { itemOf } from '../../shared/domain/catalog';
import { tagLabel } from '../../shared/domain/filters';
import type { Item } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useDismiss } from '../../shared/lib/useDismiss';
import { removeLater } from './removeLater';

const BUTTON =
  'flex h-10 w-full items-center justify-center rounded-xl text-sm font-semibold active:scale-[0.97] motion-safe:transition-transform';

/**
 * Вопрос на постере: запись убирается вместе с тегами, вот с какими. Все теги на узкий постер
 * не помещаются, поэтому их число — в самом вопросе. Кнопки внизу, далеко от уголка: случайное
 * двойное касание ничего не удалит. Не шаг истории: «Оставить», Esc, щелчок мимо и ушедший
 * фокус закрывают вопрос и ничего не меняют. Движение — `question-*` в index.css.
 */
export function RemoveQuestion(props: {
  item: Item;
  /** Уголок, который открыл вопрос: ему вернётся фокус. */
  corner: RefObject<HTMLElement | null>;
  onClose(): void;
}) {
  const { item, corner, onClose } = props;
  const services = useServices();
  const rootRef = useRef<HTMLSpanElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  useDismiss(rootRef, onClose);

  useEffect(() => {
    const opener = corner.current;
    keepRef.current?.focus({ preventScroll: true });
    return () => {
      // Фокус пропал вместе с вопросом — назад на уголок; ушедший в другое место не трогаем.
      const active = document.activeElement;
      if (!active || active === document.body) {
        opener?.focus({ preventScroll: true });
      }
    };
  }, [corner]);

  // Теги — из каталога, живые: пока вопрос открыт, их могли поменять на другом устройстве.
  const { catalog } = useCatalog();
  const tags = itemOf(catalog, item.id)?.tags ?? [];
  const count = tags.length;
  const what =
    count > 1
      ? ` вместе с\u00a0${count}\u00a0тегами`
      : count
        ? ' вместе с\u00a0тегом'
        : '';
  return (
    <span
      ref={rootRef}
      role="group"
      aria-label={`Убрать «${item.title}»${what}?`}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (to instanceof Node && !e.currentTarget.contains(to)) {
          onClose();
        }
      }}
      className="@container pointer-events-auto absolute inset-0 cursor-default"
    >
      <span className="question-back absolute inset-0 bg-mauve-900/97" />
      <span className="question-words relative flex h-full flex-col gap-2 p-3">
        <span className="flex-none text-[15px] leading-tight font-semibold text-balance">
          Убрать{what}?
        </span>
        <span className="min-h-0 flex-1 overflow-clip">
          {/* Сколько поместится, только целые строки по 20 px. */}
          <span className="flex max-h-[round(down,100%,20px)] flex-col overflow-clip text-sm leading-5 text-mauve-300">
            {tags.map((tag) => (
              <span key={tag} className="flex-none truncate">
                {tagLabel(tag)}
              </span>
            ))}
          </span>
        </span>
        <span className="flex flex-none flex-col gap-1 @min-[240px]:flex-row @min-[240px]:gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              removeLater(services, item);
            }}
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
            onClick={onClose}
            className={cx(BUTTON, 'text-mauve-100 hover:bg-mauve-800')}
          >
            Оставить
          </button>
        </span>
      </span>
    </span>
  );
}
