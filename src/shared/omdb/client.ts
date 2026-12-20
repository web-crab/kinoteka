/** An OMDb answer: only the fields the site reads. */
export interface OmdbTitle {
  Response: 'True' | 'False';
  /** With Response False: «Incorrect IMDb ID.», «Movie not found!»… */
  Error?: string;
  /** «8.7» or «N/A» */
  imdbRating?: string;
  /** «2,205,000» or «N/A»: only the fake memory reads it, as the monthly build reads IMDb's votes. */
  imdbVotes?: string;
  /** «Won 4 Oscars. 42 wins & 52 nominations total» or «N/A» */
  Awards?: string;
}

export interface OmdbClient {
  /** One title by its IMDb id; an unknown id is an answer with Response False. */
  title(imdbId: string): Promise<OmdbTitle>;
}

export class OmdbError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'OmdbError';
    this.status = status;
  }
}

const API = 'https://www.omdbapi.com/';

/** OMDb (IMDb data): a free key gives 1000 requests a day; a wrong key and the limit both answer 401. */
export function createOmdbClient(opts: {
  key: string;
  fetch?: typeof fetch;
}): OmdbClient {
  const send: typeof fetch =
    opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  return {
    async title(imdbId) {
      const url = new URL(API);
      url.searchParams.set('i', imdbId);
      url.searchParams.set('apikey', opts.key);
      let r: Response;
      try {
        r = await send(url.href);
      } catch (e) {
        if (e instanceof TypeError) throw new OmdbError(0, 'Нет связи с OMDb');
        throw e;
      }
      if (!r.ok) {
        throw new OmdbError(
          r.status,
          r.status === 401 ? 'OMDb не принял ключ' : `OMDb: ошибка ${r.status}`,
        );
      }
      return (await r.json()) as OmdbTitle;
    },
  };
}
