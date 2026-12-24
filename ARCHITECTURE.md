# Архитектура фронтенда Vantage

Короткая карта кода: где что лежит, как собрано приложение и как по нему идут данные. Подробности по
разделам — в README внутри папок (ссылки ниже). Сервер описан в `vantageserver/ARCHITECTURE.md`.

## Карта `src/`

Разделы с собственным README отмечены ссылкой.

| Папка | Что там |
|---|---|
| `abilities/` | способности источника (раса, черта, предыстория, класс) и их описание со ссылками |
| `api/` | запросы к серверу и кэш каталога — [README](src/api/README.md) (там же про `types/`) |
| `articleHtml/` | разбор HTML статей dnd.su: сворачиваемые блоки, умения классов, термины |
| `assets/` | картинки и звуки, которые собирает Vite (лого, монеты, школы магии, звуки костей) |
| `atlas/` | атлас мира у сеттинга: карта меток, хронология, лор, связи статей (`AtlasContext`) |
| `auth/` | вход: `AuthProvider`, токен и событие «токен истёк» |
| `books/` | объёмная книга для полок и постеров, чтение книги на её странице |
| `bugs/` | «Сообщить о баге»: окно с формой |
| `characters/` | лист героя: живой лист, HUD, книга заклинаний — [README](src/characters/README.md) |
| `create/` | конструктор героя и повышение уровня — [README](src/create/README.md) |
| `creature/` | сцена и панель существа на детали бестиария |
| `dice/` | 3D-кости, заданная грань, дизайн наборов, редактор `/dice` — [README](src/dice/README.md) |
| `editions/` | редакции правил 2014 и 2024: логика, хранилище настройки, переключатели |
| `favorites/` | избранное, папки и подборки |
| `homebrew/` | своё: Мастерская, лента, мир и карта мира — [README](src/homebrew/README.md) |
| `hooks/` | общие хуки: `useAsync`, `useCopy`, `useDelayedEffect`, `useMediaQuery` |
| `initiative/` | трекер инициативы без комнаты (`/tools/initiative`, всё в localStorage) |
| `input/` | реестр горячих клавиш (`useKeybinding`) и закрытие поповеров (`useDismiss`) |
| `languages/` | языки D&D: страницы, алфавиты, шрифты, письма |
| `lib/` | общие помощники без React (раздел «Общие модули» ниже) |
| `library/` | библиотека романов по мирам: соты авторов, читалка EPUB |
| `maps/` | боевая карта на столе: холст, жетоны, свет, туман, эффекты — [README](src/maps/README.md) |
| `multiclass/` | мультикласс на странице класса — [README](src/multiclass/README.md) |
| `pages/` | справочник (списки и детали), главная, книги, герои, комнаты, вход — [README](src/pages/README.md) |
| `portraits/` | портреты НИП по тегам внешности: лепка голов, волосы, одежда, свой рисовальщик WebGL2 в фоновом потоке; данные в `public/portraits` (собирает `scripts/portraits`), проба — `/portrait-lab/index.html` в dev; состояние и план — `docs/PORTRAITS.md` |
| `popout/` | содержимое в отдельном окне браузера (портал того же дерева React) |
| `print/` | печать листа героя и карточек заклинаний |
| `reader/` | читалка PDF |
| `recent/` | «Недавно открытое» на главной |
| `reviews/` | обсуждения и оценки записей, модерация |
| `rollTable/` | таблицы случайностей в текстах: бросок по нажатию |
| `rooms/` | игровая комната: стол, бой, мастер, чат, база знаний, звук — [README](src/rooms/README.md) |
| `rules/` | коды состояний, эффектов и урона (зеркало `app/rules/codes.py`) и подсказки к состояниям |
| `scene/` | живая сцена под картой (PixiJS): земля, вода, рельеф, объекты, свет — [README](src/scene/README.md) |
| `scene-editor/` | редактор карты и сцены для мастера — [README](src/scene-editor/README.md) |
| `search/` | поиск по сайту (окно поверх любой страницы), команды палитры |
| `settings/` | центр настроек и управления, применение настроек к документу, синхронизация с профилем |
| `shell/` | обвязка сайта: боковое меню, нижние вкладки на телефоне, прокрутка при смене адреса |
| `sidePanel/` | одна боковая панель на весь сайт (предмет, термин…) со стеком записей |
| `styles/` | CSS по разделам, общие кнопки и окно (`primitives.css`, `components/controls.css`) и `palette.ts` (цвета из CSS-переменных для кода, который рисует сам) |
| `terms/` | термины D&D: ссылки в текстах (позиции присылает сервер), страницы, подсказки |
| `tools/` | инструменты мастера: сложность боя, генераторы, доска квестов — [README](src/tools/README.md) |
| `tours/` | обучающие туры: движок, оверлей, тексты шагов |
| `types/` | типы, общие для многих папок (герой, пользователь, комната, музыка) |
| `ui/` | общие элементы: переключатель редакции, галерея, лайтбокс, рамки, директория в духе Foundry |
| `users/` | профиль: публичная страница, своё оформление, кости в профиле |

