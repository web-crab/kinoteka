import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useServices } from '../../app/context';
import { TitleLink } from '../../app/PageLinks';
import type { ImageSize } from '../../backend/types';
import type { Card } from '../../shared/domain/card';
import { useFrames } from '../../shared/home';
import { cx } from '../../shared/lib/cx';
import { titleSize } from '../../shared/ui/titleSize';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import { ON_POSTER_SHADOW } from './CardCorner';
import { GOOD } from './PosterInfo';

/** Кружок 36 px, а нажимается 44: невидимое поле по 4 px вокруг, до соседней стрелки. */
const ARROW =
  'relative grid size-9 place-items-center rounded-full bg-mauve-950/60 text-mauve-100 hover:bg-mauve-800 active:scale-[0.94] motion-safe:transition-transform before:absolute before:-inset-1';

/** Ссылка записи, которая на виду: соседние слайды выключены. */
export const SHOWN = '.carousel div:not([inert]) > a';

/**
 * Слайд: кадр во всё поле, поверх него слева внизу название, оценка, главный жанр и длина. У
 * записи с новостью над названием плашка, а на месте жанра и длины — строка новости: высота
 * слайда та же.
 */
function Slide(props: {
  card: Card;
  /** Путь кадра; нет, пока TMDB не ответил. */
  frame: string | undefined;
  shown: boolean;
  first: boolean;
}) {
  const { backend } = useServices();
  const { card, frame } = props;
  const { item, rating, news } = card;
  const url = (size: ImageSize) => backend.imageUrl(frame ?? '', size);
  return (
    <div
      inert={!props.shown}
      className="relative h-full w-full flex-none snap-center overflow-hidden"
    >
      {frame && (
        // Не ленивая: кадр следующей записи загружается и раскодируется, пока на виду эта, а не
        // когда он выезжает. Первый — самая большая картинка страницы.
        <TmdbImage
          src={url('w1280')}
          // w1920 — широкому или плотному экрану: w1280, растянутый на карусель компьютера,
          // мылит. Кадр как он есть у TMDB (часто 3840 px, 20 МБ в памяти против 8) — только
          // экрану, где карусель шире 1920 точек: телевизору он ничего не добавляет.
          srcSet={`${url('w780')} 780w, ${url('w1280')} 1280w, ${url('w1920')} 1920w, ${url('original')} 3840w`}
          sizes="(max-width: 1023px) calc(100vw - 32px), calc(100vw - 300px)"
          eager
          fetchPriority={props.first ? 'high' : undefined}
          fallback={null}
          className="absolute inset-0 size-full object-cover object-[center_25%]"
        />
      )}
      {/* Темно только там, где слова: слева внизу. Остальной кадр как есть. */}
      <span className="absolute inset-0 bg-linear-to-t from-mauve-950/90 to-mauve-950/0 to-55%" />
      <span className="absolute inset-0 bg-linear-to-r from-mauve-950/50 to-mauve-950/0 to-45%" />
      <TitleLink
        title={item}
        item={item}
        className="absolute inset-0 flex scroll-mt-5 flex-col justify-end gap-2.5 rounded-2xl p-4 pb-11 text-left no-underline outline-none focus-visible:ring-3 focus-visible:ring-accent focus-visible:ring-inset lg:gap-3 lg:p-8 lg:pb-14"
      >
        {news?.badge && (
          <span
            className={cx(
              'self-start rounded-full bg-accent px-2 py-[3px] text-xs font-semibold text-mauve-950 lg:px-3 lg:py-1 lg:text-sm',
              ON_POSTER_SHADOW,
            )}
          >
            {news.badge}
          </span>
        )}
        <span
          className={cx(
            'line-clamp-2 max-w-[18em] pb-[0.06em]',
            titleSize(item.title),
          )}
        >
          {item.title}
        </span>
        <span className="flex min-w-0 items-center gap-2.5 text-sm text-mauve-100 lg:text-base @min-[1400px]:text-lg">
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
              {rating.toFixed(1)}
            </span>
          )}
          {/* О трейлере плашка уже всё сказала: под ней слова о самой записи. */}
          {news && news.line !== news.badge ? (
            <span className="truncate">{news.line}</span>
          ) : (
            <>
              {card.genreLine && (
                <span className="flex-none">{card.genreLine}</span>
              )}
              {/* Полностью, как на странице: «2 сезона, 18 серий». */}
              <span className="truncate">{card.more}</span>
            </>
          )}
        </span>
      </TitleLink>
    </div>
  );
}

