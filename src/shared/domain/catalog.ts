import { replaceEqualDeep } from '@tanstack/react-query';
import { follows } from '../follow/rule';
import type { Catalog, Item, Kind, Media, Recipe, Status } from './types';

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Приводит в порядок каталог из хранилища или с GitHub; незнакомые поля остаются. Запросы
 * поиска, которые хранил прежний сайт, выбрасывает: из файла они уйдут со следующей правкой.
 */
export function fix(raw: unknown): Catalog {
  const obj = isObject(raw) ? { ...raw } : {};
  delete obj.searches;
  const items = Array.isArray(obj.items)
    ? (obj.items.filter(isObject) as Item[])
    : [];
  const tags = Array.isArray(obj.tags)
    ? obj.tags.filter((t): t is string => typeof t === 'string')
    : [];
  return {
    ...obj,
    // Старые копии хранили мультсериалы как 'cartoon'.
    items: items.map((i) =>
      i.kind === 'cartoon' && i.media === 'tv'
        ? { ...i, kind: 'animseries' }
        : i,
    ),
    tags,
  };
}

const ids = new WeakMap<Catalog, Map<string, Item>>();

/** Запись по id: одна карта на каталог (правка делает новый каталог), а не поиск на каждую карточку. */
export function itemOf(c: Catalog, id: string): Item | undefined {
  let map = ids.get(c);
  if (!map) {
    map = new Map(c.items.map((i) => [i.id, i]));
    ids.set(c, map);
  }
  return map.get(id);
}

/**
 * Каталог `next`, в котором неизменившиеся записи — те же объекты, что в `prev`; не изменилось
 * ничего — сам `prev`. Правка и ответ GitHub приходят полной копией, а карточки узнают запись
 * по ссылке: без этого любая правка рисовала бы заново каждый список.
 */
export function keepSame(prev: Catalog, next: Catalog): Catalog {
  // По id, а не по месту: удалённая запись сдвигает все после неё.
  const items = next.items.map((item) =>
    replaceEqualDeep(itemOf(prev, item.id), item),
  );
  const changed =
    items.length !== prev.items.length ||
    items.some((item, i) => item !== prev.items[i]);
  // Массив записей не отдаётся сравнению по местам: оно скопировало бы сдвинутые.
  return changed
    ? { ...next, items }
    : replaceEqualDeep(prev, { ...next, items: prev.items });
}

/**
 * Все теги каталога: сначала сохранённые (среди них пустые), потом найденные только на
 * записях. Порядок — тот, в котором они стоят в колонке.
 */
export function allTags(c: Catalog): string[] {
  return [
    ...new Set([...(c.tags ?? []), ...c.items.flatMap((i) => i.tags ?? [])]),
  ];
}

/** Есть ли тег в каталоге: удалённый или переименованный остаётся в старых адресах. */
export const hasTag = (c: Catalog, tag: string): boolean =>
  allTags(c).includes(tag);

/** Тег с этим именем, как бы ни отличался регистр: «Однажды» — это «однажды». */
export function findTag(c: Catalog, name: string): string | undefined {
  return allTags(c).find((t) => t.toLowerCase() === name.toLowerCase());
}

/** Чего в имени тега не бывает: всё, кроме букв любого языка, цифр, пробела и - + & ' ’ . , ! ? : ( ) */
const NOT_IN_TAG = /[^\p{L}\p{M}\p{Nd}\s\-+&'’.,!?:()]|[\uFE00-\uFE0F]/gu;

/** Сколько знаков в имени тега. */
export const TAG_LENGTH = 30;

/** Имя тега, пока его пишут: лишние знаки в поле не попадают. */
export function tagInput(input: string): string {
  return input.normalize('NFC').replace(NOT_IN_TAG, '');
}

/**
 * Имя тега, каким его сохраняют; пустое — сохранять нечего. Без единой буквы или цифры имени
 * нет: «.» и «..» в адресе страницы браузер понимает как путь.
 */
export function cleanTag(input: string): string {
  const name = tagInput(input)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TAG_LENGTH)
    .trim();
  return /[\p{L}\p{Nd}]/u.test(name) ? name : '';
}

