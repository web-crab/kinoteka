/** A SPARQL answer: rows of named values. */
export interface WikidataAnswer {
  results: {
    bindings: Partial<Record<string, { value: string; 'xml:lang'?: string }>>[];
  };
}

export interface WikidataClient {
  /** The awards and nominations of a title or a person by its IMDb id. */
  awards(imdbId: string): Promise<WikidataAnswer>;
}

export class WikidataError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'WikidataError';
    this.status = status;
  }
}

const API = 'https://query.wikidata.org/sparql';
const IMDB = /^(tt|nm)\d+$/;

// Every award (P166) and nomination (P1411) with its date (P585) and the work it is for
// (P1686), that work's TMDB id (P4947 a film, P4983 a series) and the labels. Picking the
// Oscars and Emmys here instead loses some of them and takes up to 20 s; it is done on our side.
const query = (
  imdbId: string,
) => `SELECT ?kind ?awardLabel ?en ?time ?forLabel ?tmdbM ?tmdbT WHERE {
  ?x wdt:P345 "${imdbId}" .
  { ?x p:P166 ?st . ?st ps:P166 ?award . BIND("won" AS ?kind) }
  UNION { ?x p:P1411 ?st . ?st ps:P1411 ?award . BIND("nom" AS ?kind) }
  OPTIONAL { ?st pq:P585 ?time }
  OPTIONAL { ?st pq:P1686 ?for . OPTIONAL { ?for wdt:P4947 ?tmdbM } OPTIONAL { ?for wdt:P4983 ?tmdbT } }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "ru,en". ?award rdfs:label ?awardLabel . ?for rdfs:label ?forLabel . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". ?award rdfs:label ?en . }
}`;

/** Wikidata's public query service: no key, only the IMDb id goes out. */
export function createWikidataClient(
  opts: { fetch?: typeof fetch } = {},
): WikidataClient {
  const send: typeof fetch =
    opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  return {
    async awards(imdbId) {
      if (!IMDB.test(imdbId)) {
        throw new WikidataError(400, 'Wikidata: неверный номер IMDb');
      }
      const url = new URL(API);
      url.searchParams.set('query', query(imdbId));
      url.searchParams.set('format', 'json');
      let r: Response;
      try {
        r = await send(url.href, {
          headers: { Accept: 'application/sparql-results+json' },
        });
      } catch (e) {
        if (e instanceof TypeError) {
          throw new WikidataError(0, 'Нет связи с Wikidata');
        }
        throw e;
      }
      if (!r.ok)
        throw new WikidataError(r.status, `Wikidata: ошибка ${r.status}`);
      return (await r.json()) as WikidataAnswer;
    },
  };
}
