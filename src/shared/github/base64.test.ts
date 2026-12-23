import { describe, expect, it } from 'vitest';
import { decodeBase64Utf8, encodeBase64Utf8 } from './base64';

describe('base64 with UTF-8', () => {
  it('round-trips Cyrillic and typographic characters', () => {
    expect(decodeBase64Utf8(encodeBase64Utf8('Тухля ё «»'))).toBe('Тухля ё «»');
  });

  it('encodes known bytes and survives long text', () => {
    expect(encodeBase64Utf8('Тухля')).toBe('0KLRg9GF0LvRjw==');
    expect(decodeBase64Utf8(encodeBase64Utf8('я'.repeat(70000)))).toHaveLength(
      70000,
    );
  });

  it('ignores line breaks GitHub puts into content', () => {
    expect(decodeBase64Utf8('0KLRg9GF\n0LvRjw==\n')).toBe('Тухля');
  });

  it('a catalog-sized file as GitHub sends it, 60 signs a line: every character back', () => {
    // One to four bytes in UTF-8: Latin, Cyrillic, «», an emoji.
    const text = JSON.stringify(
      Array.from({ length: 4000 }, (_, i) => ({
        id: i,
        title: `Тухля ${i} «Sci-Fi» 🎬`,
      })),
    );
    const github = Buffer.from(text, 'utf8')
      .toString('base64')
      .replace(/.{60}/g, '$&\n');
    expect(decodeBase64Utf8(github)).toBe(text);
  });
});