export function kindOf(media: Media, genreIds: readonly number[]): Kind {
  if (genreIds.includes(16)) return media === 'tv' ? 'animseries' : 'cartoon';
  return media === 'tv' ? 'series' : 'film';
}

const find = (c: Catalog, id: string) => c.items.find((i) => i.id === id);

/**
 * Новая запись из `base`. Ею бывает и запись, ушедшая из каталога: её помнят страница и шаг
 * истории. Её список, теги и включённое «Следить» сюда не идут, отказ следить остаётся отказом.
 */
function fresh(base: Item, now: string): Item {
  const item: Item = { ...base, added: now, updated: now };
  delete item.status;
  delete item.tags;
  if (item.follow) delete item.follow;
  return item;
}

/**
 * Кладёт запись в список. Бросил — «Следить», включённое раньше, снимается: сайт больше не зовёт.
 * Включённое после этого держится, а отказ следить остаётся отказом.
 */
export function setStatus(
  base: Item,
  status: Status,
  kind: Kind,
  now: string,
): Recipe {
  return (c) => {
    const x = find(c, base.id);
    if (x) {
      if (status === 'dropped' && x.status !== 'dropped' && x.follow) {
        delete x.follow;
      }
      x.status = status;
      x.kind = kind;
      x.updated = now;
    } else {
      c.items.push({ ...fresh(base, now), kind, status });
    }
  };
}

/**
 * Выключатель «Следить». «Нет» пишется всегда: невышедшее следится и без поля, а вышло ли оно,
 * правка не знает. «Да» не хранится, только если правило даёт его и так. Записи нет или она без
 * списка — «Следить» кладёт её в «Напотом».
 */
export function setFollow(
  base: Item,
  follow: boolean,
  kind: Kind,
  now: string,
): Recipe {
  return (c) => {
    if (follow && !find(c, base.id)?.status) {
      setStatus(base, 'later', kind, now)(c);
    }
    const x = find(c, base.id);
    if (!x) return;
    if (follow && follows({ ...x, follow: undefined }, false)) {
      delete x.follow;
    } else x.follow = follow;
  };
}

/** Новость увидена: `day` — её день. */
export function markSeen(id: string, day: string): Recipe {
  return (c) => {
    const x = find(c, id);
    if (x) x.seen = day;
  };
}

/**
 * Тег живёт, пока его не удалят: перед тем как запись его лишится, имена, которые держались
 * только на записях, ложатся в сохранённые.
 */
function keepTags(c: Catalog): void {
  c.tags = allTags(c);
}

/** Запись без списка держат только её теги: ушёл последний — уходит и она. */
export const held = (i: Item): boolean => Boolean(i.status || i.tags?.length);

/** Новый тег без записей; такой уже есть — ничего. */
export function createTag(tag: string): Recipe {
  return (c) => {
    c.tags = [...new Set([...allTags(c), tag])];
  };
}

export function dropTag(id: string, tag: string): Recipe {
  return (c) => {
    const x = find(c, id);
    if (!x) return;
    keepTags(c);
    x.tags = (x.tags ?? []).filter((t) => t !== tag);
    if (!held(x)) c.items = c.items.filter((i) => i !== x);
  };
}

export function addTag(id: string, tag: string): Recipe {
  return (c) => {
    if (!hasTag(c, tag)) c.tags.push(tag);
    const x = find(c, id);
    if (!x) return;
    x.tags = (x.tags ?? []).filter((t) => t !== tag);
    x.tags.push(tag);
  };
}

/** Тег фильму, которого в каталоге нет: запись ложится без списка, с одним этим тегом. */
export function tagNew(base: Item, tag: string, now: string): Recipe {
  return (c) => {
    if (!find(c, base.id)) c.items.push(fresh(base, now));
    addTag(base.id, tag)(c);
  };
}

/**
 * Убирает запись из списка `status`. С тегами она остаётся в каталоге, без них уходит. Включённое
 * «Следить» снимается: следят за тем, что в списках; отказ следить остаётся отказом. Дата
 * прежняя: в списке тега запись на месте.
 */
export function leaveList(id: string, status: Status): Recipe {
  return (c) => {
    const x = find(c, id);
    if (x?.status !== status) return;
    delete x.status;
    if (x.follow) delete x.follow;
    if (!held(x)) c.items = c.items.filter((i) => i !== x);
  };
}

