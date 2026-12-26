import { useCatalog } from '../app/context';
import { bornText, type Born } from './domain/person';
import type { Item } from './domain/types';
import type { PersonWindow } from './tmdb/person';
import { usePersonWindow } from './tmdb/windowQueries';
import type { AwardEntry } from './wikidata/map';
import { useAwards } from './wikidata/queries';

/** Вкладка окна человека: профессия или «Добавлено». */
export interface PersonTabView {
  key: string;
  name: string;
  count: number;
  /** Работы записями каталога, в порядке TMDB. */
  works: readonly Item[];
}

/** Всё, что показывает окно человека, кроме наград, готовое к показу. */
export interface Person {
  /** Ответ TMDB: нет, пока не пришёл или после ошибки. */
  person: PersonWindow | undefined;
  /** Текст ошибки TMDB. */
  error: string | null;
  /** Профессии по числу работ, затем «Добавлено», если в каталоге что-то есть. */
  tabs: readonly PersonTabView[];
  /** Даты и возраст; пустые — даты нет. */
  born: Born;
}

const NO_TABS: readonly PersonTabView[] = [];
const NO_BORN: Born = { dates: '', age: '' };

/** Ключ вкладки с работами из каталога. */
export const IN_CATALOG = 'catalog';

/**
 * Окно человека. Работы становятся карточками там, где их рисуют (`useCards`), по одной
 * вкладке: у известного актёра их сотни.
 */
export function usePerson(id: number): Person {
  const answer = usePersonWindow(id);
  const { catalog } = useCatalog();
  const error = answer.isError ? answer.error.message : null;
  const p = answer.data;
  if (!p) return { person: undefined, error, tabs: NO_TABS, born: NO_BORN };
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
      name: 'Добавлено',
      count: mine.size,
      works: [...mine.values()],
    });
  }
  return {
    person: p,
    error,
    tabs,
    born: bornText(p.birthday, p.deathday, new Date(), p.sex === 'woman'),
  };
}

/** Награда человека и запись её работы из его титров: оттуда постер. */
export interface PersonAward {
  award: AwardEntry;
  item: Item | undefined;
}

/**
 * «Оскары» и «Эмми» человека, из Wikidata (первый раз 3–8 с): отдельным запросом, чтобы
 * окно не рисовалось заново, когда они придут.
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
