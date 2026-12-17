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
  overview?: string;
  genre_ids?: number[];
  genres?: TmdbGenre[];
  vote_average?: number;
  vote_count?: number;
  origin_country?: string[];
}

export interface TmdbSearchResponse {
  results: TmdbListItem[];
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

export interface TmdbDetails extends TmdbListItem {
  /** A film's IMDb id */
  imdb_id?: string | null;
  /** A series' IMDb id, with append_to_response=external_ids */
  external_ids?: { imdb_id?: string | null };
  runtime?: number | null;
  number_of_seasons?: number;
  number_of_episodes?: number;
  production_countries?: { iso_3166_1: string }[];
  /** A series: «Returning Series», «Ended», «Canceled», «In Production»… */
  status?: string;
  last_air_date?: string | null;
  created_by?: TmdbPersonRef[];
  credits?: { cast?: TmdbCast[]; crew?: TmdbCrew[] };
  recommendations?: { results?: TmdbListItem[] };
  similar?: { results?: TmdbListItem[] };
}

/** A title in a person's combined credits. */
export interface TmdbCredit extends TmdbListItem {
  character?: string;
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
}
