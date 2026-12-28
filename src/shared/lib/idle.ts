/** Зовёт `run`, когда браузер свободен, не позже чем через пять секунд; без requestIdleCallback (Safari, тесты) — после этой задачи. */
export function idle(run: () => void): void {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => run(), { timeout: 5000 });
  } else {
    setTimeout(run, 1);
  }
}
