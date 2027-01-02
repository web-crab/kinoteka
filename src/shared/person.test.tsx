import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import fishburne from '../backend/fixtures/tmdb/person-2975.json';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { fix } from './domain/catalog';
import { usePersonAwards, usePersonTabs } from './person';
import { mapPersonWindow } from './tmdb/person';
import type { TmdbPerson } from './tmdb/types';

// Что с этим делает экран — в PersonPage.test.tsx: вкладки, порядок, ссылки карточек наград.
// Здесь — что страница берёт из каталога и памяти.

const raw = fishburne as TmdbPerson;

function setup(matrix = true) {
  const catalog = fix(structuredClone(fixture));
  if (!matrix)
    catalog.items = catalog.items.filter((i) => i.id !== 'movie:603');
  const { services } = createTestServices({ catalog });
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
}

function tabsOf(of: TmdbPerson, wrapper = setup()) {
  const person = mapPersonWindow(of);
  return renderHook(() => usePersonTabs(person), { wrapper }).result.current;
}

const names = (tabs: ReturnType<typeof tabsOf>) =>
  tabs.map((t) => `${t.name} ${t.count}`);

it("«В коллекции» stands after the first profession: the catalog's works, each once", () => {
  const tabs = tabsOf(raw);
  expect(names(tabs)).toEqual(['Актёр 6', 'В коллекции 1', 'Режиссёр 1']);
  expect(tabs[1]!.works.map((w) => w.id)).toEqual(['movie:603']);
});

it('the only work is in the catalog: no «В коллекции», it would repeat the same card', () => {
  const cast = raw.combined_credits!.cast!.filter((x) => x.id === 603);
  // Две профессии в одной работе — всё ещё одна работа.
  const crew = [{ ...cast[0]!, job: 'Director' }];
  expect(names(tabsOf({ ...raw, combined_credits: { cast, crew } }))).toEqual([
    'Актёр 1',
    'Режиссёр 1',
  ]);
});

it('no «В коллекции» when the catalog has none of the works', () => {
  expect(names(tabsOf(raw, setup(false)))).toEqual(['Актёр 6', 'Режиссёр 1']);
});

it('cameos are not among the roles, but stay in «В коллекции», last', () => {
  const cast = raw.combined_credits!.cast!.map((x) =>
    x.id === 603 ? { ...x, character: 'Morpheus (uncredited)' } : x,
  );
  const credits = { ...raw.combined_credits, cast };
  const tabs = tabsOf({ ...raw, combined_credits: credits });
  expect(names(tabs)).toEqual(['Актёр 5', 'В коллекции 1', 'Режиссёр 1']);
  expect(tabs[1]!.minor).toContain('movie:603');
});

it('nothing but cameos: they are shown', () => {
  const films = raw.combined_credits!.cast!.filter(
    (x) => x.media_type === 'movie',
  );
  const cast = films.map((x) => ({ ...x, character: 'Guard (uncredited)' }));
  const tabs = tabsOf({ ...raw, combined_credits: { cast, crew: [] } });
  expect(tabs[0]!.count).toBe(films.length);
});

it("the awards come with their work's record from the person's credits, for its poster", async () => {
  const person = mapPersonWindow(raw);
  const { result } = renderHook(() => usePersonAwards(person), {
    wrapper: setup(),
  });
  await waitFor(() => expect(result.current).toHaveLength(5));
  const emmy = result.current.find((a) => a.award.work?.tmdb === 133958);
  expect(emmy?.item?.id).toBe('movie:133958');
  const unknown = result.current.find((a) => !a.award.work?.tmdb);
  expect(unknown?.item).toBeUndefined();
});
