import type { Status } from '../../shared/domain/types';
import { SECTION_HEAD as HEAD } from '../../shared/ui/Block';
import { Plot } from './Plot';

/**
 * «О чём»: описание под шапкой. Нет никакого, ни русского, ни английского, — так и сказано: у
 * редкого фильма нет и остального, и пустая страница казалась бы недогруженной.
 */
export function About(props: {
  text: string;
  /** Список, в котором лежит запись: от него зависит, спрятан ли сюжет. */
  status: Status | undefined;
  /** Описание этого сезона, а не всего сериала. */
  season?: number;
  /** Длинное — тремя строками и «Дальше»: сезоны под ним остаются на первом экране. */
  brief?: boolean;
}) {
  const { text, status, season, brief } = props;
  return (
    <section
      aria-label={season ? `О чём ${season} сезон` : 'О чём'}
      className="min-w-0 flex-1 min-[94rem]:flex-initial"
    >
      <h2 className={HEAD}>
        О чём
        {season && <span className="text-mauve-400">{season} сезон</span>}
      </h2>
      <div className="w-[65ch] max-w-full text-base leading-relaxed tv:text-xl">
        {text ? (
          <Plot
            key={text}
            text={text}
            status={status}
            season={season}
            brief={brief}
          />
        ) : (
          <p className="m-0 text-mauve-400">Описания нет</p>
        )}
      </div>
    </section>
  );
}
