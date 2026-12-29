import type { Status } from '../../shared/domain/types';
import { Plot } from './Plot';

/** «О чём»: описание под шапкой. Нет описания на русском — нет и раздела. */
export function About(props: { text: string; status: Status | undefined }) {
  if (!props.text) return null;
  return (
    <section aria-label="О чём" className="min-w-0 flex-1">
      {/* Не line-clamp: многоточие съело бы последнюю плашку, а слово под ней есть. */}
      <Plot
        key={props.text}
        head="О чём"
        text={props.text}
        status={props.status}
        cut="block max-h-[5lh] overflow-hidden"
        className="max-w-[65ch] text-base leading-relaxed text-mauve-100"
      />
    </section>
  );
}
