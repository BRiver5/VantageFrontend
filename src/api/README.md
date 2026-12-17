# src/api и src/types — запросы к серверу и типы

Сервер — FastAPI (vantageserver). Фронт ходит на тот же адрес под `/api` (`API_BASE` в `http.ts`): в разработке
его проксирует Vite (`vite.config.ts`), переопределяется `VITE_API_BASE`.

## Как делается запрос

- `http.ts` — `request<T>(path, { method, body, auth, signal, quality })`: JSON или `FormData`, токен
  (`auth: true` — обязателен, `'optional'` — если есть), уменьшенные картинки (`quality`), ошибка `ApiError` с текстом
  сервера. Изменяющие запросы несут `Idempotency-Key` и при обрыве связи повторяются с тем же ключом. Ответ 401 с
  токеном означает, что сессия кончилась: `AuthProvider` выходит.
- Каталог правил (`catalog.ts`) публичный и читается своим `getJson` без токена. Списки — `fetchPage`
  (страница) и `fetchAll` (весь отфильтрованный список, для сортировки на клиенте). Одна запись — `getOne`. Записи,
  пришедшие списком, лежат в кэше `cacheEntity` / `getCachedEntity`, чтобы деталь открывалась сразу. Редакция
  запроса — `requestEdition` (настройки раздела или общая).

## Модули

| Файл | Что |
|---|---|
| `catalog.ts`, `types.ts`, `equipmentTypes.ts`, `text.ts` | каталог правил: запросы, типы записей, снаряжение, имя записи и чистка текста |
| `engine.ts` | движок правил: лист героя, действия, отдых, ход, уровень, решения, журнал |
| `characters.ts` | герои: списки, создание, правка, копия, папки |
| `auth.ts` | вход, регистрация, свой и публичный профиль |
| `media.ts`, `devMedia.ts` | загрузка картинок и видео, уменьшенные копии, кадр арта; медиа в разработке |
| `bookPdfs.ts` | PDF книг |
| `userContent.ts`, `homebrewTypes.ts`, `posts.ts`, `favorites.ts` | свой контент, посты ленты, избранное и подборки |
| `namegen.ts`, `quests.ts` | генераторы и доска заданий (`src/tools/`) |
| `atlas.ts`, `library.ts` | атлас мира и библиотека романов |

`src/api.ts` — общий вход: реэкспортирует часть модулей и типы, поэтому многие файлы пишут `from '../api'`.
Новые модули можно импортировать и напрямую из `src/api/…`.

**Запросы разделов лежат у разделов**, а не здесь: комнаты — `src/rooms/roomsApi.ts`, `rooms/gm/api.ts`,
`rooms/tables/api.ts`; карты — `src/maps/api.ts`, `maps/layers/api.ts`, `maps/ruler/api.ts`; ещё `ui/directory/api.ts`,
`dice/design/api.ts`, `reviews/api.ts`, `languages/api.ts`, `bugs/api.ts`, `tours/api.ts`. Все они ходят через
`request` из `http.ts`.

**Новый запрос:** если он нужен одному разделу — в `api.ts` этого раздела; если общий для многих (каталог, герой,
профиль) — в подходящий модуль здесь. Тип ответа — рядом с запросом или в `src/types/`.

## src/types

Типы, общие для многих папок: `character.ts` (документ и лист героя; части — `characterSheet.ts`,
`characterDefaults.ts`), `auth.ts` (пользователь и профиль), `rooms.ts` (комнаты; части — `roomRolls.ts`,
`roomCombat.ts`, `roomScreen.ts`), `music.ts` (адаптивная музыка). Типы каталога правил — в `src/api/types.ts`.

## Тесты

`catalogCache.test.ts`, `catalogFetch.test.ts`, `media.test.ts` — `npx vitest run src/api`.
