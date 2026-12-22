/** What counts as the user being there: keys (the remote's too), the pointer, the wheel, a touch. */
export const INPUTS = [
  'keydown',
  'pointerdown',
  'pointermove',
  'wheel',
  'touchstart',
] as const;

/**
 * Calls `onIdle` once the page has been in sight for `ms` without any input, and again after
 * each new input followed by such a pause. A hidden page is never idle: the count starts
 * over when it comes back. Returns a stop function.
 */
export function watchIdle(ms: number, onIdle: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const restart = () => {
    clearTimeout(timer);
    timer =
      document.visibilityState === 'visible'
        ? setTimeout(onIdle, ms)
        : undefined;
  };
  const opts = { capture: true, passive: true };
  for (const type of INPUTS) window.addEventListener(type, restart, opts);
  document.addEventListener('visibilitychange', restart);
  restart();
  return () => {
    clearTimeout(timer);
    for (const type of INPUTS) window.removeEventListener(type, restart, opts);
    document.removeEventListener('visibilitychange', restart);
  };
}
