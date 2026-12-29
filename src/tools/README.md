# src/tools — инструменты мастера

Страницы раздела «Инструменты» (`/tools`). Маршруты — в `src/App.tsx`, страницы грузятся лениво.

| Путь | Страница | Что это |
|---|---|---|
| `/tools` | `ToolsPage.tsx` | список инструментов строками, ведёт на страницы ниже и в Мастерскую (`/homebrew`) |
| `/tools/initiative` | `src/initiative/InitiativePage.tsx` | трекер инициативы; живёт в своей папке `src/initiative/` |
| `/tools/encounter` | `EncounterPage.tsx` | сложность боя и прогноз «кто кого» |
| `/tools/encounter/how` | `EncounterGuidePage.tsx` | статья «Как считается сложность боя» |
| `/tools/generators`, `/tools/generators/:genId` | `GeneratorsPage.tsx` | список инструментов слева, открытый генератор посередине, его настройки справа |
| `/tools/quests`, `/tools/quests/:questId` | `quests/QuestBoardPage.tsx` | доска заданий и досье квеста |
| `/tools/quests/campaigns`, `/tools/quests/campaigns/:campaignId` | `quests/CampaignsPage.tsx` | кампании: замысел, акты, люди, решения; официальные — в `quests/official/`, как писать новую — в README там же |
| `/tools/puzzles` | `quests/PuzzlesPage.tsx` | шифры и головоломки |

## Сложность боя

- `encounterRules.ts` — правила 2024 (бюджет опыта на героя, без множителя за число противников) и общая
  шкала `rateMeter(edition, levels, crs)` для обеих редакций. Расчёт 2014 года и `xpForCr` лежат в
  `src/rooms/gm/encounter.ts`: им же пользуется стол мастера.
- `encounter/` — части страницы: `model.ts` (состав партии и противника, хранение в браузере под
  `vantage.encounter.v1`), `Party.tsx` (группы героев, герои из листов), `MonsterRow.tsx`, `Meter.tsx`
  (шкала), `Forecast.tsx` и `forecastData.ts` (блок прогноза).
- `combatSim.ts` — прогноз боя без React: много коротких боёв (Монте-Карло), `simulate(heroes, monsters, runs, rng)`
  и `verdict`. Модель описана в шапке файла. Части модели — в `combat/`: `dice.ts` (кости, попадание,
  средний урон), `monsters.ts` (атаки из текста статблока, иначе средние числа по ПО), `heroes.ts` (лучшая
  атака героя, снимок листа), `typical.ts` (средний герой уровня). `combatSim.ts` реэкспортирует их, снаружи
  импортируют только его.
- Статья: `EncounterGuidePage.tsx` собирает разделы из `encounterGuide/` (`Basics`, `HeroTurn`, `Outcome`,
  `Section`, `style.ts`). Числа для иллюстраций считает `guideData.ts` той же моделью `combatSim` с
  фиксированным зерном, графики — `guideCharts.tsx` (простые SVG).
- `CreaturePicker.tsx` — поиск существ: бестиарий и свои монстры одним списком.
- `trackerBridge.ts` — существо или герой → участник трекера инициативы (`creatureToCombatant`,
  `heroToCombatant`, `addToTracker`) и ссылка на статблок `statblockHref`.

## Генераторы

Каталог, сами генераторы и наборы живут на сервере (`app/namegen/` в vantageserver); клиент — `src/api/namegen.ts`
(`/namegen/catalog`, `/namegen/generate`, `/namegen/search`, `/namegen/set/:kind`, `/namegen/set/:kind/reroll`,
`/namegen/items/resolve`, `/namegen/art`).

Каталога-главной нет: `/tools/generators` открывает последний генератор, в котором работали. 844 генератора сервера
собраны в 19 инструментов; новый генератор — это вид или вариант инструмента, а не ещё одна строка списка.

- `generators/tools.ts` — модель: какие генераторы сервера входят в какой инструмент (`DEFS`), виды и варианты
  («Дракон» → «Красный»), набор и названия одного рода — режимы одного инструмента. Чего `DEFS` не знает, попадает
  в «Быт и культуру». Адрес `/tools/generators/:id` — id набора или генератора (`placeOf`); старые `?cat=…&g=…`
  ведут на первый генератор раздела.
- `GeneratorsPage.tsx` — оболочка в три колонки: `Rail.tsx` (разделы со значками `ICONS` и поиск, на узком экране — выпадающий список),
  посередине `SetTool.tsx` (наборы: НИП, таверна, лавка…) или `NamesTool.tsx` (названия), справа их панель настроек.
  «Отложенные» (наборы целиком и имена) — боковое окно `Saved.tsx`.
