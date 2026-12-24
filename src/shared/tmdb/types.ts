/** TMDB answers: only the fields the site reads. */
export interface TmdbGenre {
  id: number;
  name: string;
}

/** A film, series or person in search results and lists. */
export interface TmdbListItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  /** A person: the photo, what they are known for, 1 for a woman. */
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
}

export interface TmdbSearchResponse {
  results: TmdbListItem[];
  /** The page of the answer, from 1, and how many there are; one without them. */
  page?: number;
  total_pages?: number;
}

export interface TmdbPersonRef {
  id: number;
  name: string;
  profile_path?: string | null;
}

export interface TmdbCast extends TmdbPersonRef {
  character?: string;
}

export interface TmdbCrew extends TmdbPersonRef {
  job?: string;
}

/** A season in a series' details: no episodes, the poster and the count alone. */
export interface TmdbSeasonRef {
  season_number: number;
  /** null: no day yet. */
  air_date?: string | null;
  episode_count?: number;
  poster_path?: string | null;
}

export interface TmdbDetails extends TmdbListItem {
  /** A film's IMDb id */
  imdb_id?: string | null;
  /** A series' IMDb id, with append_to_response=external_ids */
  external_ids?: { imdb_id?: string | null };
  runtime?: number | null;
  number_of_seasons?: number;
  /** A series: its seasons, the specials as season 0 among them. */
  seasons?: TmdbSeasonRef[];
  number_of_episodes?: number;
  production_countries?: { iso_3166_1: string }[];
  /** A series: «Returning Series», «Ended», «Canceled», «In Production»… */
  status?: string;
  last_air_date?: string | null;
  created_by?: TmdbPersonRef[];
  credits?: { cast?: TmdbCast[]; crew?: TmdbCrew[] };
  recommendations?: { results?: TmdbListItem[] };
  similar?: { results?: TmdbListItem[] };
  backdrop_path?: string | null;
  belongs_to_collection?: { id: number; name: string } | null;
  /** A series: minutes of an episode, the usual length first; often empty. */
  episode_run_time?: number[];
  /** A series: the episode aired last and the one coming next; their minutes stand in for an empty episode_run_time. */
  last_episode_to_air?: TmdbEpisode | null;
  /** Its date and season are the series' schedule: what comes next. */
  next_episode_to_air?: TmdbEpisode | null;
  /** The plot in the language asked for; '' when TMDB has none in it. */
  overview?: string;
  /** With append_to_response=videos: trailers and other clips, mostly on YouTube. */
  videos?: { results?: TmdbVideo[] };
  /** A film's age marks by country, with append_to_response=release_dates */
  release_dates?: {
    results?: {
      iso_3166_1: string;
      release_dates?: { certification?: string }[];
    }[];
  };
  /** A series' age marks by country, with append_to_response=content_ratings */
  content_ratings?: { results?: { iso_3166_1: string; rating?: string }[] };
  /**
   * With append_to_response=images: the frames of the title. A frame with a language has
   * the title written on it.
   */
  images?: {
    backdrops?: { file_path: string; iso_639_1?: string | null }[];
  };
}

/** An episode of a series: in a season's list, or the last and the next one of the details. */
export interface TmdbEpisode {
  runtime?: number | null;
  /** «2026-12-28»; empty or null while no day is set. */
  air_date?: string | null;
  season_number?: number;
  episode_number?: number;
  name?: string;
  /** «standard», «finale», «mid_season». */
  episode_type?: string;
}

/** A season of a series with its episodes, aired and coming. */
export interface TmdbSeason {
  episodes?: TmdbEpisode[];
  /** The season's own plot; '' when TMDB has none. */
  overview?: string;
  /** With append_to_response=credits: the season's regulars. */
  credits?: { cast?: TmdbCast[] };
  /** With append_to_response=aggregate_credits: who made how many of the episodes. */
  aggregate_credits?: {
    crew?: (TmdbPersonRef & {
      jobs: { job: string; episode_count: number }[];
    })[];
  };
}

export interface TmdbVideo {
  /** YouTube's id of the clip. */
  key: string;
  /** «YouTube», «Vimeo». */
  site?: string;
  /** «Trailer», «Teaser», «Clip», «Featurette»… */
  type?: string;
  official?: boolean;
  iso_639_1?: string | null;
}

/** A collection: the films of one series («Матрица»), in no set order. */
export interface TmdbCollection {
  id: number;
  name: string;
  parts?: TmdbListItem[];
}

/** A title in a person's combined credits. */
export interface TmdbCredit extends TmdbListItem {
  character?: string;
  /** A crew credit: «Director», «Screenplay», «Novel»… */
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
  /** Other spellings of the name: the Latin one among them. */
  also_known_as?: string[];
  /** 1 for a woman */
  gender?: number;
  known_for_department?: string;
  /** With append_to_response=external_ids */
  external_ids?: { imdb_id?: string | null; instagram_id?: string | null };
  /** The person's own site. */
  homepage?: string | null;
  /** With append_to_response=images: all the photos. */
  images?: { profiles?: { file_path?: string | null }[] };
}
