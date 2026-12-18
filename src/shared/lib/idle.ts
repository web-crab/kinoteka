/** Runs `run` when the browser is idle, at the latest in five seconds; without requestIdleCallback (jsdom), after this task. */
export function idle(run: () => void): void {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => run(), { timeout: 5000 });
  } else {
    setTimeout(run, 1);
  }
}
