/** Ответы TMDB: только поля, которые читает сайт. */
export interface TmdbGenre {
  id: number;
  name: string;
}

/** Фильм, сериал или человек в выдаче поиска и списках. */
export interface TmdbListItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  /** Человек: фото, чем известен, пол (1 — женщина, 2 — мужчина, 0 — не указан). */
  profile_path?: string | null;
  known_for_department?: string;
  gender?: number;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  genre_ids?: number[];
  genres?: TmdbGenre[];
  origin_country?: string[];
  /** Главный кадр. */
  backdrop_path?: string | null;
  /** Описание на языке запроса; '' — на нём у TMDB нет. */
  overview?: string;
}

export interface TmdbSearchResponse {
  results: TmdbListItem[];
  /** Страница ответа, с 1, и сколько их; без них — одна. */
  page?: number;
  total_pages?: number;
}

export interface TmdbPersonRef {
  id: number;
  name: string;
  profile_path?: string | null;
  gender?: number;
}

export interface TmdbCast extends TmdbPersonRef {
  character?: string;
}

export interface TmdbCrew extends TmdbPersonRef {
  job?: string;
}

/** Сезон в ответе о сериале: без серий, только постер и их число. */
export interface TmdbSeasonRef {
  season_number: number;
  /** null: дня ещё нет. */
  air_date?: string | null;
  episode_count?: number;
  poster_path?: string | null;
}

export interface TmdbDetails extends TmdbListItem {
  /** Номер фильма в IMDb. */
  imdb_id?: string | null;
  /** Номер сериала в IMDb, с append_to_response=external_ids. */
  external_ids?: { imdb_id?: string | null };
  runtime?: number | null;
  number_of_seasons?: number;
  /** У сериала — его сезоны, среди них спецматериалы, сезон 0. */
  seasons?: TmdbSeasonRef[];
  number_of_episodes?: number;
  production_countries?: { iso_3166_1: string }[];
  /** У сериала: «Returning Series», «Ended», «Canceled», «In Production»… */
  status?: string;
  last_air_date?: string | null;
  created_by?: TmdbPersonRef[];
  credits?: { cast?: TmdbCast[]; crew?: TmdbCrew[] };
  recommendations?: { results?: TmdbListItem[]; total_pages?: number };
  belongs_to_collection?: { id: number; name: string } | null;
  /** У сериала — минуты серии, обычная длина первой; часто пусто. */
  episode_run_time?: number[];
  /** У сериала — последняя вышедшая серия и следующая; их минуты заменяют пустой episode_run_time. */
  last_episode_to_air?: TmdbEpisode | null;
  /** Её дата и сезон — расписание сериала: что впереди. */
  next_episode_to_air?: TmdbEpisode | null;
  /** С append_to_response=videos: трейлеры и другие ролики, чаще на YouTube. */
  videos?: { results?: TmdbVideo[] };
  /** Возрастные отметки фильма по странам, с append_to_response=release_dates. */
  release_dates?: {
    results?: {
      iso_3166_1: string;
      release_dates?: {
        certification?: string;
        /** 1 — премьера, 2 и 3 — кино, 4 — цифра, 5 — диски, 6 — ТВ. */
        type?: number;
        /** «2027-10-01T00:00:00.000Z». */
        release_date?: string;
      }[];
    }[];
  };
  /** Возрастные отметки сериала по странам, с append_to_response=content_ratings. */
  content_ratings?: { results?: { iso_3166_1: string; rating?: string }[] };
  /** С append_to_response=images: кадры, без языка (`include_image_language`). */
  images?: { backdrops?: { file_path: string }[] };
}

/** Серия сериала: в списке сезона либо последняя и следующая из ответа о сериале. */
export interface TmdbEpisode {
  runtime?: number | null;
  /** «2026-12-28»; пусто или null, пока дня нет. */
  air_date?: string | null;
  season_number?: number;
  episode_number?: number;
  name?: string;
  /** «standard», «finale», «mid_season». */
  episode_type?: string;
}

/** Сезон сериала с его сериями, вышедшими и будущими. */
export interface TmdbSeason {
  episodes?: TmdbEpisode[];
  /** Своё описание сезона; '' — у TMDB нет. */
  overview?: string;
  /** С append_to_response=credits: постоянный состав сезона. */
  credits?: { cast?: TmdbCast[] };
  /** С append_to_response=aggregate_credits: кто сделал сколько серий. */
  aggregate_credits?: {
    crew?: (TmdbPersonRef & {
      jobs: { job: string; episode_count: number }[];
    })[];
  };
  /** С append_to_response=translations: описание на других языках, пустое — не переведено. */
  translations?: {
    translations?: { iso_639_1?: string; data?: { overview?: string } }[];
  };
}

export interface TmdbVideo {
  /** Номер ролика на YouTube. */
  key: string;
  /** «YouTube», «Vimeo». */
  site?: string;
  /** «Trailer», «Teaser», «Clip», «Featurette»… */
  type?: string;
  official?: boolean;
  iso_639_1?: string | null;
  /** «2026-12-20T17:00:00.000Z». */
  published_at?: string;
}

/** Коллекция: фильмы одной серии («Матрица»), без определённого порядка. */
export interface TmdbCollection {
  id: number;
  name: string;
  parts?: TmdbListItem[];
}

/** Фильм или сериал в общих титрах человека. */
export interface TmdbCredit extends TmdbListItem {
  character?: string;
  /** Сериал: в скольких сериях эта роль или работа. */
  episode_count?: number;
  /** Работа за кадром: «Director», «Screenplay», «Novel»… */
  job?: string;
}

export interface TmdbPerson {
  id: number;
  name: string;
  profile_path?: string | null;
  birthday?: string | null;
  place_of_birth?: string | null;
  biography?: string;
  combined_credits?: { cast?: TmdbCredit[]; crew?: TmdbCredit[] };
  deathday?: string | null;
  /** С append_to_response=translations: имя на других языках, пустое — не переведено. */
  translations?: {
    translations?: { iso_639_1?: string; data?: { name?: string } }[];
  };
  /** 1 — женщина, 2 — мужчина, 0 — не указан. */
  gender?: number;
  known_for_department?: string;
  /** С append_to_response=external_ids. */
  external_ids?: { imdb_id?: string | null; instagram_id?: string | null };
  /** Свой сайт человека. */
  homepage?: string | null;
  /** С append_to_response=images: все фото. */
  images?: { profiles?: { file_path?: string | null }[] };
}
