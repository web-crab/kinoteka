import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';

/** «О чём»: the plot, under the header. Nothing when TMDB has no plot in Russian. */
export function About(props: { text: string }) {
  if (!props.text) return null;
  return (
    <section aria-label="О чём" className="min-w-0 flex-1">
      <h3 className={HEAD}>О чём</h3>
      <p className="m-0 max-w-[68ch] text-sm leading-relaxed text-mauve-100 lg:text-base">
        {props.text}
      </p>
    </section>
  );
}
