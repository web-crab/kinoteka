import { createRealBackend } from './real';
import type { Backend } from './types';

export type { Backend, ImageSize } from './types';

/**
 * Бэкенд этой сборки. Фейковый загружается только в тестовом режиме: его пароль и фикстуры
 * не попадают в сборку сайта.
 */
export async function loadBackend(): Promise<Backend> {
  if (import.meta.env.VITE_BACKEND === 'fake') {
    const { createFakeBackend } = await import('./fake');
    // У dev-сервера — снимок настоящих данных, если он собран; у тестов и e2e — фикстуры.
    if (import.meta.env.MODE === 'development') {
      const { loadSnapshot } = await import('./snapshot');
      return createFakeBackend({ snapshot: await loadSnapshot() });
    }
    return createFakeBackend();
  }
  return createRealBackend();
}
