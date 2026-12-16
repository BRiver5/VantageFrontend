# Рефакторинг Vantage: план и журнал

Единый план большого рефакторинга фронта (этот репозиторий) и сервера (`../../vantageserver`).
Если ты агент и продолжаешь работу: прочитай документ целиком, возьми первый незакрытый пункт
раздела «План» и после каждого законченного шага обнови «Журнал» и галочки.

---

## 1. Цель и рамки

- **Цель:** читаемый код. Файлы по 400–500 строк, общие помощники вместо копий, документация модулей, оптимизация по замерам.
- **Поведение и вид не меняются.** Рефакторинг — не повод что-то «заодно улучшить». Нашёл баг — запиши в «Находки», чини отдельным коммитом и только если он очевиден.
- **Новых фич нет**, пока идёт рефакторинг. Продукт при этом намеренно широкий («всё лучшее для D&D в одном»): ничего не вырезаем и не упрощаем.
- **Сохранённое должно выглядеть как раньше.** Многое строится из сида: узоры кубиков, письма, мебель, демо-сцена, прогноз боя, имена, квесты, музыка. Алгоритмы случайности, шума и хешей менять нельзя, у них есть эталонные тесты.

## 2. Проект

| Что | Где | Стек |
|---|---|---|
| Сайт | `vantagefront/VantageFrontend` (этот репозиторий, origin `BRiver5/VantageFrontend`) | React 19, TypeScript, Vite, Pixi 8 (сцена), Babylon 5 (кубики), Leaflet (атлас), TipTap |
| API | `vantageserver` (origin `CBibop12/vantageserver`) | FastAPI, Beanie/MongoDB (Atlas), pytest |
| Админка | `vantageserver/frontend` | React, Vite |

- Деплой из `main`: фронт — Vercel, сервер — Railway. **Пуш в main = выкладка.**
- Dev-сервер фронта проксирует `/api` и `/media` **в прод** (`vite.config.ts`, `API_TARGET`). Значит, любые записи из браузера при проверках попадают в боевую базу.
- Миграции данных на сервере сами не запускаются: `python -m scripts.migrate`.

## 3. Правила работы

**Git**
- Работаем из `main`, по коммиту на каждый законченный шаг. Сообщения по-русски, по существу, с последней строкой `Co-Authored-By: …`.
- **Push только с разрешения пользователя.**
- Не трогать чужие dev-серверы и worktree (у пользователя бывают запущены vite на 5180/5181 и uvicorn на 8010). Свои серверы запускай на других портах и останавливай по PID.

**Проверки после каждого шага** (из корня фронта):
```bash
npx tsc --noEmit -p tsconfig.app.json   # именно так: корневой tsconfig ничего не проверяет
npx vitest run
npx oxlint
```
- Prettier в проекте без конфига, поэтому флаги всегда: `npx prettier --single-quote --no-semi --print-width 160`.
  - Только `.ts`/`.tsx`. **CSS не прогонять**: в проекте правило в одну строку, prettier разворачивает весь файл.
  - Многие файлы и до нас не отформатированы. Не переформатируй их целиком, иначе дифф раздуется. Правило: число замечаний prettier в файле не должно вырасти. Файл, который до тебя был чистым, должен остаться чистым.
- Сервер: `../vantageserver/.venv/bin/python -m pytest -q`.
- **Интеграционных тестов (API, БД) не пишем**, это решение пользователя. Юнит-тесты на чистую логику и эталоны можно и нужно.

**Графика: попиксельная сверка.** Для всего, что рисует (сцена, погода, карта мира, кубики, письма), есть `scripts/pixcheck/compare.mjs`.
1. Подними старую версию во временном worktree (`git worktree add --detach <tmp> <старый коммит>`, `node_modules` подключи симлинком) и `npx vite --port 5191`.
2. Текущую версию запусти через `npx vite --port 5192`.
3. Выполни `PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/compare.mjs http://localhost:5191 http://localhost:5192`.

Скрипт импортирует модули прямо с dev-сервера и рендерит их в системном Chrome с настоящим WebGL. Хеши кадров сравниваются байт в байт. Все запросы, кроме GET, скрипт блокирует. Если правка задевает графику, которой в сверке нет, добавь в неё сценарий.