/**
 * Отменяет `leaveList`: `was` — запись, какой она была. Теги, поставленные с тех пор, остаются;
 * запись, которую уже положили в другой список, не трогает.
 */
export function returnToList(was: Item): Recipe {
  return (c) => {
    const x = find(c, was.id);
    if (!x) {
      // Ушла — значит, и тегов не осталось: снятые с тех пор не возвращаются.
      const item = { ...was };
      delete item.tags;
      c.items.push(item);
    } else if (!x.status && was.status) {
      x.status = was.status;
      if (was.follow !== undefined) x.follow = was.follow;
    }
  };
}

/** Переименовывает тег; имя другого тега объединяет их в один. */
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

/**
 * Ставит тег перед другим, `before` null — в конец. Любого из них уже нет (удалён на
 * другом устройстве) — порядок прежний.
 */
export function moveTag(tag: string, before: string | null): Recipe {
  return (c) => {
    const tags = allTags(c);
    const rest = tags.filter((t) => t !== tag);
    const at = before === null ? rest.length : rest.indexOf(before);
    if (at < 0 || rest.length === tags.length) return;
    // Без toSpliced: браузер телевизора его не знает.
    c.tags = [...rest.slice(0, at), tag, ...rest.slice(at)];
  };
}

/** Удаляет тег; записи остаются в каталоге, кроме тех, которые держал только он. */
export function deleteTag(tag: string): Recipe {
  return (c) => {
    c.tags = c.tags.filter((t) => t !== tag);
    c.items = c.items.filter((i) => {
      if (!i.tags?.includes(tag)) return true;
      i.tags = i.tags.filter((t) => t !== tag);
      return held(i);
    });
  };
}

/** `tag` снова на прежнем месте среди `now`; чего в `was` не было, встаёт после. */
const putBack = (was: string[], now: string[], tag: string): string[] => [
  ...was.filter((t) => t === tag || now.includes(t)),
  ...now.filter((t) => !was.includes(t)),
];

/**
 * Отменяет `deleteTag`, а с `into` — объединение с этим тегом (`renameTag`): `was` — каталог,
 * каким он был. Сделанное с тех пор остаётся.
 */
export function returnTag(was: Catalog, tag: string, into?: string): Recipe {
  return (c) => {
    c.tags = putBack(allTags(was), allTags(c), tag);
    for (const old of was.items) {
      const tags = old.tags ?? [];
      if (!tags.includes(tag)) continue;
      const x = find(c, old.id);
      if (x) {
        // Тег, с которым объединили, остаётся у тех, у кого был и раньше.
        const now = (x.tags ?? []).filter(
          (t) => t !== into || tags.includes(t),
        );
        x.tags = putBack(tags, now, tag);
      } else if (into === undefined && !old.status && tags.length === 1) {
        // Запись держал только этот тег: она ушла вместе с ним. Остальных убрали отдельно.
        c.items.push({ ...old });
      }
    }
  };
}

/** Сообщения коммитов в kinoteka-data, как их писал старый сайт. */
export const commitMessage = {
  status: (statusName: string, title: string) => `${statusName}: ${title}`,
  tag: (on: boolean, tag: string, title: string) =>
    `${on ? '+' : '-'}#${tag}: ${title}`,
  leave: (statusName: string, title: string) => `-${statusName}: ${title}`,
  follow: (on: boolean, title: string) =>
    `${on ? 'Следить' : 'Не следить'}: ${title}`,
  seen: (title: string) => `Увидено: ${title}`,
  createTag: (tag: string) => `new #${tag}`,
  renameTag: (from: string, to: string) => `rename #${from} → #${to}`,
  moveTag: (tag: string) => `move #${tag}`,
  deleteTag: (tag: string) => `delete #${tag}`,
  returnTag: (tag: string) => `return #${tag}`,
  rezka: (host: string) => `rezka: ${host || '—'}`,
  /** Самого ключа в истории правок нет. */
  kinopoisk: (on: boolean) => `Ключ Кинопоиска: ${on ? 'новый' : '—'}`,
};
