import { memoryOptions } from '../shared/memory/queries';
import type { Services } from './services';

/**
 * Resolves when the first screen is whole: the IMDb memory has been read (the genres,
 * scores, years and lengths of every card) and the catalog has come from GitHub. Without
 * the network it shows what there is: the memory and the catalog saved on the device.
 * A network that never answers is not waited for longer than `limit`. Asks for the memory
 * at once, before the page is drawn: the cards then have it from their first frame.
 */
export function firstScreen(
  services: Services,
  { limit = 8000 }: { limit?: number } = {},
): Promise<void> {
  const { backend, config, memoryDisk, catalog, queryClient } = services;
  const { tmdb, gh, repo } = config.get();
  // The same client and key as the cards' useMemory (useGithub).
  const memory = queryClient
    .fetchQuery(
      memoryOptions(backend.github({ tmdb: '', gh, repo }), memoryDisk, repo),
    )
    .catch(() => {});
  // Signed in, AuthGate pulls the catalog once the page is drawn; signed out, nothing comes.
  const pulled = tmdb !== '' && gh !== '' ? catalog.firstPull() : undefined;
  return Promise.race([
    Promise.all([memory, pulled]).then(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, limit)),
  ]);
}
