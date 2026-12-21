import {
  Bookmark,
  Flame,
  Meh,
  ThumbsDown,
  ThumbsUp,
  type LucideIcon,
} from 'lucide-react';
import type { Status } from '../domain/types';

const ICONS: Record<Status, LucideIcon> = {
  later: Bookmark,
  liked: Flame,
  meh: ThumbsUp,
  disliked: Meh,
  dropped: ThumbsDown,
};

export function StatusIcon(props: {
  status: Status;
  color?: string;
  className?: string;
  size?: number;
  /**
   * Filled, its line thinner, as the star of a score; the face of «Такое» stays a line:
   * filled, its eyes and mouth would be gone.
   */
  solid?: boolean;
}) {
  const Icon = ICONS[props.status];
  const fill = props.solid && props.status !== 'disliked';
  return (
    <Icon
      aria-hidden="true"
      size={props.size ?? 18}
      strokeWidth={fill ? 1.6 : 2.2}
      fill={fill ? 'currentColor' : 'none'}
      color={props.color ?? 'currentColor'}
      className={props.className ?? 'flex-none'}
    />
  );
}
