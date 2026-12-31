import type { ReactNode } from 'react';
import { useServices } from '../../app/context';
import type { ImageSize } from '../../backend/types';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { ON_PICTURE_SHADOW } from '../../shared/ui/plate';
import { RatingStar } from '../../shared/ui/RatingStar';
import { titleSize } from '../../shared/ui/titleSize';
import { TmdbImage } from '../../shared/ui/TmdbImage';

/**
 * Кадр во всё поле с темнотой от нижнего левого угла: слайд карусели главной и баннер похожего
 * (темнота за словами — у `FrameWords`, обе в index.css). Под указателем и с фокусом внутри
 * поля (на нём `group/frame`) он ближе; на телефоне наведения нет, а тем, кто просил меньше
 * движения, кадр стоит.
 */
export function FramePicture(props: {
  /** Путь кадра на TMDB. */
  path: string;
  /** Самая большая картинка страницы. */
  first: boolean;
  /**
   * Баннер похожего: на телефоне он выше карусели. Кадр 16:9 закрывает и то и другое поле,
   * выходя за края, поэтому шириной он не с экран, а с высоту поля (340 и 260 px), взятую 16:9.
   */
  tall?: boolean;
}) {
  const { backend } = useServices();
  const url = (size: ImageSize) => backend.imageUrl(props.path, size);
  return (
    <>
      <TmdbImage
        src={url('w1280')}
        // w1920 — широкому или плотному экрану: w1280, растянутый на карусель компьютера,
        // мылит. Кадр как он есть у TMDB (часто 3840 px, 20 МБ в памяти против 8) — только
        // экрану, где карусель шире 1920 точек: телевизору он ничего не добавляет.
        srcSet={`${url('w780')} 780w, ${url('w1280')} 1280w, ${url('w1920')} 1920w, ${url('original')} 3840w`}
        sizes={`(max-width: 1023px) max(100vw - 32px, ${props.tall ? 605 : 462}px), calc(100vw - 300px)`}
        eager
        fetchPriority={props.first ? 'high' : undefined}
        fallback={null}
        className="absolute inset-0 size-full object-cover object-[center_15%] motion-safe:transition-[scale] motion-safe:duration-300 motion-safe:group-hover/frame:scale-104 motion-safe:group-has-focus-visible/frame:scale-104"
      />
      <span className="frame-dark absolute -inset-px" />
    </>
  );
}

/**
 * Слова на таком кадре: коралловая метка, название, строка из оценки и того, что внутри, у
 * слайда под ней — почему он здесь (`why`). За ними тень шириной в них самих, поэтому обёртка не
 * шире слов. Отсчитана она от названия, а метка лежит поверх: с меткой и без неё название
 * читается одинаково.
 */
export function FrameWords(props: {
  card: Card;
  badge: string | undefined;
  /** Название — заголовок и не обрезается: четвёртая строка нужна единицам. */
  heading?: boolean;
  children: ReactNode;
}) {
  const { item, rating, why } = props.card;
  const Name = props.heading ? 'h3' : 'span';
  return (
    <div className="frame-words isolate flex max-w-full origin-bottom-left flex-col gap-2.5 self-start motion-safe:transition-[scale] lg:gap-3">
      {props.badge && (
        <span
          className={cx(
            ON_PICTURE_SHADOW,
            'self-start rounded-full bg-accent px-2 py-1 text-xs font-semibold text-mauve-950 lg:px-3 lg:text-sm tv:text-lg',
          )}
        >
          {props.badge}
        </span>
      )}
      <div className="frame-shade relative flex flex-col gap-2.5 text-sm lg:gap-3 lg:text-base tv:text-xl">
        <Name
          className={cx(
            'max-w-[18em] pb-[0.06em] break-words',
            props.heading ? 'line-clamp-4' : 'line-clamp-2',
            titleSize(item.title),
          )}
        >
          {item.title}
        </Name>
        <span className="flex items-center gap-2.5 text-mauve-50">
          {typeof rating === 'number' && (
            <span className="inline-flex flex-none items-center gap-1 font-semibold tabular-nums">
              <RatingStar rating={rating} size="1em" />
              <span className="sr-only">оценка </span>
              {rating.toFixed(1)}
            </span>
          )}
          {props.children}
        </span>
        {why && <span>{why}</span>}
      </div>
    </div>
  );
}
