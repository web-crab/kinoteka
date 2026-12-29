import { STATUSES, type StatusInfo } from '../../shared/domain/labels';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { SEGMENTS, segmentClass } from '../../shared/ui/buttonClass';
import { StatusIcon } from '../../shared/ui/StatusIcon';

/**
 * Четыре списка одной плашкой, у каждого значок и имя; нажатый — список записи, залит своим
 * цветом, значок сплошной, как уголок её карточки; второе нажатие убирает из него. Кнопки, а
 * не радио: стрелки пульта не должны менять список. На телефоне четыре ячейки во всю ширину,
 * значок над именем; на компьютере ряд 440 px, как меню тегов под ним (`TagMenu`), значок
 * рядом с именем.
 */
export function StatusRow(props: {
  value: Status | undefined;
  /** Нажали список, свой тоже. */
  onPick(s: StatusInfo): void;
  /**
   * В липкой полосе: одни значки, ряд по их ширине; на компьютере у выбранного списка есть
   * имя.
   */
  compact?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Список"
      className={cx(
        SEGMENTS,
        props.compact
          ? 'inline-flex flex-none'
          : 'grid w-full grid-cols-4 lg:flex lg:w-[440px]',
      )}
    >
      {STATUSES.map((s) => {
        const on = props.value === s.key;
        return (
          <button
            key={s.key}
            type="button"
            aria-pressed={on}
            // Второе нажатие снимает список, поэтому двойной щелчок — одно нажатие, и удержанный
            // Enter (OK пульта) тоже: браузер нажимал бы кнопку, пока его держат.
            onClick={(e) => {
              if (e.detail < 2) props.onPick(s);
            }}
            onKeyDown={(e) => {
              if (e.repeat && e.key === 'Enter') e.preventDefault();
            }}
            style={on ? { background: s.color } : undefined}
            title={
              on ? `Убрать из «${s.name}»` : props.compact ? s.name : undefined
            }
            className={segmentClass(
              on,
              cx(
                on && 'on-fill text-mauve-950',
                props.compact
                  ? cx(
                      'group justify-center gap-1.5',
                      on ? 'max-lg:w-[34px] max-lg:px-0' : 'w-[34px] px-0',
                    )
                  : 'group h-[54px] flex-col justify-center gap-0.5 px-0 text-xs lg:h-10 lg:flex-auto lg:flex-row lg:gap-1.5 lg:text-[15px]',
              ),
            )}
          >
            <StatusIcon
              status={s.key}
              size={18}
              solid={on}
              className={cx(
                'flex-none',
                !on && 'text-mauve-400 group-hover:text-mauve-200',
              )}
            />
            {props.compact ? (
              <span className={on ? 'max-lg:sr-only' : 'sr-only'}>
                {s.name}
              </span>
            ) : (
              s.name
            )}
          </button>
        );
      })}
    </div>
  );
}
