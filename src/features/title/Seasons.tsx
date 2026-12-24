import { useId, useState } from 'react';
import { useServices } from '../../app/context';
import { plural } from '../../shared/domain/titleMeta';
import type { Kind } from '../../shared/domain/types';
import { cx } from '../../shared/lib/cx';
import { useColumns } from '../../shared/lib/useColumns';
import type { Season } from '../../shared/tmdb/window';
import { SECTION_HEAD } from '../../shared/ui/Block';
import { FoldButton } from '../../shared/ui/FoldButton';
import { PEOPLE_SIZES } from '../../shared/ui/grid';
import { Placeholder } from '../../shared/ui/Placeholder';
import { TmdbImage } from '../../shared/ui/TmdbImage';
import { CardFrame, PICTURE } from '../catalog/CardFrame';

/**
 * Сетка сезонов: мелкие постеры, на телефоне четыре в ряд, дальше — колонки сетки людей
 * (`PEOPLE`) и её зазоры.
 */
const GRID =
  'grid grid-cols-4 gap-2.5 @min-[444px]:gap-3 @min-[608px]:gap-4 @min-[664px]:grid-cols-5 @min-[800px]:grid-cols-6 @min-[936px]:grid-cols-7';

/**
 * Сезоны сериала постерами под шапкой окна: один ряд, остальные по «Все N». Нажатие
 * выбирает сезон (окно показывает его описание и состав), нажатие на выбранный снимает
 * выбор. Пока один выбран, остальные приглушены. Сезону без постера — заглушка по типу
 * сериала.
 */
export function Seasons(props: {
  seasons: readonly Season[];
  kind: Kind;
  chosen: number | null;
  onChoose: (n: number | null) => void;
}) {
  const { seasons, chosen } = props;
  const { backend } = useServices();
  const [columns, grid] = useColumns();
  // Что кнопка сказала последним; null, пока не нажали её или сезон.
  const [all, setAll] = useState<boolean | null>(null);
  const id = useId();
  if (!seasons.length) return null;
  const noPicture = <Placeholder of={props.kind} className={PICTURE} />;
  // Все, пока сетка не измерена. Выбранный сезон за первым рядом (по ссылке) открывает
  // остальные, а выбор их не сворачивает: это делает только кнопка, и от выбора ничего не
  // сдвигается. Свернув выбранный сезон, кнопка снимает выбор.
  const row = columns || seasons.length;
  const hidden =
    chosen !== null && seasons.findIndex((s) => s.n === chosen) >= row;
  const open = all ?? hidden;
  const choose = (n: number | null) => {
    if (open) setAll(true);
    props.onChoose(n);
  };
  const fold = () => {
    if (open && hidden) props.onChoose(null);
    setAll(!open);
  };
  const shown = open ? seasons : seasons.slice(0, row);
  return (
    <section aria-label="Сезоны" className="relative z-[3] mt-7">
      <h3 className={SECTION_HEAD}>Сезоны</h3>
      <div ref={grid} id={id} className={GRID}>
        {shown.map((s) => {
          const on = s.n === chosen;
          const episodes = plural(s.episodes, 'серия', 'серии', 'серий');
          const small = backend.imageUrl(s.poster ?? '', 'w185');
          return (
            <button
              key={s.n}
              type="button"
              aria-pressed={on}
              onClick={() => choose(on ? null : s.n)}
              className="group flex min-w-0 flex-col gap-1.5 text-left outline-none"
            >
              <CardFrame className={cx(on && 'ring-3 ring-accent')}>
                <span
                  aria-hidden="true"
                  className={cx(
                    'relative isolate block aspect-[2/3] w-full overflow-hidden rounded-xl bg-mauve-800 transition-opacity duration-200',
                    chosen !== null &&
                      !on &&
                      'opacity-60 group-hover:opacity-90',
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
              </CardFrame>{' '}
              <span
                className={cx(
                  'truncate text-sm leading-tight font-semibold',
                  chosen !== null && !on && 'text-mauve-300',
                )}
              >
                {s.n} сезон
              </span>{' '}
              <span className="-mt-0.5 truncate text-[13px] leading-tight text-mauve-400">
                {s.year !== null && (
                  <span className="hidden @min-[664px]:inline">{s.year}, </span>
                )}
                {episodes}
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
    </section>
  );
}
