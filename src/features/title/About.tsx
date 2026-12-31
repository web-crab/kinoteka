import type { Status } from '../../shared/domain/types';
import { Part } from './Part';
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
  /** Не больше пяти строк и «Показать»; иначе — весь текст без кнопки. */
  brief: boolean;
}) {
  const { text, status, season, brief } = props;
  return (
    <Part
      name="О чём"
      season={season}
      // О сериале и фильме — в одном ряду с наградами, о сезоне — сам по себе.
      className={season ? undefined : 'flex-1 lg:on-tv:flex-initial'}
    >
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
          <p className="text-mauve-400">Описания нет</p>
        )}
      </div>
    </Part>
  );
}
