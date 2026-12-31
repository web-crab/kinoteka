import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { ServicesProvider } from '../app/context';
import { createTestServices, TEST_CFG } from '../test/renderApp';
import { fix } from './domain/catalog';
import { usePerson, usePersonAwards } from './person';
import type { PersonRef } from './tmdb/map';
import type { PersonWindow } from './tmdb/person';

afterEach(() => vi.restoreAllMocks());

// Что с этим делает экран — в PersonPage.test.tsx: вкладки, порядок, ссылки карточек наград.
// Здесь — откуда страница берёт данные.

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

const PASSED: PersonRef = {
  id: 2975,
  name: 'Лоренс Фишбёрн (с карточки)',
  photo: '/card.jpg',
  sex: 'man',
  sub: 'Морфеус',
};

const tabsOf = (tabs: readonly { name: string; count: number }[]) =>
  tabs.map((t) => `${t.name} ${t.count}`);

it("«В коллекции» stands after the first profession: the catalog's works, each once", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => usePerson(2975), { wrapper });
  expect(result.current).toMatchObject({ person: undefined, tabs: [] });
  await waitFor(() => expect(result.current.person).toBeDefined());
  expect(tabsOf(result.current.tabs)).toEqual([
    'Актёр 6',
    'В коллекции 1',
    'Режиссёр 1',
  ]);
  expect(result.current.tabs[1]!.works.map((w) => w.id)).toEqual(['movie:603']);
  expect(result.current.born.dates).toBe('30.07.1961');
  expect(result.current.born.age).toMatch(/^\d+ (год|года|лет)$/);
  expect(result.current.trouble).toBeNull();
});

it('until TMDB answers, the person the card passed; then what TMDB says', async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => usePerson(2975, PASSED), { wrapper });
  expect(result.current).toMatchObject({ person: undefined, base: PASSED });
  await waitFor(() => expect(result.current.person).toBeDefined());
  expect(result.current.base).toBe(result.current.person);
});

it("another person's card is not taken for this one", () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => usePerson(6384, PASSED), { wrapper });
  expect(result.current.base).toBeUndefined();
});

it('the only work is in the catalog: no «В коллекции», it would repeat the same card', async () => {
  const catalog = fix(structuredClone(fixture));
  const { services, backend } = createTestServices({ catalog });
  const tmdb = backend.tmdb(TEST_CFG)!;
  const whole = await tmdb.person(2975);
  const cast = whole.combined_credits!.cast!.filter((x) => x.id === 603);
  vi.spyOn(tmdb, 'person').mockResolvedValue({
    ...whole,
    // Две профессии в одной работе — всё ещё одна работа.
    combined_credits: { cast, crew: [{ ...cast[0]!, job: 'Director' }] },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  const { result } = renderHook(() => usePerson(2975), { wrapper });
  await waitFor(() => expect(result.current.person).toBeDefined());
  expect(tabsOf(result.current.tabs)).toEqual(['Актёр 1', 'Режиссёр 1']);
});

it('no «В коллекции» when the catalog has none of the works', async () => {
  const { wrapper } = setup(false);
  const { result } = renderHook(() => usePerson(2975), { wrapper });
  await waitFor(() => expect(result.current.person).toBeDefined());
  expect(tabsOf(result.current.tabs)).toEqual(['Актёр 6', 'Режиссёр 1']);
});

it("an unknown person: TMDB's error text", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => usePerson(5), { wrapper });
  await waitFor(() =>
    expect(result.current.trouble).toMatchObject({
      message: 'TMDB: ошибка 404',
    }),
  );
});

it("the awards come with their work's record from the person's credits, for its poster", async () => {
  const { wrapper } = setup();
  const person = renderHook(() => usePerson(2975), { wrapper });
  await waitFor(() => expect(person.result.current.person).toBeDefined());
  const p: PersonWindow = person.result.current.person!;
  const { result } = renderHook(() => usePersonAwards(p), { wrapper });
  await waitFor(() => expect(result.current).toHaveLength(5));
  const emmy = result.current.find((a) => a.award.work?.tmdb === 133958);
  expect(emmy?.item?.id).toBe('movie:133958');
  const unknown = result.current.find((a) => !a.award.work?.tmdb);
  expect(unknown?.item).toBeUndefined();
});
