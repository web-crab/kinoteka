import { statusInfo } from '../domain/labels';
import type { Status } from '../domain/types';
import { StatusIcon } from './StatusIcon';

/** The status over a poster's corner. */
export function StatusBadge(props: { status: Status }) {
  const s = statusInfo(props.status);
  return (
    <span
      className="absolute top-1.5 left-1.5 z-[1] flex items-center gap-1 rounded-full px-2 py-[3px] text-xs font-bold text-white"
      style={{ background: s.color }}
    >
      <StatusIcon status={s.key} color="#fff" size={12} />
      {s.name}
    </span>
  );
}
