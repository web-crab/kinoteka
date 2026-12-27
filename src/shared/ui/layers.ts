import { createStore } from '../store/store';

/** Id открытых листов, верхний последним: сообщения показывает он. */
export const sheetStack = createStore<readonly string[]>([]);
