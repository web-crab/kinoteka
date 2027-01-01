import { useId } from 'react';
import { useServices, useToday } from '../../app/context';
import { useFold } from '../../app/pages';
import { plural } from '../../shared/domain/titleMeta';
import type { Kind } from '../../shared/domain/types';
import type { Dates } from '../../shared/follow/news';
import { cx } from '../../shared/lib/cx';
import { useColumns } from '../../shared/lib/useColumns';
import type { Season } from '../../shared/tmdb/window';
import { FoldButton } from '../../shared/ui/FoldButton';
import {
  CARD_LINE,
  CARD_NAME,
  PEOPLE_SIZES,
  SEASONS,
} from '../../shared/ui/grid';
import { Placeholder } from '../../shared/ui/Placeholder';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import { CardFrame, PICTURE } from '../catalog/CardFrame';
import { Part } from './Part';

/** Больше всего колонок у `SEASONS`: ряд, пока он не измерен. */
const ROW = 7;

/**
 * Сезоны сериала постерами под шапкой окна: один ряд, остальные по «Все N». Нажатие
 * выбирает сезон (окно показывает его описание и состав), нажатие на выбранный снимает
 * выбор. Пока один выбран, остальные темнее и чуть меньше. Сезону без постера — заглушка по типу
 * сериала.
 */
export function Seasons(props: {
  seasons: readonly Season[];
  /** Дни сезонов: год один и у вышедшего, и у того, что впереди. */
  days: Dates['seasons'];
  kind: Kind;
  chosen: number | null;
  onChoose: (n: number | null) => void;
}) {
  const { seasons, chosen, onChoose } = props;
  const { backend } = useServices();
  const [columns, grid] = useColumns();
  // Что кнопка сказала последним; null, пока не нажали её или сезон.
  const [all, setAll] = useFold<boolean | null>('seasons', null);
  const id = useId();
  const noPicture = <Placeholder of={props.kind} className={PICTURE} />;
  // Выбранный сезон за первым рядом (по ссылке) открывает остальные, а выбор их не сворачивает:
  // это делает только кнопка, и от выбора ничего не сдвигается. Свернув выбранный сезон, кнопка
  // снимает выбор.
  const row = columns || ROW;
  const hidden =
    chosen !== null && seasons.findIndex((s) => s.n === chosen) >= row;
  const open = all ?? hidden;
  const choose = (n: number | null) => {
    if (open) setAll(true);
    onChoose(n);
  };
  const fold = () => {
    if (open && hidden) onChoose(null);
    setAll(!open);
  };
  const today = useToday();
  const shown = open ? seasons : seasons.slice(0, row);
  return (
    <Part name="Сезоны">
      <div ref={grid} id={id} className={SEASONS}>
        {shown.map((s) => {
          const on = s.n === chosen;
          const episodes = plural(s.episodes, 'серия', 'серии', 'серий');
          const day = props.days?.find(({ n }) => n === s.n)?.day;
          // Ещё не вышел: сколько в нём серий, TMDB толком не знает, «1» или «0». Одной даты мало: её
          // нет и у давно вышедших («Ван-Пис»), но серий у них десятки.
          const soon =
            day && day > today
              ? `Выйдет в ${s.year}`
              : s.year === null && s.episodes < 2
                ? 'Впереди'
                : s.episodes === 0
                  ? s.year
                  : undefined;
          const small = backend.imageUrl(s.poster ?? '', 'w185');
          return (
            <button
              key={s.n}
              type="button"
              aria-pressed={on}
              onClick={() => choose(on ? null : s.n)}
              // `items-stretch` не лишний: Chrome телевизора (132) сам содержимое кнопки не
              // растягивает, и постер выходил 0×0.
              className="group flex flex-col items-stretch gap-2 text-left outline-none"
            >
              {/* Меньше становятся остальные: выросший выбранный упирался в заголовок. От левого
                  нижнего угла — край постера стоит над подписью. Обёртка своя: у рамки `scale`
                  занят нажатием. */}
              <span
                className={cx(
                  'origin-bottom-left motion-safe:transition-[scale] motion-safe:duration-200',
                  chosen !== null && !on && 'scale-92',
                )}
              >
                <CardFrame className="block">
                  <span
                    aria-hidden="true"
                    className={cx(
                      'relative isolate block aspect-[2/3] w-full overflow-hidden rounded-xl bg-mauve-900 transition-opacity duration-200',
                      chosen !== null &&
                        !on &&
                        'opacity-45 group-hover:opacity-90',
                    )}
                  >
                    {s.poster ? (
                      <TmdbImage
                        src={small}
                        srcSet={`${small} 185w, ${backend.imageUrl(s.poster, 'w342')} 342w`}
                        sizes={PEOPLE_SIZES}
                        fallback={noPicture}
                        className={cx(
                          'absolute inset-0 size-full object-cover',
                          PICTURE,
                        )}
                      />
                    ) : (
                      noPicture
                    )}
                  </span>
                </CardFrame>
              </span>{' '}
              <span
                className={cx(
                  CARD_NAME,
                  chosen !== null && !on && 'text-mauve-400',
                )}
              >
                {s.n} сезон
              </span>{' '}
              <span
                className={cx(
                  '-mt-1',
                  soon === undefined && 'truncate',
                  CARD_LINE,
                )}
              >
                {soon ?? (
                  <>
                    {s.year !== null && (
                      <span className="hidden @min-[664px]:inline">
                        {s.year},{' '}
                      </span>
                    )}
                    {episodes}
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {seasons.length > row && (
        <FoldButton
          open={open}
          count={seasons.length}
          controls={id}
          onClick={fold}
        />
      )}
    </Part>
  );
}
