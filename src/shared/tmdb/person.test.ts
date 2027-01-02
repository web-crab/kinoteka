import { describe, expect, it } from 'vitest';
import fishburne from '../../backend/fixtures/tmdb/person-2975.json';
import { mapPersonWindow } from './person';
import type { TmdbPerson } from './types';

const raw = () => structuredClone(fishburne) as TmdbPerson;

describe('mapPersonWindow', () => {
  it('Laurence Fishburne', () => {
    const p = mapPersonWindow(raw());
    expect(p).toMatchObject({
      id: 2975,
      name: 'Лоренс Фишбёрн',
      orig: 'Laurence Fishburne',
      birthday: '1961-07-30',
      deathday: '',
      place: 'Augusta, Georgia, USA',
    });
    expect(p.tabs.map((t) => [t.name, t.works.length])).toEqual([
      ['Актёр', 6],
      ['Режиссёр', 1],
    ]);
    expect(p.tabs[0]!.works[0]).toMatchObject({
      id: 'movie:603',
      title: 'Матрица',
    });
    expect(p.known['movie:15765']!.poster).toBe(
      '/ekCZaoknkwamSpXonOHitGQhHwa.jpg',
    );
    expect(p.known['tv:98624']!.title).toBe('#FreeRayshawn');
  });

  it('the photos: the main one first, each once', () => {
    expect(mapPersonWindow(raw()).photos).toEqual([
      '/2GbXERENPpl5MmlqOLlPVaVtifD.jpg',
      '/fixture-photo-2975-2.jpg',
      '/fixture-photo-2975-3.jpg',
      '/fixture-photo-2975-4.jpg',
    ]);
    const r = raw();
    delete r.images;
    expect(mapPersonWindow(r).photos).toEqual([
      '/2GbXERENPpl5MmlqOLlPVaVtifD.jpg',
    ]);
    r.profile_path = null;
    expect(mapPersonWindow(r).photos).toEqual([]);
  });

  it('the links: IMDb, Instagram and the own site; an address that is no web page is left out', () => {
    expect(mapPersonWindow(raw()).links).toEqual([
      { name: 'IMDb', url: 'https://www.imdb.com/name/nm0000401/' },
      {
        name: 'Instagram',
        url: 'https://www.instagram.com/laurencefishburne/',
      },
      { name: 'Сайт', url: 'https://example.com/fishburne' },
    ]);
    const r = raw();
    r.homepage = 'javascript:alert(1)';
    r.external_ids = { imdb_id: null, instagram_id: 'a/b?c' };
    expect(mapPersonWindow(r).links).toEqual([]);
  });

  it('without dates, a place or other names: empty strings', () => {
    const r = raw();
    delete r.birthday;
    r.place_of_birth = null;
    delete r.translations;
    delete r.external_ids;
    expect(mapPersonWindow(r)).toMatchObject({
      birthday: '',
      deathday: '',
      place: '',
      orig: '',
    });
  });

  it('an actress tab is «Актриса»', () => {
    const r = raw();
    r.gender = 1;
    const p = mapPersonWindow(r);
    expect(p.sex).toBe('woman');
    expect(p.tabs[0]!.name).toBe('Актриса');
  });

  it('talk shows and «Self» are not roles', () => {
    const r = raw();
    const cast = r.combined_credits!.cast!;
    cast.push(
      { ...cast[5]!, id: 1, character: 'Self', genre_ids: [35] },
      { ...cast[5]!, id: 2, character: 'Гость', genre_ids: [10767] },
    );
    expect(mapPersonWindow(r).tabs[0]!.works).toHaveLength(6);
  });

  it('archive footage is not a role', () => {
    const r = raw();
    const cast = r.combined_credits!.cast!;
    cast.push(
      { ...cast[5]!, id: 1, character: '(archive footage)' },
      { ...cast[5]!, id: 2, character: 'Neo (Archival Photo) (uncredited)' },
      { ...cast[5]!, id: 3, character: 'Archive Keeper' },
    );
    const works = mapPersonWindow(r).tabs[0]!.works.map((w) => w.tmdb);
    expect(works).toHaveLength(7);
    expect(works).toContain(3);
  });

  it('minor: a documentary; cameo: few episodes of a series, or a film with no credit', () => {
    const r = raw();
    const film = { id: 0, title: 'x', media_type: 'movie', genre_ids: [18] };
    const series = { ...film, media_type: 'tv' };
    r.combined_credits = {
      cast: [
        { ...film, id: 1, character: 'Linda' },
        { ...film, id: 2, character: 'Narrator (voice)', genre_ids: [99] },
        { ...film, id: 3, character: 'Woody (voice)', genre_ids: [16] },
        { ...series, id: 4, character: 'Guest', episode_count: 2 },
        { ...series, id: 5, character: 'Lead', episode_count: 6 },
        // Разные роли в одном сериале TMDB пишет порознь: серии складываются.
        { ...series, id: 6, character: 'Bert', episode_count: 1 },
        { ...series, id: 6, character: 'Hal', episode_count: 2 },
        { ...series, id: 10, character: 'Regular', episode_count: 11 },
        { ...film, id: 11, character: 'Waiter (uncredited)' },
        // Одна роль в титрах есть, другая нет.
        { ...film, id: 12, character: 'Guard (uncredited)' },
        { ...film, id: 12, character: 'King' },
        // Сколько серий, TMDB не сказал.
        { ...series, id: 7, character: 'Somebody' },
        { ...series, id: 9, character: 'Morgause', episode_count: 0 },
        // Снял и мелькнул сам: работа своя.
        { ...series, id: 8, character: 'Passer-by', episode_count: 1 },
      ],
      crew: [{ ...series, id: 8, job: 'Director' }],
    };
    const { minor, cameos } = mapPersonWindow(r);
    expect(minor).toEqual(['movie:2']);
    expect(cameos).toEqual({ 'tv:4': 2, 'tv:5': 6, 'tv:6': 3, 'movie:11': 0 });
  });

  it('a work repeats once in a tab; the known profession comes first', () => {
    const r = raw();
    const crew = r.combined_credits!.crew!;
    crew.push({ ...crew[1]! });
    r.known_for_department = 'Directing';
    const p = mapPersonWindow(r);
    expect(p.tabs.map((t) => [t.name, t.works.length])).toEqual([
      ['Режиссёр', 1],
      ['Актёр', 6],
    ]);
  });

  it('a work in a tab is the one in known: the window holds each work once', () => {
    const p = mapPersonWindow(raw());
    const works = p.tabs.flatMap((t) => t.works);
    expect(works.length).toBeGreaterThan(0);
    for (const w of works) expect(w).toBe(p.known[w.id]);
  });

  /** Вкладки сценариста с этими работами, каждая — на своей записи. */
  const tabsOf = (...jobs: string[]) => {
    const r = raw();
    r.known_for_department = 'Writing';
    const credit = r.combined_credits!.crew![1]!;
    r.combined_credits = {
      crew: jobs.map((job, i) => ({ ...credit, id: i + 1, job })),
    };
    return mapPersonWindow(r).tabs.map((t) => [t.name, t.works.length]);
  };

  it("the jobs of a title's makers are the tabs, by the same roles", () => {
    expect(
      tabsOf(
        'Screenplay',
        'Writer',
        'Teleplay',
        'Series Composition',
        'Director',
        'Series Director',
        'Creator',
      ),
    ).toEqual([
      ['Сценарист', 4],
      ['Режиссёр', 2],
      ['Создатель', 1],
    ]);
  });

  it('whose book it was is the author, not the screenwriter; comics and characters make no tab', () => {
    expect(tabsOf('Novel', 'Book', 'Comic Book', 'Characters')).toEqual([
      ['Автор книг', 2],
    ]);
  });

  it('to TMDB an author is a writer too: the fuller of the two tabs goes first', () => {
    const directed = ['Director', 'Director', 'Director'];
    expect(tabsOf(...directed, 'Novel', 'Novel', 'Writer')).toEqual([
      ['Автор книг', 2],
      ['Режиссёр', 3],
      ['Сценарист', 1],
    ]);
    expect(tabsOf(...directed, 'Novel', 'Writer', 'Writer')).toEqual([
      ['Сценарист', 2],
      ['Режиссёр', 3],
      ['Автор книг', 1],
    ]);
  });

  it('no other crew work beside a profession', () => {
    expect(
      tabsOf(
        'Writer',
        'Director',
        'Assistant Director',
        'Original Music Composer',
        'Director of Photography',
        'Story',
        'Storyboard',
        'Lyricist',
      ),
    ).toEqual([
      ['Сценарист', 1],
      ['Режиссёр', 1],
    ]);
  });

  it('a composer, whose work has no tab of its own: all the works in one, each once', () => {
    const r = raw();
    const [film, series] = r.combined_credits!.cast!;
    const score = { job: 'Original Music Composer', character: undefined };
    const credits = {
      cast: [{ ...film!, character: 'Self' }],
      crew: [
        { ...film!, ...score },
        { ...series!, ...score },
        { ...film!, ...score, job: 'Conductor' },
      ],
    };
    r.combined_credits = credits;
    const p = mapPersonWindow(r);
    expect(p.tabs.map((t) => t.works.map((w) => w.tmdb))).toEqual([
      [film!.id, series!.id],
    ]);
    expect(p.minor).toEqual([]);
    // Работ за кадром нет, только появления — показывают их.
    r.combined_credits = { ...credits, crew: [] };
    expect(mapPersonWindow(r).tabs[0]!.works).toHaveLength(1);
    r.combined_credits = {};
    expect(mapPersonWindow(r).tabs).toEqual([]);
  });

  it('the main profession is named when it has no tab of its own', () => {
    const r = raw();
    const credit = r.combined_credits!.crew![1]!;
    const job = (department: string, ...jobs: string[]) => {
      r.known_for_department = department;
      r.combined_credits!.crew = jobs.map((j) => ({ ...credit, job: j }));
      return mapPersonWindow(r).job;
    };
    expect(job('Sound', 'Original Music Composer')).toBe('Композитор');
    // Звукорежиссёр для TMDB в том же отделе.
    expect(job('Sound', 'Sound Designer')).toBe('');
    expect(job('Camera', 'Director of Photography')).toBe('Оператор');
    expect(job('Production', 'Producer')).toBe('Продюсер');
    expect(job('Directing', 'Director')).toBe('');
    expect(job('Writing', 'Novel')).toBe('');
    expect(job('Acting')).toBe('');
    // Ведущий: ролей нет, а для TMDB он актёр.
    r.combined_credits = {};
    expect(job('Acting')).toBe('');
  });

  it('no tab for the main profession: all the works go first, the roles stay beside', () => {
    const r = raw();
    const credit = r.combined_credits!.crew![1]!;
    const names = (department: string, ...jobs: string[]) => {
      r.known_for_department = department;
      r.combined_credits!.crew = jobs.map((job, i) => ({
        ...credit,
        id: i + 1,
        job,
      }));
      return mapPersonWindow(r).tabs.map((t) => [t.name, t.works.length]);
    };
    const roles = ['Актёр', 6];
    expect(names('Sound', 'Original Music Composer', 'Director')).toEqual([
      ['Все работы', 2],
      roles,
      ['Режиссёр', 1],
    ]);
    // Работ за кадром нет — нет и вкладки.
    expect(names('Sound')).toEqual([roles]);
    // Автор и создатель — тоже сценаристы: своя вкладка у них есть.
    expect(names('Writing', 'Novel', 'Producer')).toEqual([
      ['Автор книг', 1],
      roles,
    ]);
    expect(names('Writing', 'Creator', 'Producer')).toEqual([
      roles,
      ['Создатель', 1],
    ]);
    expect(names('Acting', 'Producer')).toEqual([roles]);
    expect(names('Production', 'Producer')).toEqual([['Все работы', 1], roles]);
  });

  it('the name in Latin letters: the English one, unless it says nothing new', () => {
    const r = raw();
    const named = (name: string) => {
      r.translations = { translations: [{ iso_639_1: 'en', data: { name } }] };
      return mapPersonWindow(r).orig;
    };
    expect(named('Larry Fishburne')).toBe('Larry Fishburne');
    // Того же имени и нелатинского второй строкой нет.
    expect(named(r.name)).toBe('');
    expect(named('中田譲治')).toBe('');
    expect(named('')).toBe('');
  });
});
