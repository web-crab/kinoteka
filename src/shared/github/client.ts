import { fix } from '../domain/catalog';
import type { Catalog } from '../domain/types';
import { decodeBase64Utf8, encodeBase64Utf8 } from './base64';

export interface Pulled {
  catalog: Catalog;
  sha: string | null;
}

/** The memory file as GitHub gives it: `text` null when its sha is the one known. */
export interface MemoryAnswer {
  sha: string;
  text: string | null;
}

export interface GithubClient {
  pull(): Promise<Pulled>;
  /**
   * imdb.json beside data.json, the memory the monthly build writes; null while there is
   * none. With the sha already known, only the sha is asked, not the file.
   */
  imdb(known?: string): Promise<MemoryAnswer | null>;
  push(
    c: Catalog,
    sha: string | null,
    message: string,
  ): Promise<{ sha: string }>;
}

export class GithubError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GithubError';
    this.status = status;
  }
}

interface ContentsFile {
  sha: string;
  content?: string;
  encoding?: string;
}

/** data.json and imdb.json in the data repo through the GitHub Contents API. */
export function createGithubClient(opts: {
  token: string;
  repo: string;
  fetch?: typeof fetch;
}): GithubClient {
  // Called as a plain function: fetch must not get another object as `this`.
  const send: typeof fetch =
    opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const request = async (input: string, init: RequestInit) => {
    try {
      return await send(input, init);
    } catch (e) {
      // fetch rejects with a TypeError when there is no network.
      if (e instanceof TypeError)
        throw new GithubError(0, 'Нет связи с GitHub');
      throw e;
    }
  };
  const path = opts.repo.split('/').map(encodeURIComponent).join('/');
  const contents = `https://api.github.com/repos/${path}/contents/`;
  const url = `${contents}data.json`;
  const memoryUrl = `${contents}imdb.json`;
  const headers = (accept = 'application/vnd.github+json') => ({
    Authorization: `Bearer ${opts.token}`,
    Accept: accept,
    'X-GitHub-Api-Version': '2022-11-28',
  });
  const fail = (status: number) =>
    new GithubError(
      status,
      status === 401 ? 'GitHub не принял токен' : `GitHub: ошибка ${status}`,
    );

  return {
    async pull() {
      const r = await request(`${url}?t=${Date.now()}`, {
        headers: headers(),
        cache: 'no-store',
      });
      if (r.status === 404) return { catalog: fix({}), sha: null };
      if (!r.ok) throw fail(r.status);
      const file = (await r.json()) as ContentsFile;
      if (file.encoding === 'none') {
        // Files over 1 MB come without content; ask for the raw file.
        const raw = await request(`${url}?t=${Date.now()}`, {
          headers: headers('application/vnd.github.raw+json'),
          cache: 'no-store',
        });
        if (!raw.ok) throw fail(raw.status);
        return { catalog: fix(JSON.parse(await raw.text())), sha: file.sha };
      }
      return {
        catalog: fix(JSON.parse(decodeBase64Utf8(file.content ?? ''))),
        sha: file.sha,
      };
    },

    async imdb(known) {
      const r = await request(`${memoryUrl}?t=${Date.now()}`, {
        headers: headers(),
        cache: 'no-store',
      });
      if (r.status === 404) return null;
      if (!r.ok) throw fail(r.status);
      const file = (await r.json()) as ContentsFile;
      if (file.sha === known) return { sha: file.sha, text: null };
      if (file.encoding !== 'none') {
        return { sha: file.sha, text: decodeBase64Utf8(file.content ?? '') };
      }
      // Files over 1 MB come without content: the memory mostly is one.
      const raw = await request(`${memoryUrl}?t=${Date.now()}`, {
        headers: headers('application/vnd.github.raw+json'),
        cache: 'no-store',
      });
      if (!raw.ok) throw fail(raw.status);
      return { sha: file.sha, text: await raw.text() };
    },

    async push(c, sha, message) {
      const body: Record<string, string> = {
        message,
        content: encodeBase64Utf8(JSON.stringify(c, null, 1) + '\n'),
      };
      if (sha) body.sha = sha;
      const r = await request(url, {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new GithubError(r.status, `GitHub: ошибка ${r.status}`);
      const json = (await r.json()) as { content: { sha: string } };
      return { sha: json.content.sha };
    },
  };
}
