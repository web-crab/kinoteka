/** The loader of index.html (#loader): its animation and how it goes, chosen in the settings. */
export interface LoaderChoice {
  anim: 'wave' | 'neon' | 'film';
  exit: 'fly' | 'fade';
}

/** What index.html shows until a choice is made (the class of #loader). */
export const DEFAULT_LOADER: LoaderChoice = { anim: 'wave', exit: 'fly' };

/** sessionStorage: «Показать» in the settings reloads the page and holds the loader. */
export const LOADER_DEMO = 'kt-loader-demo';
const DEMO_HOLD = 3000;

/** How long each logo takes to come together, ms from the page's start. */
const INTRO: Record<string, number> = {
  'ld-wave': 1000,
  'ld-neon': 1300,
  'ld-film': 800,
};
/** The fonts of the first screen are not waited for longer. */
const FONTS = 2000;
/** The exits' length (CSS of index.html), after which the loader leaves the page. */
const GONE = { fly: 850, fade: 650 };

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const wait = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

function demoHold(): number {
  try {
    const demo = sessionStorage.getItem(LOADER_DEMO);
    sessionStorage.removeItem(LOADER_DEMO);
    return demo ? DEMO_HOLD : 0;
  } catch {
    return 0;
  }
}

/**
 * Where the loader's word lands: on the header's logo, the same word in the same type.
 * None when it is out of sight: on a phone a window covers the header.
 */
function landing(logo: Element): string | null {
  const title = document.querySelector('header h1');
  if (!title) return null;
  if (
    document.querySelector('.window') &&
    !matchMedia('(min-width: 1024px)').matches
  )
    return null;
  const size = parseFloat(getComputedStyle(title).fontSize);
  const box = title.getBoundingClientRect();
  const from = logo.getBoundingClientRect();
  // The ink of «Кинотека» in Unbounded (the viewBox of the loader's logo): 0.07em from the
  // left, 0.15em from the top of a 1.05 line, 6.071em wide.
  const left = box.left + 0.07 * size;
  const top = box.top + 0.15 * size;
  const scale = (6.071 * size) / from.width;
  return `translate(${left - from.left}px, ${top - from.top}px) scale(${scale})`;
}

/**
 * The loader is on screen before the scripts. It goes once the first screen is whole
 * (`ready`), drawn and in its fonts; never before the logo has come together, so that it
 * does not just blink. It flies to the header's logo or fades (`.out`), then leaves the page.
 */
export function hideLoader(ready: Promise<void>): void {
  const loader = document.getElementById('loader');
  if (!loader) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const intro = Object.entries(INTRO).find(([c]) =>
    loader.classList.contains(c),
  );
  const hold = demoHold();
  void ready
    .then(() =>
      wait(Math.max(still ? 0 : (intro?.[1] ?? 0) - performance.now(), hold)),
    )
    .then(frame)
    .then(() => Promise.race([document.fonts.ready, wait(FONTS)]))
    .then(frame)
    .then(() => {
      const logo = loader.querySelector<HTMLElement>('.ld-logo');
      const to =
        loader.classList.contains('ld-fly') && !still && logo
          ? landing(logo)
          : null;
      loader.classList.remove('ld-fly', 'ld-fade');
      loader.classList.add(to ? 'ld-fly' : 'ld-fade', 'out');
      if (to && logo) logo.style.transform = to;
      setTimeout(() => loader.remove(), to ? GONE.fly : GONE.fade);
    });
}
