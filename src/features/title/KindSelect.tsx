import { ChevronDown } from 'lucide-react';
import { KIND_NAMES } from '../../shared/domain/labels';
import type { Kind } from '../../shared/domain/types';

const KINDS = Object.keys(KIND_NAMES) as Kind[];

/** «Что это»: a small select under the title. */
export function KindSelect(props: { value: Kind; onChange(kind: Kind): void }) {
  return (
    <span className="relative mt-2 inline-flex">
      <select
        aria-label="Что это"
        value={props.value}
        onChange={(e) => {
          const kind = KINDS.find((k) => k === e.target.value);
          if (kind) props.onChange(kind);
        }}
        className="h-8 cursor-pointer appearance-none rounded-[9px] border border-line bg-bg pr-7 pl-2.5 text-sm font-semibold text-mute"
      >
        {KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {KIND_NAMES[kind]}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        size={14}
        strokeWidth={2.5}
        className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-mute"
      />
    </span>
  );
}
