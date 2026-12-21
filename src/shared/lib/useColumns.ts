import { useState } from 'react';

/**
 * How many columns a grid has as laid out: its columns come from the width of its page
 * (container queries), and only the page knows it. Give the grid the returned ref; it is
 * read as soon as the grid is there, before the first paint, and again when it changes
 * width. 0 till then, and where nothing is laid out (jsdom).
 */
export function useColumns() {
  const [columns, setColumns] = useState(0);
  const ref = (grid: HTMLElement | null) => {
    if (!grid || typeof ResizeObserver === 'undefined') return;
    const read = () => {
      const tracks = getComputedStyle(grid).gridTemplateColumns;
      setColumns(tracks === 'none' ? 0 : tracks.split(' ').length);
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(grid);
    return () => observer.disconnect();
  };
  return [columns, ref] as const;
}
