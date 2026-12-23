import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { fix } from './domain/catalog';
import { usePerson, usePersonAwards, usePersonScene } from './person';
import type { PersonWindow } from './tmdb/person';

// What the window's screen does with it is PersonPage's (PersonPage.test.tsx): the tabs, the
// order, the award cards' links. Here, where the window takes its data from.

function setup(matrix = true) {
  const catalog = fix(structuredClone(fixture));
  if (!matrix)
    catalog.items = catalog.items.filter((i) => i.id !== 'movie:603');
  const { services } = createTestServices({ catalog });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { wrapper };
}

const tabsOf = (tabs: readonly { name: string; count: number }[]) =>
  tabs.map((t) => `${t.name} ${t.count}`);

it("the professions as TMDB gives them, then «В кинотеке»: the catalog's works, each once", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => usePerson(2975), { wrapper });
  expect(result.current).toMatchObject({ person: undefined, tabs: [] });
  await waitFor(() => expect(result.current.person).toBeDefined());
  expect(tabsOf(result.current.tabs)).toEqual([
    'Актёр 6',
    'Режиссёр 1',
    'В кинотеке 1',
  ]);
  expect(result.current.tabs.at(-1)!.works.map((w) => w.id)).toEqual([
    'movie:603',
  ]);
  expect(result.current.born).toMatch(/^30 июля 1961, \d+ лет$/);
  expect(result.current.error).toBeNull();
});

it('no «В кинотеке» when the catalog has none of the works', async () => {
  const { wrapper } = setup(false);
  const { result } = renderHook(() => usePerson(2975), { wrapper });
  await waitFor(() => expect(result.current.person).toBeDefined());
  expect(tabsOf(result.current.tabs)).toEqual(['Актёр 6', 'Режиссёр 1']);
});

it("an unknown person: TMDB's error text", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => usePerson(5), { wrapper });
  await waitFor(() => expect(result.current.error).toBe('TMDB: ошибка 404'));
});

it("the awards come with their work's record from the person's credits, for its poster", async () => {
  const { wrapper } = setup();
  const person = renderHook(() => usePerson(2975), { wrapper });
  await waitFor(() => expect(person.result.current.person).toBeDefined());
  const p: PersonWindow = person.result.current.person!;
  const { result } = renderHook(() => usePersonAwards(p), { wrapper });
  await waitFor(() => expect(result.current.length).toBeGreaterThan(0));
  const emmy = result.current.find((a) => a.award.work?.tmdb === 133958);
  expect(emmy?.item?.id).toBe('movie:133958');
  const unknown = result.current.find((a) => !a.award.work?.tmdb);
  expect(unknown?.item).toBeUndefined();
});

it("the window's frame: of the film IMDb scores best among the person's leading roles", async () => {
  const { wrapper } = setup();
  const person = renderHook(() => usePerson(2975), { wrapper });
  await waitFor(() => expect(person.result.current.person).toBeDefined());
  const p: PersonWindow = person.result.current.person!;
  const { result } = renderHook(() => usePersonScene(p), { wrapper });
  await waitFor(() =>
    expect(result.current).toBe('/icmmSD4vTTDKOq2vvdulafOGw93.jpg'),
  );
});
