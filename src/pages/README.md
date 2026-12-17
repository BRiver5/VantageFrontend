# src/pages — страницы справочника и общие страницы

Здесь страницы, у которых нет своей папки-раздела: справочник правил (списки и детали), главная, книга и сеттинг,
герои, комнаты, вход. Страницы разделов с собственной логикой живут в своих папках: `tools/`, `homebrew/`,
`characters/`, `rooms/`, `library/`, `atlas/`, `favorites/`, `users/`. Все маршруты — в `src/App.tsx`.

## Справочник: списки

Маршруты `/classes`, `/races`, `/backgrounds`, `/feats`, `/spells`, `/equipment`, `/items`, `/bestiary`, `/termins`.

- `CatalogPage.tsx` — готовые страницы разделов: каждая собирает `CatalogConfig` (фильтры, сортировки, карточка,
  таблица) и отдаёт его общему списку. `ClassesPage.tsx` — классы: список и деталь в одной оболочке (`/classes` ⇄ `/classes/:id`).
- `catalog/CatalogList.tsx` — общий список раздела: поиск, фильтры, сортировка, листы, вид, раскрытая запись.
  Загрузка — `catalog/catalogLoad.ts`: постранично с сервера или полным списком редакции (`fetchAll`), когда
  нужна сортировка на клиенте.
- Части списка: `CatalogToolbar`, `FilterMenu`, `SortMenu`, `GroupedCards` (группы по книгам, `catalogGroups.ts`),
  `tables.tsx` (табличный вид для заклинаний и бестиария), `ItemSplitView.tsx` (предметы: список и деталь рядом).
- Настройки разделов: `config.ts` (типы и сортировка), `filters.ts`, `sorts.ts`, `spellFacets.ts` (признаки
  заклинаний для фильтров), `creatures.ts`, `rarity.ts`; карточки — `catalog/cards/` (`renderers.tsx` и части по видам).
- `catalog/transitions.ts` — переход «карточка → деталь»: ждёт, пока маршрут действительно сменился.

**Новый фильтр или сортировка:** функция в `filters.ts` или `sorts.ts` и строка в конфиге раздела в `CatalogPage.tsx`.

## Справочник: детали (`details/`)

Страница записи по id: `ClassDetail` (+ `classDetail/`: сцена, таблица развития, мультикласс), `SubclassDetail`,
`RaceDetail` (+ `raceDetail/`: подрасы, тексты 2024), `BackgroundDetail`, `FeatDetail`, `SpellDetail` (+ `SpellArea`:
3D-сцена области заклинания), `CreatureDetail` (сцена и панель из `src/creature/`), `EquipmentDetail`, `ItemDetail`,
`TerminDetail`.

- `details/hooks.ts` — загрузка записи: сначала из кэша записей (`getCachedEntity` — её туда положил список), потом
  `getOne`, чтобы деталь рисовалась сразу и переход-морф было куда вести.
- `details/shared.tsx` — общие части деталей (рамка, разделы, текст, черты); ими же рисуются записи сообщества
  (`src/homebrew/HomebrewViewPage.tsx`).
- `featText.ts`, `raceText.ts`, `backgroundText.ts` — разбор текстов статей, у них есть тесты.

## Остальные страницы

| Путь | Файл |
|---|---|
| `/` | `home/HomePage.tsx`: соты книг (`BookHive`), карусель сеттингов, сводка нововведений (`LootChips`) |
| `/books/:id`, `/settings/:id` | `BookPage.tsx`, `SettingPage.tsx`; содержимое по разделам — `bookContentsUi.tsx` |
| `/characters` | `CharactersPage.tsx` и `heroes/` (знамёна героев, инструменты, меню, фильтры и папки, импорт) |
| `/characters/:id` | `CharacterEditorPage.tsx` — живой лист, см. `src/characters/README.md` |
| `/rooms` | `RoomsPage.tsx`; сама комната — `src/rooms/RoomPage.tsx` |
| `/login`, `/register` | `LoginPage.tsx`, `RegisterPage.tsx` |

`StartingEquipment.tsx` — стартовое снаряжение класса или предыстории (страницы классов и предысторий).

Запросы страницы делают через `src/api/` — см. `src/api/README.md`.
