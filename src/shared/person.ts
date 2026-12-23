import { useCatalog } from '../app/context';
import { useCards } from './cards';
import { bornText, sceneOf } from './domain/person';
import type { Item } from './domain/types';
import type { PersonWindow } from './tmdb/person';
import { usePersonWindow } from './tmdb/windowQueries';
import type { AwardEntry } from './wikidata/map';
import { useAwards } from './wikidata/queries';

/** A tab of a person's window: a profession, or «В кинотеке». */
export interface PersonTabView {
  key: string;
  name: string;
  count: number;
  /** The works as catalog records, in TMDB's order. */
  works: readonly Item[];
}

/** All a person's window shows but the awards, ready to draw. */
export interface Person {
  /** TMDB's answer: none until it comes, or after an error. */
  person: PersonWindow | undefined;
  /** TMDB's error text. */
  error: string | null;
  /** The professions by the number of works, then «В кинотеке» when the catalog has any. */
  tabs: readonly PersonTabView[];
  /** «30 июля 1961, 65 лет»; '' without a date. */
  born: string;
}

const NO_TABS: readonly PersonTabView[] = [];

/** The key of the tab of the works in the catalog. */
export const IN_CATALOG = 'catalog';

/**
 * The window of a person. The works become cards where they are drawn (`useCards`), one
 * tab at a time: a well-known actor has hundreds.
 */
export function usePerson(id: number): Person {
  const answer = usePersonWindow(id);
  const { catalog } = useCatalog();
  const error = answer.isError ? answer.error.message : null;
  const p = answer.data;
  if (!p) return { person: undefined, error, tabs: NO_TABS, born: '' };
  const owned = new Set(catalog.items.map((i) => i.id));
  const mine = new Map<string, Item>();
  for (const tab of p.tabs) {
    for (const w of tab.works) {
      if (owned.has(w.id) && !mine.has(w.id)) mine.set(w.id, w);
    }
  }
  const tabs: PersonTabView[] = p.tabs.map((t) => ({
    ...t,
    count: t.works.length,
  }));
  if (mine.size) {
    tabs.push({
      key: IN_CATALOG,
      name: 'В кинотеке',
      count: mine.size,
      works: [...mine.values()],
    });
  }
  return {
    person: p,
    error,
    tabs,
    born: bornText(p.birthday, p.deathday, new Date(), p.female),
  };
}

/** An award of a person with its work's record from the person's credits: its poster. */
export interface PersonAward {
  award: AwardEntry;
  item: Item | undefined;
}

/**
 * The Oscars and Emmys of a person, from Wikidata (first time 3–8 s): asked apart, so the
 * window does not draw again when they come.
 */
export function usePersonAwards(person: PersonWindow): PersonAward[] {
  const list = useAwards(person.imdb).data ?? [];
  return list.map((award) => {
    const work = award.work;
    return {
      award,
      item:
        work?.media && work.tmdb
          ? person.known[`${work.media}:${work.tmdb}`]
          : undefined,
    };
  });
}

/**
 * The frame behind a person's window: of the best film (IMDb, the memory's) among the
 * person's own — an actor's leading roles, a director's films; '' till the memory is read
 * and when it knows none of them.
 */
export function usePersonScene(person: PersonWindow): string {
  const works = Object.keys(person.scenes)
    .map((id) => person.known[id])
    .filter((w): w is Item => Boolean(w));
  const { cards, ready } = useCards(works);
  return ready ? sceneOf(cards, person.scenes) : '';
}
