# src/rooms — игровая комната

Комната (`/rooms/:id`, `RoomPage.tsx`) — полноэкранная сцена без обвязки сайта. Главная страница — стол
(`table/TableScene.tsx`); когда мастер начинает бой, стол сменяется сценой боя (`table/BattleScene.tsx`). Лист
героя выезжает поверх (`?hero=me`, у мастера `?hero=<id>`). Мастер играет с компьютера, игрок — с компьютера или
телефона. Список комнат — `src/pages/RoomsPage.tsx`, карта на столе — `src/maps/` (`MapField`). Сервер —
`app/rooms/` в vantageserver (там свой README с контрактом событий).

## Как идут данные

Главное правило контракта: **ответ REST экран не меняет, его меняют события WebSocket**, поэтому у всех
участников один и тот же порядок.

1. `RoomProvider.tsx` — состояние одной комнаты: `GET /state` (снимок) → сокет → `hello` → `sync{after_seq}` →
   события. Повтор номера пропускается, дыра в номерах — запрос `sync`. Хук `useRoom()` отдаёт `data`, `roomId` и
   действия всем частям экрана.
2. `roomSocket.ts` — клиент сокета: вход токеном, `sync` до `sync.done`, переподключение с растущей паузой. На
   проде адрес сокета — `VITE_WS_BASE` (прокси `/api` сокет не пропускает).
3. `applyEvent.ts` — применение события к состоянию: чистые идемпотентные функции (upsert по id). Мастер и
   игроки получают разные события (полное существо мастеру, урезанное игрокам), чужое приходит как `noop`.
   Состояние и чат — `roomData.ts`, подписи журнала — `roomJournal.ts`.
4. `roomSync.ts` — когда журнал сервера уже почищен (`sync.reset`): перечитать снимок и снова `sync`.
5. `roomsApi.ts` — REST комнаты (все с `auth: true`). Ответ нужен только для значения, которое надо знать сразу
   (бросок). Игровые маршруты героя в комнате — те же функции `src/api/engine.ts` с `roomCharacterRef`.
6. `meSocket.ts` — личный канал вне комнаты (список комнат, заявки): после каждого подключения список перечитывается.

Что видит зритель (хиты и имена врагов игрокам) — `health.ts`; права на документы — `perms/`.

## Экран

- **Стол** (`table/`): `TableScene` (столешница, места игроков `scene/Seat`, жетоны и добыча `scene/Props`, полёт
  предметов `scene/motion`, открытые партии заметки `scene/Notes`), `TopBar` (шапка), `Panel` (одна боковая
  панель), `Cards` (листы напарников и предметы на столе), `parts.tsx` (жетоны, спидометр хитов), `effects.tsx` и
  `effectDefs.ts` (состояния на фигурах), `FeedToasts`.
- **Мастер** (`table/DmRail.tsx` и `table/dm/`): колонка значков слева — существа (`LeafCreatures`, своё существо
  `HomebrewCreature`), заметки, карты (`LeafMaps`), звуки, ширма во весь стол (`LeafScreen`: отряд, тайные проверки,
  справочник `screenRules`, имена `ScreenNames`, часы), «В бой» (`BattleSetup`). Инструменты мастера на сервере
  (пакет приключения, снимки, календарь, «глазами игрока») — `gm/api.ts`; сложность встречи 2014 — `gm/encounter.ts`.
- **Бой** (`table/BattleScene.tsx` и `table/battle/`): фигуры (`Figure`), полоса хода (`TurnStrip`), карточка действия
  (`ActionTray`, цели `AimBlock`, приёмы `trayPresets` и `TrayMore`, что умеет герой `heroKit`), ячейки (`SlotSky`),
  числа и тряска (`useBattleFx`), заставки (`BattleCurtains`), добавить участников (`AddUnits`). Сотворение
  заклинания по механике сервера — `table/SpellCast.tsx` (ручные кубики `ManualRolls`, `spellCastMath`).
- **Герой в комнате** — `RoomCharacter.tsx`: тот же живой лист (`src/characters/`), запросы на копию героя в комнате,
  кости бросает сервер; инвентарь копии — `inventorySync.ts`.
- **Отряд** (`party/`): полоска героев в углу, подсказки хода, логика без React (`partyData`).
- **Общее:** чат (`Chat`), журнал (`RoomLog`), кости (`RoomDice`, бросает сервер), часы (`Clocks`), передача предметов
  и монет (`Items`), «Контент всем» (`Content`), партия и заявки (`Lobby`), пауза (`pause.ts`), статья для чтения
  (`article/`), палитра Ctrl+K (`palette/`, `ux/RoomUx.tsx`), команды между частями экрана (`commands.ts`),
  «Продолжить» на главной (`ContinueRoom`).

## База знаний (`kb/`)

Вики-архив кампании в разделе мастера: дерево папок, страницы в Markdown со ссылками `[[…]]`, обратные ссылки,
граф, доски и таблицы случайностей прямо в страницах. Хранится в заметках ширмы (title, folder, body) — сервер
о разметке не знает, страницы можно перенести в Obsidian.

- `KnowledgeProvider` и `context.ts` — заметки и операции; `KnowledgeBase` — раздел целиком; `PageView` — открытая
  страница; `PageTypes` — поля квеста, НИП, лавки (`ShopPanel`, монеты `money.ts`); `Graph`; шаблоны — `templates.ts`.
- Разметка: `mdparse.ts` (разбор, формат описан в шапке), `Markdown.tsx` (отрисовка), `widgets.tsx` (доска, таблица
  случайностей), `EmbedCard`/`TableEmbed` (`@Embed[…]`).
- Правка: `Editor.tsx` — Markdown с панелью (им же пишут книги и миры в Мастерской), `live/` — живой редактор на
  TipTap (`LiveEditor`, узлы `nodes`, меню `liveMenu`, перевод в Markdown и обратно `convert`).

## Звук

- `audio/music.ts` — проигрыватель адаптивной музыки по таймлайну сервера (Web Audio); файлы — `musicFiles`,
  расчёты как у сервера — `musicMath`, что заиграет при смене режима — `musicStandby`, состояние — `musicStore`,
  голос сегмента — `musicVoice`.
- `audio/atmosphere.ts` — слои фона (дождь, гул, гром), расписание случайных слоёв — `schedule.ts`.
- `RoomAudio.tsx` — плеер у всех; пульт мастера — `sound/` (`SoundDeck`, `useSoundDeck`, пресеты, значки).
- `audio/DemoSoundPage.tsx` — только в разработке, `/demo/sound`.

## Таблицы случайных результатов (`tables/`)

Запросы — `api.ts`, типы — `types.ts`, логика без React — `logic.ts`.

## Тесты

Чистая логика покрыта тестами: `applyEvent`, `roomSocket`, `roomSync`, `health`, `pause`, `perms/permissions`,
`party/partyData`, `kb/mdparse`, `kb/live/convert`, `audio/*`, `table/battle/combatMath`, `table/effectDefs`,
`gm/encounter`, `tables/logic` — `npx vitest run src/rooms`.
