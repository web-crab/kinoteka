import { useCatalog } from '../app/context';
import { personLaurels, type Awards, type PersonAward } from './domain/awards';
import { itemOf } from './domain/catalog';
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

/** Окно человека. */
export interface Person {
  /** Ответ TMDB: нет, пока не пришёл или после ошибки. */
  person: PersonWindow | undefined;
  /** Почему ответа нет и не будет; null — он есть или ещё в пути. */
  trouble: Error | null;
  /** Спросить TMDB ещё раз. */
  retry(): void;
}

/** Ключ вкладки с работами из каталога. */
export const IN_CATALOG = 'catalog';

export function usePerson(id: number): Person {
  const answer = usePersonWindow(id);
  const { data: person, refetch } = answer;
  return {
    person,
    trouble: troubleOf(answer),
    retry: () => void refetch(),
  };
}

/**
 * Профессии по числу работ, после первой — «В коллекции», если в каталоге что-то есть: на телефоне
 * последней она уходила за край ряда. Работы становятся карточками там, где их рисуют
 * (`useCards`), по одной вкладке: у известного актёра их сотни.
 */
export function usePersonTabs(person: PersonWindow): readonly PersonTabView[] {
  const { catalog } = useCatalog();
  const works = new Map(
    person.tabs.flatMap((t) => t.works).map((w) => [w.id, w] as const),
  );
  const mine = [...works.values()].filter((w) => itemOf(catalog, w.id));
  const tabs: PersonTabView[] = person.tabs.map((t) => ({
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
  return tabs;
}

const NO_PHOTOS: readonly string[] = [];

/** Все фото человека для их просмотра; null — ответ в пути. */
export function usePhotos(id: number): readonly string[] | null {
  const { data, isPending } = usePersonWindow(id);
  return isPending ? null : (data?.photos ?? NO_PHOTOS);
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
