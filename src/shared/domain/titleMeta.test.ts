import { describe, expect, it } from 'vitest';
import {
  capital,
  countryName,
  genreNames,
  lengthText,
  runtimeText,
  seasonsText,
  yearsOf,
} from './titleMeta';

describe('years on a card', () => {
  it('a film, or a series TMDB has not described yet: its year', () => {
    expect(yearsOf('1999', undefined)).toBe('1999');
  });

  it('an ended series: first and last year', () => {
    expect(yearsOf('2011', 2019)).toBe('2011–2019');
  });

  it('a series that ended the year it began: the year once', () => {
    expect(yearsOf('2012', 2012)).toBe('2012');
  });

  it('the end before the beginning, as IMDb and TMDB count a series differently: one year', () => {
    expect(yearsOf('1983', 1975)).toBe('1983');
  });

  it('a running series: «с» and the first year', () => {
    expect(yearsOf('2022', null)).toBe('с 2022');
  });

  it('no first year: nothing', () => {
    expect(yearsOf('', 2019)).toBe('');
    expect(yearsOf('', null)).toBe('');
    // Запись каталога бывает и без поля `year`.
    expect(yearsOf(undefined, undefined)).toBe('');
  });
});

describe('country on a card', () => {
  it('a short Russian name from the ISO code', () => {
    expect(countryName('US')).toBe('США');
    expect(countryName('GB')).toBe('Британия');
    expect(countryName('JP')).toBe('Япония');
    expect(countryName('KR')).toBe('Южная Корея');
    expect(countryName('HK')).toBe('Гонконг');
  });

  it('countries that are gone keep their names', () => {
    expect(countryName('SU')).toBe('СССР');
    expect(countryName('YU')).toBe('Югославия');
    expect(countryName('XC')).toBe('Чехословакия');
    expect(countryName('XG')).toBe('ГДР');
  });

  it('no code: nothing', () => {
    expect(countryName('')).toBe('');
  });
});

describe('the panel of a card', () => {
  it('a runtime: «2 ч 16 мин», under an hour the minutes alone, unknown nothing', () => {
    expect(runtimeText(120)).toBe('2 ч');
    expect(runtimeText(136)).toBe('2 ч 16 мин');
    expect(runtimeText(45)).toBe('45 мин');
    expect(runtimeText(0)).toBe('');
    expect(runtimeText(null)).toBe('');
  });

  it('seasons and episodes; episodes may be unknown', () => {
    expect(seasonsText(8, 73)).toBe('8 сезонов, 73 серии');
    expect(seasonsText(1, 8)).toBe('1 сезон, 8 серий');
    expect(seasonsText(2, 21)).toBe('2 сезона, 21 серия');
    expect(seasonsText(3, 0)).toBe('3 сезона');
    expect(seasonsText(0, 10)).toBe('');
    // Карточка: одни серии, слово целиком; сезоны — только без них.
    expect(seasonsText(8, 73, true)).toBe('73 серии');
    expect(seasonsText(1, 5, true)).toBe('5 серий');
    expect(seasonsText(1, 1, true)).toBe('1 серия');
    expect(seasonsText(3, 0, true)).toBe('3 сез.');
    expect(seasonsText(1, 0, true)).toBe('1 сез.');
    expect(seasonsText(3, 0, true)).toBe('3 сез.');
  });

  it('the length of a series in its window; what is unknown leaves no gap', () => {
    expect(lengthText('8 сезонов, 73 серии', 73, 'по 1 ч')).toBe(
      '8 сезонов, 73 серии по 1 ч',
    );
    expect(lengthText('3 сезона', 0, 'по 45 мин')).toBe(
      '3 сезона, серии по 45 мин',
    );
    // Серии в памяти есть, а номеров сезонов нет: слов о сезонах нет.
    expect(lengthText('', 10, 'по 45 мин')).toBe('серии по 45 мин');
    expect(lengthText('', 0, 'по 45 мин')).toBe('серии по 45 мин');
    expect(lengthText('2 ч 16 мин', 0, '')).toBe('2 ч 16 мин');
  });

  it('capital: the first letter upper case, the rest untouched; empty stays empty', () => {
    expect(capital('фантастика, боевик')).toBe('Фантастика, боевик');
    expect(capital('НФ и фэнтези')).toBe('НФ и фэнтези');
    expect(capital('')).toBe('');
  });
});

