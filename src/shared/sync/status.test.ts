import { expect, it } from 'vitest';
import { syncStatus } from './status';

it('names the state of the sync, work under way first', () => {
  expect(syncStatus({ sync: '', unsaved: 0 }, true)).toBe('saved');
  expect(syncStatus({ sync: 'Сохраняю…', unsaved: 0 }, true)).toBe('busy');
  expect(syncStatus({ sync: 'Загружаю…', unsaved: 2 }, false)).toBe('busy');
  expect(syncStatus({ sync: 'Не сохранено', unsaved: 1 }, true)).toBe('error');
  expect(syncStatus({ sync: '', unsaved: 1 }, true)).toBe('error');
  expect(syncStatus({ sync: 'Нет связи', unsaved: 1 }, true)).toBe('offline');
  expect(syncStatus({ sync: '', unsaved: 0 }, false)).toBe('offline');
});
