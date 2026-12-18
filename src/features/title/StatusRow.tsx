import type { CSSProperties } from 'react';
import { STATUSES, type StatusInfo } from '../../shared/domain/labels';
import type { Status } from '../../shared/domain/types';
import { StatusIcon } from '../../shared/ui/StatusIcon';

/**
 * The five lists in one frame, each with its icon and name; the pressed one is the title's.
 * Buttons, not radios: a remote's arrows must not change the list. A computer: one row
 * 32 px high; a phone: five cells, the icon over the name.
 */
export function StatusRow(props: {
  value: Status | undefined;
  onPick(s: StatusInfo): void;
}) {
  return (
    <div
      role="group"
      aria-label="Список"
      className="grid w-full grid-cols-5 gap-0.5 rounded-xl border border-mauve-800 bg-mauve-950 p-0.5 lg:inline-flex lg:w-auto lg:self-start lg:rounded-xl"
    >
      {STATUSES.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={props.value === s.key}
          onClick={() => {
            if (props.value !== s.key) props.onPick(s);
          }}
          // The chosen list's own colour, faint: inline, a utility class would weigh more.
          style={
            {
              '--status': s.color,
              background:
                props.value === s.key
                  ? 'color-mix(in oklab, var(--status) 18%, transparent)'
                  : undefined,
            } as CSSProperties
          }
          className="group flex h-[54px] flex-col items-center justify-center gap-0.5 rounded-[10px] text-xs font-bold whitespace-nowrap text-mauve-300 active:scale-[0.97] motion-safe:transition-transform aria-pressed:text-mauve-50 lg:h-8 lg:flex-row lg:gap-1.5 lg:rounded-lg lg:px-3 lg:text-sm"
        >
          <StatusIcon
            status={s.key}
            size={18}
            className="flex-none text-mauve-400 group-aria-pressed:text-(--status)"
          />
          {s.name}
        </button>
      ))}
    </div>
  );
}
