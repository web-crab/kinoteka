import { STATUSES, type StatusInfo } from '../../shared/domain/labels';
import type { Status } from '../../shared/domain/types';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { Block } from '../../shared/ui/Block';

/** Five equal buttons in one row; the pressed one is the title's status. */
export function StatusPicker(props: {
  value: Status | undefined;
  onPick(status: StatusInfo): void;
}) {
  return (
    <Block title="Статус">
      <div className="grid grid-cols-5 gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s.key}
            type="button"
            aria-pressed={props.value === s.key}
            onClick={() => props.onPick(s)}
            style={{ color: s.color }}
            className="flex min-h-[62px] flex-col active:scale-[0.97] motion-safe:transition-transform items-center justify-center gap-[5px] rounded-xl border border-mauve-800 px-0.5 py-1.5 text-center text-[13px] leading-[1.1] font-semibold aria-pressed:border-mauve-300 aria-pressed:bg-mauve-800 max-[380px]:text-xs"
          >
            <StatusIcon status={s.key} color={s.color} size={20} />
            <span className="text-mauve-100">{s.name}</span>
          </button>
        ))}
      </div>
    </Block>
  );
}
