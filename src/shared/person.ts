import { useState } from 'react';
import { useCatalog, useCfg } from '../app/context';
import type { PersonAward } from './domain/awards';
import { bornText, type Born } from './domain/person';
import type { Item } from './domain/types';
import { useMemory } from './memory/queries';
import type { PersonRef } from './tmdb/map';
import type { PersonWindow } from './tmdb/person';
import { usePersonWindow } from './tmdb/windowQueries';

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
  /**
   * Имя и фото, которые показывает страница: из ответа TMDB, а до него — от карточки, с
   * которой её открыли.
   */
  base: Pick<PersonRef, 'name' | 'photo' | 'sex'> | undefined;
  noKey: boolean;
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
 * вкладке: у известного актёра их сотни. `passed` — человек от карточки, с которой открыли.
 */
export function usePerson(id: number, passed?: PersonRef): Person {
  const noKey = !useCfg().tmdb;
  const answer = usePersonWindow(id);
  const { catalog } = useCatalog();
  // Адрес меняется раньше страницы: уходя с неё, она держит имя, а не пустеет на миг.
  const [card, setCard] = useState<PersonRef>();
  if (passed?.id === id && passed !== card) setCard(passed);
  const error = answer.isError ? answer.error.message : null;
  const p = answer.data;
  if (!p) {
    return {
      person: undefined,
      base: card,
      noKey,
      error,
      tabs: NO_TABS,
      born: NO_BORN,
    };
  }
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
    base: p,
    noKey,
    error,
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
  if (!memory || !person.imdb) return [];
  return memory.personAwards(person.imdb).map((award) => ({
    award,
    item: award.work
      ? person.known[`${award.work.media}:${award.work.tmdb}`]
      : undefined,
  }));
}
