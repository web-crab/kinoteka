import { type ReactNode, useState } from 'react';

/** Значок на месте картинки: посередине, четверть ширины, от 14 до 48 px. */
export const NO_PICTURE = 'h-auto w-1/4 min-w-3.5 max-w-12';

/**
 * Картинка TMDB: ленивая, украшение, с CORS, чтобы её мог хранить service worker, и никогда
 * не битая. CDN TMDB отдаёт Access-Control-Allow-Origin только запросу с Origin, а Vary:
 * Origin не пишет, и так на год: картинка, однажды загруженная без CORS (постеры старого
 * сайта в w342 и w185, его люди в w185), с CORS из кэша браузера не берётся. Поэтому
 * незагрузившаяся пробуется ещё раз без CORS, а потом уступает место `fallback`.
 */
export function TmdbImage(props: {
  src: string;
  srcSet: string;
  sizes: string;
  /**
   * После двух неудач ещё взять `src` без `srcSet`: в наборе есть размер, которого нет в
   * документации TMDB, и он может пропасть.
   */
  spare?: boolean;
  className: string;
  fallback: ReactNode;
}) {
  // Неудачи считаются для одного адреса: другая картинка начинает заново.
  const [failed, setFailed] = useState({ src: '', times: 0 });
  const times = failed.src === props.src ? failed.times : 0;
  if (times > (props.spare ? 2 : 1)) return props.fallback;
  const spare = times === 2;
  return (
    <img
      // Каждой попытке новый элемент: свежий запрос, а не тот, что не удался.
      key={times}
      data-spare={spare || undefined}
      src={props.src}
      srcSet={spare ? undefined : props.srcSet}
      sizes={props.sizes}
      alt=""
      loading="lazy"
      decoding="async"
      crossOrigin={times === 1 ? undefined : 'anonymous'}
      onError={() => setFailed({ src: props.src, times: times + 1 })}
      className={props.className}
    />
  );
}
