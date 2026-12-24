import { ChevronDown, ChevronUp, Clapperboard } from 'lucide-react';
import { useId, useState } from 'react';
import { useServices } from '../../app/context';
import { plural } from '../../shared/domain/titleMeta';
import { cx } from '../../shared/lib/cx';
import { useColumns } from '../../shared/lib/useColumns';
import type { Season } from '../../shared/tmdb/window';
import { SECTION_HEAD } from '../../shared/ui/Block';
import { buttonClass } from '../../shared/ui/buttonClass';
import { PEOPLE_SIZES } from '../../shared/ui/grid';
import { NO_PICTURE, TmdbImage } from '../../shared/ui/TmdbImage';
import { CardFrame, PICTURE } from '../catalog/CardFrame';

/**
 * The seasons' grid: small posters, four in a row on a phone, then the columns of the
 * people's grid (`PEOPLE`) and its gaps.
 */
const GRID =
  'grid grid-cols-4 gap-2.5 @min-[444px]:gap-3 @min-[608px]:gap-4 @min-[664px]:grid-cols-5 @min-[800px]:grid-cols-6 @min-[936px]:grid-cols-7';

const noPicture = <Clapperboard strokeWidth={2.2} className={NO_PICTURE} />;

/**
 * The seasons of a series as posters under the window's header: one row, the rest under
 * «Все N». A press chooses a season (the window then shows its plot and cast), a press on
 * the chosen one lets it go. With one chosen the others are dimmed.
 */
export function Seasons(props: {
  seasons: readonly Season[];
  chosen: number | null;
  onChoose: (n: number | null) => void;
}) {
  const { seasons, chosen } = props;
  const { backend } = useServices();
  const [columns, grid] = useColumns();
  // What the button last said; null till it or a season is pressed.
  const [all, setAll] = useState<boolean | null>(null);
  const id = useId();
  if (!seasons.length) return null;
  // All of them till the grid is measured. A chosen season past the first row (a link)
  // opens the rest, and a choice never folds them: only the button does, so choosing
  // moves nothing. Folded over the chosen season, the button lets it go.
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
  const Icon = open ? ChevronUp : ChevronDown;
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
                    'relative isolate grid aspect-[2/3] w-full place-items-center overflow-hidden rounded-xl bg-mauve-800 text-mauve-400 transition-opacity duration-200',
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
                  'truncate text-sm leading-tight font-bold',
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
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={fold}
          className={buttonClass(
            'ghost',
            'mt-4 h-10 px-4 text-sm hover:bg-mauve-900',
          )}
        >
          {open ? (
            'Свернуть'
          ) : (
            <span>
              Все <span className="text-mauve-400">{seasons.length}</span>
            </span>
          )}
          <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
