import { statusInfo } from '../domain/labels';
import type { Status } from '../domain/types';
import { StatusIcon } from './StatusIcon';

/**
 * The status over a poster's lower left corner; on a phone (and on a mini card) its icon
 * alone. For the eye: the card names the status itself.
 */
export function StatusBadge(props: { status: Status; compact?: boolean }) {
  const s = statusInfo(props.status);
  return (
    <span
      aria-hidden="true"
      className={
        props.compact
          ? 'absolute top-1.5 left-1.5 z-[1] flex rounded-full p-1 text-mauve-950'
          : 'absolute bottom-1.5 left-1.5 z-[1] flex items-center gap-1 rounded-full px-2 py-[3px] text-xs font-bold text-mauve-950 max-[480px]:p-[5px]'
      }
      style={{ background: s.color }}
    >
      <StatusIcon status={s.key} size={12} />
      {!props.compact && <span className="max-[480px]:sr-only">{s.name}</span>}
    </span>
  );
}
