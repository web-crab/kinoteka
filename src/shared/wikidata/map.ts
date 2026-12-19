import { categoryText } from '../domain/titleMeta';
import type { Media } from '../domain/types';
import type { WikidataAnswer } from './client';

/** The film or series an award is for; media and tmdb are null when Wikidata has no TMDB id. */
export interface AwardWork {
  title: string;
  media: Media | null;
  tmdb: number | null;
}

/** One Oscar or Emmy, won or nominated. */
export interface AwardEntry {
  award: 'oscar' | 'emmy';
  won: boolean;
  /** «2000»; '' without a date. */
  year: string;
  /** «Лучший монтаж» */
  category: string;
  /** null for a title's own awards. */
  work: AwardWork | null;
}

const PREFIX = {
  oscar: 'Academy Award for ',
  emmy: 'Primetime Emmy Award for ',
} as const;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// «за лучшую мужскую роль» → «лучшая мужская роль»: feminine adjectives and the noun after them.
function nominative(words: string[]): string[] | null {
  const first = words[0] ?? '';
  if (/(ый|ий|ой|ые|ие)$/.test(first)) return words;
  if (!/(ую|юю)$/.test(first)) return null;
  const out = [...words];
  let i = 0;
  while (i < out.length && /(ую|юю)$/.test(out[i]!)) {
    out[i] = out[i]!.replace(/ую$/, 'ая').replace(/юю$/, 'яя');
    i++;
  }
  if (i < out.length) out[i] = out[i]!.replace(/у$/, 'а').replace(/ю$/, 'я');
  return out;
}

/**
 * A category's name from the Russian label of the award: «премия «Оскар» за лучший
 * монтаж» → «Лучший монтаж». A label of another shape keeps «За …»; without a Russian
 * label, the English one without «Academy Award for».
 */
export function categoryName(label: string, en: string): string {
  const m = /^.*?преми[яи]\s+«[^»]+»\s+(.*)$/i.exec(label.trim());
  if (!m) {
    return capital(
      en.replace(PREFIX.oscar, '').replace(PREFIX.emmy, '').trim(),
    );
  }
  const rest = m[1]!.trim();
  const quoted = /^в категории\s+«(.+)»$/i.exec(rest);
  if (quoted) return capital(quoted[1]!);
  const za = /^за\s+(.+)$/i.exec(rest);
  if (!za) return capital(rest);
  const words = za[1]!.split(/\s+/);
  const fixed = nominative(words);
  return fixed ? capital(fixed.join(' ')) : `За ${words.join(' ')}`;
}

const order = (e: AwardEntry) =>
  `${e.won ? 0 : 1}${e.award === 'oscar' ? 0 : 1}${9999 - Number(e.year || 0)}`;

/** The Oscars and Emmys of an answer: wins, then nominations; the Oscar first; newer first. */
export function awardsOf(answer: WikidataAnswer): AwardEntry[] {
  const entries: AwardEntry[] = [];
  for (const row of answer.results.bindings) {
    const en = row.en?.value ?? '';
    const award = en.startsWith(PREFIX.oscar)
      ? 'oscar'
      : en.startsWith(PREFIX.emmy)
        ? 'emmy'
        : null;
    if (!award) continue;
    const title = row.forLabel?.value ?? '';
    const movie = Number(row.tmdbM?.value) || null;
    const tv = Number(row.tmdbT?.value) || null;
    entries.push({
      award,
      won: row.kind?.value === 'won',
      year: (row.time?.value ?? '').slice(0, 4),
      category: categoryName(row.awardLabel?.value ?? '', en),
      work: title
        ? {
            title,
            media: movie ? 'movie' : tv ? 'tv' : null,
            tmdb: movie ?? tv,
          }
        : null,
    });
  }
  const key = (e: AwardEntry) =>
    `${e.award}|${e.category}|${e.work?.title ?? ''}|${e.year}`;
  const wins = new Set(entries.filter((e) => e.won).map(key));
  const seen = new Set<string>();
  return entries
    .filter((e) => e.won || !wins.has(key(e)))
    .filter((e) => {
      const k = `${e.won}|${key(e)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => order(a).localeCompare(order(b)));
}

/** A title's own categories of one award as shown, wins and nominations apart, by name. */
export function filmAwards(
  entries: readonly AwardEntry[],
  award: 'oscar' | 'emmy',
): { wins: string[]; noms: string[] } {
  const names = (won: boolean) =>
    entries
      .filter((e) => e.award === award && e.won === won)
      .map((e) => categoryText(e.category))
      .sort((a, b) => a.localeCompare(b, 'ru'));
  return { wins: names(true), noms: names(false) };
}
