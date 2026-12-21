import { BookmarkPlus } from 'lucide-react';
import { useState } from 'react';
import { useServices } from '../../app/context';
import type { Card } from '../../shared/domain/card';
import {
  commitMessage,
  removeItem,
  setStatus,
} from '../../shared/domain/catalog';
import { statusInfo } from '../../shared/domain/labels';
import { cx } from '../../shared/lib/cx';
import { useSavedKind } from '../../shared/title';
import { StatusIcon } from '../../shared/ui/StatusIcon';

/** The shadow of what lies on a poster: the plates and the corner. */
export const ON_POSTER_SHADOW = 'shadow-[0_2px_8px_rgb(0_0_0/0.45)]';

/** A light edge, barely seen, inside a dark plate: it stands out on a dark poster. */
export const ON_POSTER_EDGE = 'ring-1 ring-mauve-50/5 ring-inset';

/**
 * A square in the poster's upper right corner, its lower left corner rounded as a plate:
 * 34 px, so its icon stands on the line of the score's digits, as far from the corner. Its
 * edge, as the plates', only on the sides inside the poster (a dark corner's, `DARK_EDGE`).
 */
const CORNER = cx(
  'absolute top-0 right-0 grid size-[34px] place-items-center rounded-bl-[11px] border-b border-l border-transparent',
  ON_POSTER_SHADOW,
);
const DARK_EDGE = 'border-mauve-50/5';

const LATER = statusInfo('later');

/**
 * The upper right corner of a card's poster, where the list shows lists: a title not in the
 * catalog offers «Напотом», a click or a touch saves it there without opening its window;
 * one in «Напотом» shows it pressed, a second press takes it away; another list is a mark
 * alone (a press opens the window, as anywhere on the poster). Not inside the card's link:
 * a button in a link is no button for a screen reader. It lies over the poster in a box of
 * its size that lifts with it under the pointer.
 */
export function CardCorner(props: { card: Card }) {
  const services = useServices();
  const kindToSave = useSavedKind();
  // Pressed at once while a top's card asks TMDB for the type; more presses wait for it.
  const [saving, setSaving] = useState(false);
  const { item, status } = props.card;
  if (status === undefined) return null;
  const saved = status === 'later' || saving;
  const toggle = async () => {
    if (saving) return;
    if (status === 'later') {
      services.catalog.change(
        removeItem(item.id),
        commitMessage.remove(item.title),
      );
      services.notify(`«${item.title}» убрано из «${LATER.name}»`);
      return;
    }
    setSaving(true);
    const kind = await kindToSave(props.card);
    services.catalog.change(
      setStatus(item, LATER.key, kind, new Date().toISOString()),
      commitMessage.status(LATER.name, item.title),
    );
    services.notify(`«${item.title}» → ${LATER.name}`);
    setSaving(false);
  };
  return (
    <span className="pointer-events-none absolute inset-x-0 top-0 z-[1] aspect-[2/3] overflow-hidden rounded-xl transition-[translate,scale] duration-[175ms] ease-in-out group-hover:-translate-y-[2.5px] group-active:scale-[0.99]">
      {status === null || saved ? (
        <button
          type="button"
          // Not a stop of the remote's arrows nor of Tab: the browser's spatial navigation
          // takes a control inside the focused card first, whatever the arrow, and every
          // card would cost two presses. With a remote, the window's lists.
          tabIndex={-1}
          aria-pressed={saved}
          aria-label={`${LATER.name}: ${item.title}`}
          title={saved ? `Убрать из «${LATER.name}»` : `В «${LATER.name}»`}
          onClick={toggle}
          className={cx(
            CORNER,
            'pointer-events-auto origin-top-right outline-none focus-visible:ring-[2.5px] focus-visible:ring-accent focus-visible:ring-inset motion-safe:transition-transform active:scale-95 *:motion-safe:transition-transform hover:*:scale-110',
            saved
              ? 'text-mauve-950'
              : cx('bg-mauve-950/85 text-mauve-50', DARK_EDGE),
          )}
          style={saved ? { background: LATER.color } : undefined}
        >
          {saved ? (
            <StatusIcon status="later" size={18} solid />
          ) : (
            <BookmarkPlus
              aria-hidden="true"
              size={18}
              strokeWidth={2.2}
              className="flex-none"
            />
          )}
        </button>
      ) : (
        // The card's link names the list for a screen reader.
        <span
          aria-hidden="true"
          className={cx(CORNER, 'text-mauve-950')}
          style={{ background: statusInfo(status).color }}
        >
          <StatusIcon status={status} size={18} solid />
        </span>
      )}
    </span>
  );
}
