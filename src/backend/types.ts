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
  github(cfg: Pick<Cfg, 'gh' | 'repo'>): GithubClient;
  tmdb(cfg: Pick<Cfg, 'tmdb'>): TmdbClient;
  /** Рецензии; null — ключа нет. Он в каталоге, а не в cfg. */
  kinopoisk(key: string): KinopoiskClient | null;
  /** Файл входа. Не пришёл или пришло другое — ошибка. */
  accessBox(): Promise<SealedBox>;
  imageUrl(path: string, size: ImageSize): string;
  /** Только в тестовом режиме: подсказка на форме входа. */
  testPassword?: string;
}
