import type { CSSProperties } from 'react';
import { STATUSES, type StatusInfo } from '../../shared/domain/labels';
import type { Status } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { SEGMENTS, segmentClass } from '../../shared/ui/buttonClass';
import { StatusIcon } from '../../shared/ui/StatusIcon';

/**
 * The five lists in one frame, each with its icon and name; the pressed one is the title's.
 * Buttons, not radios: a remote's arrows must not change the list. A computer: one row
 * 40 px high, the switch of a person's jobs; a phone: five cells, the icon over the name.
 */
export function StatusRow(props: {
  value: Status | undefined;
  onPick(s: StatusInfo): void;
  /**
   * In the sticky bar: the icons alone, in a row as wide as they are; a computer names the
   * chosen list.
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
          : 'grid w-full grid-cols-5 lg:inline-flex lg:w-auto lg:self-start',
      )}
    >
      {STATUSES.map((s) => {
        const on = props.value === s.key;
        return (
          <button
            key={s.key}
            type="button"
            aria-pressed={on}
            onClick={() => {
              if (!on) props.onPick(s);
            }}
            // The chosen list's own colour, faint: inline, a utility class would weigh more.
            style={
              {
                '--status': s.color,
                background: on
                  ? 'color-mix(in oklab, var(--status) 18%, transparent)'
                  : undefined,
              } as CSSProperties
            }
            title={props.compact ? s.name : undefined}
            className={segmentClass(
              on,
              props.compact
                ? cx(
                    'group justify-center gap-1.5',
                    on ? 'max-lg:w-[34px] max-lg:px-0' : 'w-[34px] px-0',
                  )
                : 'group justify-center gap-1.5 max-lg:h-[54px] max-lg:flex-col max-lg:gap-0.5 max-lg:px-0 max-lg:text-xs',
            )}
          >
            <StatusIcon
              status={s.key}
              size={18}
              className={cx(
                'flex-none',
                on
                  ? 'text-(--status)'
                  : 'text-mauve-400 group-hover:text-mauve-200',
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
