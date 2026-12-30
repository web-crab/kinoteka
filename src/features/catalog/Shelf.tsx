import { Link, type LinkProps } from '@tanstack/react-router';
import type { Card } from '../../shared/domain/card';
import { cx } from '../../shared/lib/cx';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { TitleCard } from './TitleCard';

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
      className="flex-none overflow-visible text-mauve-50 opacity-60 transition-opacity duration-200 ease-out group-hover:opacity-100"
    >
      <path d="M1 1l4 4-4 4" />
    </svg>
  );
}

/**
 * Ряд карточек, который листается вбок там, где пять не помещаются: больше пяти сюда не дают,
 * на широкой странице листать было бы нечем. Пульт ходит по карточкам, ряд едет за фокусом.
 */
export function CardRow(props: {
  cards: readonly Card[];
  /** Виденное приглушено (`TitleCard`). */
  dimSeen?: boolean;
}) {
  // Поле и отступ против него — место для рамки фокуса карточки, которую срезал бы ряд с
  // прокруткой; по бокам ряд уходит под края страницы.
  return (
    <div className="-mx-4 -my-1.5 flex scroll-px-4 gap-2.5 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-width:none] lg:-mx-6 lg:scroll-px-6 lg:px-6 @min-[444px]:gap-3 @min-[608px]:gap-4 @min-[904px]:gap-5 @min-[1144px]:gap-6 [&::-webkit-scrollbar]:hidden">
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
    <section aria-label={name} className={props.className}>
      <h3 className={cx('m-0 mb-3', HEAD_TEXT)}>
        {to ? (
          <Link
            {...to}
            className="group -mx-2 -my-1 inline-flex max-w-[calc(100%+16px)] items-baseline gap-[9px] rounded-md px-2 py-1 align-top no-underline active:scale-[0.97] motion-safe:transition-transform"
          >
            <span className="truncate">{name}</span>
            <Arrow />
          </Link>
        ) : (
          <span className="block truncate">{name}</span>
        )}
      </h3>
      <CardRow cards={props.cards} dimSeen={props.dimSeen} />
    </section>
  );
}
