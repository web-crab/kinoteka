import { expect, it } from 'vitest';
import { partNames } from './partNames';

it('drops the series name and the number before a colon or a dot', () => {
  expect(
    partNames([
      'Терминатор',
      'Терминатор 2: Судный день',
      'Терминатор: Генезис',
    ]),
  ).toEqual(['Терминатор', 'Судный день', 'Генезис']);
  expect(partNames(['Стражи Галактики', 'Стражи Галактики. Часть 2'])).toEqual([
    'Стражи Галактики',
    'Часть 2',
  ]);
  expect(partNames(['Чужой', 'Чужой II - Возвращение'])).toEqual([
    'Чужой',
    'Возвращение',
  ]);
});

it('a name that is only the series and a number stays whole', () => {
  const names = ['Гадкий я', 'Гадкий я 2', 'Гадкий я 3'];
  expect(partNames(names)).toEqual(names);
});

it('drops «Герой и…» only when more than two parts begin so', () => {
  expect(
    partNames([
      'Гарри Поттер и философский камень',
      'Гарри Поттер и Тайная комната',
      'Гарри Поттер и узник Азкабана',
    ]),
  ).toEqual(['Философский камень', 'Тайная комната', 'Узник Азкабана']);
  const pair = ['Дэдпул', 'Дэдпул 2', 'Дэдпул и Росомаха'];
  expect(partNames(pair)).toEqual(pair);
});

it('a series name no other part begins with stays', () => {
  expect(
    partNames([
      'Бэтмен: Начало',
      'Тёмный рыцарь',
      'Темный рыцарь: Возрождение легенды',
    ]),
  ).toEqual(['Бэтмен: Начало', 'Тёмный рыцарь', 'Возрождение легенды']);
});

it('drops the episode number and keeps an unusual name as it is', () => {
  expect(
    partNames([
      'Звёздные войны: Эпизод 4 - Новая надежда',
      'Звёздные войны: Эпизод 9 - Скайуокер. Восход',
      '',
    ]),
  ).toEqual(['Новая надежда', 'Скайуокер. Восход', '']);
  expect(partNames(['Наруто', 'Наруто: Фильм'])).toEqual([
    'Наруто',
    'Наруто: Фильм',
  ]);
});

it('a colon inside the series name does not cut it', () => {
  expect(
    partNames([
      'Миссия: невыполнима',
      'Миссия: невыполнима 2',
      'Миссия невыполнима: Протокол Фантом',
      'Миссия невыполнима: Племя изгоев',
    ]),
  ).toEqual([
    'Миссия: невыполнима',
    'Миссия: невыполнима 2',
    'Протокол Фантом',
    'Племя изгоев',
  ]);
});

it('compares beginnings by words: a hyphen or a fraction does not matter', () => {
  expect(
    partNames([
      'Черепашки-ниндзя',
      'Черепашки ниндзя 3: Путешествие во времени',
    ]),
  ).toEqual(['Черепашки-ниндзя', 'Путешествие во времени']);
  expect(
    partNames(['Голый пистолет', 'Голый пистолет 33 1/3: Последний выпад']),
  ).toEqual(['Голый пистолет', 'Последний выпад']);
  expect(
    partNames([
      'Девочки из Эквестрии. Забытая дружба',
      'Девочки из Эквестрии\u00a0– Весенние каникулы',
    ]),
  ).toEqual(['Забытая дружба', 'Весенние каникулы']);
});

it('«Астерикс и Обеликс» is one name, «Астерикс и…» is not', () => {
  expect(
    partNames([
      'Астерикс и Клеопатра',
      'Астерикс и викинги',
      'Астерикс и Обеликс против Цезаря',
      'Астерикс и Обеликс: Миссия Клеопатра',
      'Астерикс и Обеликс в Британии',
    ]),
  ).toEqual([
    'Клеопатра',
    'Викинги',
    'Астерикс и Обеликс против Цезаря',
    'Миссия Клеопатра',
    'Астерикс и Обеликс в Британии',
  ]);
});

it('a year is a name, a bare number is not', () => {
  expect(partNames(['Чудо-женщина', 'Чудо-женщина: 1984'])).toEqual([
    'Чудо-женщина',
    '1984',
  ]);
  expect(partNames(['Заклятье', 'Заклятье: 13-й этаж'])).toEqual([
    'Заклятье',
    '13-й этаж',
  ]);
  const names = ['Мой брат', 'Мой брат - 2'];
  expect(partNames(names)).toEqual(names);
});
