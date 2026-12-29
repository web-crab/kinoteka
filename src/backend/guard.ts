const GUARDED = Symbol.for('kinoteka.networkGuard');

const blocked = (host: string) =>
  [
    'github.com',
    'themoviedb.org',
    'wikidata.org',
    'kinopoiskapiunofficial.tech',
  ].some((domain) => host === domain || host.endsWith(`.${domain}`));

function hostOf(input: RequestInfo | URL): string | null {
  try {
    const raw = input instanceof Request ? input.url : String(input);
    return new URL(raw, globalThis.location?.href).hostname;
  } catch {
    return null;
  }
}

/**
 * Тестовый режим и тесты: запросы к настоящим GitHub, TMDB и Кинопоиску, а из сборки памяти — и
 * к Wikidata падают сразу. Второй вызов ничего не меняет.
 */
export function installNetworkGuard(
  target: { fetch: typeof fetch } = globalThis,
): void {
  const current = target.fetch as typeof fetch & { [GUARDED]?: true };
  if (current[GUARDED]) return;
  const guarded = ((input: RequestInfo | URL, init?: RequestInit) => {
    const host = hostOf(input);
    if (host && blocked(host)) {
      return Promise.reject(
        new Error(`Тестовый режим: запросы к ${host} запрещены`),
      );
    }
    return current(input, init);
  }) as typeof fetch & { [GUARDED]?: true };
  guarded[GUARDED] = true;
  target.fetch = guarded;
}
