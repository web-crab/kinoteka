const GUARDED = Symbol.for('kinoteka.networkGuard');

const blocked = (host: string) =>
  ['github.com', 'themoviedb.org', 'omdbapi.com', 'wikidata.org'].some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );

function hostOf(input: RequestInfo | URL): string | null {
  try {
    const raw = input instanceof Request ? input.url : String(input);
    return new URL(raw, globalThis.location?.href).hostname;
  } catch {
    return null;
  }
}

/**
 * Fake mode and tests: requests to the real GitHub, TMDB, OMDb and Wikidata fail at once.
 * Calling it again changes nothing.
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
