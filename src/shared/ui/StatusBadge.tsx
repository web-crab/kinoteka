import { statusInfo } from '../domain/labels';
import type { Status } from '../domain/types';
import { StatusIcon } from './StatusIcon';

/** The status over a poster's upper right corner; on a phone its icon alone. */
export function StatusBadge(props: { status: Status }) {
  const s = statusInfo(props.status);
  return (
    <span
      className="absolute top-1.5 right-1.5 z-[1] flex items-center gap-1 rounded-full px-2 py-[3px] text-xs font-bold text-mauve-950 max-[480px]:p-[5px]"
      style={{ background: s.color }}
    >
      <StatusIcon status={s.key} size={12} />
      <span className="max-[480px]:sr-only">{s.name}</span>
    </span>
  );
}
