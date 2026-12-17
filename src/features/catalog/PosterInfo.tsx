import { Star, Trophy } from 'lucide-react';
import {
  awardText,
  genresText,
  seasonsText,
} from '../../shared/domain/titleMeta';
import type { CardInfo } from './useCardInfo';

const CHIP =
  'flex items-center gap-1 rounded-full bg-mauve-950/80 px-2 py-[3px] text-xs font-bold text-mauve-50 tabular-nums backdrop-blur-sm max-[480px]:px-1.5 max-[480px]:py-0.5 max-[480px]:text-[11px]';

/**
 * What sits on a card's poster: the score at the upper left; the TMDB top place and a
 * won award at the lower left; on hover or remote focus a panel with two genres, a
 * series' seasons and episodes, the place and the award. A screen reader hears the
 * score, the place and the award; the panel only repeats them for the eye.
 */
export function PosterInfo(props: { info: CardInfo }) {
  const { rating, top, award } = props.info;
  const won = award?.won ? award : null;
  return (
    <>
      {rating !== null && (
        <span className={`absolute top-1.5 left-1.5 z-[1] ${CHIP}`}>
          <Star
            aria-hidden="true"
            size="0.9em"
            strokeWidth={2.2}
            className="fill-current text-accent"
          />
          <span className="sr-only">рейтинг</span> {rating.toFixed(1)}
        </span>
      )}{' '}
      {(top || won) && (
        <span
          aria-hidden="true"
          className="absolute bottom-1.5 left-1.5 z-[1] flex gap-1"
        >
          {top && <span className={CHIP}>№ {top}</span>}
          {won && (
            <span className={CHIP}>
              <Trophy size="1em" strokeWidth={2.2} className="text-accent" />
              {won.count}
            </span>
          )}
        </span>
      )}
      {top && <span className="sr-only">№ {top} в топе TMDB</span>}{' '}
      {award && <span className="sr-only">{awardText(award)}</span>}
      <Panel info={props.info} />
    </>
  );
}

function Panel(props: { info: CardInfo }) {
  const { genres, seasons, episodes, top, award } = props.info;
  const lines = [genresText(genres), seasonsText(seasons, episodes)];
  if (!lines.some(Boolean) && !top && !award) return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] flex translate-y-2 flex-col gap-0.5 rounded-b-xl bg-gradient-to-t from-mauve-950 via-mauve-950/90 to-transparent px-2.5 pt-12 pb-2.5 text-[12.5px] leading-snug text-mauve-300 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 motion-safe:transition-[opacity,transform] motion-safe:duration-200"
    >
      {lines[0] && <span className="font-bold text-mauve-100">{lines[0]}</span>}
      {lines[1] && <span>{lines[1]}</span>}
      {top && <span>№ {top} в топе TMDB</span>}
      {award && (
        <span className="mt-0.5 flex items-center gap-1 font-semibold text-mauve-100">
          <Trophy size={13} strokeWidth={2.2} className="text-accent" />
          {awardText(award)}
        </span>
      )}
    </span>
  );
}
