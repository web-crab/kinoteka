import { sleep } from './sleep.ts';

/** Запрос с ответом 429: ждать `Retry-After` (не сказано — `pause` секунд) и повторить, до 10 раз. */
export async function patient(
  ask: () => Promise<Response>,
  pause: number,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<Response> {
  for (let tries = 0; ; tries++) {
    const r = await ask();
    if (r.status !== 429 || tries >= 10) return r;
    await wait((Number(r.headers.get('Retry-After')) || pause) * 1000);
  }
}
