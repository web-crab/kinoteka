// HDRezka has no API and its mirrors come and go: the site only links to the search of the
// mirror the user names in the settings.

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

/** The mirror's search for a title by its name; '' without a mirror or a name. */
export function rezkaSearch(host: string, title: string): string {
  const mirror = rezkaHost(host);
  const q = title.trim();
  if (!mirror || !q) return '';
  return `https://${mirror}/search/?do=search&subaction=search&q=${encodeURIComponent(q)}`;
}
