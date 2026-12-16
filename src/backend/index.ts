import { createRealBackend } from './real';
import type { Backend } from './types';

export type { Backend, ImageSize } from './types';

/**
 * The backend of this build. The fake one is loaded only in fake mode, so its
 * test password and fixtures never reach the production bundle.
 */
export async function loadBackend(): Promise<Backend> {
  if (import.meta.env.VITE_BACKEND === 'fake') {
    const { createFakeBackend } = await import('./fake');
    return createFakeBackend();
  }
  return createRealBackend();
}
