# Окно человека

- Данные — `usePerson` и `usePersonAwards` (`src/shared/person.ts`).
- Вкладка и порядок — в адресе (`?tab=`, `?sort=new`), без шага истории.
- Фото — тот же просмотрщик, что у кадров (`Viewer` в `src/features/title/Stills.tsx`), дочерним маршрутом `/person/6384/photos?n=1`. Фото и ссылки (IMDb, Instagram, сайт) приходят в ответе окна.
- Награды — только «Оскары» и «Эмми», из Wikidata.
- Фильмография — `VirtualGrid inWindow`: прокручивается панель окна, а не страница.
