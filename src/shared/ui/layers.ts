import { createStore } from '../store/store';

/** Ids of the open sheets, the topmost last; toasts show in the topmost one. */
export const sheetStack = createStore<readonly string[]>([]);
