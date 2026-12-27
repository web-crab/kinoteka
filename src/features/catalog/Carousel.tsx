import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useServices } from '../../app/context';
import { titleTo } from '../../app/overlay';
import { WindowLink } from '../../app/WindowLink';
import type { Card } from '../../shared/domain/card';
import { useFrames } from '../../shared/home';
import { cx } from '../../shared/lib/cx';
import { titleSize } from '../../shared/ui/titleSize';
import { GOOD, NewsBadge } from './PosterInfo';

const ARROW =
  'grid size-9 place-items-center rounded-full bg-mauve-950/60 text-mauve-100 hover:bg-mauve-800 active:scale-[0.94] motion-safe:transition-transform';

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
  return (
    <div
      inert={!props.shown}
      className="relative h-full w-full flex-none snap-center overflow-hidden"
    >
      {frame && (
        <img
          alt=""
          aria-hidden="true"
          // Не ленивая: кадр следующей записи загружается и раскодируется, пока на виду эта,
          // а не когда он выезжает. Первый — самая большая картинка страницы.
          fetchPriority={props.first ? 'high' : 'auto'}
          decoding="async"
          src={backend.imageUrl(frame, 'w1280')}
          // Кадр как он есть у TMDB (от 1920 px) — широкому или плотному экрану: w1280,
          // растянутый на карусель компьютера, мылит.
          srcSet={`${backend.imageUrl(frame, 'w780')} 780w, ${backend.imageUrl(frame, 'w1280')} 1280w, ${backend.imageUrl(frame, 'original')} 1920w`}
          sizes="(max-width: 1023px) 100vw, calc(100vw - 300px)"
          className="absolute inset-0 size-full object-cover object-[center_25%]"
        />
      )}
      {/* Темно только там, где слова: слева внизу. Остальной кадр как есть. */}
      <span className="absolute inset-0 bg-linear-to-t from-mauve-950/90 to-mauve-950/0 to-55%" />
      <span className="absolute inset-0 bg-linear-to-r from-mauve-950/50 to-mauve-950/0 to-45%" />
      <WindowLink
        to={titleTo(item)}
        item={item}
        className="absolute inset-0 flex flex-col justify-end gap-2.5 rounded-2xl p-4 pb-11 text-left no-underline outline-none focus-visible:ring-2 focus-visible:ring-mauve-50 focus-visible:ring-inset lg:gap-3 lg:p-8 lg:pb-14"
      >
        {news?.badge && (
          <NewsBadge
            news={news}
            className="self-start lg:px-3 lg:py-1 lg:text-sm"
          />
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
          {news?.line ? (
            <span className="truncate">{news.line}</span>
          ) : (
            <>
              {card.genreLine && (
                <span className="flex-none">{card.genreLine}</span>
              )}
              {/* Полностью, как в окне: «2 сезона, 18 серий». */}
              <span className="truncate">{card.more}</span>
            </>
          )}
        </span>
      </WindowLink>
    </div>
  );
}

/**
 * Карусель наверху главной: записи по одной — сперва новое из «Ждётся», дальше случайные. У
 * каждой её кадр (`useFrames`; ровное поле, пока TMDB не ответил), на нём название, и всё
 * вместе — ссылка на окно. Слайды — ряд,
 * который листается по одному: пальцем, стрелками и сам, когда заполнится полоска записи на
 * виду. Полоска стоит под указателем и с фокусом внутри, не бежит у тех, кто просил меньше
 * движения, и ждёт, пока страницу закрывает окно. Пульт и Tab попадают на запись, не на
 * стрелки.
 */
export function Carousel(props: { cards: readonly Card[] }) {
  const count = props.cards.length;
  const row = useRef<HTMLDivElement>(null);
  const ids = props.cards.map((c) => c.item.id);
  const key = ids.join(' ');
  const [held, setHeld] = useState(false);
  // Показанный слайд и ряд, в котором он показан.
  const [{ at, of }, setPlace] = useState({ at: 0, of: ids });
  if (of.join(' ') !== key) {
    // Состав сменился: первый слайд остаётся первым (пришло новое — оно и показано),
    // с остальных — следом за той же записью.
    const kept = at ? ids.indexOf(of[at] ?? '') : 0;
    setPlace({ at: kept < 0 ? Math.min(at, count - 1) : kept, of: ids });
  }
  const now = Math.max(0, Math.min(at, count - 1));
  // Ряд с прокруткой по привязке сам держится за прежний слайд, когда перед ним встают новые:
  // ставим его на показанный сразу, без движения.
  const placed = useRef(key);
  useLayoutEffect(() => {
    const el = row.current;
    if (!el || placed.current === key) return;
    placed.current = key;
    el.scrollLeft = now * el.clientWidth;
  }, [key, now]);
  // TMDB спрашивается о показанной записи и следующей, а не о всех пяти сразу.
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
      className="relative mb-8 h-[260px] overflow-hidden rounded-2xl bg-mauve-900 lg:h-[clamp(344px,26cqi,460px)]"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div
        ref={row}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          // Запись на виду меняется, когда ряд доехал, а не на полпути: пока слайды едут,
          // ничего не рисуется заново и никого не спрашивают.
          const el = e.currentTarget;
          if (!el.clientWidth) return;
          const place = el.scrollLeft / el.clientWidth;
          if (Math.abs(place - Math.round(place)) < 0.01) {
            setPlace((p) => ({ ...p, at: Math.round(place) }));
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
                    className={cx(
                      'carousel-bar block h-full origin-left bg-mauve-50',
                      held && '[animation-play-state:paused]',
                    )}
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
