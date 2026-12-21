/**
 * The grid of cards, as the user set it, by the screen's width: two columns on a phone,
 * three from 425 px, four from 640 px, five from 1200 px. Every grid of posters, faces and
 * frames, and a window's header (the poster in its first column).
 */
export const GRID =
  'grid grid-cols-2 gap-2.5 min-[425px]:grid-cols-3 min-[425px]:gap-3 min-[640px]:grid-cols-4 min-[640px]:gap-4 min-[1200px]:grid-cols-5 min-[1200px]:gap-5 xl:gap-6';

/**
 * The page the grid stands on: the catalog's main and the parts of a window. No wider than
 * five of the widest cards (`--page`, index.css); on a wider screen it stands in the middle.
 */
export const PAGE = 'mx-auto w-full max-w-(--page) px-4 lg:px-6';

/**
 * A card's width for picking a picture: the page's width less its padding and the gaps,
 * shared by the columns; beside the left column from 1024 px; at most 390 px.
 */
export const CARD_WIDTH = [
  '(max-width: 424px) calc(50vw - 21px)',
  '(max-width: 639px) calc(33.3vw - 19px)',
  '(max-width: 1023px) calc(25vw - 20px)',
  '(max-width: 1199px) calc(25vw - 86px)',
  '(max-width: 1279px) calc(20vw - 75px)',
  '(min-width: 2342px) 390px',
  'calc(20vw - 78px)',
].join(', ');

/** The same for lazy pictures: `auto` lets the browser measure the card itself. */
export const GRID_SIZES = `auto, ${CARD_WIDTH}`;
