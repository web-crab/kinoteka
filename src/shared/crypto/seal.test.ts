import { describe, expect, it } from 'vitest';
// The fake login file as the old site sealed it (before the OMDb key).
import fixture from '../../backend/fixtures/access-old-site.json';
import { seal, unseal, type SealedBox } from './seal';

const box = fixture as SealedBox;
const byteLength = (b64: string) => atob(b64).length;

describe('login box', () => {
  it('opens a box made by the old site', async () => {
    expect(await unseal('kinoteka-test', box)).toEqual({
      tmdb: 'fake-tmdb-key',
      gh: 'fake-gh-token',
      repo: 'fake/kinoteka-data',
    });
  });

  it('round-trips with a fresh 16-byte salt and 12-byte iv each time', async () => {
    const payload = { tmdb: 'k', gh: 't', repo: 'o/r', note: 'Кинотека' };
    const a = await seal('пароль', payload);
    const b = await seal('пароль', payload);
    expect(a).toMatchObject({ v: 1, kdf: 'PBKDF2-SHA256-600000' });
    expect(byteLength(a.salt)).toBe(16);
    expect(byteLength(a.iv)).toBe(12);
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
    expect(await unseal('пароль', a)).toEqual(payload);
  });

  it('rejects a wrong password', async () => {
    await expect(unseal('kinoteka-wrong', box)).rejects.toThrow();
  });
});
