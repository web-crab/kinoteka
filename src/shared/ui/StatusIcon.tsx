import {
  Bookmark,
  CircleCheck,
  CirclePause,
  Flame,
  type LucideIcon,
} from 'lucide-react';
import { useId } from 'react';
import type { Status } from '../domain/types';

const ICONS: Record<Status, LucideIcon> = {
  later: Bookmark,
  liked: Flame,
  watched: CircleCheck,
  dropped: CirclePause,
};

/**
 * The flame is slight beside the other icons: a smaller box of its 24 × 24, around its
 * middle, draws it 15 % larger at the same size; its line is thinned as much.
 */
const ZOOM: Partial<Record<Status, number>> = { liked: 1.15 };
const zoomed = (zoom: number) => {
  const side = 24 / zoom;
  return `${12 - side / 2} ${12.5 - side / 2} ${side} ${side}`;
};

/** The marks of the filled circles, on the icon's 24 × 24. */
const CUTS: Partial<Record<Status, string>> = {
  watched: 'm7.5 12.3 3 3 6-6.2',
  dropped: 'M9.3 8.3v7.4M14.7 8.3v7.4',
};

export function StatusIcon(props: {
  status: Status;
  color?: string;
  className?: string;
  size?: number;
  /**
   * Filled, as the star of a score; the check and the pause are cut out of their circles.
   */
  solid?: boolean;
}) {
  const Icon = ICONS[props.status];
  const size = props.size ?? 18;
  const color = props.color ?? 'currentColor';
  const className = props.className ?? 'flex-none';
  const cut = props.solid ? CUTS[props.status] : undefined;
  if (cut)
    return <CutCircle d={cut} size={size} color={color} className={className} />;
  const zoom = ZOOM[props.status];
  return (
    <Icon
      {...(zoom && { viewBox: zoomed(zoom) })}
      aria-hidden="true"
      size={size}
      strokeWidth={(props.solid ? 1.6 : 2.2) / (zoom ?? 1)}
      fill={props.solid ? 'currentColor' : 'none'}
      color={color}
      className={className}
    />
  );
}

/** A full circle with a mark cut through it: what lies under shows in the mark. */
function CutCircle(props: {
  d: string;
  size: number;
  color: string;
  className: string;
}) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      width={props.size}
      height={props.size}
      viewBox="0 0 24 24"
      color={props.color}
      className={props.className}
    >
      <mask id={id}>
        <rect width="24" height="24" fill="#fff" />
        <path
          d={props.d}
          fill="none"
          stroke="#000"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </mask>
      <circle cx="12" cy="12" r="11" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  );
}
