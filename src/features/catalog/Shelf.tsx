import type { Shelf } from '../../shared/domain/shelves';
import { cx } from '../../shared/lib/cx';
import { HEAD_TEXT } from '../../shared/ui/Block';
import { PlaceLink } from './PlaceLink';
import { TitleCard } from './TitleCard';

/**
 * Карточка ряда по ширине страницы (`PAGE`, контейнер): на телефоне две с половиной, край
 * следующей говорит, что ряд продолжается; с ширины, где у сетки каталога пять столбцов
 * (`GRID`), пять карточек стоят её строкой, и листать нечего.
 */
const CARD =
  'w-[38%] flex-none @min-[444px]:w-[28%] @min-[608px]:w-[22%] @min-[904px]:w-[calc((100%-80px)/5)] @min-[1144px]:w-[calc((100%-96px)/5)]';

/** `sizes` постера ряда для браузеров, которые не измеряют карточку сами (`auto`). */
const SIZES =
  'auto, (max-width: 475px) 38vw, (max-width: 639px) 28vw, (max-width: 935px) 22vw, (max-width: 1023px) calc(20vw - 22px), (max-width: 1199px) calc(22vw - 65px), calc(20vw - 75px)';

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
      className="flex-none overflow-visible text-mauve-400 group-hover:text-mauve-50 motion-safe:transition-transform motion-safe:group-hover:translate-x-[3px]"
    >
      <path d="M1 1l4 4-4 4" />
    </svg>
  );
}

/**
 * Полка главной: название, ссылкой со стрелкой, если в каталоге есть такой же список; под
 * ним ряд из пяти карточек, который листается вбок там, где пять не помещаются. Пульт
 * ходит по карточкам, ряд едет за фокусом.
 */
export function ShelfRow(props: { shelf: Shelf }) {
  const { shelf } = props;
  const name = <span className="truncate">{shelf.name}</span>;
  const head = 'inline-flex max-w-full items-baseline gap-[9px] align-top';
  return (
    <section aria-label={shelf.name}>
      <h3 className={cx('m-0 mb-3', HEAD_TEXT)}>
        {shelf.to ? (
          <PlaceLink
            to={shelf.to}
            className={cx(
              head,
              'group rounded-md no-underline active:scale-[0.97] motion-safe:transition-transform',
            )}
          >
            {name}
            <Arrow />
          </PlaceLink>
        ) : (
          <span className={head}>{name}</span>
        )}
      </h3>
      {/* Поле и отступ против него — место для рамки фокуса карточки, которую срезал бы ряд с
          прокруткой; по бокам ряд уходит под края страницы. */}
      <div className="-mx-4 -my-1.5 flex scroll-px-4 gap-2.5 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-width:none] lg:-mx-6 lg:scroll-px-6 lg:px-6 @min-[444px]:gap-3 @min-[608px]:gap-4 @min-[904px]:gap-5 @min-[1144px]:gap-6 [&::-webkit-scrollbar]:hidden">
        {shelf.cards.map((card) => (
          <div key={card.item.id} className={CARD}>
            <TitleCard card={card} sizes={SIZES} />
          </div>
        ))}
      </div>
    </section>
  );
}