**Известные старые проблемы** (это не регрессии):
- oxlint: `useAsMine` в `dice/workbench/WorkbenchPage.tsx` и функция `use` в `scene-editor/furnish/layout.ts` — ложные «хуки». Чинится переименованием.
- pytest: `tests/next2024/*` и `tests/engine/test_mech24.py` требуют `data/2024/snapshot_2014.json`, которого нет в git. `tests/test_media_inline.py::test_local_storage_dedupes_by_hash` падает и на старом main.
- Сборка: Vite предупреждает о больших чанках (см. фазу 4).

**Вкус пользователя в интерфейсе** (если правка всё же задевает вёрстку): без орнамента, арок, золотых планок, медалек, пилюль и поясняющего текста. Предпочтение — таблицы и строки.

## 4. Общие модули (используй их, не пиши копии)

| Модуль | Что даёт |
|---|---|
| `src/lib/random.ts` | `seededRandom(seed)` (mulberry32), `hashString(s, salt)` (FNV-1a). Эталоны в `random.test.ts` |
| `src/lib/math.ts` | `clamp`, `clamp01`, `clampInt` (для ввода: округляет, NaN и 0 дают lo) |
| `src/lib/canvas.ts` | `canvas2d(w, h, opts)` возвращает `[холст, ctx]`; `canvasBlob`, `canvasUrl`, `screenDpr(max)` |
| `src/lib/image.ts` | `loadImage(url, {crossOrigin, error})`, `imageFileSize(file)` |
| `src/lib/frame.ts` | `createFrameCap` (предел кадров), `tween(ms, step, done)`, `everyFrame(fn)` |
| `src/lib/memo.ts` | `KeyedMemo`: кэш одного значения по ключу из ссылок, методы `drop`/`forget` |
| `src/lib/gl/webgl.ts` | `linkProgram`, `uniformLocations`, `vertexAttribute`, `clampedTexture` |
| `src/lib/gl/noise.ts` | `glslNoise({hash, fade, signed})` — GLSL-функции `hash`/`vnoise` для шейдеров |
| `src/dice/workbench/scene3d.ts` | Babylon-сцена кубика: `dieScene`, `addLamps`/`setLamps`, `dieMeshOf`, `dieMaterial` |
| `src/dice/design/theme.ts` | `pngTexture(Texture, url, scene)` |
| `src/scene/textures.ts` | `canvasTexture(холст, сглаживание)` для Pixi |
| `src/lib/plural.ts`, `time.ts`, `listSearch.ts` | склонение по числу, время, поиск по списку |
| `src/input/useKeybinding.ts` | горячие клавиши через реестр действий |

## 5. План

### Фаза 0. Порядок в репозиториях — ✅
- [x] Все ветки влиты в `main`, feature-ветки удалены локально и в origin (фронт `ae77b75`, сервер `6d8cb3c`).

### Фаза 1. Общие помощники
**1a. Графика и случайность на фронте — ✅** (подробности в «Журнале»)

**1b. Фронт: интерфейсные и data-хуки.** Цифры — сколько раз паттерн встречается сейчас:
- [ ] `useDismiss(ref, onClose)`: клик снаружи (29 файлов) плюс Escape (57 файлов). Escape по возможности вести через `useKeybinding`.
- [ ] `useDebounced(value, ms)` / `useDebouncedEffect`: `setTimeout`/`clearTimeout` в эффектах (49 файлов).
- [ ] `useAsync(load, deps)`: загрузка с флагом «ещё актуально» `let live/cancelled` (93 файла). Вместе с этим состояния `loading`/`error`.
- [ ] `lib/storage.ts`: `readJson`/`writeJson` для localStorage с try/catch и версией (36 файлов, из них 10 с `JSON.parse`).
- [ ] `lib/clipboard.ts` (вынести `useCopy` из `tools/generators/kit.tsx`, 10 мест), `lib/download.ts` (`downloadBlob`, 7 мест; уже есть `languages/letter.ts → download`).
- [ ] `lib/dates.ts`: форматы дат (`toLocaleDateString`/`Intl.DateTimeFormat`, 9 файлов).
- [ ] `useMediaQuery` (11 файлов), `useElementSize` (ResizeObserver, 18 файлов).
- [ ] Слой API: 17 прямых `fetch(` в 9 файлах в обход `api/http.ts` — свести к `request`.

Перед каждым пунктом прочитай все вхождения: часть только похожа, но ведёт себя иначе. Общим делаем только действительно одинаковое, а различия выносим в параметры.

