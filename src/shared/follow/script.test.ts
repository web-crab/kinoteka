// Задача запускает scripts/follow.ts в Node как есть, без сборки: путь без «.ts» или импорт не
// типа из сайта ломает только её. Здесь файл запускается так же; спрашивать нечего — сети нет.
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve('scripts/follow.ts');
const NONE = { ids: '', scores: '', genres: '' };

let dir: string;
const write = (name: string, value: unknown) =>
  writeFileSync(join(dir, name), JSON.stringify(value));
const read = (name: string): unknown =>
  JSON.parse(readFileSync(join(dir, name), 'utf8'));
const run = (out: string) =>
  spawnSync(process.execPath, [SCRIPT, out], {
    cwd: dir,
    env: { TMDB_KEY: 'test-key' },
    encoding: 'utf8',
  });

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'follow-'));
  write('data.json', { items: [] });
  write('imdb.json', { v: 3, titles: { movie: NONE, tv: NONE } });
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('scripts/follow.ts in Node', () => {
  it('runs and writes both files', () => {
    const done = run('follow.json');
    expect(done.stderr).toBe('');
    expect(done.status).toBe(0);
    expect(read('follow.json')).toMatchObject({ v: 1, titles: {} });
    expect(read('follow-released.json')).toEqual({ v: 1, ids: [] });
  });

  it('refuses to write over the catalog', () => {
    expect(run('data.json').status).toBe(1);
    expect(read('data.json')).toEqual({ items: [] });
  });

  it('stops before writing when the memory has another version', () => {
    write('imdb.json', { v: 4, titles: {} });
    const done = run('follow.json');
    expect(done.status).toBe(1);
    expect(done.stderr).toContain('imdb.json');
    expect(existsSync(join(dir, 'follow.json'))).toBe(false);
  });
});
