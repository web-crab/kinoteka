import { Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { useServices } from '../../app/context';
import type { ImageSize } from '../../backend/types';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { titleSize } from '../../shared/ui/titleSize';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import { GOOD } from './PosterInfo';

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
  /** Поле баннера на телефоне почти квадратное: кадр 16:9 закрывает его, выходя за края. */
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
        sizes={`(max-width: 1023px) ${props.tall ? 'max(100vw - 32px, 605px)' : 'calc(100vw - 32px)'}, calc(100vw - 300px)`}
        eager
        fetchPriority={props.first ? 'high' : undefined}
        fallback={null}
        className="absolute inset-0 size-full object-cover object-[center_15%] motion-safe:transition-[scale] motion-safe:duration-300 motion-safe:ease-out motion-safe:group-hover/frame:scale-104 motion-safe:group-has-focus-visible/frame:scale-104"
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
        // Тень легче, чем у плашек на постере: от той на светлом кадре вокруг метки было грязно.
        <span className="self-start rounded-full bg-accent px-2 py-[3px] text-xs font-semibold text-mauve-950 shadow-[0_1px_3px_rgb(0_0_0/0.22)] lg:px-3 lg:py-1 lg:text-sm @min-[1400px]:px-3.5 @min-[1400px]:text-base">
          {props.badge}
        </span>
      )}
      <div className="frame-shade relative flex flex-col gap-2.5 lg:gap-3">
        <Name
          className={cx(
            'max-w-[18em] pb-[0.06em] break-words',
            props.heading ? 'line-clamp-4' : 'line-clamp-2',
            titleSize(item.title),
          )}
        >
          {item.title}
        </Name>
        <span className="flex items-center gap-2.5 text-sm text-mauve-100 lg:text-base @min-[1400px]:text-lg">
          {typeof rating === 'number' && (
            <span className="inline-flex flex-none items-center gap-1 font-semibold tabular-nums">
              <Star
                aria-hidden="true"
                size="1em"
                strokeWidth={1}
                className={cx(
                  'fill-current',
                  rating < GOOD ? 'text-mauve-400' : 'text-accent',
                )}
              />
              <span className="sr-only">рейтинг </span>
              {rating.toFixed(1)}
            </span>
          )}
          {props.children}
        </span>
        {why && (
          <span className="text-sm text-mauve-200 lg:text-base @min-[1400px]:text-lg">
            {why}
          </span>
        )}
      </div>
    </div>
  );
}