- `generators/ui.tsx` — `Banner`: картина раздела (`ToolArt.tsx`, `/namegen/art`) с названием инструмента, режимом
  «целиком / названия» и избранным.
- `generators/Panel.tsx` — панель справа: «Ещё», «Назад» и «Вперёд», все настройки строками «подпись — список» (`Setting`),
  под ними недавние броски. На телефоне панель — липкая полоса, настройки открываются боковым окном, недавние — под листом.
- `generators/sheet.ts` — как читать набор: `PLANS` (что первыми строками, что описание), люди полей, места поселения,
  которые открываются таверной или лавкой, и `keepLocked` — закреплённые строки переходят в новый набор.
- `generators/rolls.ts` — броски набора: настройки (`useAsk`), лента прошлых бросков и замки (`useSetRolls`),
  отложенные наборы (`vantage.generators.kept`). Тексты сервер оставляет сам (`fixed`), людей, списки и внешность
  возвращает клиент — такой набор по зерну не повторить, поэтому ссылки у него нет.
- `generators/SetSheet.tsx`, `GoodsList.tsx` — лист набора (таблица «подпись — значение — замок и кубик») и товары; статблок НИП
  ищется в бестиарии по слагу `set.stat`.
- `generators/state.ts` — избранное (общий магазин `src/favorites/store`, вид `generators`; старый ключ
  `vantage.generators.favs` переносится туда один раз), последний выбор (`vantage.generators.last`), загрузка каталога,
  поиск на сервере.
- `generators/kit.tsx` — общее у имён: `useNameRoll` (бросок, «похожие», «Назад» и «Вперёд»), строки, отложенные
  имена (`vantage.generators.saved`), клавиши: пробел — «Ещё» (и после нажатия мышью на замок или настройку).
- `generators/options.tsx` — настройки строкой для окна выбора имени.
- `generators/setLinks.ts` и `viewLink.ts` — тема наборов (`vantage.generators.theme`), ссылки «Поделиться»
  и настройки из них.
- `generators/lab/` — черновик «Доска» (`/tools/generators/lab`): задел под отдельный инструмент подготовки к игре.
- `generators/NamePicker.tsx` — окно «Генератор имён» для полей ввода имени (создание героя).

## Квесты и головоломки

Квест и головоломку целиком собирает сервер по зерну (`app/quests/` в vantageserver), поэтому ссылка всегда
открывает то же самое. Клиент — `src/api/quests.ts` (`/quests/board`, `/quests/quest`, `/quests/puzzles`,
`/quests/puzzle`).

- `quests/QuestBoardPage.tsx` — доска объявлений для партии нужного уровня (`vantage.quests.party`; тема
  общая с генераторами); `Notice.tsx` — листок объявления.
- `quests/Dossier.tsx` — досье квеста: хронология, выбранный шаг, люди, места, награды, печатная версия.
  Разделы карточками — `DossierParts.tsx`, детектив — `Investigation.tsx`, статблок прямо в досье —
  `Statblock.tsx`.
- `quests/NodeDetail.tsx` — карточка выбранной сцены и сцены для печати: общая у квеста и акта кампании.
- `quests/Campaign.tsx` — кампания (`src/api/questCampaigns.ts`, `/quests/campaigns`, `/quests/campaign`); решения героев
  лежат в браузере (`choices.ts`), поздние сцены и эпилог показывают только подходящее.
- `quests/PartyBar.tsx` — вкладки доски и настройки партии.
- `quests/Timeline.tsx` — граф сцен с развилками и финалами; раскладка по слоям — `timelineLayout.ts`.
- `quests/PuzzlesPage.tsx` и `Puzzle.tsx` — раздатка для игроков и карточка мастера с подсказками и решением.

## Кто пользуется этой папкой снаружи

| Модуль | Где |
|---|---|
| `CreaturePicker` | `src/initiative/AddPanel.tsx`, `src/characters/sheet/tabs/CompanionsTab.tsx` |
| `trackerBridge` | трекер (`src/initiative/`), спутники в листе, Мастерская (`src/homebrew/`) |
| `generators/NamePicker` | `src/create/steps/IdentityStep.tsx` |
| `generators/kit` (`useNameRoll`) | ширма мастера `src/rooms/table/dm/LeafScreen.tsx` |
| `encounterRules` | ширма мастера `src/rooms/table/dm/LeafScreen.tsx` |
| `quests/Dossier` | `src/homebrew/views.tsx` (сохранённый квест в Мастерской) |

## Тесты

`combatSim.test.ts`, `encounterRules.test.ts`, `guideData.test.ts` — чистые расчёты, `npx vitest run src/tools`.
