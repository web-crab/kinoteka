import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import type { Item } from '../shared/domain/types';
import {
  bootstrapHistory,
  titlePath,
  useSearchPlace,
  useSheetNav,
} from './nav';

const wrapper = ({ children }: { children: ReactNode }) => (
  <Router base="/kinoteka">{children}</Router>
);
const matrix: Item = {
  id: 'movie:603',
  tmdb: 603,
  media: 'movie',
  kind: 'film',
  title: 'Матрица',
  orig: 'The Matrix',
  year: '1999',
  poster: '',
  overview: '',
};

beforeEach(() => history.replaceState(null, '', '/kinoteka/'));

describe('useSheetNav', () => {
  it('builds title paths', () => {
    expect(titlePath({ media: 'tv', tmdb: 1399 })).toBe('/tv/1399');
  });

  it('open pushes depth and item into history.state', () => {
    const { result } = renderHook(() => useSheetNav(), { wrapper });
    expect(result.current.depth).toBe(0);
    act(() => result.current.open('/movie/603', matrix));
    expect(location.pathname).toBe('/kinoteka/movie/603');
    expect(history.state).toEqual({ depth: 1, item: matrix });
    expect(result.current.item).toEqual(matrix);
    act(() => result.current.open('/person/6384'));
    expect(location.pathname).toBe('/kinoteka/person/6384');
    expect(history.state).toEqual({ depth: 2 });
    expect(result.current.depth).toBe(2);
  });

  it('close from depth 2 goes back two steps', () => {
    history.replaceState({ depth: 2 }, '', '/kinoteka/person/6384');
    const go = vi.spyOn(history, 'go').mockImplementation(() => {});
    const { result } = renderHook(() => useSheetNav(), { wrapper });
    act(() => result.current.close());
    expect(go).toHaveBeenCalledWith(-2);
    go.mockRestore();
  });
});

describe('useSearchPlace', () => {
  it('enter pushes /search with depth 0 and the search flag', () => {
    const { result } = renderHook(() => useSearchPlace(), { wrapper });
    expect(result.current.searching).toBe(false);
    act(() => result.current.enter());
    expect(location.pathname).toBe('/kinoteka/search');
    expect(history.state).toEqual({ depth: 0, search: true });
    expect(result.current.searching).toBe(true);
  });

  it('a second enter does nothing', () => {
    const push = vi.spyOn(history, 'pushState');
    const { result } = renderHook(() => useSearchPlace(), { wrapper });
    act(() => {
      result.current.enter();
      result.current.enter();
    });
    expect(push).toHaveBeenCalledTimes(1);
    push.mockRestore();
  });

  it('a sheet opened over the search carries the flag', () => {
    history.replaceState({ depth: 0, search: true }, '', '/kinoteka/search');
    const { result } = renderHook(() => useSheetNav(), { wrapper });
    act(() => result.current.open('/movie/603', matrix));
    expect(history.state).toEqual({ depth: 1, item: matrix, search: true });
  });

  it('leave goes one step back from the search and does nothing elsewhere', () => {
    const back = vi.spyOn(history, 'back').mockImplementation(() => {});
    history.replaceState({ depth: 0, search: true }, '', '/kinoteka/search');
    const { result, rerender } = renderHook(() => useSearchPlace(), {
      wrapper,
    });
    act(() => result.current.leave());
    expect(back).toHaveBeenCalledTimes(1);
    history.replaceState(null, '', '/kinoteka/');
    rerender();
    act(() => result.current.leave());
    expect(back).toHaveBeenCalledTimes(1);
    back.mockRestore();
  });
});

describe('bootstrapHistory', () => {
  it('a reload on /search opens the list', () => {
    history.replaceState({ depth: 0, search: true }, '', '/kinoteka/search');
    bootstrapHistory('/kinoteka/');
    expect(location.pathname).toBe('/kinoteka/');
    expect(history.state).toBeNull();
  });

  it('puts the catalog beneath a direct link', () => {
    history.replaceState(null, '', '/kinoteka/movie/603?x=1');
    const before = history.length;
    bootstrapHistory('/kinoteka/');
    expect(history.length).toBe(before + 1);
    expect(location.pathname + location.search).toBe('/kinoteka/movie/603?x=1');
    expect(history.state).toEqual({ depth: 1 });
  });

  it('leaves a reloaded sheet and the catalog alone', () => {
    history.replaceState({ depth: 2 }, '', '/kinoteka/person/1');
    let before = history.length;
    bootstrapHistory('/kinoteka/');
    expect(history.length).toBe(before);
    expect(history.state).toEqual({ depth: 2 });
    history.replaceState(null, '', '/kinoteka/');
    before = history.length;
    bootstrapHistory('/kinoteka/');
    expect(history.length).toBe(before);
    expect(location.pathname).toBe('/kinoteka/');
  });

  it('sends an unknown address to the catalog', () => {
    history.replaceState(null, '', '/kinoteka/nope');
    const before = history.length;
    bootstrapHistory('/kinoteka/');
    expect(history.length).toBe(before);
    expect(location.pathname).toBe('/kinoteka/');
  });
});
