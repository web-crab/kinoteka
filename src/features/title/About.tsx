import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';

/** «О чём»: описание под шапкой. Нет описания на русском — нет и раздела. */
export function About(props: { text: string }) {
  if (!props.text) return null;
  return (
    <section aria-label="О чём" className="min-w-0 flex-1">
      <h3 className={HEAD}>О чём</h3>
      <p className="m-0 max-w-[62ch] text-base leading-relaxed text-mauve-100 lg:text-[17px] @min-[1400px]:text-xl @min-[1400px]:leading-relaxed">
        {props.text}
      </p>
    </section>
  );
}
