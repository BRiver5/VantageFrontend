# src/homebrew — свой контент, Мастерская и лента

Записи, которые пишут сами пользователи: монстры, заклинания, предметы, расы, подклассы, черты,
предыстории, книги, миры и сохранённые задания (виды — `KIND_LABEL` в `model.ts`). Здесь же лента
сообщества с постами и редактор карты мира.

Сервер: `app/routers/homebrew.py` и `app/routers/posts.py` в vantageserver. Клиент запросов — в `src/api/`
(`/homebrew…`, `/posts…`): список и лента, запись, `copy`, `like`, `report`, `source`, `catalog/:kind`,
`from-generator`.

## Маршруты

| Путь | Файл | Что это |
|---|---|---|
| `/homebrew` | `HomebrewPage.tsx` (`WorkshopPage`) | Мастерская: последняя работа и таблица своих записей (`Workbench.tsx`, `workshop/MyLibrary.tsx`), клик по строке — редактор. Старые адреса ленты (`?kind=`, `?sort=`…) перенаправляются на `/feed` |
| `/feed` | `HomebrewPage.tsx` (`FeedPage`) | лента: посты и разделы опубликованного, справа «Новое»; поиск ищет по записям |
| `/homebrew/new/:kind`, `/homebrew/:id/edit` | `HomebrewEditPage.tsx` | создание и правка записи; живое превью рисует то же, что страница записи |
| `/homebrew/:id` | `HomebrewViewPage.tsx` | страница записи: видит автор, по ссылке или опубликованную — любой |
| `/homebrew/:id/map` | `world/map/MapPainterPage.tsx` | редактор карты мира (свой `lazy` + `Suspense` в `App.tsx`) |
| `/posts/:id` | `PostPage.tsx` | пост и обсуждение под ним |

## Запись: модель, формы, показ

- `model.ts` — виды и подписи (`KIND_LABEL`, `KIND_GROUPS` для меню «Создать»), заготовки форм `emptyData`,
  справочные списки (характеристики, навыки, размеры, редкость, школы, ПО), `toCreature` — свой монстр в виде
  существа бестиария (им пользуются выбор существ, ширма мастера и кнопка «В трекер»), подпись `subtitleOf`.
- Формы: `fields.tsx` (общие поля), `OriginForms.tsx` (раса, подкласс, черта, предыстория — их видит
  конструктор героя), `WorkEditors.tsx` (книга с главами и мир со страницами), форма задания — в
  `HomebrewEditPage.tsx`. Редактор мира целиком — `world/WorldEditor.tsx`.
- Показ: `views.tsx` — отрисовка по видам, общая для страницы и превью. Монстр, предмет, заклинание и
  происхождения рисуются страницами справочника (`src/pages/details/`): `asCatalog.ts` переводит запись в
  их форму, расы, подклассы, черты и предыстории переводит сервер (`GET /homebrew/{id}/source`).
  `classIndex.ts` — картинка и тип родительского класса для подкласса. Мир — `world/WorldView.tsx`,
  задание — `Dossier` из `src/tools/quests/`.
- `publish.tsx` — доступ (черновик / по ссылке / опубликовано), окно публикации с постом в ленту, отметка.
- `CreateMenu.tsx`, `kinds.tsx` — меню «Создать» и значки видов.

## Лента, посты, карточки

- `workshop/` — части страницы ленты и Мастерской: `model.ts` (разделы, области, состояние раздела в браузере),
  `WorkshopHeader.tsx`, `CommunityView.tsx`, `Grid.tsx`, `Aside.tsx`, `MyLibrary.tsx`, `useTakeAndTrack.ts`
  («взять себе» и отслеживание с отменой).
- Карточки и строки: `browse.tsx` (как справочник), `rows.tsx` (строками, вложение записи в пост),
  `browseText.ts`, `HotCarousel.tsx`.
- Посты: `posts.tsx` (пост в ленте), `postText.ts` (разбор текста, где свернуть), `postBody.tsx` (Markdown, как в базе знаний; ссылка отдельной строкой
  становится карточкой), `PostComposer.tsx` и `postEditor.tsx` (живой редактор на TipTap),
  `PostsTeaser.tsx` («Лента» на главной).

## Своё внутри текста

`@Embed[homebrew:<id>]` в главе книги, на странице мира и в базе знаний комнаты: `HomebrewEmbed.tsx`
показывает запись, `HomebrewPickList.tsx` — вкладка «Своё» для вставки, `pickCache.ts` — один запрос за
сеанс. `lookup.ts` — главы и страницы как «страницы» базы знаний для `[[ссылок]]`.

## Мир и карта мира (`world/`)

- `worldModel.ts` — разделы и дерево статей, пустая карта; общее для редактора и страницы мира.
- `world/map/` — редактор карты:
  - `masks.ts` — маски кистей (две RGBA-картинки в половину размера карты);
  - `terrainGL.ts` — рельеф на WebGL2 из масок и шума;
  - `glyphs.ts` — значки гор и деревьев по сетке, `canyon.ts` — ущелья;
  - `vectors.ts` — реки, дороги, границы, подписи и метки: один код рисует в редакторе и на странице мира;
    `pinIcons.ts` — контуры меток для Canvas и SVG;
  - страница `MapPainterPage.tsx` и её хуки: `useMapEngine` (маски, рельеф, перерисовка), `useMapPointer`,
    `useMapKeys`, `useMapView`, `useUndoHistory`, `useMapSave` (загружает маски и готовую картинку и пишет
    карту в данные мира через `updateHomebrew`); верх — `MapTopBar.tsx`, группы слева — `MapToolRail.tsx`, правая панель — `MapSidePanel.tsx` (в ней `ToolPanel`, `SelectionPanel`, «Создать само» — `GeneratePanel`, `ViewPanel`), инструменты —
    `painterTools.ts`.

## Кто пользуется этой папкой снаружи

| Модуль | Где |
|---|---|
| `model`: `toCreature` | `src/tools/CreaturePicker.tsx`, `src/rooms/table/dm/LeafCreatures.tsx` |
| `model`: `abilityMod`, `signed` | `src/characters/sheet/tabs/CompanionsTab.tsx` |
| `HomebrewEmbed`, `HomebrewPickList`, `postEditor` | база знаний комнаты `src/rooms/kb/` |
| `posts`, `rows` | `src/users/PublicProfilePage.tsx` |
| `PostsTeaser` | `src/pages/home/HomePage.tsx` |

## Тесты

`model.test.ts`, `origins.test.ts`, `postText.test.ts` — `npx vitest run src/homebrew`.