Файлы в корне `src/`: вход (`main.tsx`, `App.tsx`), ленивые маршруты (`lazyRoute.ts`, `RouteReadyGate.tsx`),
защита DOM от переводчиков (`domGuard.ts`), экран ошибки (`ErrorBoundary.tsx`), картинки нужного размера
(`media.tsx`, `<Img>`), мобильная оболочка (`shell.ts`), реэкспорт запросов (`api.ts`). Остальные корневые
файлы — разбор и показ записей справочника (`classArticle*`, `raceArticle.ts`, `equipment*`, `spellIndex.ts`,
`skills.ts`, `coins.tsx`, `dndsuLinks.ts` и т. п.); у многих есть тесты рядом.

## Маршруты (`src/App.tsx`)

Почти все страницы — ленивые (`lazyRoute`): свой чанк при первом заходе, после первого кадра остальные
подгружаются в фоне (`prefetchLazyRoutes`). `RouteReadyGate` показывает страницу, когда готовы шрифты и первый
кадр. Тяжёлые редакторы (`/dice`, карта мира) ещё и под своим `Suspense`.

| Адреса | Что |
|---|---|
| `/` | главная (`pages/home/`) |
| `/classes`, `/races`, `/backgrounds`, `/feats`, `/spells`, `/equipment`, `/items`, `/bestiary`, `/termins` | списки справочника и `/:id` — детали (`pages/`) |
| `/subclasses/:id`, `/subraces/:id` | детали подкласса и подрасы |
| `/terms`, `/terms/:slug`, `/languages`, `/languages/:slug` | термины и языки |
| `/books/:id`, `/books/:id/read`, `/settings/:id` | книга, читалка PDF, сеттинг с атласом мира |
| `/library`, `/library/:world/:id`, `/library/:world/:id/read` | библиотека романов |
| `/characters`, `/characters/new`, `/characters/:id`, `/characters/:id/level-up`, `/characters/:id/print`, `/characters/:id/spell-cards` | герои: список, конструктор, живой лист, уровень, печать |
| `/rooms`, `/rooms/join/:code`, `/rooms/:id` | комнаты: список, вход по коду, сама комната (полноэкранная) |
| `/tools`, `/tools/initiative`, `/tools/encounter`, `/tools/encounter/how`, `/tools/generators[/:genId]`, `/tools/quests[/:questId]`, `/tools/puzzles` | инструменты мастера |
| `/homebrew`, `/homebrew/new/:kind`, `/homebrew/:id`, `/homebrew/:id/edit`, `/homebrew/:id/map`, `/feed`, `/posts/:id` | Мастерская, редакторы своего контента и карты мира, лента |
| `/favorites`, `/collections/:id` | избранное и подборки |
| `/dice` | редактор кубиков |
| `/me`, `/u/:nickname`, `/moderation`, `/login`, `/register` | профиль, публичный профиль, модерация, вход |
| `/demo/sound`, `/demo/scene`, `/__cw-preview` | только для разработки |

Маршруты, требующие входа, обёрнуты в `RequireAuth`.

## Как собрано приложение

```
main.tsx
  domGuard, стили, installSettings()        до первого кадра: масштаб шрифта, «меньше движения»
  ErrorBoundary → BrowserRouter
    AuthProvider                            пользователь и токен, выход при 401 (auth/)
      TermsProvider                         термины для ссылок в текстах (terms/)
        SidePanelProvider                   общая боковая панель (sidePanel/)
          App
            SearchProvider                  окно поиска по сайту (search/)
            Sidebar, TermTipHost, FavoritesSync
            <main> RouteReadyGate → Suspense → Routes
            DiceRoller                      одна 3D-сцена костей на всё приложение (dice/)
            SettingsHost, TourHost, AppTabBar (на телефоне)
```

StrictMode отключён: двойной монтаж в разработке ломает инициализацию 3D-костей (причина — в `main.tsx`).

### Где живёт состояние

- **Контексты React** — только там, где состояние нужно поддереву: вход (`AuthProvider`), термины, боковая
  панель, поиск; комната (`rooms/RoomProvider`, хук `useRoom()`) и её кости (`rooms/RoomDice`); атлас мира
  (`atlas/AtlasContext`); база знаний комнаты (`rooms/kb/context`); правка печатного листа (`print/printEditContext`).
