import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { TitleLink } from '../../app/PageLinks';
import type { Card } from '../../shared/domain/card';
import { useFrames } from '../../shared/home';
import { cx } from '../../shared/lib/cx';
import { ICON_BUTTON } from '../../shared/ui/buttonClass';
import { FramePicture, FrameWords } from './OnFrame';

/** На телефоне нажимается 48 px, а не 44: поля соседних сходятся встык, и слайд не откроется. */
const ARROW = cx(ICON_BUTTON, 'max-lg:after:-inset-1! tv:[&>svg]:size-6');

/** Ссылка записи, которая на виду: соседние слайды выключены. */
const SHOWN = '.carousel div:not([inert]) > a';

/** Не `clientWidth`: тот целый, а ширина бывает дробной, и к пятому слайду набегает два пикселя. */
const slideWidth = (row: HTMLElement, count: number) => row.scrollWidth / count;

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
  /** «2 из 5»: полоски видны только глазами. */
  place: string;
}) {
  const { card, frame } = props;
  const { item, news } = card;
  return (
    <div
      role="group"
      aria-label={props.place}
      inert={!props.shown}
      className="group/frame relative h-full w-full flex-none snap-center overflow-hidden"
    >
      {/* Не ленивый: кадр следующей записи загружается и раскодируется, пока на виду эта, а не
          когда он выезжает. */}
      {frame && <FramePicture path={frame} first={props.first} />}
      <TitleLink
        title={item}
        item={item}
        className="absolute inset-0 flex scroll-mt-5 flex-col justify-end p-4 pb-11 outline-none lg:p-8 lg:pb-14"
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
 * вместе — ссылка на страницу записи. Слайды — ряд, который листается по одному: пальцем,
 * стрелками и сам, когда заполнится полоска записи на виду. Полоска стоит под указателем и с
 * фокусом внутри (`index.css`), не бежит у тех, кто просил меньше движения, и после первого
 * касания. Tab идёт с записи на стрелки; ← и → на записи листают. На компьютере высота — доля
 * высоты экрана: место под каруселью нужно полкам.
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
  // Коснулись — дальше листает человек: у пальца нет наведения, и слайд менялся бы под ним.
  const [touched, touch] = useState(false);
  // Ушедший слайд выключен (`inert`), и фокус пульта пропал бы вместе с ним: он переходит на
  // запись, которая теперь на виду.
  useLayoutEffect(() => {
    const el = row.current;
    if (el?.contains(document.activeElement)) {
      el.querySelector<HTMLElement>(SHOWN)?.focus({ preventScroll: true });
    }
  }, [now]);
  // TMDB спрашивают о записи на виду и следующей, а не о всех пяти сразу.
  const frames = useFrames(
    props.cards.map((c) => c.item),
    now + 2,
  );
  if (!count) return null;
  const go = (step: number) => {
    const el = row.current;
    if (!el) return;
    const to = (now + step + count) % count;
    // Сразу, а не когда ряд доедет: следующее нажатие считает уже отсюда. И рисуется это до
    // первого кадра движения, а не посреди него.
    setAt(to);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({
      left: to * slideWidth(el, count),
      behavior: calm ? 'auto' : 'smooth',
    });
  };
  return (
    <section
      aria-label="Что посмотреть"
      onTouchStart={() => touch(true)}
      className="carousel group/carousel relative mb-8 h-[260px] overflow-hidden rounded-2xl bg-mauve-900 lg:mb-6 lg:h-[clamp(288px,36svh,344px)] tv:h-[clamp(344px,42svh,560px)]"
    >
      <div
        ref={row}
        // С самой записи листают и клавиши; ← с первой оставлена браузеру.
        onKeyDown={(e) => {
          if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
          if (e.key === 'ArrowRight') go(1);
          else if (e.key === 'ArrowLeft' && now > 0) go(-1);
          else return;
          e.preventDefault();
        }}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          // Для пальца: запись меняется, когда ряд доехал, а не на полпути. Точно, до пикселя:
          // после нажатия ряд ещё стоит почти на прежней.
          const el = e.currentTarget;
          const width = slideWidth(el, count);
          if (!width) return;
          const to = Math.round(el.scrollLeft / width);
          if (Math.abs(el.scrollLeft - to * width) < 1) setAt(to);
        }}
      >
        {props.cards.map((card, i) => (
          <Slide
            key={card.item.id}
            card={card}
            frame={frames.get(card.item.id)}
            shown={i === now}
            first={i === 0}
            place={`${i + 1} из ${count}`}
          />
        ))}
      </div>
      {/* Волосная линия, как у карточки (`CardFrame`): тёмный кадр не сливается со страницей. Она же
          рамка фокуса: на самой ссылке её закрывала бы темнота под словами. */}
      <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-mauve-50/8 ring-inset group-has-[a:focus-visible]/carousel:ring-2 group-has-[a:focus-visible]/carousel:ring-accent" />
      {count > 1 && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-5 left-4 flex gap-1.5 lg:bottom-8 lg:left-8 tv:gap-2"
          >
            {props.cards.map((card, i) => (
              <span
                key={card.item.id}
                className={cx(
                  'h-[3px] w-7 overflow-hidden rounded-full tv:h-1 tv:w-10',
                  i < now ? 'bg-mauve-50/70' : 'bg-mauve-50/25',
                )}
              >
                {i === now && (
                  <span
                    key={bar}
                    className={cx(
                      'block h-full bg-mauve-50',
                      !touched && 'carousel-bar origin-left',
                    )}
                    onAnimationEnd={() => go(1)}
                  />
                )}
              </span>
            ))}
          </span>
          <div className="absolute right-3 bottom-3 flex gap-2 lg:right-6 lg:bottom-6">
            <button
              type="button"
              aria-label="Предыдущий"
              className={ARROW}
              onClick={() => go(-1)}
            >
              <ChevronLeft aria-hidden="true" size={20} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              aria-label="Следующий"
              className={ARROW}
              onClick={() => go(1)}
            >
              <ChevronRight aria-hidden="true" size={20} strokeWidth={2.2} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
