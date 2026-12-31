import type { SealedBox } from '../shared/crypto/seal';
import type { Cfg } from '../shared/domain/types';
import type { GithubClient } from '../shared/github/client';
import type { KinopoiskClient } from '../shared/kinopoisk/client';
import type { TmdbClient } from '../shared/tmdb/client';

/** Постеры — по ширине; фото человека крупнее w185 — только высотой 632. */
export type ImageSize =
  | 'w92'
  | 'w185'
  | 'w300'
  | 'w342'
  | 'w500'
  | 'w780'
  | 'w1280'
  /** Кадры: в документации TMDB его нет, но CDN отдаёт. Рядом нужен запасной размер. */
  | 'w1920'
  | 'h632'
  | 'original';

/** Всё, что ходит наружу, за одним интерфейсом. */
export interface Backend {
  mode: 'real' | 'fake';
  kvPrefix: 'kt.' | 'kt-dev.';
  /** null — нет cfg.gh. */
  github(cfg: Cfg): GithubClient | null;
  /** null — нет cfg.tmdb. */
  tmdb(cfg: Cfg): TmdbClient | null;
  /** Рецензии; null — ключа нет. Он в каталоге, а не в cfg. */
  kinopoisk(key: string): KinopoiskClient | null;
  /** null — файла входа нет или он не читается. Ответа нет (сеть, сбой) — ошибка. */
  accessBox(): Promise<SealedBox | null>;
  imageUrl(path: string, size: ImageSize): string;
  /** Только в тестовом режиме: подсказка на форме входа. */
  testPassword?: string;
}
