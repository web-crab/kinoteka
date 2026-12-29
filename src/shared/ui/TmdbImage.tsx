import { type ReactNode, useEffect, useState } from 'react';
import { appear } from './appear';

/** Значок на месте картинки: посередине, четверть ширины, от 14 до 48 px. */
export const NO_PICTURE = 'h-auto w-1/4 min-w-3.5 max-w-12';

const NONE = { src: '', times: 0 };

/**
 * Картинка TMDB: ленивая (кроме `eager`), украшение, с CORS, чтобы её мог хранить service
 * worker, и никогда не битая. CDN TMDB отдаёт Access-Control-Allow-Origin только запросу с
 * Origin, а Vary: Origin не пишет, и так на год: картинка, однажды загруженная без CORS
 * (постеры старого сайта в w342 и w185, его люди в w185), с CORS из кэша браузера не берётся.
 * Поэтому незагрузившаяся пробуется ещё раз без CORS, потом — одним `src` без набора (w1920 в
 * документации TMDB нет, и он может пропасть), а потом уступает место `fallback` — пока не
 * вернётся пропавшая сеть.
 */
export function TmdbImage(props: {
  src: string;
  srcSet: string;
  sizes: string;
  className: string;
  fallback: ReactNode;
  /**
   * Одна большая картинка, которая всегда на виду: грузится сразу. Ленивой браузер ищет место на
   * готовой странице, поэтому её запрос уходил бы на кадр позже. `auto` в `sizes` есть только у
   * ленивых, здесь работают запасные ступени. Не для карточек сетки: с ним телевизор терял
   * треть кадров прокрутки (28.12.2026).
   */
  eager?: boolean;
  /** Самая большая картинка экрана — раньше остальных. */
  fetchPriority?: 'high';
  /** Не готова к первому кадру — проявляется, а не выскакивает. */
  fade?: boolean;
}) {
  // Неудачи считаются для одного адреса: другая картинка начинает заново.
  const [failed, setFailed] = useState(NONE);
  const times = failed.src === props.src ? failed.times : 0;
  const lost = times > 2;
  useEffect(() => {
    if (!lost) return;
    const again = () => setFailed(NONE);
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, [lost]);
  if (lost) return props.fallback;
  return (
    <img
      // Каждой попытке новый элемент: свежий запрос, а не тот, что не удался.
      key={times}
      ref={props.fade ? appear : undefined}
      src={props.src}
      srcSet={times < 2 ? props.srcSet : undefined}
      sizes={props.sizes}
      alt=""
      loading={props.eager ? 'eager' : 'lazy'}
      fetchPriority={props.fetchPriority}
      decoding="async"
      crossOrigin={times === 0 ? 'anonymous' : undefined}
      onError={() => setFailed({ src: props.src, times: times + 1 })}
      className={props.className}
    />
  );
}
