// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDebounced } from './useDebounced';

afterEach(() => vi.useRealTimers());

it('useDebounced returns the value once it stops changing for ms', () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(
    ({ value }) => useDebounced(value, 350),
    { initialProps: { value: 'м' } },
  );
  expect(result.current).toBe('м');
  rerender({ value: 'ма' });
  act(() => vi.advanceTimersByTime(300));
  rerender({ value: 'мат' });
  act(() => vi.advanceTimersByTime(300));
  expect(result.current).toBe('м');
  act(() => vi.advanceTimersByTime(50));
  expect(result.current).toBe('мат');
});
