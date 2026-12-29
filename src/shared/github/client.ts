import { fix } from '../domain/catalog';
import type { Catalog } from '../domain/types';
import { decodeBase64Utf8, encodeBase64Utf8 } from './base64';

export interface Pulled {
  catalog: Catalog;
  sha: string | null;
}

/** Файл рядом с data.json, как его отдаёт GitHub: `text` — null, если его sha уже известен. */
export interface FileAnswer {
  sha: string;
  text: string | null;
}

export interface GithubClient {
  /** Каталог; null — на GitHub тот же файл, чей sha уже известен (`known`), и он не читается. */
  pull(known?: string | null): Promise<Pulled | null>;
  /**
   * imdb.json рядом с data.json — память, которую пишет ежемесячная сборка; null, пока файла
   * нет. С уже известным sha спрашивается только sha, не файл.
   */
  imdb(known?: string): Promise<FileAnswer | null>;
  /** follow.json там же — новости для «Ждётся», их раз в день пишет задача; отвечает как `imdb`. */
  follow(known?: string): Promise<FileAnswer | null>;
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

/** data.json, imdb.json и follow.json репозитория с данными через GitHub Contents API. */
export function createGithubClient(opts: {
  token: string;
  repo: string;
  fetch?: typeof fetch;
}): GithubClient {
  // Зовётся как обычная функция: fetch не должен получить чужой объект в `this`.
  const send: typeof fetch =
    opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const request = async (input: string, init: RequestInit) => {
    try {
      return await send(input, init);
    } catch (e) {
      // Без сети fetch отклоняется с TypeError.
      if (e instanceof TypeError)
        throw new GithubError(0, 'Нет связи с GitHub');
      throw e;
    }
  };
  const path = opts.repo.split('/').map(encodeURIComponent).join('/');
  const contents = `https://api.github.com/repos/${path}/contents/`;
  const url = `${contents}data.json`;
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

  const beside = async (
    name: string,
    known: string | undefined,
  ): Promise<FileAnswer | null> => {
    const fileUrl = `${contents}${name}`;
    const r = await request(`${fileUrl}?t=${Date.now()}`, {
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
    // Файлы больше 1 МБ приходят без содержимого: память чаще всего такая.
    const raw = await request(`${fileUrl}?t=${Date.now()}`, {
      headers: headers('application/vnd.github.raw+json'),
      cache: 'no-store',
    });
    if (!raw.ok) throw fail(raw.status);
    return { sha: file.sha, text: await raw.text() };
  };

  return {
    async pull(known) {
      // Копию из кэша браузер каждый раз сверяет с GitHub (ETag): тот же файл — 304 без
      // содержимого, а не 200 КБ.
      const r = await request(url, { headers: headers(), cache: 'no-cache' });
      if (r.status === 404) return { catalog: fix({}), sha: null };
      if (!r.ok) throw fail(r.status);
      const file = (await r.json()) as ContentsFile;
      if (known && file.sha === known) return null;
      if (file.encoding === 'none') {
        // Файлы больше 1 МБ приходят без содержимого: просим сам файл.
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

    imdb: (known) => beside('imdb.json', known),
    follow: (known) => beside('follow.json', known),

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