// Тройки жанров IMDb, как их дают его данные за декабрь 2026 (по алфавиту).
const first = (imdb: string) => genreNames(imdb.split(','))[0];
const all = (imdb: string) => genreNames(imdb.split(','));

describe("the genres of a card: the most telling of IMDb's three first", () => {
  it("in Russian; a cartoon's «мультфильм» is left out (the poster says it), as is a genre with no name yet", () => {
    expect(all('Adventure,Animation,Family')).toEqual([
      'приключения',
      'семейный',
    ]);
    expect(all('Cyberpunk,Drama')).toEqual(['драма']);
    expect(genreNames([])).toEqual([]);
    expect(all('Action')).toEqual(['боевик']);
    expect(all('Film-Noir')).toEqual(['нуар']);
    expect(all('History')).toEqual(['реальные события']);
  });

  it.each([
    ['See', 'Action,Drama,Sci-Fi', 'фантастика'],
    ['Harry Potter', 'Adventure,Family,Fantasy', 'фэнтези'],
    ['The Lighthouse', 'Drama,Fantasy,Horror', 'ужасы'],
    ['The Invisible Guest', 'Crime,Drama,Mystery', 'детектив'],
    ['Breaking Bad', 'Crime,Drama,Thriller', 'криминал'],
    ['Titanic', 'Drama,Romance', 'мелодрама'],
    ['Chernobyl', 'Drama,History,Thriller', 'реальные события'],
    ['The Thin Red Line', 'Drama,History,War', 'военный'],
    ['Nathan for You', 'Comedy,Documentary', 'документальный'],
    ['Grease', 'Comedy,Musical,Romance', 'мюзикл'],
  ])('a world before a story, drama last: %s', (_title, imdb, genre) => {
    expect(first(imdb)).toBe(genre);
  });

  it.each([
    ['John Wick', 'Action,Crime,Thriller', 'боевик'],
    ['Skyfall', 'Action,Adventure,Thriller', 'боевик'],
    ['The Covenant', 'Action,Drama,Thriller', 'боевик'],
    // Детектив первым: у «Sherlock Holmes» та же тройка, что у «DOA».
    ['Sherlock Holmes', 'Action,Adventure,Mystery', 'детектив'],
    // С драмой боевик — не главное.
    ['Squid Game', 'Action,Crime,Drama', 'криминал'],
    ['Blade Runner 2049', 'Action,Drama,Mystery', 'детектив'],
    ['Dune, Shōgun', 'Action,Adventure,Drama', 'приключения'],
    ['Pearl Harbor', 'Action,Drama,Romance', 'мелодрама'],
    ['Cast Away', 'Adventure,Drama,Romance', 'приключения'],
    // Мир или реальные события всё равно первые.
    ['The Matrix', 'Action,Sci-Fi', 'фантастика'],
    ['Dunkirk', 'Action,Drama,History', 'реальные события'],
  ])('an action film is an action film: %s', (_title, imdb, genre) => {
    expect(first(imdb)).toBe(genre);
  });

  it('a life says little: «биография» only when IMDb has nothing else', () => {
    expect(all('Biography')).toEqual(['биография']);
    // «Oppenheimer», «A Beautiful Mind», «GoodFellas».
    expect(all('Biography,Drama,History')).toEqual([
      'реальные события',
      'драма',
    ]);
    expect(all('Biography,Drama,Mystery')).toEqual(['детектив', 'драма']);
    expect(all('Biography,Crime,Drama')).toEqual(['криминал', 'драма']);
    expect(all('Biography,Drama')).toEqual(['драма']);
    // Остальное читается так, будто биографии и не было: «Green Book», «Hachi».
    expect(all('Biography,Comedy,Drama')).toEqual(['трагикомедия']);
    expect(first('Biography,Drama,Family')).toBe('семейный');
  });

  it.each([
    ['RRRrrrr!!!', 'Comedy,Crime,Mystery', 'комедия'],
    ['Brooklyn Nine-Nine', 'Comedy,Crime', 'комедия'],
    ['Shaun of the Dead', 'Comedy,Horror', 'комедия'],
    ['Ghostbusters', 'Action,Comedy,Fantasy', 'комедия'],
    // Блокбастер с шутками — не комедия.
    ['Guardians of the Galaxy', 'Action,Adventure,Comedy', 'боевик'],
  ])('a comedy is a comedy, whatever its world: %s', (_title, imdb, genre) => {
    expect(first(imdb)).toBe(genre);
  });

  it('a comedy with drama and nothing else is a tragicomedy, one genre of the two', () => {
    expect(all('Comedy,Drama')).toEqual(['трагикомедия']); // «The Truman Show»
    // Мультфильм — не жанр: «BoJack Horseman».
    expect(all('Animation,Comedy,Drama')).toEqual(['трагикомедия']);
  });

  it('a comedy with drama and a third genre is a comedy', () => {
    // «Beau Is Afraid».
    expect(all('Comedy,Drama,Horror')).toEqual(['комедия', 'ужасы', 'драма']);
    expect(first('Comedy,Drama,Mystery')).toBe('комедия'); // «Resident Alien»
    expect(first('Comedy,Drama,War')).toBe('комедия'); // «Jojo Rabbit»
    expect(first('Adventure,Comedy,Drama')).toBe('комедия'); // «Hunt for the Wilderpeople»
    // «The Terminal», «How I Met Your Mother».
    expect(all('Comedy,Drama,Romance')).toEqual([
      'комедия',
      'мелодрама',
      'драма',
    ]);
  });

  it('a crime or an action comes before the jokes of a comedy with drama', () => {
    // «Knives Out».
    expect(all('Comedy,Crime,Drama')).toEqual(['криминал', 'комедия', 'драма']);
    expect(first('Action,Comedy,Drama')).toBe('боевик'); // «Hancock»
  });

  it('a love story in a world of its own is a love story', () => {
    // «Eternal Sunshine of the Spotless Mind».
    expect(all('Drama,Romance,Sci-Fi')).toEqual([
      'мелодрама',
      'фантастика',
      'драма',
    ]);
    expect(first('Drama,Fantasy,Romance')).toBe('мелодрама'); // «Ghost»
    expect(first('Drama,Romance,War')).toBe('мелодрама'); // «Casablanca»
    // Истории любви нет — первым мир. У «The Prestige» та же тройка, что у «Arrival».
    expect(first('Drama,Mystery,Sci-Fi')).toBe('фантастика');
  });

  it.each([
    ['Home Alone', 'Comedy,Family', 'семейный'],
    ['Paddington', 'Adventure,Comedy,Family', 'семейный'],
    ['Mrs. Doubtfire', 'Comedy,Drama,Family', 'семейный'],
    // Свой мир или криминал раньше семейного.
    ['Harry Potter', 'Adventure,Family,Fantasy', 'фэнтези'],
    ['Twin Sitters', 'Comedy,Family,Thriller', 'комедия'],
  ])('a family film, live action: %s', (_title, imdb, genre) => {
    expect(first(imdb)).toBe(genre);
  });

  it.each([
    // Почти каждый мультфильм — комедия и семейный: ни то ни другое ничего не говорит.
    ['Up', 'Adventure,Animation,Comedy', 'приключения'],
    ['Zootopia, Rango', 'Action,Adventure,Animation', 'приключения'],
    ['Encanto', 'Animation,Comedy,Family', 'комедия'],
    ['The Simpsons', 'Animation,Comedy', 'комедия'],
    ['Coraline', 'Animation,Drama,Family', 'семейный'],
    ['Death Note', 'Animation,Crime,Drama', 'криминал'],
  ])('a cartoon: %s', (_title, imdb, genre) => {
    expect(first(imdb)).toBe(genre);
  });
});