**1c. Сервер: случайность и текст.** Ответы зависят от сида (имена, квесты, головоломки, музыка). Вывод для тех же сидов обязан совпасть: сначала эталонный тест на старом коде, потом замена.
- [ ] `app/common/rand.py`: сеяный генератор (`routers/namegen._rng`, `quests/puzzles._rng`, `namegen/engine.seeded_rng`), `pick` (`quests/engine`, `quests/combat`, `quests/flavor`, `namegen/engine`), `weighted` (`quests/engine`, `quests/rewards`, `namegen/pools`, `namegen/engine`, `rooms/roll_tables.pick_weighted`).
- [ ] Нормализация текста: `search/text.normalize`, `rules/codes.normalize`, `editions/compare.normalize_*`, `atlas_pages.norm`, `atlas_graph._norm`, `engine/core._norm`, `quests/puzzles.norm`. Сначала сравнить поведение, объединять только одинаковые.

**1d. Сервер: аудит остального** (ещё не делался)
- [ ] Типовой код роутеров: проверки владельца и доступа, пагинация, ответы 404/403. Есть ли общее в `crud/factory.py` и почему часть роутеров его не использует.
- [ ] Модели и схемы: дубли полей между `schemas/` и `app/models/`.

### Фаза 2. Нарезка больших файлов (цель — 400–500 строк)
Процедура для каждого файла:
1. Прочитать целиком и выписать ответственности: что рисует, что считает, какое состояние держит.
2. Чистые функции и константы — в соседние модули. Компоненты — в свои файлы. Состояние и эффекты — в хуки `useX`.
3. Импорты у потребителей не ломать: если файл публичный, оставить его же точкой входа.
4. Проверки. Для графики — попиксельная сверка, для страниц — открыть их на своём dev-сервере и посмотреть.
5. Один файл — один коммит.

Всего файлов больше 500 строк: фронт 59, сервер 19, админка 4. Сначала самые большие и самые часто правящиеся:

| Файл | Строк | Как резать (уточнить при чтении) |
|---|---|---|
| `scene-editor/SceneEditor.tsx` | 2055 | инструменты (каждый — хук), панели, горячие клавиши, сохранение/история |
| `tools/GeneratorsPage.tsx` | 1893 | по генератору на файл в `tools/generators/`, общий каркас страницы |
| `homebrew/world/map/MapPainterPage.tsx` | 1660 | кисти и ввод, слои/экспорт (`exportImage`), панели инструментов, значки |
| `dice/design/wrap.ts` | 1529 | по видам оплётки, общая геометрия — в `geom.ts` |
| `dice/design/patterns.ts` | 1434 | по семействам узоров, реестр узоров |
| `scene/SceneRenderer.ts` | 1267 | слои: земля, вода, рельеф, переправы, объекты, стены, свет — по файлу на слой, класс только собирает |
| `dice/workbench/panels.tsx` | 1121 | по панели на файл |
| `dice/design/render.ts` | 1098 | атлас (`renderAtlas`), упаковка (`packDie`/`packUvs`), меш (`dieMesh`), карты нормалей |
| `scene-editor/furnish/layout.ts` | 1058 | разбор помещения, расстановка, пресеты |
| `dice/workbench/WorkbenchPage.tsx` | 997 | история/сохранение, выбор грани, верхняя панель |
| `characters/SpellBook.tsx`, `pages/CharacterEditorPage.tsx`, `pages/CharactersPage.tsx`, `pages/CatalogPage.tsx`, `maps/MapField.tsx`, `homebrew/HomebrewPage.tsx`, `tools/EncounterPage.tsx` | 838–946 | по разделам страницы |
| остальные 40 файлов фронта | 500–805 | по ходу |

Сервер:

| Файл | Строк |
|---|---|
| `app/quests/puzzles.py` | 1086 |
| `app/routers/room_maps.py` | 919 |
| `app/rooms/combat.py` | 828 |
| `app/music/engine.py` | 716 |
| `app/scenes/runner.py` | 715 |
| `app/routers/characters_engine.py` | 709 |
| `namegen/sets.py`, `quests/engine.py`, `engine/blocks.py`, `engine/derive.py`, `terms/glossary.py`, `routers/room_combat.py`, `maps/geometry.py`, `ebooks.py`, `models/documents.py`, `engine/corenodes.py`, `routers/rooms.py`, `routers/library.py`, `routers/homebrew.py` | 501–660 |

Админка: `registry.ts` (1027), `pages/SoundsPage.tsx` (956), `pages/NovelsPage.tsx` (663), `pages/CharacterSheetPage.tsx` (619).

