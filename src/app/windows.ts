import { lazyPreload } from '../shared/lib/lazyPreload';

// The windows are not part of the first screen: their code comes separately and is
// fetched in the background once the catalog is up, so the first click does not wait.
const title = lazyPreload(() =>
  import('../features/title/TitlePage').then((m) => m.TitlePage),
);
const person = lazyPreload(() =>
  import('../features/person/PersonPage').then((m) => m.PersonPage),
);

export const TitleWindow = title.Lazy;
export const PersonWindow = person.Lazy;

export async function preloadWindows(): Promise<void> {
  await Promise.all([title.preload(), person.preload()]);
}
