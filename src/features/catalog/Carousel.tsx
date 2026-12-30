import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { TitleLink } from '../../app/PageLinks';
import type { Card } from '../../shared/domain/card';
import { useFrames } from '../../shared/home';
import { cx } from '../../shared/lib/cx';
import { FramePicture, FrameWords } from './OnFrame';

/**
 * Кружок 36 px из общего стекла, а нажимается 44: невидимое поле по 4 px вокруг, до соседней
 * стрелки. На телевизоре он 48.
 */
const ARROW =
  'glass relative grid size-9 place-items-center rounded-full active:scale-[0.94] motion-safe:transition-transform before:absolute before:-inset-1 @min-[1400px]:size-12 @min-[1400px]:[&>svg]:size-6';

/**
 * Пока пульт на слайде, стрелка светлая: сюда листают ← и →. Тень — чтобы кружок был виден и
 * на белом кадре; под мышкой светлеет, как всё светлое.
 */
const LIT =
  'group-has-focus-visible/carousel:bg-mauve-100 group-has-focus-visible/carousel:text-mauve-950 group-has-focus-visible/carousel:shadow-md group-has-focus-visible/carousel:shadow-black/40 group-has-focus-visible/carousel:backdrop-filter-none group-has-focus-visible/carousel:hover:bg-white';

/** Ссылка записи, которая на виду: соседние слайды выключены. */
export const SHOWN = '.carousel div:not([inert]) > a';

/**
 * Слайд: кадр во всё поле, поверх него слева внизу название, строка «оценка, годы, длина,
 * главный жанр» и под ней, почему он здесь. У записи с новостью над названием плашка, а вместо
 * лет, длины и жанра — строка новости.
 */
function Slide(props: {
  card: Card;
  /** Путь кадра; нет, пока TMDB не ответил. */
  frame: string | undefined;
  shown: boolean;
  first: boolean;
}) {
  const { card, frame } = props;
  const { item, news } = card;
  return (
    <div
      inert={!props.shown}
      className="group/frame relative h-full w-full flex-none snap-center overflow-hidden"
    >
      {/* Не ленивый: кадр следующей записи загружается и раскодируется, пока на виду эта, а не
          когда он выезжает. */}
      {frame && <FramePicture path={frame} first={props.first} />}
      <TitleLink
        title={item}
        item={item}
        className="absolute inset-0 flex scroll-mt-5 flex-col justify-end rounded-2xl p-4 pb-11 outline-none focus-visible:ring-3 focus-visible:ring-accent focus-visible:ring-inset lg:p-8 lg:pb-14"
      >
        <FrameWords card={card} badge={news?.badge}>
          {/* О трейлере плашка уже всё сказала: под ней слова о самой записи. */}
          {news && news.line !== news.badge ? (
            <span className="truncate">{news.line}</span>
          ) : (
            <>
              {/* На телефоне коротко, как на карточке: «2011–2019, 73 серии». */}
              {card.line && (
                <span className="flex-none lg:hidden">{card.line}</span>
              )}
              {card.years && (
                <span className="flex-none max-lg:hidden">{card.years}</span>
              )}
              {/* Полностью, как на странице: «2 сезона, 18 серий». */}
              {card.more && (
                <span className="flex-none max-lg:hidden">{card.more}</span>
              )}
              <span className="truncate">{card.genreLine}</span>
            </>
          )}
        </FrameWords>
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
 * записи листают. На компьютере высота — доля высоты экрана: место под каруселью нужно полкам.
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
      aria-label="Что посмотреть"
      className="carousel group/carousel relative mb-8 h-[260px] overflow-hidden rounded-2xl bg-mauve-900 lg:mb-6 lg:h-[clamp(288px,36svh,344px)] @min-[1400px]:h-[clamp(344px,42svh,560px)]"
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
            className="pointer-events-none absolute bottom-5 left-4 flex gap-1.5 lg:bottom-8 lg:left-8 @min-[1400px]:gap-2"
          >
            {props.cards.map((card, i) => (
              <span
                key={card.item.id}
                className={cx(
                  'h-[3px] w-7 overflow-hidden rounded-full @min-[1400px]:h-1 @min-[1400px]:w-10',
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
              // С первого слайда ← уводит в левую колонку: здесь стрелка не горит.
              className={cx(ARROW, now > 0 && LIT)}
              onClick={() => go(now - 1)}
            >
              <ChevronLeft aria-hidden="true" size={20} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Следующий"
              className={cx(ARROW, LIT)}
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