- **Модули-одиночки без React** с подпиской через `useSyncExternalStore` или свои события: кости
  (`dice/diceControl.ts` — реестр бросателей, его наполняет `DiceRoller`), редакция (`editions/store.ts` — её
  читает и слой API), избранное (`favorites/store.ts`), недавнее (`recent/store.ts`), настройки (`settings/`).
- **Кэш API** — в памяти модулей, без библиотеки запросов: записи каталога по `resource:id` (`cacheEntity` /
  `getCachedEntity` в `api/catalog.ts`), карта книг, редакции записи, индекс снаряжения. Подробно —
  [`src/api/README.md`](src/api/README.md).
- **localStorage** — только через `lib/storage.ts` (`readString`, `readJson`, `writeJson`…): черновики, трекер
  инициативы, раскрытые панели, выбор вида.
- **Настройки пользователя** — `preferences` профиля; `settings/SettingsSync.tsx` отправляет изменения на
  сервер, `settings/apply.ts` переводит их в атрибуты `<html>` для CSS.

## Общие модули

Прежде чем писать помощник, проверь, нет ли его здесь. Полный список с сигнатурами — раздел 4
`docs/REFACTOR_PLAN.md`.

| Модуль | Что даёт |
|---|---|
| `lib/random.ts` | сеяная случайность `seededRandom`, хеш строки `hashString` (на них держатся сохранённые узоры и имена — порядок вызовов не менять) |
| `lib/math.ts`, `lib/plural.ts`, `lib/listSearch.ts` | ограничение чисел, склонение по числу, поиск по списку |
| `lib/canvas.ts`, `lib/image.ts`, `lib/frame.ts`, `lib/memo.ts` | холсты вне экрана, загрузка картинок, кадры и анимации, кэш по ключу |
| `lib/gl/` | WebGL: программа, uniform-ы, атрибуты, текстуры; GLSL-шум |
| `lib/time.ts` | время сервера (ISO без пояса = UTC) и форматы дат |
| `lib/storage.ts`, `lib/clipboard.ts`, `lib/download.ts` | localStorage без падений, буфер обмена, скачивание |
| `hooks/` | `useAsync` (загрузка с отменой), `useCopy`, `useDelayedEffect`, `useMediaQuery` |
| `input/useKeybinding.ts`, `input/useDismiss.ts` | горячие клавиши через реестр, закрытие меню и поповеров |
| `media.tsx` | `<Img>`: картинка нужного размера из трёх копий хранилища |
| `ui/directory/` | директория в духе Foundry для списков мастера |

### Контролы — только из `ui/kit`

Кнопки, крестики, окна, меню, вкладки, поля, чекбоксы, ползунки и счётчики берутся из `src/ui/kit` (`Button`, `IconButton`, `CloseButton`, `Modal`, `Menu`, `Tabs`, `Segmented`, `TextField`, `TextArea`, `Select`, `Checkbox`, `Slider`, `NumberStepper`; для ссылки-кнопки — `buttonClass()`).

- Свой класс со своим фоном или рамкой для контрола не заводится. Раздел добавляет только раскладку: отступы, ширину, место в сетке.
- Вид экрана меняет шкурка `data-skin` (токены `--ctl-*` в `styles/ui/skins.css`), а не свои правила кнопок.
- Сторож — `npm run check:ui`: он считает виды контролов по `scripts/pixcheck/uiaudit.mjs` и падает, если их стало больше `ui-budget.json`. Бюджет только опускается.
- Витрина кита — `/dev/ui` на dev-сервере.

## Потоки данных

### Каталог правил

```
страница списка (pages/CatalogPage → catalog/CatalogList)
  → catalog/catalogLoad.ts   постранично (fetchPage) или весь список редакции (fetchAll) для сортировки на клиенте
  → api/catalog.ts           GET /api/<раздел>, редакция — requestEdition (настройка раздела или общая)
  → cacheEntity              каждая запись списка ложится в кэш по resource:id
деталь (pages/details/hooks.ts)
  → getCachedEntity          рисуется сразу из кэша (арт и заголовок — переход «карточка → деталь»)
  → getOne                   полная запись с сервера, тоже в кэш
```

Тексты статей приходят с позициями терминов (`term_links`); ссылки ставит `terms/`, а не регулярки на клиенте.

### Лист героя

