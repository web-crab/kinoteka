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
}) {
  const Icon = ICONS[props.status];
  return (
    <Icon
      aria-hidden="true"
      size={props.size ?? 18}
      strokeWidth={2.2}
      color={props.color ?? 'currentColor'}
      className={props.className ?? 'flex-none'}
    />
  );
}
