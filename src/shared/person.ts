import { useCatalog } from '../app/context';
import { personLaurels, type Awards, type PersonAward } from './domain/awards';
import { bornText, type Born } from './domain/person';
import type { Item } from './domain/types';
import { useMemory } from './memory/queries';
import type { PersonRef } from './tmdb/map';
import type { PersonWindow } from './tmdb/person';
import { usePersonWindow } from './tmdb/windowQueries';
import { troubleOf } from './trouble';

/** Вкладка окна человека: профессия или «В коллекции». */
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
  /**
   * Имя и фото, которые показывает страница: из ответа TMDB, а до него — от карточки, с
   * которой её открыли.
   */
  base: Omit<PersonRef, 'sub'> | undefined;
  /** Почему ответа нет и не будет; null — он есть или ещё в пути. */
  trouble: Error | null;
  /** Спросить TMDB ещё раз. */
  retry(): void;
  /**
   * Профессии по числу работ, после первой — «В коллекции», если в каталоге что-то есть: на
   * телефоне последней она уходила за край ряда.
   */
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
 * вкладке: у известного актёра их сотни. `passed` — человек от карточки, с которой открыли.
 */
export function usePerson(id: number, passed?: PersonRef): Person {
  const answer = usePersonWindow(id);
  const trouble = troubleOf(answer);
  const { data: p, refetch } = answer;
  const retry = () => void refetch();
  const { catalog } = useCatalog();
  if (!p) {
    return {
      person: undefined,
      base: passed?.id === id ? passed : undefined,
      trouble,
      retry,
      tabs: NO_TABS,
      born: NO_BORN,
    };
  }
  const owned = new Set(catalog.items.map((i) => i.id));
  const works = new Map(
    p.tabs.flatMap((t) => t.works).map((w) => [w.id, w] as const),
  );
  const mine = [...works.values()].filter((w) => owned.has(w.id));
  const tabs: PersonTabView[] = p.tabs.map((t) => ({
    ...t,
    count: t.works.length,
  }));
  // Работа одна, и она в каталоге: вкладка повторила бы ту же карточку.
  if (mine.length && works.size > 1) {
    tabs.splice(1, 0, {
      key: IN_CATALOG,
      name: 'В коллекции',
      count: mine.length,
      works: mine,
    });
  }
  return {
    person: p,
    base: p,
    trouble,
    retry,
    tabs,
    born: bornText(p.birthday, p.deathday, new Date(), p.sex === 'woman'),
  };
}

/** Награда человека и запись её работы из его титров: оттуда постер. */
export interface PersonAwardView {
  award: PersonAward;
  item: Item | undefined;
}

/** «Оскары», «Эмми» и «Глобусы» человека, из памяти. */
export function usePersonAwards(person: PersonWindow): PersonAwardView[] {
  const { memory } = useMemory();
  if (!memory) return [];
  return memory.personAwards(person.id).map((award) => ({
    award,
    item: award.work
      ? person.known[`${award.work.media}:${award.work.tmdb}`]
      : undefined,
  }));
}

/** Человек и его награды одним числом; null — их нет. */
export interface PersonCardView {
  person: PersonRef;
  awards: Awards | null;
}

/** Люди карточками, награды из памяти: на карточке столько же, сколько на странице человека. */
export function usePersonCards(people: readonly PersonRef[]): PersonCardView[] {
  const { memory } = useMemory();
  return people.map((person) => ({
    person,
    awards: memory && personLaurels(memory.personAwards(person.id)),
  }));
}
