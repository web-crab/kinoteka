import { Link, type LinkProps } from '@tanstack/react-router';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { toFullSight } from '../../shared/lib/toFullSight';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { TAP } from '../../shared/ui/buttonClass';
import { SCROLL_ROW } from '../../shared/ui/grid';
import { TitleCard } from './TitleCard';

/**
 * Пульт, придя на карточку снизу, видит и название её полки, а сверху — подпись с отступом:
 * столько браузер оставляет у края экрана, прокручивая к фокусу.
 */
const ROOM = '[&_a]:scroll-mt-15 [&_a]:scroll-mb-6';

/**
 * Карточка ряда по ширине страницы (`PAGE`, контейнер): на телефоне две с половиной, край
 * следующей говорит, что ряд продолжается; с ширины, где у сетки каталога пять столбцов
 * (`GRID`), пять карточек стоят её строкой, и листать нечего.
 */
const CARD =
  'w-[38%] flex-none @min-[444px]:w-[28%] @min-[608px]:w-[22%] @min-[904px]:w-[calc((100%-80px)/5)] @min-[1144px]:w-[calc((100%-96px)/5)]';

/**
 * `sizes` постера ряда для браузеров, которые не измеряют карточку сами (`auto`): доля ширины
 * страницы, а там, где пять карточек стоят строкой сетки, — ступени `CARD_WIDTH` (grid.ts).
 */
const SIZES =
  'auto, (max-width: 475px) calc(38vw - 12px), (max-width: 639px) calc(28vw - 9px), (max-width: 935px) calc(22vw - 7px), (max-width: 1023px) calc(20vw - 22px), (max-width: 1199px) calc(22vw - 65px), (max-width: 1439px) calc(20vw - 75px), (min-width: 2342px) 390px, calc(20vw - 78px)';

/**
 * Стрелка у названия-ссылки: ростом со строчную букву и стоит с ней на одной линии. Свой
 * рисунок, а не значок lucide: у того пустые поля, из-за них стрелка отъезжает от слова.
 */
function Arrow() {
  return (
    <svg
      aria-hidden="true"
      width={6}
      height={10}
      viewBox="0 0 6 10"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="flex-none overflow-visible opacity-60 transition-opacity duration-200 group-hover:opacity-100"
    >
      <path d="M1 1l4 4-4 4" />
    </svg>
  );
}

/**
 * Ряд карточек, который листается вбок там, где пять не помещаются: больше пяти сюда не дают,
 * на широкой странице листать было бы нечем. Tab ходит по карточкам, ряд едет за фокусом.
 */
export function CardRow(props: {
  cards: readonly Card[];
  /** Виденное приглушено (`TitleCard`). */
  dimSeen?: boolean;
  /** Метка для роутера: под новым запросом ряд начинается сначала (`router.tsx`). */
  scrollId?: string;
}) {
  return (
    <div
      onFocus={toFullSight}
      data-scroll-restoration-id={props.scrollId}
      className={cx(
        SCROLL_ROW,
        'lg:-mx-6 lg:scroll-px-6 lg:px-6 @min-[608px]:gap-4 @min-[904px]:gap-5 @min-[1144px]:gap-6',
      )}
    >
      {props.cards.map((card) => (
        <div key={card.item.id} className={CARD}>
          <TitleCard card={card} sizes={SIZES} dimSeen={props.dimSeen} />
        </div>
      ))}
    </div>
  );
}

/**
 * Полка — на главной и «Похожие» фильма: название, ссылкой со стрелкой, если есть весь
 * список; под ним ряд из пяти карточек (`CardRow`).
 */
export function ShelfRow(props: {
  name: string;
  cards: readonly Card[];
  to?: LinkProps;
  /** Виденное приглушено (`TitleCard`). */
  dimSeen?: boolean;
  className?: string;
}) {
  const { name, to } = props;
  return (
    <section aria-label={name} className={cx(ROOM, props.className)}>
      <h2 className={cx('mb-3', HEAD_TEXT)}>
        {to ? (
          <Link
            {...to}
            className={cx(
              TAP,
              'group -mx-2 -my-1 inline-flex max-w-[calc(100%+16px)] items-baseline gap-[9px] rounded-lg px-2 py-1 align-top active:scale-[0.97] motion-safe:transition-transform',
            )}
          >
            <span className="truncate">{name}</span>
            <Arrow />
          </Link>
        ) : (
          <span className="block truncate">{name}</span>
        )}
      </h2>
      <CardRow cards={props.cards} dimSeen={props.dimSeen} />
    </section>
  );
}