```
сервер: документ героя v2 (выбор игрока) + движок app/engine → лист /sheet (вычисленные значения)
  → characters/useCharacterEngine.ts   держит документ и лист; правки документа — PATCH с задержкой,
                                       игровые операции (действие, отдых, ход, уровень) — api/engine.ts,
                                       ответ — новый лист; 409 — перечитать и предложить повтор
  → characters/sheetView.ts            раскладывает документ и лист по карточкам, ничего не пересчитывая
  → CharacterSheet (живой лист), HUD на телефоне, печать (print/)
```

Все числа считает сервер; клиент их только показывает. Подробно — [`src/characters/README.md`](src/characters/README.md).

### Комната по WebSocket

```
rooms/RoomProvider.tsx
  GET /rooms/:id/state (снимок) → сокет (roomSocket.ts) → hello → sync{after_seq} → события
  → rooms/applyEvent.ts     чистые идемпотентные функции: событие → новое состояние (upsert по id)
  → useRoom().data          стол, бой, карта (maps/MapField), чат, журнал
действие игрока или мастера → rooms/roomsApi.ts (REST) → сервер присылает событие всем
```

Ответ REST экран не меняет — меняют события, поэтому у всех участников один порядок. Повтор номера
пропускается, дыра — запрос `sync`, почищенный журнал сервера — перечитать снимок (`roomSync.ts`).
Подробно — [`src/rooms/README.md`](src/rooms/README.md) и README `app/rooms` сервера.

### Сцена карты

```
scene-editor/SceneEditor (мастер)
  → правки локально со стеком отмены → пакет разницы /edit и PATCH сцены (useMapDoc, batch.ts)
  → сервер собирает игровые стены из художественных (app/maps/scene_walls.py)
карта на столе: событие map.* → rooms/applyEvent → maps/MapField → maps/MapCanvas
  → canvas/frame.ts         кадр по requestAnimationFrame, только если что-то изменилось
  → scene/SceneRenderer     живая сцена (PixiJS, грузится лениво) кадром под сеткой, жетонами и туманом
```

Подробно — [`src/maps/README.md`](src/maps/README.md), [`src/scene/README.md`](src/scene/README.md),
[`src/scene-editor/README.md`](src/scene-editor/README.md).

### Кубики

```
dice/design/types.ts (набор — данные: корпус, слои, числа)
  → design/render.ts       все грани в один атлас (цвет и высота)
  → design/theme.ts        набор как тема dice-box (конфиг и модель отдаёт перехват fetch)
  → DiceRoller             одна 3D-сцена; бросок из любого места — dice/diceControl.ts (rollDice, useDice)
в комнате: исход решает сервер → forcedFaces.ts кладёт кости на заданные грани
```

Узоры берут случайность от зерна набора: порядок вызовов не менять, иначе изменится вид сохранённых наборов.
Подробно — [`src/dice/README.md`](src/dice/README.md).

## Документы

| Документ | О чём | Состояние |
|---|---|---|
| [docs/REFACTOR_PLAN.md](docs/REFACTOR_PLAN.md) | план рефакторинга, журнал, находки | действующий |
| [docs/REFACTOR_AGENT_PROMPT.md](docs/REFACTOR_AGENT_PROMPT.md) | задание агентам рефакторинга | действующий |
| [docs/DICE_SUBCLASSES.md](docs/DICE_SUBCLASSES.md) | описания наборов кубиков подклассов | черновик для «стола алхимика» |
| [docs/SECRET_DICE.md](docs/SECRET_DICE.md) | секретные наборы кубиков | действующий |
| [docs/SOUNDBOARD.md](docs/SOUNDBOARD.md) | звук в комнатах (ссылка на документ сервера) | действующий |
| [docs/GUIDE_MAPS_TEST.md](docs/GUIDE_MAPS_TEST.md) | ручная проверка боевых карт | частично устарел (раскладка редактора) |
| [docs/BACKEND_REQUESTS.md](docs/BACKEND_REQUESTS.md) | просьбы к серверу, ноябрь 2026 | архив |
| [docs/PLAN_SPELLS_AND_MAPS.md](docs/PLAN_SPELLS_AND_MAPS.md) | план заклинаний и карт, осень 2026 | архив |

Контракты сервера для фронтенда (комнаты, карты, музыка, термины, отзывы, редакции, атлас) — в
`vantageserver/docs/`, оглавление — в конце `vantageserver/ARCHITECTURE.md`.

## Проверки

`npm run lint` (oxlint), `npx tsc -p tsconfig.app.json --noEmit`, `npx vitest run`, `npm run check:ui` (виды контролов не выше бюджета). Сверка вида старой и новой
версии в браузере — скрипты `scripts/pixcheck/` (у каждого в шапке описан запуск).
