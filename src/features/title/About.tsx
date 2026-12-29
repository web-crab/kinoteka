import type { Status } from '../../shared/domain/types';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { Plot } from './Plot';

/** «О чём»: описание под шапкой. Нет описания на русском — нет и раздела. */
export function About(props: { text: string; status: Status | undefined }) {
  if (!props.text) return null;
  return (
    <section aria-label="О чём" className="min-w-0 flex-1">
      <h3 className={HEAD}>О чём</h3>
      <Plot
        key={props.text}
        text={props.text}
        status={props.status}
        cut="line-clamp-3"
        className="max-w-[65ch] text-base leading-relaxed text-mauve-100"
      />
    </section>
  );
}
