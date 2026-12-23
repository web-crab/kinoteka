import { describe, expect, it } from 'vitest';
import { rezkaHost, rezkaOf, rezkaSearch, setRezka } from './rezka';
import type { Catalog } from './types';

describe('rezkaHost', () => {
  it('keeps the host of whatever was pasted', () => {
    expect(rezkaHost(' https://Rezka.ag/films/best/?x=1 ')).toBe('rezka.ag');
    expect(rezkaHost('my-mirror.example.org')).toBe('my-mirror.example.org');
  });
  it('nothing for what is not a host', () => {
    for (const bad of [
      '',
      'rezka',
      'javascript:alert(1)',
      'a b.com',
      'x@y.z',
    ]) {
      expect(rezkaHost(bad)).toBe('');
    }
  });
});

describe('rezkaSearch', () => {
  it("the mirror's search by the title", () => {
    expect(rezkaSearch('rezka.ag', 'Одни из нас')).toBe(
      'https://rezka.ag/search/?do=search&subaction=search&q=%D0%9E%D0%B4%D0%BD%D0%B8%20%D0%B8%D0%B7%20%D0%BD%D0%B0%D1%81',
    );
  });
  it('no link without a mirror or a title', () => {
    expect(rezkaSearch('', 'Матрица')).toBe('');
    expect(rezkaSearch('rezka.ag', ' ')).toBe('');
  });
});

describe('the mirror in the catalog', () => {
  it('setRezka keeps it as a field of the catalog; an empty one takes it away', () => {
    const c: Catalog = { items: [], tags: [] };
    setRezka('rezka.ag')(c);
    expect(c).toEqual({ items: [], tags: [], rezka: 'rezka.ag' });
    expect(rezkaOf(c)).toBe('rezka.ag');
    setRezka('')(c);
    expect(c).toEqual({ items: [], tags: [] });
    expect(rezkaOf(c)).toBe('');
  });
  it('rezkaOf reads nothing from a field that is not a host', () => {
    expect(rezkaOf({ items: [], tags: [], rezka: 7 })).toBe('');
    expect(rezkaOf({ items: [], tags: [], rezka: 'javascript:1' })).toBe('');
  });
});
