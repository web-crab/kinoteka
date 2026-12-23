import type { Catalog, Recipe } from './types';

// HDRezka has no API and its mirrors come and go: the site only links to the search of the
// mirror the user names in the settings. The mirror is a field of the catalog (`rezka` in
// data.json), so every signed-in device has it.

const HOST =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/** A mirror as the settings keep it: the host alone, lower case; '' when it is not one. */
export function rezkaHost(input: string): string {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/?#].*$/, '');
  return HOST.test(host) ? host : '';
}

/** The mirror the catalog keeps; '' without one. */
export const rezkaOf = (c: Catalog): string =>
  rezkaHost(typeof c.rezka === 'string' ? c.rezka : '');

/** Keeps the mirror in the catalog; '' takes it away. */
export function setRezka(host: string): Recipe {
  return (c) => {
    if (host) c.rezka = host;
    else delete c.rezka;
  };
}

/** The mirror's search for a title by its name; '' without a mirror or a name. */
export function rezkaSearch(host: string, title: string): string {
  const mirror = rezkaHost(host);
  const q = title.trim();
  if (!mirror || !q) return '';
  return `https://${mirror}/search/?do=search&subaction=search&q=${encodeURIComponent(q)}`;
}
