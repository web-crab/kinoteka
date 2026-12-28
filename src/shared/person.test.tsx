import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { fix } from './domain/catalog';
import type { Cfg } from './domain/types';
import { usePerson, usePersonAwards } from './person';
import type { PersonRef } from './tmdb/map';
import type { PersonWindow } from './tmdb/person';

// Что с этим делает экран — в PersonPage.test.tsx: вкладки, порядок, ссылки карточек наград.
// Здесь — откуда страница берёт данные.

function setup(matrix = true, cfg: Partial<Cfg> = {}) {
  const catalog = fix(structuredClone(fixture));
  if (!matrix)
    catalog.items = catalog.items.filter((i) => i.id !== 'movie:603');
  const { services } = createTestServices({ cfg, catalog });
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

it("the professions as TMDB gives them, then «Добавлено»: the catalog's works, each once", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => usePerson(2975), { wrapper });
  expect(result.current).toMatchObject({ person: undefined, tabs: [] });
  await waitFor(() => expect(result.current.person).toBeDefined());
  expect(tabsOf(result.current.tabs)).toEqual([
    'Актёр 6',
    'Режиссёр 1',
    'Добавлено 1',
  ]);
  expect(result.current.tabs.at(-1)!.works.map((w) => w.id)).toEqual([
    'movie:603',
  ]);
  expect(result.current.born.dates).toBe('30.07.1961');
  expect(result.current.born.age).toMatch(/^\d+ (год|года|лет)$/);
  expect(result.current.error).toBeNull();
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

it('the passed person stays when the address already shows another page', () => {
  const { wrapper } = setup();
  const { result, rerender } = renderHook(
    (p: { passed?: PersonRef }) => usePerson(2975, p.passed),
    { wrapper, initialProps: { passed: PASSED } as { passed?: PersonRef } },
  );
  rerender({});
  expect(result.current.base).toEqual(PASSED);
});

it('without a TMDB key: says so instead of loading forever', () => {
  const { wrapper } = setup(true, { tmdb: '' });
  const { result } = renderHook(() => usePerson(2975), { wrapper });
  expect(result.current).toMatchObject({ noKey: true, person: undefined });
});

it('no «Добавлено» when the catalog has none of the works', async () => {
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
  await waitFor(() => expect(result.current).toHaveLength(5));
  const emmy = result.current.find((a) => a.award.work?.tmdb === 133958);
  expect(emmy?.item?.id).toBe('movie:133958');
  const unknown = result.current.find((a) => !a.award.work?.tmdb);
  expect(unknown?.item).toBeUndefined();
});
