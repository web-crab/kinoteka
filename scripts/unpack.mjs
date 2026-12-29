// Код любого коммита отдельной папкой, готовый к сборке: им сравнивают «было» и «стало»
// `scripts/refactor/measure.mjs` и `scripts/tv-perf/stand.mjs`.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, '..');

/**
 * Выгружает коммит в новую папку вместе с пакетами: те же, что здесь, — ссылкой, другие ставятся
 * свои, иначе версия без пакета, который ветка убрала, не собралась бы.
 */
export async function unpack(ref, dir) {
  mkdirSync(dir, { recursive: true });
  await run('sh', ['-c', 'git archive "$1" | tar -x -C "$2"', '-', ref, dir], {
    cwd: ROOT,
  });
  const lock = (at) => readFileSync(join(at, 'package-lock.json'), 'utf8');
  if (lock(dir) === lock(ROOT)) {
    symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
    return;
  }
  await run(
    'npm',
    ['ci', '--prefer-offline', '--ignore-scripts', '--no-audit', '--no-fund'],
    { cwd: dir, maxBuffer: 1e8 },
  );
}