/**
 * Карусель наверху главной: записи по одной — сперва новое из «Ждётся», дальше случайные. У
 * каждой её кадр (`useFrames`; ровное поле, пока TMDB не ответил), на нём название, и всё
 * вместе — ссылка на страницу записи. Слайды — ряд,
 * который листается по одному: пальцем, стрелками и сам, когда заполнится полоска записи на
 * виду. Полоска стоит под указателем и с фокусом пульта внутри (`index.css`), не бежит у
 * тех, кто просил меньше движения. Пульт и Tab попадают на запись, не на стрелки; ← и → на
 * записи листают.
 */
export function Carousel(props: { cards: readonly Card[] }) {
  const count = props.cards.length;
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const now = Math.max(0, Math.min(at, count - 1));
  // Под другой страницей (`Kept`) полоска не стоит, и на «Назад» запись сразу уезжала бы.
  // Уходя, ставим новую: она побежит с начала, когда страницу покажут.
  const [bar, renew] = useState(0);
  useLayoutEffect(() => () => renew((n) => n + 1), []);
  // Ушедший слайд выключен (`inert`), и фокус пульта пропал бы вместе с ним: он переходит на
  // запись, которая теперь на виду.
  useLayoutEffect(() => {
    const el = row.current;
    if (el?.contains(document.activeElement)) {
      el.querySelector<HTMLElement>(SHOWN)?.focus({ preventScroll: true });
    }
  }, [now]);
  // TMDB спрашивают о записи на виду и следующей, а не о всех пяти сразу.
  const frames = useFrames(props.cards.slice(0, now + 2).map((c) => c.item));
  if (!count) return null;
  const go = (to: number) => {
    const el = row.current;
    if (!el) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({
      left: ((to + count) % count) * el.clientWidth,
      behavior: calm ? 'auto' : 'smooth',
    });
  };
  return (
    <section
      aria-label="Наугад"
      className="carousel relative mb-8 h-[260px] overflow-hidden rounded-2xl bg-mauve-900 lg:h-[clamp(344px,26cqi,460px)]"
    >
      <div
        ref={row}
        // Пульт листает с самой записи; ← с первой решает браузер: там левая колонка.
        onKeyDown={(e) => {
          if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
          if (e.key === 'ArrowRight') go(now + 1);
          else if (e.key === 'ArrowLeft' && now > 0) go(now - 1);
          else return;
          e.preventDefault();
        }}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          // Запись на виду меняется, когда ряд доехал, а не на полпути: пока слайды едут,
          // ничего не рисуется заново и никого не спрашивают.
          const el = e.currentTarget;
          if (!el.clientWidth) return;
          const place = el.scrollLeft / el.clientWidth;
          if (Math.abs(place - Math.round(place)) < 0.01) {
            setAt(Math.round(place));
          }
        }}
      >
        {props.cards.map((card, i) => (
          <Slide
            key={card.item.id}
            card={card}
            frame={frames.get(card.item.id)}
            shown={i === now}
            first={i === 0}
          />
        ))}
      </div>
      {/* Волосная линия, как у карточки (`CardFrame`): тёмный кадр не сливается со страницей. */}
      <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-mauve-50/8 ring-inset" />
      {count > 1 && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-5 left-4 flex gap-1.5 lg:bottom-8 lg:left-8"
          >
            {props.cards.map((card, i) => (
              <span
                key={card.item.id}
                className={cx(
                  'h-[3px] w-7 overflow-hidden rounded-full',
                  i < now ? 'bg-mauve-50/70' : 'bg-mauve-50/25',
                )}
              >
                {i === now && (
                  <span
                    key={bar}
                    className="carousel-bar block h-full origin-left bg-mauve-50"
                    onAnimationEnd={() => go(now + 1)}
                  />
                )}
              </span>
            ))}
          </span>
          <div className="absolute right-3 bottom-3 flex gap-2 lg:right-6 lg:bottom-6">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Предыдущий"
              className={ARROW}
              onClick={() => go(now - 1)}
            >
              <ChevronLeft aria-hidden="true" size={20} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Следующий"
              className={ARROW}
              onClick={() => go(now + 1)}
            >
              <ChevronRight aria-hidden="true" size={20} strokeWidth={2.2} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
