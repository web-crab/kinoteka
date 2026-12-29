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
 * Огонь рядом с другими значками мелковат: окно меньше его 24 × 24, вокруг середины, рисует его
 * на 15 % крупнее в том же размере; линия во столько же раз тоньше.
 */
const ZOOM: Partial<Record<Status, number>> = { liked: 1.15 };
const zoomed = (zoom: number) => {
  const side = 24 / zoom;
  return `${12 - side / 2} ${12.5 - side / 2} ${side} ${side}`;
};

/** Знаки на залитых кругах, в 24 × 24 значка. */
const CUTS: Partial<Record<Status, string>> = {
  watched: 'm7.5 12.3 3 3 6-6.2',
  dropped: 'M9.3 8.3v7.4M14.7 8.3v7.4',
};

export function StatusIcon(props: {
  status: Status;
  color?: string;
  className?: string;
  size?: number;
  /** Залит, как звезда оценки; галочка и пауза вырезаны из своих кругов. */
  solid?: boolean;
  /**
   * Цвет под залитым значком, если он ровный: знак рисуется им поверх круга, на вид то же. Без
   * него знак вырезает маска, а маска на каждой карточке списка — лишние узлы и отрисовка.
   */
  on?: string;
}) {
  const Icon = ICONS[props.status];
  const size = props.size ?? 18;
  const color = props.color ?? 'currentColor';
  const className = props.className ?? 'flex-none';
  const cut = props.solid ? CUTS[props.status] : undefined;
  if (cut)
    return (
      <CutCircle
        d={cut}
        size={size}
        color={color}
        on={props.on}
        className={className}
      />
    );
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

/** Круг со знаком: в знаке видно то, что под кругом. */
function CutCircle(props: {
  d: string;
  size: number;
  color: string;
  on?: string;
  className: string;
}) {
  const id = useId();
  const { on } = props;
  const mark = (
    <path
      d={props.d}
      fill="none"
      stroke={on ?? '#000'}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
  return (
    <svg
      aria-hidden="true"
      width={props.size}
      height={props.size}
      viewBox="0 0 24 24"
      color={props.color}
      className={props.className}
    >
      {!on && (
        <mask id={id}>
          <rect width="24" height="24" fill="#fff" />
          {mark}
        </mask>
      )}
      <circle
        cx="12"
        cy="12"
        r="11"
        fill="currentColor"
        mask={on ? undefined : `url(#${id})`}
      />
      {on && mark}
    </svg>
  );
}
