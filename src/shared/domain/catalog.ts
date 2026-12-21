import type { Catalog, Item, Kind, Media, Recipe, Status } from './types';

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Normalize a catalog read from storage or GitHub; unknown fields are kept. */
export function fix(raw: unknown): Catalog {
  const obj = isObject(raw) ? raw : {};
  const items = Array.isArray(obj.items)
    ? (obj.items.filter(isObject) as Item[])
    : [];
  const tags = Array.isArray(obj.tags)
    ? obj.tags.filter((t): t is string => typeof t === 'string')
    : [];
  return {
    ...obj,
    // Old copies kept animated series as 'cartoon'.
    items: items.map((i) =>
      i.kind === 'cartoon' && i.media === 'tv'
        ? { ...i, kind: 'animseries' }
        : i,
    ),
    tags,
  };
}

/** Every tag: the saved list first (keeps tags not used yet), then any found on items. */
const ids = new WeakMap<Catalog, Map<string, Item>>();

/** A record by id: one map per catalog (a change makes a new catalog), not a search per card. */
export function itemOf(c: Catalog, id: string): Item | undefined {
  let map = ids.get(c);
  if (!map) {
    map = new Map(c.items.map((i) => [i.id, i]));
    ids.set(c, map);
  }
  return map.get(id);
}

export function allTags(c: Catalog): string[] {
  return [
    ...new Set([...(c.tags ?? []), ...c.items.flatMap((i) => i.tags ?? [])]),
  ];
}

export function cleanTag(input: string): string {
  return input
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^#+\s*/, '')
    .slice(0, 30)
    .trim();
}

export function kindOf(media: Media, genreIds: readonly number[]): Kind {
  if (genreIds.includes(16)) return media === 'tv' ? 'animseries' : 'cartoon';
  return media === 'tv' ? 'series' : 'film';
}

const find = (c: Catalog, id: string) => c.items.find((i) => i.id === id);

export function setStatus(
  base: Item,
  status: Status,
  kind: Kind,
  now: string,
): Recipe {
  return (c) => {
    const x = find(c, base.id);
    if (x) {
      x.status = status;
      x.kind = kind;
      x.updated = now;
    } else {
      c.items.push({ ...base, kind, status, added: now, updated: now });
    }
  };
}

export function toggleTag(id: string, tag: string, on: boolean): Recipe {
  return (c) => {
    const x = find(c, id);
    if (!x) return;
    x.tags = (x.tags ?? []).filter((t) => t !== tag);
    if (on) x.tags.push(tag);
  };
}

export function addTag(id: string, tag: string): Recipe {
  return (c) => {
    if (!allTags(c).includes(tag)) c.tags.push(tag);
    const x = find(c, id);
    if (!x) return;
    x.tags = (x.tags ?? []).filter((t) => t !== tag);
    x.tags.push(tag);
  };
}

export function removeItem(id: string): Recipe {
  return (c) => {
    c.items = c.items.filter((i) => i.id !== id);
  };
}

/**
 * «Отменить» after the basket: the record as it was, list, tags and dates, back at its
 * place `at` among the titles (the end when the catalog has got shorter). Its tags that
 * were deleted meanwhile come back to the catalog's. A title saved again since stays as
 * it is now.
 */
export function restoreItem(item: Item, at: number): Recipe {
  return (c) => {
    if (find(c, item.id)) return;
    c.items.splice(Math.min(Math.max(at, 0), c.items.length), 0, {
      ...item,
      ...(item.tags ? { tags: [...item.tags] } : {}),
    });
    for (const tag of item.tags ?? []) {
      if (!c.tags.includes(tag)) c.tags.push(tag);
    }
  };
}

/** Rename a tag; renaming into an existing tag merges the two. */
export function renameTag(from: string, to: string): Recipe {
  const swap = (t: string) => (t === from ? to : t);
  return (c) => {
    c.tags = [...new Set(c.tags.map(swap))];
    if (!c.tags.includes(to)) c.tags.push(to);
    for (const i of c.items) {
      if (i.tags?.includes(from)) i.tags = [...new Set(i.tags.map(swap))];
    }
  };
}

export function deleteTag(tag: string): Recipe {
  return (c) => {
    c.tags = c.tags.filter((t) => t !== tag);
    for (const i of c.items) {
      if (i.tags?.includes(tag)) i.tags = i.tags.filter((t) => t !== tag);
    }
  };
}

/** Commit messages in kinoteka-data, as the old site wrote them. */
export const commitMessage = {
  status: (statusName: string, title: string) => `${statusName}: ${title}`,
  restore: (title: string) => `restore: ${title}`,
  tag: (on: boolean, tag: string, title: string) =>
    `${on ? '+' : '-'}#${tag}: ${title}`,
  remove: (title: string) => `delete: ${title}`,
  renameTag: (from: string, to: string) => `rename #${from} → #${to}`,
  deleteTag: (tag: string) => `delete #${tag}`,
};