Типы `types/rooms.ts` (890), `types/character.ts` (787), `api/types.ts` (530) делить по предметной области. Данные (`tours/content.ts`, `dice/design/presets.ts`) не трогать, пока не мешают.

### Фаза 3. Документация
- [ ] `ARCHITECTURE.md` во фронте и на сервере: карта модулей, потоки данных (каталог, комната по WebSocket, сцена, кубики), где что лежит.
- [ ] README в каждой крупной папке (`scene/`, `maps/`, `dice/`, `rooms/`, `homebrew/`, `tools/`): за что отвечает, входные точки, связи.
- [ ] Шапка-комментарий у каждого файла: что делает и почему так. Стиль уже принят в проекте, держать его.

### Фаза 4. Оптимизация (только по замерам: сначала цифра, потом правка, потом снова цифра)
- [ ] Бандл: `vite build` предупреждает о больших чанках. Нужна карта чанков, ленивые маршруты, отдельные чанки для Babylon, Pixi, pdf.js и TipTap.
- [ ] Прод медленный: Atlas отдаёт около 90 КБ/с, списки каталога приходят слишком жирными. Облегчённые ответы для списков (`?view=card`), проекции и индексы Mongo.
- [ ] Холсты и сцена: лишние перерисовки и пересборки (`SceneRenderer.sync`), тяжёлые CPU-поля (вода, рельеф).

### Фаза 5. CSS (осторожно)
- 44 тысячи строк. Крупнейшие файлы: `components/community.css` (3081), `dice-workbench.css` (1674), `class-pages/09-multiclass.css` (1222).
- Только мёртвые правила (искать по классам, которых нет в TSX) и дубли. Формат «правило в одну строку» сохранять, prettier не запускать.
- Занятые префиксы: `hb-slot`, `mp-`, `ws-` (Мастерская), `wm-` (редактор карты мира). Перед новым префиксом сделай grep по `src/styles`.

## 6. Открытые вопросы к пользователю
- Пуш коммитов рефакторинга в `origin/main` (= деплой): спрашивать перед каждым пушем.
- Миграции `m0005_music_pack_names` и `m0006_drop_room_snapshots` на проде ещё не запускались. `m0006` удаляет коллекцию `room_snapshots`.

## 7. Журнал

| Дата | Коммит | Что |
|---|---|---|
| 2026-12-16 | фронт `ae77b75`, сервер `6d8cb3c` | все ветки влиты, feature-ветки удалены |
| 2026-12-16 | `615b97f` | `lib/random`, `lib/math`: 6 копий mulberry32, 6 копий FNV-1a, 6 копий `clamp` → одно место, эталонные тесты |
| 2026-12-16 | `fa41510` | `lib/canvas`, `lib/image`, `lib/frame`: `canvas2d` в 26 местах, загрузка картинок, один ограничитель кадров, `tween`/`everyFrame` |
| 2026-12-16 | `502a0a5` | `lib/gl`: шум в пяти шейдерах — один генератор кода; общая сборка WebGL-программы |
| 2026-12-16 | `bc405d5` | `dice/workbench/scene3d.ts`: общая сцена превью и портрета кубика, `SHELF_LIGHTS`, `pngTexture` |
| 2026-12-16 | `6738e71` | `lib/memo` (`KeyedMemo`) вместо пяти ручных кэшей текстур сцены, `scene/textures.ts` |

Пункты 1a сверены попиксельно со старым main: сцена (вода, рельеф, водопады, пересборка кэша), погода (4 вида), карта мира и биомы, атласы и портреты кубиков, письма — 26 рендеров совпали байт в байт.

Намеренно не объединено: `mix` (все копии разные), JS-шум в `homebrew/world/map/masks.ts`, `dice/design/geom.ts` и `scene/ground.ts` (разные алгоритмы), геометрия полноэкранного прохода `terrainGL` (от неё зависят биомы, а значит и расстановка значков).

## 8. Находки (баги и странности, найденные по ходу; чинить отдельно)
- `clampInt` (бывший `clamp` в Encounter/QuestBoard) превращает 0 в нижнюю границу. Сейчас нижняя граница везде ≥ 1, так что это безвредно, но поведение неочевидное.
- Письма (`languages/letter.ts`) считают сид 0 как 1, узоры кубиков (`dice/design/geom.ts`) тоже. Остальные генераторы — нет. Оставлено как было, ради совместимости.
