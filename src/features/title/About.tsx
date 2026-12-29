import type { Status } from '../../shared/domain/types';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { Plot } from './Plot';

/** «О чём»: описание под шапкой. Нет описания на русском — нет и раздела. */
export function About(props: { text: string; status: Status | undefined }) {
  if (!props.text) return null;
  return (
    <section aria-label="О чём" className="min-w-0 flex-1">
      <h3 className={HEAD}>О чём</h3>
      {/* Не line-clamp: многоточие съело бы последнюю плашку, а слово под ней есть. */}
      <Plot
        key={props.text}
        text={props.text}
        status={props.status}
        cut="block max-h-[5lh] overflow-hidden"
        mark="before:bg-mauve-800 group-hover:before:bg-mauve-700 group-active:before:bg-mauve-700"
        className="max-w-[65ch] text-base leading-relaxed text-mauve-100"
      />
    </section>
  );
}
