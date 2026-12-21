/**
 * How long the logo takes to come together, ms from the page's start (index.html, #loader):
 * the last letter starts at 7 × 55 ms and rises for 950 ms, a little after the first paint.
 */
const INTRO = 1500;
/** The fonts of the first screen are not waited for longer. */
const FONTS = 2000;
/** The exit's length (CSS of index.html, `.out`), after which the loader leaves the page. */
const GONE = 650;

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const wait = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

/**
 * The loader of index.html is on screen before the scripts. It goes once the first screen
 * is whole (`ready`), drawn and in its fonts; never before the logo has come together, so
 * that it does not just blink. It fades (`.out`), then leaves the page.
 */
export function hideLoader(ready: Promise<void>): void {
  const loader = document.getElementById('loader');
  if (!loader) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  void ready
    .then(() => wait((still ? 0 : INTRO) - performance.now()))
    .then(frame)
    .then(() => Promise.race([document.fonts.ready, wait(FONTS)]))
    .then(frame)
    .then(() => {
      loader.classList.add('out');
      setTimeout(() => loader.remove(), GONE);
    });
}
