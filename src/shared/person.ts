import { useCatalog } from '../app/context';
import { personLaurels, type Awards, type PersonAward } from './domain/awards';
import { itemOf } from './domain/catalog';
import { isCameo } from './domain/person';
import type { Item } from './domain/types';
import { useMemory } from './memory/queries';
import type { PersonRef } from './tmdb/map';
import type { PersonWindow } from './tmdb/person';
import { usePersonWindow } from './tmdb/windowQueries';
import { troubleOf, type Trouble } from './trouble';

/** Вкладка окна человека: профессия или «В коллекции». */
export interface PersonTabView {
  key: string;
  name: string;
  count: number;
  /** Работы записями каталога, в порядке TMDB. */
  works: readonly Item[];
  /** Id работ, которые в «Лучших» после остальных: документальное и где человек мелькнул. */
  minor: readonly string[];
}

/** Окно человека. */
export interface Person {
  /** Ответ TMDB: нет, пока не пришёл или после ошибки. */
  person: PersonWindow | undefined;
  /** Почему ответа нет; null — он есть или ещё в пути. */
  trouble: Trouble | null;
}

/** Ключ вкладки с работами из каталога. */
export const IN_CATALOG = 'catalog';

export function usePerson(id: number): Person {
  const answer = usePersonWindow(id);
  return { person: answer.data, trouble: troubleOf(answer) };
}

/**
 * Профессии по числу работ, после первой — «В коллекции», если в каталоге что-то есть: на телефоне
 * последней она уходила за край ряда. Работы становятся карточками там, где их рисуют
 * (`useCards`), по одной вкладке: у известного актёра их сотни. Где он только мелькнул, среди ролей
 * нет, если есть другие; своё из каталога видно и такое.
 */
export function usePersonTabs(person: PersonWindow): readonly PersonTabView[] {
  const { catalog } = useCatalog();
  const { memory } = useMemory();
  const cameos = new Set(
    Object.entries(person.cameos)
      .filter(([id, own]) => {
        const item = person.known[id];
        return item && isCameo(own, memory?.title(item)?.episodes ?? 0);
      })
      .map(([id]) => id),
  );
  const minor = [...person.minor, ...cameos];
  const works = new Map(
    person.tabs.flatMap((t) => t.works).map((w) => [w.id, w] as const),
  );
  const mine = [...works.values()].filter((w) => itemOf(catalog, w.id));
  const tabs: PersonTabView[] = person.tabs.map((t) => {
    const roles = t.works.filter((w) => !cameos.has(w.id));
    const shown = roles.length ? roles : t.works;
    return { ...t, works: shown, count: shown.length, minor };
  });
  // Работа одна, и она в каталоге: вкладка повторила бы ту же карточку.
  if (mine.length && works.size > 1) {
    tabs.splice(1, 0, {
      key: IN_CATALOG,
      name: 'В коллекции',
      count: mine.length,
      works: mine,
      minor,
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
