import { describe, expect, it } from 'vitest';
import { createKv } from './kv';
import { MemoryStorage } from './memory';

describe('kv', () => {
  it('reads JSON values under its prefix', () => {
    const storage = new MemoryStorage();
    const kv = createKv('kt.', storage);
    storage.setItem('kt.view', '{"st":"liked","kd":"all"}');
    expect(kv.get('view', null)).toEqual({ st: 'liked', kd: 'all' });
  });

  it('returns the fallback for a missing or broken value', () => {
    const storage = new MemoryStorage();
    const kv = createKv('kt.', storage);
    storage.setItem('kt.bad', '{');
    expect(kv.get('bad', 7)).toBe(7);
    expect(kv.get('missing', 'x')).toBe('x');
  });

  it('writes JSON under its prefix only and removes keys', () => {
    const storage = new MemoryStorage();
    const kv = createKv('kt-dev.', storage);
    kv.set('sha', 'abc');
    expect(storage.getItem('kt-dev.sha')).toBe('"abc"');
    expect(storage.getItem('kt.sha')).toBeNull();
    kv.remove('sha');
    expect(storage.getItem('kt-dev.sha')).toBeNull();
    expect(storage.length).toBe(0);
  });

  it('swallows storage errors', () => {
    const fail = () => {
      throw new Error('denied');
    };
    const broken = {
      getItem: fail,
      setItem: fail,
      removeItem: fail,
    } as unknown as Storage;
    const kv = createKv('kt.', broken);
    expect(kv.get('x', 1)).toBe(1);
    expect(() => kv.set('x', 2)).not.toThrow();
    expect(() => kv.remove('x')).not.toThrow();
  });
});
