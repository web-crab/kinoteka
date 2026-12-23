// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createKv } from '../storage/kv';
import { MemoryStorage } from '../storage/memory';
import { createStore, persistTo, useStore } from './store';

describe('createStore', () => {
  it('takes values and updaters and notifies subscribers until they leave', () => {
    const s = createStore(1);
    const seen: number[] = [];
    const off = s.subscribe(() => seen.push(s.get()));
    s.set(2);
    s.set((n) => n + 10);
    off();
    s.set(100);
    expect(seen).toEqual([2, 12]);
    expect(s.get()).toBe(100);
  });

  it('does not notify when the value stays the same', () => {
    const s = createStore('a');
    let calls = 0;
    s.subscribe(() => calls++);
    s.set('a');
    s.set((v) => v);
    expect(calls).toBe(0);
  });
});

describe('persistTo', () => {
  it('writes every change to storage until stopped', () => {
    const storage = new MemoryStorage();
    const s = createStore({ st: 'later' });
    const stop = persistTo(s, createKv('kt.', storage), 'view');
    s.set({ st: 'liked' });
    expect(storage.getItem('kt.view')).toBe('{"st":"liked"}');
    stop();
    s.set({ st: 'watched' });
    expect(storage.getItem('kt.view')).toBe('{"st":"liked"}');
  });
});

describe('useStore', () => {
  it('re-renders with the new value', () => {
    const s = createStore(1);
    const { result } = renderHook(() => useStore(s));
    expect(result.current).toBe(1);
    act(() => s.set(5));
    expect(result.current).toBe(5);
  });
});
