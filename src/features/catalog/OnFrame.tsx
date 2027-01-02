import type { ReactNode } from 'react';
import { useServices } from '../../app/context';
import { TitleLink } from '../../app/PageLinks';
import type { ImageSize } from '../../backend/types';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { ON_PICTURE_SHADOW } from '../../shared/ui/plate';
import { RatingStar } from '../../shared/ui/RatingStar';
import { titleSize } from '../../shared/ui/titleSize';
import { TmdbImage } from '../../shared/ui/TmdbImage';

/**
 * Запись на своём кадре: слайд карусели главной и баннер похожего. Поле — размер, скругление,
 * `group/frame relative overflow-hidden` — даёт тот, кто ставит: слайд стоит в ряду, баннер сам
 * по себе. Ссылка на запись — всё поле, слова внутри неё. С кнопками (`actions`) они ложатся
 * поверх ссылки, а не в неё: кнопку внутрь ссылки класть нельзя; пульт и Tab её тогда обходят,
 * туда же ведёт кнопка.
 */
export function OnFrame(props: {
  card: Card;
  /** Путь кадра на TMDB; нет, пока TMDB не ответил. */
  path: string | undefined;
  /** Самая большая картинка страницы. */
  first: boolean;
  badge: string | undefined;
  /** Кнопки под словами; без них внизу место полоскам и стрелкам карусели. */
  actions?: ReactNode;
  /** Строка после оценки. */
  children: ReactNode;
}) {
  const { card, path, actions } = props;
  const { item, rating, why } = card;
  return (
    <>
      {path && (
        <FramePicture path={path} first={props.first} tall={!!actions} />
      )}
      <TitleLink
        title={item}
        item={item}
        twin={!!actions}
        className={cx(
          'absolute inset-0 flex scroll-mt-5 flex-col justify-end p-4 outline-none lg:p-8',
          // Поле, кнопка и 16 px до неё.
          actions ? 'pb-19 lg:pb-23 tv:pb-26' : 'pb-11 lg:pb-14',
        )}
      >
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
          {/* За словами тень шириной в них самих, поэтому обёртка не шире слов. Отсчитана она от
              названия, а метка лежит поверх: с меткой и без неё название читается одинаково. */}
          <div className="frame-shade relative flex flex-col gap-2.5 text-sm lg:gap-3 lg:text-base tv:text-xl">
            <span
              className={cx(
                'max-w-[18em] pb-[0.06em] break-words',
                // Сколько строк входит в баннер над кнопками.
                actions
                  ? 'line-clamp-4 lg:line-clamp-3 tv:line-clamp-4'
                  : 'line-clamp-2',
                titleSize(item.title),
              )}
            >
              {item.title}
            </span>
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
            {/* Почему он здесь. */}
            {why && <span>{why}</span>}
          </div>
        </div>
      </TitleLink>
      {actions && (
        <div className="pointer-events-none absolute inset-x-4 bottom-4 flex gap-2.5 lg:inset-x-8 lg:bottom-8">
          {actions}
        </div>
      )}
    </>
  );
}

/**
 * Кадр во всё поле с темнотой от нижнего левого угла; темнота за словами — `frame-shade`, обе
 * в index.css. Под указателем и с фокусом внутри поля (на нём `group/frame`) он ближе; на
 * телефоне наведения нет, а тем, кто просил меньше движения, кадр стоит.
 */
function FramePicture(props: {
  /** Путь кадра на TMDB. */
  path: string;
  first: boolean;
  /**
   * Баннер похожего: на телефоне он выше карусели. Кадр 16:9 закрывает и то и другое поле,
   * выходя за края, поэтому шириной он не с экран, а с высоту поля (320 и 260 px), взятую 16:9.
   */
  tall: boolean;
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
        sizes={`(max-width: 1023px) max(100vw - 32px, ${props.tall ? 569 : 462}px), calc(100vw - 300px)`}
        eager
        fetchPriority={props.first ? 'high' : undefined}
        fallback={null}
        className="absolute inset-0 size-full object-cover object-[center_15%] motion-safe:transition-[scale] motion-safe:duration-300 motion-safe:group-hover/frame:scale-104 motion-safe:group-has-focus-visible/frame:scale-104"
      />
      <span className="frame-dark absolute -inset-px" />
    </>
  );
}
