/**
 * The page the grids stand on: the catalog's main and the parts of a window. No wider than
 * five of the widest cards (`--page`, index.css); on a wider screen it stands in the middle.
 * A container: the grids count their columns by its width, not the screen's.
 */
export const PAGE = '@container mx-auto w-full max-w-(--page) px-4 lg:px-6';

/**
 * The grid of title cards (and of frames, and a window's header, the poster in its first
 * column), by the width of the page less its padding. The steps are the user's 640, 1200
 * and 1280 px of screen less the padding and the left column, so the left column at 1024 px
 * takes a column away rather than shrinking the cards; a third column comes once its cards
 * keep 140 px:
 *   width < 444   2 columns, 10 px apart
 *   444 – 607     3, 12 px
 *   608 – 903     4, 16 px
 *   904 – 983     5, 20 px
 *   984 and more  5, 24 px (a card 390 px at most, `--page`)
 */
export const GRID =
  'grid grid-cols-2 gap-2.5 @min-[444px]:grid-cols-3 @min-[444px]:gap-3 @min-[608px]:grid-cols-4 @min-[608px]:gap-4 @min-[904px]:grid-cols-5 @min-[904px]:gap-5 @min-[984px]:gap-6';

/**
 * The grid of people (the cast, the people a search found): a card 120 px at least, up to
 * seven in a row, the gaps of `GRID`:
 *   width < 380 2 columns · 380 3 · 516 4 · 664 5 · 800 6 · 960 7
 */
export const PEOPLE =
  'grid grid-cols-2 gap-2.5 @min-[380px]:grid-cols-3 @min-[444px]:gap-3 @min-[516px]:grid-cols-4 @min-[608px]:gap-4 @min-[664px]:grid-cols-5 @min-[800px]:grid-cols-6 @min-[904px]:gap-5 @min-[960px]:grid-cols-7 @min-[984px]:gap-6';

/**
 * With `PEOPLE`, two rows of them, three of two on a phone; the rest hidden (`.people` in
 * index.css): 6 people below 516 px, 8 from it, 10 from 664, 12 from 800, 14 from 960.
 */
export const PEOPLE_FOLD = 'people';

/**
 * Where a button that shows all `count` people of a folded grid has nothing to show: from
 * the width whose two rows hold them all. Null: they always fit.
 */
export function peopleMore(count: number): string | null {
  if (count <= 6) return null;
  if (count <= 8) return '@min-[516px]:hidden';
  if (count <= 10) return '@min-[664px]:hidden';
  if (count <= 12) return '@min-[800px]:hidden';
  if (count <= 14) return '@min-[960px]:hidden';
  return '';
}

/**
 * A card's width for picking a picture, for browsers that cannot measure it (`auto`): the
 * page's width by the screen's (less 32 px of padding, from 1024 px less the left column
 * and 48 px), less the gaps, shared by the columns of `GRID`.
 */
const CARD_WIDTH = [
  '(max-width: 475px) calc(50vw - 21px)',
  '(max-width: 639px) calc(33.3vw - 19px)',
  '(max-width: 935px) calc(25vw - 20px)',
  '(max-width: 1023px) calc(20vw - 23px)',
  '(max-width: 1199px) calc(25vw - 86px)',
  '(max-width: 1279px) calc(20vw - 75px)',
  '(min-width: 2342px) 390px',
  'calc(20vw - 78px)',
].join(', ');

/** The same for a person's card, in the columns of `PEOPLE`. */
const PERSON_WIDTH = [
  '(max-width: 411px) calc(50vw - 21px)',
  '(max-width: 547px) calc(33.3vw - 19px)',
  '(max-width: 695px) calc(25vw - 20px)',
  '(max-width: 831px) calc(20vw - 19px)',
  '(max-width: 991px) calc(16.7vw - 19px)',
  '(max-width: 1023px) calc(14.3vw - 22px)',
  '(max-width: 1095px) calc(20vw - 72px)',
  '(max-width: 1255px) calc(16.7vw - 64px)',
  '(min-width: 2342px) 272px',
  'calc(14.3vw - 63px)',
].join(', ');

/** `sizes` of a picture in `GRID`: `auto` lets the browser measure the card itself. */
export const GRID_SIZES = `auto, ${CARD_WIDTH}`;

/** `sizes` of a photo in `PEOPLE`. */
export const PEOPLE_SIZES = `auto, ${PERSON_WIDTH}`;
