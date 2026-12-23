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
      imdb: 'nm0000401',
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

  it("the scenes: the frames of the films of the person's own profession — an actor's among the first three roles", () => {
    // Not «Апокалипсис сегодня» (the twelfth role), a series, a film without a frame, or
    // the film directed: the profession is the roles.
    expect(mapPersonWindow(raw()).scenes).toEqual({
      'movie:603': '/icmmSD4vTTDKOq2vvdulafOGw93.jpg',
      'movie:604': '/fixture-scene-604.jpg',
      'movie:15765': '/fixture-scene-15765.jpg',
    });
    const director = raw();
    director.known_for_department = 'Directing';
    expect(mapPersonWindow(director).scenes).toEqual({
      'movie:26593': '/fixture-scene-26593.jpg',
    });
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
    delete r.also_known_as;
    delete r.external_ids;
    expect(mapPersonWindow(r)).toMatchObject({
      birthday: '',
      deathday: '',
      place: '',
      orig: '',
      imdb: null,
    });
  });

  it('an actress tab is «Актриса»', () => {
    const r = raw();
    r.gender = 1;
    expect(mapPersonWindow(r).tabs[0]!.name).toBe('Актриса');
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

  it('only the actor, the director and the writer: no other crew work', () => {
    const r = raw();
    const crew = r.combined_credits!.crew!;
    const job = (department: string, job: string, id: number) => ({
      ...crew[1]!,
      id,
      department,
      job,
    });
    crew.push(
      job('Directing', 'Assistant Director', 11),
      job('Sound', 'Original Music Composer', 12),
      job('Camera', 'Director of Photography', 13),
      job('Writing', 'Screenplay', 14),
      job('Writing', 'Novel', 15),
    );
    const p = mapPersonWindow(r);
    expect(p.tabs.map((t) => [t.name, t.works.length])).toEqual([
      ['Актёр', 6],
      ['Сценарист', 2],
      ['Режиссёр', 1],
    ]);
  });

  it('the Latin name that matches the name, not the longest', () => {
    const r = raw();
    r.also_known_as = ['Ларри Фишбёрн', 'Laurence John Fishburne III'];
    expect(mapPersonWindow(r).orig).toBe('Laurence John Fishburne III');
    r.also_known_as = ['Ларри Фишбёрн'];
    expect(mapPersonWindow(r).orig).toBe('');
  });
});
