# Кинотека

Личный каталог фильмов, сериалов и мультфильмов: пять списков, поиск и карточки из TMDB, режиссёры и актёры со ссылками.
Данные хранятся в отдельном закрытом репозитории (data.json), ключи — только в браузере.

## Как устроено

- React 19, TypeScript, Vite, Tailwind; React Compiler вместо ручных `memo`.
- Адреса — TanStack Router: место каталога (список, тип, теги, запрос) — в адресе, окна фильма и человека, теги и настройки — маршруты поверх каталога. Карточки — настоящие ссылки; окно грузится заранее при наведении и фокусе с пульта, прокрутка каталога и окон запоминается.
- Каталог — `data.json` в закрытом репозитории: сайт читает и пишет его через GitHub Contents API токеном, который хранится в браузере.
- Ответы TMDB кешируются в IndexedDB (TanStack Query): 20 последних открытых окон; поиск — только в памяти. Оценки, топы и награды — в памяти IMDb, файле из репозитория с данными. Постеры — в service worker.
- PWA: после первого запуска каталог и последние открытые окна работают без сети.

## Режимы

- **fake** — `npm run dev`, тесты и E2E. GitHub и TMDB подставные (`src/backend/fixtures`), данные в localStorage с префиксом `kt-dev.`, пароль входа — `kinoteka-test`. Запросы к api.github.com и api.themoviedb.org заблокированы; постеры в `dev` берутся с image.tmdb.org, в тестах — заглушка.
- **real** — `npm run dev:real` и сборка для сайта: настоящие GitHub и TMDB.

## Команды

| Команда | Что делает |
| --- | --- |
| `npm run dev` | dev-сервер на http://localhost:8792/kinoteka/ (fake) |
| `npm run dev:real` | dev-сервер на http://localhost:8793/kinoteka/ (real) |
| `npm run check` | типы, ESLint и Vitest |
| `npm run build` | сборка сайта в `dist/` (real) |
| `npm run size` | в сборке нет тестового бэкенда; печатает размер JS и CSS (gzip) |
| `npm run e2e` | Playwright на сборке `dist-e2e` (fake), экраны 1280×800 и 390×844 |

## Публикация

Каждый push проверяет CI (`.github/workflows/ci.yml`): типы, линтер, тесты, сборка, бюджет и E2E.
Push в `main` после проверок выкладывает `dist/` на GitHub Pages (источник Pages — GitHub Actions).
Новая версия ставится сразу: service worker забирает её при следующей загрузке страницы.
Откат на старый сайт — ветка `legacy-site` с `deploy/legacy-sw.js` в роли `sw.js`: он снимает service worker и кеши у тех, кто уже открывал новый сайт.

## Файл входа

`deploy/access.json` — ключи TMDB и GitHub, зашифрованные паролем (PBKDF2-SHA256, 600 000 итераций, AES-GCM).
Сборка кладёт его в корень сайта, dev-сервер его не отдаёт.
Новый файл: «Настройки» → «Пароль для входа с других устройств» → скачанный `access.json` положить в `deploy/`.

This product uses the TMDB API but is not endorsed or certified by TMDB.
