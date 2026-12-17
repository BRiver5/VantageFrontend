# Рефакторинг Vantage: план и журнал

Единый план большого рефакторинга фронта (этот репозиторий) и сервера (`../../vantageserver`).
Над планом одновременно работают несколько агентов. Если ты один из них: прочитай документ целиком,
особенно раздел 6 «Как работаем вдвоём». Там описано, как занять задачу, как её сдать и в какую ветку пушить.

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

**Схемы сервера: сверка OpenAPI.** Правка pydantic-моделей не должна менять API: выгрузи `app.openapi()` и `model_json_schema()` затронутых моделей до и после и сравни файлы байт в байт.

**Графика: попиксельная сверка.** Для всего, что рисует (сцена, погода, карта мира, кубики, письма), есть `scripts/pixcheck/compare.mjs`.
1. Подними старую версию во временном worktree (`git worktree add --detach <tmp> <старый коммит>`, `node_modules` подключи симлинком) и `npx vite --port 5191`.
2. Текущую версию запусти через `npx vite --port 5192`.
3. Выполни `PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/compare.mjs http://localhost:5191 http://localhost:5192`.

Скрипт импортирует модули прямо с dev-сервера и рендерит их в системном Chrome с настоящим WebGL. Хеши кадров сравниваются байт в байт. Все запросы, кроме GET, скрипт блокирует. Если правка задевает графику, которой в сверке нет, добавь в неё сценарий.

Подробные сверки по областям (тот же запуск, первым — старый сервер):
- `scripts/pixcheck/scene.mjs`: живая сцена со всеми ветками ассетов (синтетический биом).
- `scripts/pixcheck/wrapcheck.mjs`: узоры-обёртки кубиков.
- `scripts/pixcheck/patcheck.mjs`: узоры граней кубиков.
- `scripts/pixcheck/rendercheck.mjs`: атласы, грани, укладка и меши кубиков.
- `scripts/pixcheck/mccheck.mjs`: холст карты `MapCanvas` на стенде `scripts/pixcheck/mc-harness` с ручными часами и кадрами (`performance.now`, `Date.now`, `requestAnimationFrame` подменены, `Math.random` с зерном), поэтому пиксели сверяются **точно**, вместе с анимациями. 41 состояние: обычная карта (пинги, шаги, vfx, перелёт, колесо, пан, щипок, клики, наложения игры и конструктора, игрок с туманом, дождь и тьма, смена карты) и живая сцена из `sceneFixture` (без биома и с биомом).
- `scripts/pixcheck/scenecheck.mjs`: редактор сцены на стенде `scripts/pixcheck/se-harness/index.html` (SceneEditor на поддельной карте, запись никуда не уходит). 89 шагов по всем инструментам; после каждого сверяются JSON карты, разметка и пропсы `MapCanvas`. Пиксели холста не сверяются: вода, мерцание и зоны анимированы. Состояние берётся из текущего дерева React от корня: волокно из DOM бывает устаревшей копией.
- `scripts/pixcheck/workbenchcheck.mjs`: вся страница `/dice` на компьютере и телефоне после действий пользователя (вкладки, грани, перенос оформления, клавиши, мазок кистью, отмена). Всплывающее предложение тура прячется стилем: на телефоне оно перекрывает нижние кнопки.
- `scripts/pixcheck/spellcheck.mjs`: книга заклинаний на стенде `scripts/pixcheck/sb-harness/index.html` (SpellBook на поддельном листе и каталоге, всё, что книга просит у листа, пишется в `#log`). 9 видов (вкладками, подготовка из книги и из списка, ячейки у сервера, сотворение через сервер); звёзды, каждая кнопка каждого попапа, подготовка, окно добавления, вычёркивание. После шага — разметка body с порталами и журнал. Прогон пары — около 10 минут: шаги, которых в виде нет, ждут таймаута.
- `scripts/pixcheck/livecheck.mjs`: страница героя `/characters/:id` на публичных листах прода. Ответы GET кэшируются в скрипте (обе версии видят одно; прод бывает отдаёт 502), `/api/auth/me` подменяется (владелец, админ, гость, чужой игрок), 401 превращается в 404 (иначе клиент разлогинится), записи обрываются. Компьютер 1400 и HUD телефона 844×390. Снимок — свой обход DOM: атрибуты по алфавиту, id из `useId` перенумерованы, предложение тура вырезано. `waitForLoadState('networkidle')` после первой загрузки ничего не ждёт — скрипт сам считает запросы в полёте. Прогон пары — около 13 минут.
- `scripts/pixcheck/classcheck.mjs` + `pagelib.mjs`: деталь класса `/classes/:id` на данных прода. `pagelib.mjs` — общая часть для таких сверок (кэш ответов, `patch` ответа, обрыв записей, подмена `/api/auth/me`, заглушки `open`/`print`/`confirm`, снимок body с адресом и прокруткой, значения полей; `--ar` у картинок не учитывается, курсор после шага уводится на край — у сот подклассов наведение с задержкой). Сценарии: статья 2014, выбор и снятие подкласса, печать, мультикласс (доска, уровни, порядок, второй и третий класс), класс 2024 с подклассами 2014, воззвания, старый формат описания с таблицей развития (ответ прода подменён), `?subclass=`, переход в подкласс и возврат, переключатель редакции; телефон 390; деталь внутри мастера персонажа (`/__cw-preview`). 55 состояний, прогон пары — около 7 минут.
- `scripts/pixcheck/printcheck.mjs`: печать листа `/characters/:id/print` на двух публичных листах прода (кэш ответов, как в livecheck). 46 состояний: «Настроить лист», линовка, стрелки, пустые строки, скрытие и возврат блоков, правка текста на бумаге (поле КД перекрыто прозрачной панелью блока — фокус без мыши), перетаскивание блоков (`force`), сброс. В снимке — и настройки листа из localStorage. Около 2,5 минуты на пару.
- `scripts/pixcheck/readercheck.mjs`: читалка PDF `/books/:id/read`. Книгу скрипт печатает сам (`page.pdf` в Chrome: 12 страниц, оглавление, слова для поиска), ссылки, карточка книги и файл подставлены, вход подставной. Компьютер (режимы, листание кнопками, клавишами, колесом и кликом по краю, номер, бегунок, масштаб и меню, панель и оглавление, поиск, полный экран, повторное открытие из кеша браузера), телефон (разворот недоступен, шторка), ошибки ссылок 404/500 и гость. Снимок — когда видимые страницы PDF.js нарисованы и разметка трижды подряд одна; картинки миниатюр не сверяются (см. «Находки»), класс `selecting` текстового слоя убирается. Прогон пары — около 5 минут.
- `scripts/pixcheck/panelcheck.mjs`: панели редактора кубиков `/dice` (разметка и образцы на холстах по каждому инструменту). Так же можно сверять любую нарезку React-страницы: сериализовать разметку в нужных состояниях, а `Math.random` подменить детерминированным.

Chrome с ускорением 2D-холста на видеокарте иногда сглаживает края по-разному от страницы к странице (полный атлас `barbarian` и `ranger` расходился даже у старого кода сам с собой). Поэтому сверки запускают Chrome с `--disable-accelerated-2d-canvas`. Перед тем как верить разнице, прогони старый сервер против самого себя.

**Известные старые проблемы** (это не регрессии):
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
| `src/lib/time.ts` | `serverDate`/`serverMs` (ISO сервера без пояса = UTC), форматы дат `TIME`, `DATE_LONG`, `DATE_SHORT`, `DATE_TIME_LONG`, `DAY_MONTH`, `DAY_MON`, `formatServer(iso, f)`, `ago(iso, f)` |
| `src/lib/plural.ts`, `listSearch.ts` | склонение по числу, поиск по списку |
| `src/input/useKeybinding.ts` | горячие клавиши через реестр действий |
| `src/lib/clipboard.ts`, `src/hooks/useCopy.ts` | `copyText(text) → ok` с запасным путём; `useCopy()` — копирование с «Скопировано» на 1,5 с |
| `src/lib/download.ts` | `downloadBlob(blob, name)`, `downloadUrl(href, name)` |
| `src/hooks/useMediaQuery.ts` | `useMediaQuery(query)` — совпадает ли медиазапрос, с перерисовкой при смене |
| `src/lib/storage.ts` | localStorage без падений: `readString`, `writeString`, `removeKey`, `readJson` (null при битом/пустом), `writeJson`, `readStringList` |
| `src/hooks/useDelayedEffect.ts` | `useDelayedEffect(ms, deps, effect)`: эффект через ms после последнего изменения deps (поиск при вводе, автосохранение, «скрыть через N мс») |
| `src/input/useDismiss.ts` | закрыть меню/поповер: клик мимо (`on`, `capture`, `deferred`), Escape, `scroll: true \| 'outside'`; причина закрытия передаётся в `onClose` |
| сервер `app/rand.py` | `Rng`, `seeded(seed)`, `pick`, `rand_int`, `weighted`, `weighted_index`: сеяная случайность генераторов. Порядок вызовов `rng()` не менять |
| сервер `app/access.py` | `get_or_404(Model, id, detail, hide=)`: документ или 404 (чужое прячется тем же 404); `require_owner(actor, user, owner_id, detail)`: админ или владелец, иначе 403 |
| сервер `app/text.py` | `fold(text)` (нижний регистр, ё→е), `fold_key(value, squeeze=)`: ключ подписи из значения данных. Чем отличаются нормализации поиска, атласа, редакций — в шапке модуля |

## 5. План

### Фаза 0. Порядок в репозиториях — ✅
- [x] Все ветки влиты в `main`, feature-ветки удалены локально и в origin (фронт `ae77b75`, сервер `6d8cb3c`).

### Фаза 1. Общие помощники
**1a. Графика и случайность на фронте — ✅** (подробности в «Журнале»)

**1b. Фронт: интерфейсные и data-хуки.** Цифры — сколько раз паттерн встречается сейчас:
- [x] `useDismiss(inside, onClose, opts)` в `src/input/useDismiss.ts`: 29 компонентов. Escape — через `dialog.close`. Ещё 8 слушателей Escape на `document` → `useKeybinding('dialog.close')`. Осталось сознательно: ~20 слушателей Escape на `window` и в фазе перехвата (колёса редактора сцены, лайтбоксы, туры, `SidePanel`, `AssetCatalog`): у них важен порядок относительно других обработчиков. Переводить только вместе с разбором этого порядка.
- [x] `useDelayedEffect(ms, deps, effect)` в `src/hooks/useDelayedEffect.ts`: 29 файлов (поиски при вводе, автосохранение, скрытие уведомлений). Не тронуты: `useRuler`, `LetterMaker`, `HomebrewEditPage`, `WallLibrary`/`PortalPicker`/`FloorPicker`, `FeedToasts`, `useHoldPreview`, `PageDiceSet`. У них до таймера идут побочные действия или срок считается от `Date.now()`. Поиски с флагом «ещё актуально» удобно потом перевести на `useAsync` с задержкой.
- [x] `useAsync(deps, load, done, fail?)` в `src/hooks/useAsync.ts`: 66 эффектов загрузки с флагом «ответ ещё нужен» в 60 файлах. `load` вызывается синхронно в эффекте (ранний выход и сбросы до запроса остаются в нём), состояние (`loading`/`error`/данные) остаётся у компонента: общий `{data, error, loading}` поменял бы, сбрасываются ли старые данные и `null`/`undefined`. Ошибка, брошенная в `done`, уходит в `fail`, как у `.then().catch()`.
  Осталось 66 флагов, сознательно: `.then(ok, err)` с вычислениями в `ok` (у них исключение из `ok` не ловится), несколько цепочек или загрузок в цикле в одном эффекте, async-функции, `.finally` (флаг «грузим»), ранний выход со своей уборкой, сужение типа в эффекте (NovelPage, terms.tsx, worldArt), флаги вне эффектов (обработчики, `useDelayedEffect`). Следующий шаг, если нужен: вариант с `settle` для `.finally` и `useDelayedEffect` + `useAsync` для поисков при вводе.
- [x] `src/lib/storage.ts`: `readString`/`writeString`/`removeKey`/`readJson`/`writeJson`/`readStringList`, 30 файлов, −290 строк. Не тронуты: `readPref` в `CharactersPage` (сохранённый `null` там отличается от отсутствия), чистка старых ключей в `novelProgress.saveLocations`, `saveWizard` (при переполнении повтор без портрета).
- [x] `src/lib/clipboard.ts` (`copyText`), `src/hooks/useCopy.ts`, `src/lib/download.ts` (`downloadBlob`, `downloadUrl`): 10 мест копирования, 7 скачиваний.
- [x] Даты — в `src/lib/time.ts` (там уже был `serverDate`): форматы `TIME`, `DAY_MONTH`, `DAY_MON`, `DATE_LONG`, `DATE_SHORT`, `DATE_TIME_LONG`, `formatServer`, `ago`. Числа с `toLocaleString('ru-RU')` не трогал: это другое.
- [x] `src/hooks/useMediaQuery.ts`: подписка на медиазапрос в `WorkbenchPage` и `ReaderPage`. Остальные вызовы `matchMedia` — разовые чтения, им хук не нужен. Прямые проверки «меньше движения» переведены на `systemPrefersReducedMotion()`. `useElementSize` решено **не делать**: из 18 ResizeObserver только два хранят размер в state, и меряют они по-разному (`contentRect` без отступов против `clientWidth` с отступами). Остальные пересчитывают что-то вместе с прокруткой, шрифтами и первым замером, так что общий хук сэкономил бы 2–3 строки и спрятал эту разницу.
- [x] Слой API: в API ходят только 7 прямых `fetch` в `api/catalog.ts`, теперь через локальный `getJson(path, notOk)`. Через `request` не повёл: он подставляет токен и бросает `ApiError` с текстом сервера вместо `Error('<ресурс>: <код>')`, а `getEditions`/`getMetaEnums`/`getSubList` при ошибке возвращают `null`/`[]` — это поведение. Тест `src/api/catalogFetch.test.ts` (URL, тексты ошибок, запасные значения) проходит на старом и новом коде.
  Остальные `fetch` — не API, а статика и медиа (`dice/render.ts`, `EpubReader`, микшер, `pdfCache`, атмосфера, `DemoSoundPage`, `music.ts`): им `request` не нужен.

Перед каждым пунктом прочитай все вхождения: часть только похожа, но ведёт себя иначе. Общим делаем только действительно одинаковое, а различия выносим в параметры.

**1c. Сервер: случайность и текст.** Ответы зависят от сида (имена, квесты, головоломки, музыка). Вывод для тех же сидов обязан совпасть: сначала эталонный тест на старом коде, потом замена.
- [x] `app/rand.py`: `pick`, `rand_int`, `weighted`, `weighted_index`, `seeded` и тип `Rng` вместо копий в `namegen/*` и `quests/*`. Сверка: 5713 выводов генераторов (имена по всем генераторам, наборы, НИП, таверны, квесты, доски, головоломки) совпали байт в байт.
  Оставлено как есть: `quests/puzzles._rng` (нужен объект `random.Random` с `shuffle`/`choice`), `rooms/roll_tables.pick_weighted` (другой алгоритм: `randint` по целым весам), `music/engine` (свои строковые сиды), `namegen/engine` шаблон `N:a-b` (без `min`, при a>b ведёт себя иначе, чем `rand_int`).
- [x] Нормализация текста: `app/text.py` (`fold`: нижний регистр и ё→е; `fold_key`: то же для значения из данных, `squeeze` — пробелы внутри в один) вместо 13 копий в `engine`, `namegen`, `rooms/creatures`, `rules/codes`, `search`, `spells/parse`. Точные копии `engine/seeds._norm` и `engine/weapons._norm` удалены, `engine/core._norm` — обёртка.
  Оставлено как есть, поведение разное: `search/text.normalize` (ударения, апострофы, пробелы не трогает), `rules/codes.normalize` (кавычки, `*`, знаки по краям), `editions/compare.normalize_*` (разметка, типографика, `casefold`), `atlas_pages.norm` и `atlas_graph._norm` (между собой тоже различаются: якорь `#`, порядок strip/`_`, схлопывание пробелов), `quests/puzzles.norm` (верхний регистр). Офлайн-скрипты `scripts/*/_norm` не трогал.

**1d. Сервер: аудит остального** (ещё не делался)
- [x] Типовой код роутеров: `app/access.py` — `get_or_404(Model, id, detail, hide=…)` вместо 70 ручных «документ по id, иначе 404» в 35 файлах (условие доступа переносится в `hide` дословно), `require_owner` вместо 5 проверок «админ или владелец, иначе 403». Одинаковая загрузка карты из `room_maps` и `map_layers` → `maps.service.load_map`.
  Почему не всё на `crud/factory.py`: фабрика — для документов каталога (видимость official/public/campaign, редакции 2014/2024, нечёткий поиск, `view=card`). Остальные роутеры — данные комнаты (`room_id` + права мастера/игрока) или пользователя (свои правила видимости: `can_read`, `link`, `hidden`), им фабрика не подходит, и это нормально.
  Не объединено: пагинация (`limit`/`skip` у каждого эндпоинта со своими границами — это поведение), условие с `await` в `dice_designs`, ответ 422 вместо 404 в `favorites` (родительская папка).
- [x] Модели и схемы: документы Beanie наследуют схемы из `schemas/` и полей не повторяют (кроме `schema_version` в `CharacterDoc`/`RoomCharacterDoc` — то же, что в схеме). Настоящий дубль один: слой фона комнаты `AmbientLayer` и слой атмосферы `SoundMixLayer` → общий `schemas.room.SoundLayerFields`.
  Сознательно не объединено: `*Fields`/`*Patch` в `map_layers` (патч сливается с документом и проверяется полной моделью, генерация патча из полей поменяла бы OpenAPI и 422), `User`/`UserMe`/`UserPublic` (проекции для ответов), `Homebrew*Data` (урезанные записи каталога со своей проверкой), `active_effect`/`EffectSpec` (разные границы и валидаторы), `Race`/`Subrace` (14 общих полей, но общий предок поменял бы порядок полей в ответах), `room_screen.BattleMap` (старая карта v1).

### Фаза 2. Нарезка больших файлов (цель — 400–500 строк)
Процедура для каждого файла:
1. Прочитать целиком и выписать ответственности: что рисует, что считает, какое состояние держит.
2. Чистые функции и константы — в соседние модули. Компоненты — в свои файлы. Состояние и эффекты — в хуки `useX`.
3. Импорты у потребителей не ломать: если файл публичный, оставить его же точкой входа.
4. Проверки. Для графики — попиксельная сверка, для страниц — открыть их на своём dev-сервере и посмотреть.
5. Один файл — один коммит.

Всего файлов больше 500 строк: фронт 59, сервер 19, админка 4. Сначала самые большие и самые часто правящиеся:

Каждая строка — отдельная задача (один файл = одна задача = один коммит):
- [x] `scene-editor/SceneEditor.tsx` (2055 → 522): состояние и раскладка. Мышь — `pointerDraw`/`pointerPlace`/`pointerSelect` через контекст `editorCtx` (собирается на каждой отрисовке), что ставим — `placing`, помещения и обстановка — `spaces`, модель и поправки карты — `editorModel`. Хуки `useSceneOverlay`, `useEditorKeys`, `useToolSettings`, `useCanvasMenus`, `useEditActions`, `useRoomArt`, `useSceneBiome` (порядок эффектов прежний), окна и полосы — `EditorHead`, `ToolDock`, `CanvasMenus`, `PropsWindow`, `MapWindow`
- [x] `tools/GeneratorsPage.tsx` (1867 → 73): разнесён по `tools/generators/` по разделам страницы (каталог, меню, карточка, генератор, наборы). Генераторы приходят с сервера списком, поэтому «по файлу на генератор» не нужно. Компоненты лежат отдельно от хуков и данных
- [x] `homebrew/world/map/MapPainterPage.tsx` (1653 → 520): инструменты — `painterTools.ts`, элементы панели — `DockParts.tsx`, нижняя панель — `mapDock.tsx`; `Painter` разобран на хуки `useMapEngine`, `useMapView`, `useUndoHistory`, `useMapPointer`, `useMapKeys`, `useMapSave`
- [x] `dice/design/wrap.ts` (1529 → 277): генераторы по семействам в `dice/design/wraps/` (`flora`, `strands`, `signs`, `glass`, `anchored`, `matter`), геометрия на сфере — `wraps/sphere.ts` (не в `geom.ts`: тот про плоскость грани)
- [x] `dice/design/patterns.ts` (1434 → 115): `switch` на 36 веток → реестры функций `(g, PatternCtx)` по семействам в `dice/design/patterns/` (`styles`, `peoples`, `classes`, `arcane`, `creatures`), помощники — `patterns/draw.ts`
- [x] `scene/SceneRenderer.ts` (1267 → 249): слои в `scene/render/` — `assets` (картинки и ссылки биома), `terrain` (вода, рельеф, водопады, камни с кэшами), `groundLayer`, `pathLayer`, `objectLayer`, `wallLayer`, `shapes` (фигуры без состояния). Класс держит контейнеры, порядок пересборки, запекание теней и кадр. 4.3 можно начинать
- [x] `dice/workbench/panels.tsx` (1120 → 11, точка входа): `controls`, `layerOptions`, `layerProps`, `numbersPanel`, `bodyPanel`, `layersPanel`, не-компоненты — `panelUtils.ts`
- [x] `dice/design/render.ts` (1098 → 290): `renderAtlas` и карты нормалей; рядом `models.ts` (модели, раскладка), `brush.ts` (краска, фигуры, кисть), `face.ts` (слои, числа, `drawFace`), `pack.ts` (укладка клеток), `core.ts` (хрусталь, меш). `render.ts` отдаёт все прежние имена
- [x] `scene-editor/furnish/layout.ts` (1058 → 20, точка входа): `roles`, `geometry`, `picker`, `tavern` (контекст и порядок этапов), `tavernWalls` (стойка, камин, сцена), `tavernHall` (зал). Функция `use` переименована в `claim`
- [x] `dice/workbench/WorkbenchPage.tsx` (977 → 425): состояние стола и раскладка (компьютер/телефон); `setup.ts` (рельс, постоянные, `topFace`), хуки `useDesignStore` (черновик, «Мои наборы», сохранение, `.dce`, `?design`/`?preset`) и `useWorkbenchKeys`, разметка — `topActions`, `diceChooser`, `faceHead`, `settingsPanel`. `useAsMine` → `adoptAsMine`
- [x] `characters/SpellBook.tsx` (946 → 369): в `characters/spellbook/` вынесены `spellModel.ts` (заклинание листа, дарованные, `SpellPrep`), `Constellation.tsx`, `SchoolGlyph.tsx`, `SpellModal.tsx`, `AddSpellsModal.tsx`; экспорты остались в `SpellBook.tsx`
- [x] `pages/CharacterEditorPage.tsx` (888 → 472): в `characters/live/` вынесены `LiveMenus.tsx` (шапка, меню «Ещё действия», меню HUD), `LiveNotices.tsx` (плашки и тост), `sheetRules.ts` (сотворение, подготовка, сцена героя, подпись сохранения), `useSheetSharing.ts`, `useEngineLabels.ts`
- [x] `pages/CharactersPage.tsx` (884 → 290, лобби героев): `pages/heroes/` — model, HeroBanner (его берёт и профиль), useHeroFilters, heroMenus, LobbyTools, LobbyImport
- [x] `pages/CatalogPage.tsx` (872 → 192, страницы разделов): общий список — `catalog/CatalogList.tsx` (483), загрузка листа — `catalog/catalogLoad.ts`, группы — `catalogGroups.ts` и `GroupedCards.tsx`, view-transition — `transitions.ts`
- [x] `maps/MapField.tsx` (871 → 508, поле и указатель): события карты — `useMapFeed`, мои существа — `useMyUnits`, время и погода — `radial/useDayWeather`, меню мастера — `radial/DmRadial`, фигура наведения — `aimShape`, джойстик, «Сценарий», «Авторы», меню объекта — `FieldParts`; `errText` теперь один на всю `maps/`
- [x] `homebrew/HomebrewPage.tsx` (837 → 192): `homebrew/workshop/` — model, WorkshopHeader, Grid, useTakeAndTrack, MyLibrary, CommunityView, Aside
- [x] `tools/EncounterPage.tsx` (834 → 191): `tools/encounter/` — model, Party, MonsterRow, Meter, forecastData, Forecast
- С 2026-12-17 (решение пользователя) оставшиеся файлы фазы 2 берёт **Агент-2**; Агент-1 и его помощники новых файлов фазы 2 не берут, после фазы 2 переходят к фазе 3.
- 2026-12-17 07:30 (решение пользователя): Агент-2 остановился (его компьютер уснул), оставшиеся файлы фазы 2 забирает **Агент-1** с помощниками (Агент-3, -4, -5 — подагенты в своих worktree). `SceneEditor.tsx` (522), `MapPainterPage.tsx` (520), `MapField.tsx` (508) уже разрезаны и приняты выше — не трогаем.
- [x] `maps/MapCanvas.tsx` (566 → 184, ссылки состояния, сцена и биом, цикл кадров): `maps/canvas/` — `frame.ts` (кадр: «надо ли рисовать», вписывание, перелёт, все слои), `handle.ts` (`MapCanvasHandle`, искры vfx без представления), `input.ts` (колесо, пан, щипок, клик по двери и жетону), `state.ts` (вид общего состояния); экспорты прежние
- [ ] `rooms/kb/live/LiveEditor.tsx` (571), по разделам — **в работе: Агент-3, 2026-12-17**
- [x] `rooms/audio/music.ts` (532 → 470): типы голоса и дорожки, огибающая клипа (функция `clipEnvelope`, момент AudioContext — замыканием) и `ramp` — в `musicVoice.ts`
- [ ] `rooms/table/BattleScene.tsx` (519), по разделам — **в работе: Агент-3, 2026-12-17**
- [ ] `rooms/table/dm/LeafScreen.tsx` (515), по разделам — **в работе: Агент-3, 2026-12-17**
- [ ] `rooms/table/SpellCast.tsx` (507), по разделам — **в работе: Агент-3, 2026-12-17**
- [x] `characters/useCharacterEngine.ts` (542 → 478): типы и константы (`SaveState`, `Flow`, `Outcome`, `TEXT_FIELDS`, `SAVE_DELAY`, `VITALS_TITLE`, `errorText`) — в `characters/engineModel.ts`; хук не тронут, типы реэкспортируются
- [x] `characters/HeroStage.tsx` (513 → 440): портрет на печати (`HeroArt`) и щит КД (`ArmorShield`) — в `characters/HeroStageArt.tsx`; `ArmorShield` реэкспортируется, `StageEngine`, `WhyArea`, `HeroStage` на месте
- [x] `characters/sheetView.ts` (511 → 442): «откуда число» (`contributionsOf`, `whyText`, `WhyRow`, подписи источников и операций) — в `characters/sheetWhy.ts`; точка входа прежняя (реэкспорт)
- [x] `pages/details/RaceDetail.tsx` (544 → 211): в `pages/details/raceDetail/` вынесены `SubraceDetailPage.tsx` (страница подрасы с `structureTraitText`), `RaceParts.tsx` (портрет, карточка подрасы, плитка факта), `RaceText2024.tsx` (описание вида 2024 с помощниками рассказа); точка входа прежняя (реэкспорт `SubraceDetailPage`)
- [x] `pages/details/SpellArea.tsx` (512 → 313): камера и примитивы (`Canvas`, `box`, `floor`, `figure`, константы ракурса, тип `View`) — в `pages/details/spellAreaCanvas.tsx`; в `SpellArea.tsx` — сцены и виджет, `View` реэкспортируется
- [x] `users/PublicProfilePage.tsx` (558 → 314): поля «Оформить профиль» (`Studio`, `ImagePick`) и булавка `PinToggle` — `ProfileStudio.tsx`; цвета, роли, табы видов, подпись даты, типы черновика и вкладок — `profileLook.ts`. `ACCENTS` больше не экспортируется со страницы (никто не импортировал)
- [x] `ui/directory/DirectoryList.tsx` (535 → 484): шапка (Создать, Папка, свои кнопки, поиск, свернуть всё, порядок) — `DirHead.tsx`, поле имени в строке — `RenameInput.tsx`
- [x] `atlas/AtlasMap.tsx` (535 → 373): легенда слоёв — `MapLegend.tsx`, карточка места — `PlaceCard.tsx`, значки Leaflet (булавка, подпись земли, имя места, `SNAP_PX`, `LayerInfo`) — `mapIcons.ts`
- [x] `reviews/Reviews.tsx` (518 → 203): комментарий с действиями и веткой — `CommentItem.tsx`, аватар, поле ввода и текст — `CommentParts.tsx`, звёзды и `RatingMark` — `Stars.tsx` (реэкспорт из `Reviews.tsx`), `MAX`, `PAGE`, `errText` — `reviewText.ts`
- [x] `library/LibraryHub.tsx` (503 → 450): соты авторов (`AuthorHive`, `HiveAuthor`, `initials`) — `AuthorHive.tsx`
- [ ] остальные ~40 файлов фронта по 500–805 строк. Список: `find src -name '*.ts*' | xargs wc -l | sort -rn`. Перед тем как взять файл, добавь его сюда отдельной строкой.
- [x] `rooms/applyEvent.ts` (526 → 285, применение событий): состояние и чат — `rooms/roomData.ts`, журнал — `rooms/roomJournal.ts` (не `roomLog`: рядом `RoomLog.tsx`, на macOS имена совпали бы без учёта регистра); прежние имена — из `applyEvent`
- [x] `characters/lssImport.ts` (598 → 228, создание героя `importHero`): вынесено в `characters/lss/` — `parse` (разбор файла, `pmText`, `splitGear`), `match` (поиск по каталогу, `matchHero`), `skillPrompts` (ответы на вопросы о навыках); прежние имена — из `lssImport`
- [x] `tools/combatSim.ts` (608 → 222, бой `simulate` и `verdict`): вынесено в `tools/combat/` — `dice` (типы, кости, средний урон), `monsters` (таблица ПО, атаки из статблока), `typical` (средний герой уровня, заговор), `heroes` (лучшая атака, снимок листа, способности классов); прежние имена — из `combatSim`
- [x] `characters/GameHud.tsx` (573 → 237): `characters/hud/` — `hudTypes.ts` (типы, константы, `signed`), `HudLeft.tsx` (хиты, КД, кости, эмблемы, характеристики), `HudCenter.tsx` (фигура, состояния, дуга, ячейки), `HudPops.tsx` (всплывашки, боковое меню); типы по-прежнему экспортирует `GameHud`
- [x] `dice/design/presets.ts` (700 → 30, список `PRESETS`): `dice/design/sets/` — classes, special, parts
- [x] `scene/relief.ts` (680 → 325): GLSL и запись высоты (OFFSET, SCALE) — `scene/reliefShaders.ts`
- [x] `scene/water.ts` (658 → 452): GLSL — `scene/waterShaders.ts`
- [x] `maps/vfx.ts` (654 → 429, VfxEngine): пресеты — `maps/vfxPresets.ts`, рисование — `maps/vfxDraw.ts`
- [x] `rooms/audio/music.ts` (608 → 532, MusicEngine): загрузка, запас наготове и распакованные буферы — класс `MusicFiles` (`musicFiles.ts`)
- [x] `homebrew/world/map/vectors.ts` (600 → 423): ущелье — `canyon.ts`, Pt и INK — `vectorBase.ts`
- [x] `api/userContent.ts` (588 → 119): `api/favorites.ts`, `api/homebrewTypes.ts`, `api/posts.ts`; прежние имена — через `export *`
- [x] `tools/EncounterGuidePage.tsx` (672 → 70, оглавление): разделы — `tools/encounterGuide/` (Basics, HeroTurn, Outcome, Section, style)
- [x] `dice/forcedFaces.ts` (556 → 381, запись и показ): геометрия грани — `dice/forcedFacesMath.ts`
- [x] `atlas/AtlasNetwork.tsx` (659 → 427): физика в `atlas/netPhysics.ts`, отрисовка в `atlas/netDraw.ts`
- [x] `tools/quests/QuestBoardPage.tsx` (653 → 235): досье в `tools/quests/Dossier.tsx`, листок в `tools/quests/Notice.tsx`
- [x] `dice/DiceRoller.tsx` (648 → 479): кнопка и строка кубика в `dice/DockParts.tsx`, формулы журнала в `dice/rollMath.ts`
- [x] `rooms/table/battle/ActionTray.tsx` (627 → 498): форма «ещё» и картинка приёма в `battle/TrayMore.tsx`, список приёмов в `battle/trayPresets.ts`
- [x] `initiative/InitiativePage.tsx` (627 → 158): строка участника в `initiative/InitiativeRow.tsx`, добавление в `initiative/AddPanel.tsx`
- [x] `create/steps/AbilitiesStep.tsx` (608 → 397): ячейки броска в `create/steps/RollSlots.tsx`, покупка очков и навыки в `create/steps/AbilityPanels.tsx`
- [x] `classArticleHtml.ts` (683 → 304, `transformClassHtml`): вынесено в `articleHtml/` — `text` (isHtmlDescription, регистр заголовков), `collapse` (→ `<details>`), `features` (умения класса и подкласса, встраивание подкласса), `subclassSection` (HTML секции подкласса), `terms` (`tooltipTerm`, `withTermTips`); прежние имена — из `classArticleHtml`
- [x] `pages/details/ClassDetail.tsx` (640 → 205): в `pages/details/classDetail/` вынесены `classHooks.ts` (списки подклассов с кэшем для морфа и подклассами 2014, возврат с подкласса, статья класса), `classMulticlass.ts` (классы доски, фигуры сцены), `ClassHeroStage.tsx` (шапка без мультикласса), `ClassBody.tsx` (`ClassText`, `ClassSubclasses`), `ClassProgressionTable.tsx`; точка входа прежняя
- [x] `reader/ReaderPage.tsx` (703 → 260, состояние, поиск, тело): вынесено `pdfKit.ts` (загрузка PDF.js, стили, постоянные), хуки `useBookLoader` (открытие книги, кеш, позиция, режим) и `useReaderControls` (зум, листание, клавиши, колесо, полный экран), полосы `ReaderBar.tsx` и `ReaderFoot.tsx`
- [x] `print/CharacterPrintPage.tsx` (796 → 298): `printBits.tsx` (поле, кружок, число в рамке, блок, кружки), `printBlocks.tsx` (блоки первой страницы), `printPages.tsx` (заклинания, предыстория, панель блока)
- [x] `tours/content.ts` (805 → 23): туры — `tours/texts/` (start, library, table), помощники шагов — `tours/steps.ts`

Сервер:
- [x] `app/quests/puzzles.py` (1086 → пакет `quests/puzzles/`: `base` 125, `ciphers` 299, `logic` 244, `arithmetic` 240, `documents` 150, `__init__` 70 — реестр `make`/`kinds_json`, прежние имена для импортов)
- [x] `app/routers/room_maps.py` (913 → 348): игровые маршруты остались (и `MoveRequest` — имя схемы в OpenAPI зависит от модуля), сами карты — `routers/room_map_edit.py` (323, `main` подключает его прямо перед `room_maps`), помощники — `maps/moves.py`, `maps/tokens.py`, `maps/activation.py`. Вложенный `include_router` не годится: в FastAPI 0.162 `router.routes` хранит ленивый `_IncludedRouter` (тесты, которые обходят `mod.router.routes`, его не видят), а маршрут с пустым путём нельзя вложить в роутер без префикса. Поэтому части — отдельные роутеры с тем же префиксом, подключённые в `main` подряд, со сверкой на 0.162 и на версиях из `requirements.txt`
- [x] `app/rooms/combat.py` (827 → 284, очерёдность ходов): `rooms/combat_actions.py` (490, действие на целях, откат, отмена), `rooms/combat_effects.py` (99, эффекты и концентрация)
- [x] `app/music/engine.py` (716 → 437, таймлайн и действия мастера): `music/pack.py`, `music/playlist.py`, `music/layers.py`, `music/check.py`; прежние имена доступны из `engine`
- [x] `app/scenes/runner.py` (715 → 341, диспетчер блоков и триггеры): `scenes/context.py` (SceneRun, зоны, цели, выражения), `scenes/effects.py` (броски, урон, эффекты, толчок, призыв, музыка)
- [x] `app/routers/characters_engine.py` (708 → 312, доступ и лист): `characters_engine_play.py` (заклинание, хиты, состояния, ресурсы), `characters_engine_store.py` (уровень, хранимые значения, журнал); `main` подключает три роутера подряд
- [x] `app/namegen/sets.py` (661 → 249, сборка и переброс): `namegen/set_kit.py` (Ctx, Field, SetDef), `namegen/set_kinds.py` (семь наборов)
- [x] `app/quests/engine.py` (645 → 383, сборка квеста и доска): `quests/params.py`, `quests/cast.py` (люди и места), `quests/validate.py`
- [x] `app/engine/blocks.py` (658 → 129, реестр и исполнение): `engine/blocks_flow.py` (переменные, логика, ввод), `engine/blocks_char.py` (персонаж, ресурсы, эффекты, кубики, вывод); регистрируются при импорте в конце `blocks.py`, порядок каталога прежний
- [x] `app/engine/derive.py` (628 → 483): класс `Deriver` целиком, описания узлов и окружение — `engine/derive_nodes.py` (162). Сам `Deriver` (450 строк, `_compute` — 120) не дробил: это уже переделка, а не перенос
- [x] `app/terms/glossary.py` (620): не режу — это данные (один список `TERMS`), как `tours/content.ts`
- [x] `app/routers/room_combat.py` (592 → 412, бой): существа — `routers/room_creatures.py` (204), `main` подключает его прямо перед `room_combat`
- [x] `app/maps/geometry.py` (587 → 211, области и дистанция): `maps/shapes.py`, `maps/grid.py`, `maps/sight.py`; прежние имена — из `geometry`
- [x] `app/ebooks.py` (577 → пакет `app/ebooks/`: `__init__` (разбор файла, ZIP/EPUB), `epub`, `fb2`, `docx`, `pdf`)
- [x] `app/models/documents.py` (539): не режу — плоский реестр тонких классов документов (по 5–10 строк); вверху реэкспорт имён для разрешения ссылок pydantic, его пришлось бы повторять в каждом куске
- [x] `app/engine/corenodes.py` (535 → 269, узлы ядра): вклады источников — `engine/source_nodes.py` (279)
- [x] `app/routers/rooms.py` (525 → 371, комната и участники): персонажи, броски и контент — `routers/rooms_table.py` (180), `main` подключает его сразу после `rooms`
- [x] сервер 501–660 строк: разобраны строками выше; `routers/library.py` (508) и `routers/homebrew.py` (499) уже в пределах цели — не режу

- [x] админка (`vantageserver/frontend`): `registry.ts` (1027 → 46) → `entities/` (types, fields, sources, world; порядок разделов прежний); `pages/SoundsPage.tsx` (956 → 43) → `pages/sounds/` (model, hooks, controls, Review, Library); `pages/NovelsPage.tsx` (663 → 193) → `pages/novels/` (model, BookEditor, bookFile, SagaEditor); `pages/CharacterSheetPage.tsx` (619 → 202) → `pages/characterSheet/` (labels, cards, panels)

- [x] типы по предметной области, исходные файлы реэкспортируют части (импорты потребителей прежние): `types/rooms.ts` (890 → 234) → `roomRolls.ts` (персонажи, броски), `roomCombat.ts` (предметы, существа, бой), `roomScreen.ts` (ширма, чат, часы); `types/character.ts` (787 → 487) → `characterSheet.ts` (вычисленный лист), `characterDefaults.ts` (справочники, пустой лист); `api/types.ts` (530 → 397) → `equipmentTypes.ts`

 Данные (`tours/content.ts`, `dice/design/presets.ts`) не трогать, пока не мешают.

### Фаза 3. Документация
Начинать после фазы 2: файлы, которые ещё режутся, не описывать. Одна строка — одна задача и один коммит. Код не менять (только комментарии и `.md`); проверка — tsc, oxlint 186, prettier-разница не растёт.

Архитектура:
- [ ] **3.1** Фронт, `ARCHITECTURE.md` в корне: карта папок `src/` (одна строка на папку), маршруты (`App.tsx`), общие модули (раздел 4 этого плана), как собрано состояние (контексты, кэш api).
- [ ] **3.2** Фронт, потоки данных в `ARCHITECTURE.md`: каталог (запрос → кэш → страница), лист героя (сервер-движок → `SheetView` → живой лист), комната по WebSocket (`rooms/applyEvent`), сцена (`scene/` ← `scene-editor/`), кубики (дизайн → атлас → 3D).
- [x] **3.3** Сервер, `ARCHITECTURE.md`: роутеры и их подключение в `main`, модели и `crud`, движок листа (`engine/`), комнаты и бой (`rooms/`), карты и сцены, музыка, квесты, медиа и хранилище, миграции. Готово: `vantageserver/ARCHITECTURE.md`, ссылка из README.
- [x] **3.4** Админка (`vantageserver/frontend`): короткий `README.md` — разделы, `registry`, как запустить. Готово: `vantageserver/frontend/README.md`.

README в крупных папках (за что отвечает, входные точки, связи с другими папками, где менять типичные вещи):
- [ ] **3.5** `src/rooms/`
- [x] **3.6** `src/characters/` (живой лист, HUD, книга заклинаний, `live/`, `hud/`, `spellbook/`) Готово: `src/characters/README.md`.
- [x] **3.7** `src/dice/` (дизайн, верстак, 3D, витрина) Готово: `src/dice/README.md`.
- [x] **3.8** `src/maps/` и `src/scene/` (одна задача: связаны) Готово: `src/maps/README.md`, `src/scene/README.md`.
- [x] **3.9** `src/scene-editor/` (с `furnish/`) Готово: `src/scene-editor/README.md`.
- [x] **3.10** `src/homebrew/` (Мастерская, мир, карта мира) Готово: `src/homebrew/README.md`.
- [x] **3.11** `src/create/` и `src/multiclass/` Готово: `src/create/README.md`, `src/multiclass/README.md`.
- [x] **3.12** `src/tools/` (генераторы, квесты, столкновения) Готово: `src/tools/README.md`.
- [x] **3.13** `src/pages/`, `src/api/`, `src/types/` (что где лежит, где писать новый запрос) Готово: `src/pages/README.md`, `src/api/README.md` (с разделом про `src/types`).
- [x] **3.14** Сервер: `app/engine/`, `app/rooms/`, `app/maps/` + `app/scenes/`, `app/music/` + `app/quests/` (по README в каждой) Готово: README в `app/engine`, `app/rooms`, `app/maps`, `app/scenes`, `app/music`, `app/quests`, ссылки из `ARCHITECTURE.md`.

Шапки файлов (стиль: `/** … */` вверху, что делает и почему так; см. `characters/HeroStage.tsx`). Сейчас без шапки примерно 190 файлов фронта и 32 файла сервера:
- [ ] **3.15** `src/pages/` (43 файла без шапки) — **в работе: Агент-1, 2026-12-17**
- [x] **3.16** `src/characters/` (29) Готово: 29 файлов + `api/characters.ts`.
- [ ] **3.17** `src/rooms/` (27)
- [x] **3.18** `src/creature/`, `src/api/`, `src/hooks/`, `src/types/`, `src/shell/`, `src/reader/`, `src/books/`, `src/auth/` (~35) Готово: 29 файлов; 4 хука в `hooks/` без отдельной шапки — у каждого документирована сама функция, шапка повторила бы её.
- [x] **3.19** остальные папки фронта (`scene-editor`, `dice`, `create`, `maps`, `ui`, `input`, `favorites`, `recent`, `tours`, `homebrew`, файлы в корне `src/`) (~30) Готово: 42 файла (шапки — только комментарии).
- [x] **3.20** сервер: модули `app/` без docstring (32) Готово: 23 модуля (остальные 9 — пустые `__init__.py`, им шапка не нужна).

Старые документы:
- [ ] **3.21** `docs/*.md` фронта и сервера: сверить с кодом, устаревшее пометить или удалить, ссылки на переехавшие файлы поправить; оглавление в `ARCHITECTURE.md`.

### Фаза 4. Оптимизация (только по замерам: сначала цифра, потом правка, потом снова цифра)
Каждый пункт: замер «до» в журнал → правка → замер «после». Поведение не меняется; для холстов — попиксельная сверка.

4.1 Бандл:
- [x] **4.1a** Замер (2026-12-17, `aea4794`, `vite build --sourcemap`, состав чанков — по `sources` в картах). Первый заход: `index.html` тянет **96 файлов, 5,43 МБ / 1,53 МБ gzip**. Входной `index-*.js` — 2,33 МБ / 696 КБ gzip, в нём исходники почти всех разделов: `rooms` 580 КБ, `characters` 488, `scene-editor` 444, `maps` 389, `create` 362, `pages` 312, `tools` 296, `homebrew` 181, плюс `prosemirror-tables`. В предзагрузку попадают Pixi (`CanvasPool`, `RenderTargetSystem`, `SceneRenderer`…), Leaflet, TipTap (`postEditor` 600 КБ / 190 КБ gzip), `Book3D`. Всего JS 11,2 МБ / 3,18 МБ gzip в 136 чанках; CSS одним файлом 1,32 МБ. Уже отдельно: dice-box (`world.offscreen` 2,8 МБ, `Dice` 663 КБ), Babylon (`scene3d` 924 КБ), pdf.js (`pdf` 457 + `pdf_viewer` 216), читалки. В `App.tsx` лениво только 10 маршрутов, остальные 40+ импортируются сразу
- [x] **4.1b** Ленивые маршруты (`abb7236`): 21 страница в `App.tsx` — через `lazyRoute` (`src/lazyRoute.ts`): свой чанк + фоновая подгрузка всех таких страниц через 1,5 с после первого кадра (переходы внутри сайта без ожидания, туры не ломаются, после деплоя старые чанки уже в кэше). Каталог, детали, главная, книги, термины, языки, вход — в основном чанке: у каталога ⇄ детали view-transition с `flushSync`. Один `Suspense` вокруг `Routes` с заставкой «Листаем кодекс…». Стили Leaflet — в `main.tsx` до `index.css` (порядок каскада прежний). **Первый заход 1,53 → 0,65 МБ gzip (96 → 141 файл, мелкие общие чанки), входной чанк 696 → 172 КБ gzip.** Осталось в предзагрузке: `react-dom` (525 КБ исходников), `pages` (каталог), туры, мультикласс, языки
- [x] **4.1c** Babylon (3D кубики и сцены): уже отдельным чанком (`scene3d`, 924 КБ), главная его не грузит ни до, ни после 4.1b — проверено списком запросов главной в боевой сборке
- [x] **4.1d** Pixi (карты, редактор сцен): после 4.1b не в предзагрузке; приходит фоновой подгрузкой вместе с `RoomPage` после `load`
- [x] **4.1e** pdf.js — и раньше отдельно (`pdf`, `pdf_viewer`), главная не грузит; TipTap (`postEditor`) после 4.1b — только фоновой подгрузкой. Главная, боевая сборка, байты без сжатия: до `load` было 94 файла / 4,05 МБ, стало 131 / 1,09 МБ; с фоновой подгрузкой через 6 с — 231 / 4,14 МБ (как раньше). Возможное улучшение: не подгружать в фоне при `navigator.connection.saveData` или 2g — новое поведение, решать отдельно
- [x] **4.1f** Шрифты, картинки, JSON в JS — замер боевой сборки: во входном чанке крупных данных нет (data: — только мелкие SVG-иконки; самые длинные строки — код). Крупный base64 только в библиотеке dice-box: `world.offscreen` 1,4 МБ (воркер вшит строкой) и `dice-box.es` 177 КБ — оба в ленивых чанках кубиков, и `world.offscreen` не грузится вовсе (`offscreen: false`). Шрифты и JSON отдельными файлами в бандл не попадают. Правок не нужно

4.2 Медленный прод (только GET-замеры к проду; правки — на ветке, не в main):
- [x] **4.2a** Замер (2026-12-17, curl с машины в Европе, край Railway ams). Адреса — все GET 16 страниц (главная, разделы каталога, лента, библиотека, генераторы, квесты, термины, языки), собраны браузером. **Прод сейчас быстрый:** ответ 0,04–0,5 с, медленнее всех `/api/backgrounds?…view=card` (0,48 с до первого байта); троттлинга ~90 КБ/с больше не видно. Сжатие gzip уже включено. Самые тяжёлые ответы (без сжатия / gzip):
  - `/api/spells?limit=500&view=card` — 1,77 МБ / 243 КБ. В карточке `edition_sources` (~1,2 КБ на заклинание: описание каждой редакции целиком) — клиент это поле нигде не читает (`grep edition_sources src` пусто);
  - `/api/equipment?skip=0&limit=500` **без** `view=card` — 930 КБ / 148 КБ, приходит на странице предысторий (кто просит — выяснить);
  - `/api/feats?…view=card` 496 КБ / 70 КБ; `/api/backgrounds?…view=card` 390 / 45; `/api/namegen/catalog` 345 / 66 (с `Cache-Control`); `/api/books?limit=500` на главной 190 / 77; `/api/library/faerun` 159 / 28; `/api/terms` 117 / 28.
  - `card_view` на сервере вырезает поля уже после чтения из Mongo (`crud/factory.py`), то есть база читает документы целиком.
- [x] **4.2b** Сжатие ответов: gzip уже есть (по замеру 4.2a: `content-encoding: gzip` у всех JSON-ответов)
- [ ] **4.2c** Облегчённые ответы списков (`?view=card` или проекции): сервер + `api/*` клиента, по одному разделу за коммит. По 4.2a первые кандидаты: `edition_sources` в `card_omit` заклинаний (и проверить у других разделов); полный список снаряжения на странице предысторий; проекция Mongo вместо вырезания после чтения.
  - [x] **4.2c-1** Заклинания (сервер `4db33d9`): `card_omit` += `description_html`, `edition_sources` — клиент их в списке не читает (фильтрам нужен только `description`, его оставил). 500 заклинаний 2024: 1,77 → 1,1 МБ, gzip 242 → 193 КБ. Проверка: `catcheck.mjs` с `CATCHECK_STRIP` (вырезание этих полей во втором прогоне) — различия только известный шум `--ar` у картинок, как и без вырезания; чувствительность — без `description` 14 различий. **Нужен деплой сервера.**
  - [ ] **4.2c-2** Индекс снаряжения `getEquipmentIndex` (`api/catalog.ts`): полный список обеих редакций (930 КБ / 148 КБ gzip) ради иконок начального снаряжения в карточках предысторий, инвентаря и мастера; полные записи кладутся в кэш деталей. Облегчить = лёгкий индекс + полная запись по требованию — это переделка с компромиссом (деталь откроется не мгновенно), решать вместе с пользователем.
  - [ ] **4.2c-3** Предыстории: в `view=card` 61% — обогащённое `starting_equipment` (карточка рисует из него ряд иконок, `EquipmentIconRow`). Можно отдавать в карточке только то, что нужно иконкам.
  - [ ] **4.2c-4** Проекция Mongo для `view=card` вместо вырезания после чтения (`crud/factory.py`, `card_view`): база перестанет читать тяжёлые поля. Осторожно: `enrich_many` и модели ждут полный документ.
- [ ] **4.2d** Индексы Mongo под фильтры и сортировки списков (`explain` до/после); миграцией, запуск на проде — только пользователь.
- [x] **4.2e** Кэш ответов (сервер `2377aac`): `app/etag.py` — слабый ETag (sha1 тела) и `Cache-Control: no-cache` у GET `/api/*` в JSON со статусом 200; `If-None-Match` совпал — 304 без тела. Данные всегда свежие (браузер переспрашивает каждый раз), экономится передача: повторный заход в каталог — сотни КБ → несколько сотен байт. Свои ETag/Cache-Control (медиа, PDF, генераторы имён), не-JSON, не-200 не трогаются. Стоит снаружи `ImageQualityMiddleware` (хеш — по переписанному телу). Клиентский кэш `api` не менялся. **Нужен деплой сервера**; после — проверить на проде, что край Railway пропускает ETag (заголовок в ответе и 304 на повтор)

4.3 Холсты и сцена:
- [x] **4.3a** Замер (2026-12-17, `scripts/pixcheck/scenebench.mjs` на синтетической карте 32×22 клетки из `sceneFixture.mjs`: 55 объектов, 4 пути, вода, рельеф, дом; Chrome с Metal, медиана из 7):
  - полная пересборка `sync(force)` — **88 мс** с биомом, 50 мс без; пересборка только мирового света — **60 мс** / 48 мс;
  - кадр 1100×760: 6–13 мс (неподвижный и с анимацией ветра и воды, dpr 1 и 2) — запас до 60 к/с есть;
  - профиль (мс на одну пересборку): **`bakeShadows` 62 из 97** с биомом и **80 из 81** без — почти всё в `renderer.extract.canvas` (чтение текстуры теней с видеокарты в 2D-холст, синхронная остановка GPU); `buildGround` 33; вода, рельеф, пути, мосты, стены, полы, объекты — меньше 1 мс каждый (поля воды и рельефа берутся из кэша).
  - Вывод для 4.3b: дорогая часть — не пересборка слоёв, а запекание теней с выгрузкой в холст; оно идёт и при смене одного лишь света. Сколько раз `sync` срабатывает во время правки в редакторе — не мерил (нужен стенд редактора `se-harness`)
- [ ] **4.3b** `SceneRenderer.sync`: пересобирать только изменившиеся слои.
  - [x] **4.3b-1** Объекты поменялись (`111dd6c`): перетаскивание, поворот и размер в редакторе обновляют `map.objects` на каждом движении (`live`), раньше это была полная пересборка. Теперь — та же частичная, что при смене света: вода (рябь от объектов), рельеф, мосты, объекты с тенями; земля, картинки, пути, полы, стены — нет (от объектов не зависят). С биомом шаг перетаскивания **101–109 → 84–85 мс** (`scenebench`, медиана из 25, дважды); без биома без разницы (земля и так дешёвая)
  - [ ] **4.3b-2** Остаток шага (~80 мс) — запекание теней: `renderer.extract.canvas` 35–41 мс (синхронное чтение текстуры 1536×1056 с видеокарты + `putImageData`), отрисовка в текстуру 0,7 мс; плюс кольца ряби на воде. Варианты: асинхронное чтение (WebGL2 PBO + fence) — тени догоняют на 1–2 кадра при перетаскивании; реже запекать во время перетаскивания — тоже меняется поведение. **Решение за пользователем**
- [x] **4.3c** Вода — замер (`scenebench`): новый мазок воды — 165 мс с биомом (≈ 75 мс — пересчёт поля и колец сверх полной пересборки), один раз на отпускании кисти; при перетаскивании объектов поле берётся из кэша, пересчитываются только кольца ряби. Отдельной правки не требует, пока нет жалоб; перенос поля в воркер — новая архитектура
- [x] **4.3d** Рельеф — замер: новый мазок рельефа — 145 мс (≈ 55 мс — поле высот и текстура утёсов), один раз на отпускании кисти. То же решение, что у воды
- [ ] **4.3e** Карта мира (`MapPainterPage`, маски) и `MapCanvas`.
- [x] **4.3f** 3D кубики — замер (dev-сервер, главная, `rollDice` из `dice/diceControl`, 3 прогона): первый бросок 3,1–3,4 с, второй 2,4–2,6 с — то есть подъём бокса (dice-box, `ammo.wasm` 309 КБ, темы `vantage`/`solid`/`crystal` по ~150 КБ, базовый набор Vantage) стоит **0,6–0,9 с** сверху, остальное — сама анимация падения. Бокс поднимается при первом открытии меню кубиков (`ensureBox`), так что к броску из меню он обычно готов; ждут только броски из кода без открытого меню (лист героя, мастер). Возможная правка — поднимать бокс в фоне после загрузки, как чанки маршрутов (4.1b), — но это 0,5 МБ и WebGL-контекст у всех, решать отдельно

4.4 Рендеры React:
- [ ] **4.4a** Живой лист и стол комнаты: React Profiler — лишние перерисовки при событии комнаты и при правке хитов; цифры в журнал.
- [x] **4.4b** Длинные списки — замер (боевая сборка, Chrome 1400×900, ответы API из кэша, 3 прогона): виртуализация **не нужна**. `/feats` — все 213 карточек сразу, 5055 узлов, страница 27 тыс. px: одна длинная задача ~90 мс при загрузке, при прокрутке (8 × 900 px) длинных задач 0. `/backgrounds` — 70 карточек, 3922 узла, 62–130 мс при загрузке, прокрутка 0. Заклинания, бестиарий, предметы, расы — листами по 24–25, до ~55 мс; лента — 559 узлов

### Фаза 5. CSS (осторожно)
- [ ] **5.0 Централизация стилей — не спешить.** Цель: радикальная смена вида (палитра, шрифты, скругления, тени, кнопки, окна) — это правка `styles/tokens.css` и десятка файлов примитивов, а не 143 файлов и не два сессионных лимита. Пользователь собирается делать такие смены, поэтому работа ценная, но делать её только после фазы 2, по одному семейству за раз, со сверкой.
  - Сейчас (2026-12-17): 143 CSS-файла, 45 тыс. строк. Токены есть (`styles/tokens.css`: палитра, семантика `--surface-*`, шкалы `--space-*`, `--radius-*`, `--z-*`, `--dur-*`), но код ими почти не пользуется. Вне `tokens.css`: 1372 hex-цвета и 1519 `rgba(…)` литералами (против 2529 `rgb(var(--…-rgb) / …)`), `border-radius` числом 824 раза (через токен 107), `z-index` числом 418 (через токен 13), около 1000 длительностей анимаций числом. 653 разных hex, 60 разных радиусов, 43 разных `@media` (640, 720, 900, 560… вперемешку).
  - Шаги: (1) инвентаризация — какие литералы совпадают с токенами один в один, какие близки, какие уникальны; (2) недостающие токены: семантика (поверхности, текст, акцент, опасность, успех, рамки), тени, брейкпоинты (фиксированный набор), длительности; (3) замена литералов, совпадающих с токеном, — механически, вид не меняется; близкие — только с решением пользователя; (4) примитивы: одна кнопка, окно и слой, меню, плашка, вкладки, поле ввода с модификаторами вместо копий под каждым префиксом (`cs-btn`, `cw-mini-btn`, `hud-menu-item`, `cw-burger-item`…); (5) в CSS страниц — только раскладка и своё.
  - Проверка: скриншоты набора страниц и состояний до и после, разница 0 (pixcheck); замена литерала на равный токен — ровно тот же пиксель.
  - Счётчик литералов (hex, `rgba(` числами, радиусы, `z-index`) — в журнал после каждого шага; расти не должен, как oxlint.
- [ ] Мёртвые правила и дубли. 44 тысячи строк. Крупнейшие файлы: `components/community.css` (3081), `dice-workbench.css` (1674), `class-pages/09-multiclass.css` (1222).
- Только мёртвые правила (искать по классам, которых нет в TSX) и дубли. Формат «правило в одну строку» сохранять, prettier не запускать.
- Занятые префиксы: `hb-slot`, `mp-`, `ws-` (Мастерская), `wm-` (редактор карты мира). Перед новым префиксом сделай grep по `src/styles`.

## 6. Как работаем вдвоём

Над планом одновременно работают **Агент-1** и **Агент-2**. Этот файл в ветке `refactor` — единственный источник правды о том, что занято и что сделано. Агенты сами выбирают свободные задачи и могут добавлять новые.

**Ветки**
- Общая ветка — `refactor` в обоих репозиториях: во фронте и на сервере. Работа и отметки в плане пушатся только туда.
- `main` = прод (Vercel и Railway собирают его сразу). В `main` вливает только пользователь: `git checkout main && git merge --ff-only origin/refactor && git push`. Агент делает это только по прямой просьбе.
- Пуши в `refactor` прод не трогают. Vercel может собрать по ним превью, это нормально.

**Рабочие папки**
- Агент-1: `vantagefront/VantageFrontend` и `vantageserver`.
- Агент-2: собственные worktree, например `git worktree add ../wt-agent2 -b agent2 origin/refactor` (во фронте и на сервере). В чужой папке не работать.
- Порты: Агент-1 — vite 5191/5192, Агент-2 — vite 5193/5194, uvicorn 8012. Порты пользователя (vite 5180/5181, uvicorn 8010) не трогать.
- `node_modules` в worktree — симлинк на основную папку, а с ним и общий кеш Vite (`node_modules/.vite`): чужой запуск vite с другим конфигом пересобирает его и перезагружает страницы на всех dev-серверах. В своём worktree запускай vite с отдельным `cacheDir` (Агент-3).

**Цикл одной задачи**
1. **Синхронизация:** `git fetch origin && git rebase origin/refactor`.
2. **Выбор:** свободная задача — это `- [ ]` без пометки «в работе». Учитывай таблицу пересечений ниже. Если нужной задачи в плане нет, добавь её строкой в подходящую фазу.
3. **Захват.** Допиши к строке пометку `— **в работе: Агент-N, ГГГГ-ММ-ДД**`. Сделай коммит, в котором меняется только этот файл, с сообщением `План: Агент-N берёт <задача>`, и выполни `git push origin HEAD:refactor`.
   - Пуш отклонён (кто-то успел раньше)? Выполни `git pull --rebase origin refactor`. Если твою задачу уже заняли, откати свою пометку и выбери другую.
   - Не держи больше одной-двух задач одновременно.
4. **Работа.** Коммиты по правилам раздела 3: проверки, сверка, по коммиту на шаг. Пушить промежуточные коммиты в `refactor` можно и нужно: так второй агент видит изменения раньше.
5. **Сдача.** Отдельным коммитом `План: <задача> готово`: поставь `[x]`, убери пометку «в работе», допиши строку в «Журнал» (дата, коммиты, что сделано, как проверено). Rebase делай **до** того, как вписываешь хеши: rebase меняет хеши. Затем push.
   - После `git rebase` проверь `git status`: если там «rebase in progress», значит конфликт. Не коммить и не пушь, пока не разрешишь его. Команды с rebase не связывай через `&&` с commit и push: однажды так ушёл коммит с маркерами конфликта.
6. **Бросаешь задачу** (не получилось или сессия кончается): убери пометку и опиши в строке задачи, на чём остановился. Коммит и push.

**Конфликты**
- В плане: объединяй обе версии, чужие пометки и строки журнала не удаляй.
- В коде: если `rebase` упёрся в файл, который правит другой агент, разреши конфликт, сохранив обе правки. Если они противоречат друг другу, остановись и напиши пользователю.
- Пометка «в работе» старше двух дней без новых коммитов означает, что задачу можно забрать. Напиши об этом в строке задачи.

**Пересечения задач** (кто трогает те же файлы)
| Задача | Что трогает | С чем пересекается |
|---|---|---|
| 4.1 Бандл | `vite.config.ts`, ленивые импорты в `src/App.tsx`, динамические импорты Babylon, Pixi, pdf.js и TipTap | почти ни с чем |
| 4.2 Медленный прод | серверные роутеры списков, проекции и индексы Mongo, клиентские `api/*` | с 1d (аудит роутеров) и с пунктом 1b «слой API». Логичнее брать их одному агенту |
| 4.3 Перерисовки сцены | `scene/*` | с нарезкой `SceneRenderer.ts` (фаза 2). Начинать только после неё |
| Фаза 3, шапки файлов | все файлы | писать после нарезки этого файла, иначе работа будет двойной. `ARCHITECTURE.md` и README папок можно писать когда угодно |

## 7. Открытые вопросы к пользователю
- Вливание `refactor` → `main` (= деплой) решает пользователь.
- Миграции `m0005_music_pack_names` и `m0006_drop_room_snapshots` на проде ещё не запускались. `m0006` удаляет коллекцию `room_snapshots`.

## 8. Журнал

| Дата | Коммит | Что |
|---|---|---|
| 2026-12-16 | фронт `ae77b75`, сервер `6d8cb3c` | все ветки влиты, feature-ветки удалены |
| 2026-12-16 | `615b97f` | `lib/random`, `lib/math`: 6 копий mulberry32, 6 копий FNV-1a, 6 копий `clamp` → одно место, эталонные тесты |
| 2026-12-16 | `fa41510` | `lib/canvas`, `lib/image`, `lib/frame`: `canvas2d` в 26 местах, загрузка картинок, один ограничитель кадров, `tween`/`everyFrame` |
| 2026-12-16 | `502a0a5` | `lib/gl`: шум в пяти шейдерах — один генератор кода; общая сборка WebGL-программы |
| 2026-12-16 | `bc405d5` | `dice/workbench/scene3d.ts`: общая сцена превью и портрета кубика, `SHELF_LIGHTS`, `pngTexture` |
| 2026-12-16 | `6738e71` | `lib/memo` (`KeyedMemo`) вместо пяти ручных кэшей текстур сцены, `scene/textures.ts` |
| 2026-12-16 | `b5867c3` | этот план и `scripts/pixcheck/compare.mjs` |
| 2026-12-16 | сервер `e2124a9` | 1c: `app/rand.py`, копии `pick`/`weighted`/`rand_int` в namegen и quests; эталон 5713 выводов совпал, тесты `tests/test_rand.py` |
| 2026-12-16 | сервер `be41d4d` | 1c: `app/text.py` (`fold`/`fold_key`) вместо 13 копий «lower + ё→е»; эталон `tests/test_text.py` сверяет с прежними копиями на 20 краевых значениях; pytest 3086 прошло, падает только известный `test_local_storage_dedupes_by_hash` (Агент-2) |
| 2026-12-16 | сервер `59c9567` | 1d: `app/access.py` (`get_or_404`, `require_owner`) вместо 70 копий «по id или 404» и 5 «владелец или 403»; `maps.service.load_map` вместо двух одинаковых; тесты `tests/test_access.py`; pytest 3091 прошло, падает только известный (Агент-2) |
| 2026-12-16 | сервер `94aa9ad` | 1d: `SoundLayerFields` — общие поля `AmbientLayer`/`SoundMixLayer`; аудит дублей моделей и схем; OpenAPI до/после совпал байт в байт (Агент-2) |
| 2026-12-16 | `6a53806`, `235054f` | 1b: `useAsync` — 66 эффектов загрузки в 60 файлах; тесты `src/hooks/useAsync.test.ts`; tsc, vitest (1195), oxlint по изменённым файлам как до правки; в каждом файле удалённых `useEffect` = флагов = закрывающих `}, [deps])` = добавленных `useAsync` (Агент-2) |
| 2026-12-16 | — | процесс для двух агентов: общая ветка `refactor`, захват задач коммитом в план (раздел 6), промпт `docs/REFACTOR_AGENT_PROMPT.md` |
| 2026-12-16 | `765966e` | 1b `useDismiss` (Агент-1): 29 компонентов + 8 Escape → `useKeybinding`; tsc, vitest, oxlint без новых замечаний, меню каталога и генераторов в браузере совпали со старым кодом |
| 2026-12-16 | `7db4a06` | 1b `useDelayedEffect` (Агент-1): 29 файлов, −46 строк; tsc, vitest, oxlint без новых замечаний; запросы поиска терминов и каталога в браузере совпали со старым кодом |
| 2026-12-16 | `6b1f4dd` | 1b `lib/storage` (Агент-1): 30 файлов, −290 строк, 5 тестов; tsc, vitest, oxlint; 10 страниц в браузере без ошибок |
| 2026-12-16 | `990e866` | 1b clipboard/download (Агент-1): −104 строки; tsc, vitest, oxlint; copyText и скачивание письма проверены в браузере |
| 2026-12-16 | `f515ab1` + `4978b35` | 1b даты (Агент-1): 13 файлов, 3 теста; даты в ленте совпали со старым кодом. `f515ab1` по ошибке называется «План: 1b даты готово» и содержал маркеры конфликта в `PostsTeaser.tsx`, они убраны в `4978b35` |
| 2026-12-16 | `804d286` | 1b useMediaQuery и «меньше движения» (Агент-1); раскладка /dice на двух ширинах совпала со старым кодом |
| 2026-12-16 | `3c7940e` | Нарезка `SceneRenderer.ts` (Агент-1). Сверка `pixcheck/scene.mjs`: синтетический биом и сцена без биома, мастер/игрок, два ракурса, маска теней, смена мирового света, анимированный кадр — байт в байт; правку оттенка на 0.01 сверка ловит |
| 2026-12-16 | `0862181` | Нарезка `wrap.ts` (Агент-1). Сверка `pixcheck/wrapcheck.mjs`: 28 узоров на 7 гранях × 3 варианта старшей грани × 3 набора параметров и атласы 16 пресетов с обёртками — байт в байт |
| 2026-12-16 | `ec9cff4` | 1b слой API: `getJson` в `api/catalog.ts` вместо 7 прямых `fetch`; тест `catalogFetch.test.ts` проходит до и после; tsc, vitest (1198), oxlint чисто, отклонение от prettier как было (Агент-2) |
| 2026-12-16 | сервер `a0cdc21` | Нарезка `quests/puzzles.py` (Агент-2): эталон 136 061 выводов `make` (все виды × сложности × 25 сидов × тексты × варианты/письмена, алиби с именами) совпал байт в байт; pytest 3091 прошло, падает только известный |
| 2026-12-16 | сервер `d80812f` | Нарезка `routers/room_maps.py` (Агент-2): OpenAPI и порядок 616 маршрутов (путь, методы, имя, теги, operation_id) совпали и на локальном FastAPI 0.162, и на прод-версиях из `requirements.txt` (0.115.6); pytest 3091, падает только известный |
| 2026-12-16 | сервер `1bbfd4d` | Нарезка `rooms/combat.py` (Агент-2): OpenAPI и порядок маршрутов совпали на FastAPI 0.162 и 0.115.6; pytest 3091, падает только известный; монкипатчи `test_remove_combatant` целят в `combat` — очерёдность там и осталась |
| 2026-12-16 | сервер `3e38af6` | Нарезка `music/engine.py` (Агент-2): 240 состояний `view` (30 сидов, режимы, интенсивность, пауза) у старого и нового модуля совпали; pytest 3091, падает только известный |
| 2026-12-16 | сервер `a5d056e` | Нарезка `scenes/runner.py` (Агент-2): исходник каждого определения старого файла (с учётом переименований `_x` → `x`) совпал с новым — сверка по AST; OpenAPI тот же; pytest 3091, падает только известный |
| 2026-12-16 | сервер `5b25a9a` | Нарезка `routers/characters_engine.py` (Агент-2): исходники определений совпали (AST); OpenAPI и порядок маршрутов — на FastAPI 0.162 и 0.115.6; pytest 3091, падает только известный |
| 2026-12-16 | сервер `a60f490` | Нарезка `namegen/sets.py` (Агент-2): эталон 2474 выводов (наборы × сиды × темы × настройки, переброс каждого поля, каталог, validate) совпал байт в байт; pytest 3091 |
| 2026-12-16 | сервер `9dbd524` | Нарезка `quests/engine.py` (Агент-2): эталон 1931 вывода (тропы × сиды × уровни × темы × редакции, доски, validate) совпал байт в байт; pytest 3091 |
| 2026-12-16 | сервер `4413937` | Нарезка `engine/blocks.py` (Агент-2): каталог блоков (порядок, поля, функции) совпал; исходники определений совпали (AST); pytest 3091 |
| 2026-12-16 | сервер `6867897` | Нарезка `engine/derive.py` (Агент-2): исходники определений совпали (AST); pytest 3091 |
| 2026-12-16 | сервер `8302cad` | Нарезка `routers/room_combat.py` (Агент-2): исходники определений совпали (AST); OpenAPI и порядок маршрутов — на FastAPI 0.162 и 0.115.6; `test_permissions_unit` собирает маршруты и из `room_creatures`; pytest 3091 |
| 2026-12-16 | сервер `e8320b9` | Нарезка `maps/geometry.py` (Агент-2): исходники определений совпали (AST); pytest 3091 |
| 2026-12-16 | сервер `e337eb2` | Нарезка `ebooks.py` (Агент-2): исходники определений совпали (AST); test_ebooks/test_library 22; pytest 3091 |
| 2026-12-16 | сервер `0a20b7c` | Нарезка `engine/corenodes.py` (Агент-2): исходники определений совпали (AST); pytest 3091 |
| 2026-12-16 | сервер `67f94dc` | Нарезка `routers/rooms.py` (Агент-2): исходники определений совпали (AST); OpenAPI и порядок маршрутов — на 0.162 и 0.115.6; pytest 3091 |
| 2026-12-16 | `5f7258b` | Нарезка `patterns.ts` (Агент-1). Сверка `pixcheck/patcheck.mjs`: 36 узоров на 5 формах граней с разными параметрами и атласы всех 22 пресетов — байт в байт |
| 2026-12-16 | `273724a` | Нарезка `render.ts` (Агент-1). Сверка `scripts/pixcheck/rendercheck.mjs` по 22 пресетам (полный атлас, укладка d20, грани в 5 проходах, меши) — байт в байт, два прогона; сверки `scene`/`wrapcheck`/`patcheck`/`rendercheck` перенесены в `scripts/pixcheck/` |
| 2026-12-16 | `aeda71a` | Нарезка `furnish/layout.ts` (Агент-1). Эталон `furnishTavern`: 6 комнат × 5 наборов × 25 сидов (92 тыс. предметов) — JSON байт в байт. oxlint 198 → 191 |
| 2026-12-16 | `873667a` | Нарезка `workbench/panels.tsx` (Агент-1). Сверка `scripts/pixcheck/panelcheck.mjs`: 30 состояний панелей на трёх наборах — разметка и холсты совпали |
| 2026-12-16 | `f889baf` | Нарезка `workbench/WorkbenchPage.tsx` (Агент-1). Новая сверка `scripts/pixcheck/workbenchcheck.mjs`: 116 состояний (разметка `.dw-page` и 2D-холсты, компьютер и телефон 390) — старый=новый три прогона; чувствительность — подпись и шаг кисти; `panelcheck` 30 — то же. oxlint 191 → 190 |
| 2026-12-16 | `fe0b47b` | Нарезка `scene-editor/SceneEditor.tsx` (Агент-1). Новая сверка `scripts/pixcheck/scenecheck.mjs` + стенд `se-harness` (`d9278e3`): 89 состояний (JSON карты, разметка, пропсы холста) — старый=новый трижды, старый=старый; чувствительность — шаг поворота, ручка поворота. oxlint 190 → 186 |
| 2026-12-16 | `ed32660` | Нарезка `characters/SpellBook.tsx` (Агент-1). Новая сверка `scripts/pixcheck/spellcheck.mjs` + стенд `sb-harness`: 1072 состояния — старый=старый, старый=новый; чувствительность — подпись в попапе ритуала и в окне добавления (разница ровно в этих шагах). oxlint 186 → 186 |
| 2026-12-17 | `f1330fc` | Нарезка `pages/CharacterEditorPage.tsx` (Агент-1). Новая сверка `scripts/pixcheck/livecheck.mjs`: 142 состояния (6 сценариев: владелец, админ, гость, чужой; компьютер и HUD) — старый=старый, старый=новый; чувствительность — подпись в меню «Ещё действия» и «игрок» в шапке (разница ровно в этих состояниях). oxlint 186 → 186 |
| 2026-12-17 | `3d2925f` | Нарезка `print/CharacterPrintPage.tsx` (Агент-1). Новая сверка `scripts/pixcheck/printcheck.mjs`: 46 состояний — старый=старый, старый=новый; чувствительность — подпись блока «Личность» (разница во всех состояниях, где он виден). livecheck: загрузка до `load` с таймаутом 120 с — под нагрузкой `networkidle` падал. oxlint 186 → 186 |
| 2026-12-16 | `66e6bc5`, `3006c5a` | Разбивка типов (Агент-2): `types/rooms.ts`, `types/character.ts`, `api/types.ts` по темам, через `export *`. Строки объявлений старый=новый (добавлены только шапки), tsc, oxlint, vitest 1198; отклонения prettier не выросли |
| 2026-12-16 | сервер `3916f05`, `e9d6af0`, `62f496d`, `043c21c` | Админка (Агент-2): `registry.ts` и три страницы разнесены по папкам, код перенесён без правок. `registry`: эталон всех экспортов (ENTITIES, подписи, `optionLabel` по 91 значению) совпал байт в байт. Страницы: строки кода старый=новый (кроме импортов, `export` и шапок), tsc и `--noUnusedLocals` по новым файлам, `vite build`; отклонения prettier не выросли (87, 96, 71, 65). Тестов у админки нет |
| 2026-12-16 | `9711bb4` | Нарезка `tools/GeneratorsPage.tsx` (Агент-2): 12 файлов в `tools/generators/`, код без правок, циклов импортов нет. Строки кода старый=новый, tsc, vitest 1198, `vite build`, oxlint без новых предупреждений, prettier 0 → 0. Новая сверка `scripts/pixcheck/gencheck.mjs`: 38 состояний (главная, категории, поиск, генераторы, наборы, меню), старый=новый, ошибок в консоли нет |
| 2026-12-16 | `b307d42`, `a5cc9c6` | Нарезка `MapPainterPage.tsx` (Агент-2). Код хуков — прежний, эффекты в прежнем порядке; в зависимости добавлены только стабильные ref'ы и сеттеры. tsc, vitest 1198, `vite build`, oxlint 0, prettier 8 → 8. Новая сверка `scripts/pixcheck/mapcheck.mjs`: вход и мир подставляются локально, в прод только GET; 45 состояний (все инструменты, стирание, сдвиг, колесо, клавиши, отмена/повтор, подпись, метка, выбор, удаление, пергамент, сохранение) — старый=новый: разметка и 2D-холсты точно, WebGL-кадр с допуском (0% расхождений). На одинаковом коде сверка тоже 0 |
| 2026-12-16 | `d476546` | Нарезка `tools/EncounterPage.tsx` (Агент-2): код без правок, компоненты отдельно от данных. tsc, oxlint, prettier 0 → 0. Новая сверка `scripts/pixcheck/enccheck.mjs`: 15 состояний — старый=новый. vitest: при запущенных dev-серверах и браузере `src/scene/sun.test.ts` («время суток меняет только мир») дважды падал по таймауту 5 с; отдельно и в повторных полных прогонах проходит — нестабилен под нагрузкой, к нарезке не относится |
| 2026-12-17 | `cafe6e2` | Нарезка `pages/CatalogPage.tsx` (Агент-2). Эффекты в прежнем порядке; тело эффекта загрузки — функция `loadCatalog`. Отличие только при исключении в фильтре/сортировке (allItems не обновится, ошибка — как раньше). tsc, vitest 1198 (без запущенных dev-серверов; с ними `sun.test.ts` снова упал по таймауту), oxlint, prettier 144 → 59. Новая сверка `scripts/pixcheck/catcheck.mjs`: 31 состояние — старый=новый (первый прогон дал одно расхождение `--ar` у картинки предыстории — гонка загрузки, повтор чистый) |
| 2026-12-17 | `66db36c` | Нарезка `homebrew/HomebrewPage.tsx` (Агент-2; захват в плане забыл сделать до начала — задача была свободна, пересечений нет). Код без правок. tsc, vitest 1198, oxlint 0, prettier 0 → 0. Новая сверка `scripts/pixcheck/hbcheck.mjs`: 35 состояний (лента, разделы, плитка, сортировка, шапка; Мастерская под подставленным входом) — старый=новый |
| 2026-12-17 | `c2003d2`, `9d2cccd` | Нарезка `maps/MapField.tsx` (Агент-2) и общий `maps/errText.ts` вместо восьми копий. Порядок эффектов прежний (хуки вызываются на тех же местах). tsc, oxlint без новых предупреждений, prettier 190 → 172 на все части, перенос строк сверен; vitest 1198. Новый стенд `scripts/pixcheck/mf-harness` + `mfcheck.mjs`: MapField в настоящем RoomProvider, снимок и карта подставные, сокет поддельный (подаёт события карты, пишет пинги и наведение); 44 состояния мастера, игрока, наведения и выбора целей совпали (разметка точно, поле с допуском) |
| 2026-12-17 | `8cc8b56` | Нарезка `pages/CharactersPage.tsx` (Агент-2). Эффекты в прежнем порядке; подавление exhaustive-deps у списка снято — `levelOf` теперь функция модуля. tsc, oxlint без новых предупреждений, prettier 150 → 14 (новые файлы отформатированы), vitest 1198. Сверка `scripts/pixcheck/heroescheck.mjs` (вход и герои подставные, каталог — GET): 172 состояния в четырёх вариантах сохранённой сортировки и папки совпали. Стрелки прокрутки ряда и `--ar` у картинок в сверке не учитываются: зависят от прокрутки браузера и загрузки сети |
| 2026-12-17 | `c5f9ae8` | Нарезка `classArticleHtml.ts` (Агент-5): код без правок. Эталон 1247 вызовов всех экспортов под jsdom (29 классов 2014/2024 и 50 подклассов с прода, 120 рас/черт/предысторий, синтетика; телефон/компьютер, с вырезкой и встраиванием подкласса) — старый=старый, старый=новый байт в байт; порча строки в каждом новом модуле ловится; tsc, vitest 1198, oxlint 186 → 186 |
| 2026-12-17 | `3b48bf5` | Нарезка `tours/content.ts` (Агент-2): только перенос. tsc, oxlint, prettier 0 → 0 (новый `steps.ts` отформатирован), vitest 1198; эталон — JSON `TOURS`, `CONTEXT_HINT`, `AUDIENCE_LABEL`, `at`, `tourById` из сборок esbuild до и после совпал байт в байт |
| 2026-12-17 | `f3558ce` | Нарезка `dice/design/presets.ts` (Агент-2): только перенос. tsc, oxlint, prettier 56 → 56, vitest 1198; эталон — JSON всех заготовок (по два вызова `make`, `Math.random` с зерном) из сборок esbuild до и после совпал байт в байт |
| 2026-12-17 | `1b80a34` | Нарезка `tools/combatSim.ts` (Агент-5): код без правок. Эталон 5029 вызовов всех экспортов (600 монстров с прода, 2048 бойцов из 256 снимков героев × КД × траты, 106 боёв на сеяном rng и с подменённым `Math.random`) — старый=старый, старый=новый байт в байт; порча строки в каждом модуле ловится; tsc, vitest 1198, oxlint 186 → 186 |
| 2026-12-17 | `62ad142` | `scene/relief.ts` (Агент-2): шейдеры в `reliefShaders.ts`, только перенос строк (сверено построчно), импорт в одну сторону — константы вычисляются при загрузке без цикла. tsc, oxlint, prettier 0 → 0, vitest 1198 (в т. ч. relief.test). Захват в плане сделан после правки, до коммита |
| 2026-12-17 | `a5a1cdb` | Нарезка `characters/lssImport.ts` (Агент-5): код без правок. Эталон 312 записей: `parseLss` на 7 файлах, `pmText`, `splitGear`; `matchHero` и `importHero` — 8 героев × 8 режимов поддельного API (`vi.mock`: отказы поиска, подкласса, уровней, листа, вопросы о навыках) и ручные сопоставления, с журналом всех вызовов API — старый=старый, старый=новый байт в байт; порча строки в каждом модуле ловится; tsc, vitest 1198, oxlint 186 → 186 |
| 2026-12-17 | `a6b0c53` | `scene/water.ts` (Агент-2): шейдеры в `waterShaders.ts`, только перенос строк (сверено построчно). tsc, oxlint, prettier 0 → 0, vitest 1198 |
| 2026-12-17 | `da4280c` | `maps/vfx.ts` (Агент-2): только перенос строк (сверено), потребители (MapCanvas, render/zones, scene-editor/useRefs) берут пресеты из `vfxPresets`; порядок вызовов Math.random прежний. tsc, oxlint, prettier 69 → 69, vitest 1198 (одно падение sun.test под нагрузкой, повтор чистый) |
| 2026-12-17 | `50d0748` | Нарезка `rooms/applyEvent.ts` (Агент-5): код без правок. Эталон 375 записей: 123 события (все ветки `applyEvent` и `describeEvent`, повторы, устаревший seq) для мастера, со-мастера и игрока цепочкой — состояние, подпись журнала, тождество ссылок; `fromSnapshot`, `mergeChat` с переполнением, `pushLog` с пределом; время подменено — старый=старый, старый=новый байт в байт; порча строки в каждом модуле ловится; tsc, vitest 1198, oxlint 186 → 186 |
| 2026-12-17 | `24bf995` | Нарезка `characters/GameHud.tsx` (Агент-1): код без правок, порядок хуков прежний. tsc, oxlint 186 → 186, prettier 57 → 21 (новые файлы отформатированы), vitest 1198. `livecheck.mjs` (телефон: владелец b, чужой d) дополнен шагами вдохновения и «ещё атаки»: 52 состояния, старый=старый, старый=новый; подмена подписи в `HudLeft` ловится во всех состояниях |
| 2026-12-17 | — | 4.1a замер бандла (Агент-1): только сборка в scratchpad, код не менялся. Цифры — в строке 4.1a: первый заход 96 файлов, 1,53 МБ gzip; входной чанк 696 КБ gzip |
| 2026-12-17 | `e389033` | Нарезка `reader/ReaderPage.tsx` (Агент-3). Новая сверка `scripts/pixcheck/readercheck.mjs`: 66 состояний — старый=старый, старый=новый; чувствительность — подпись в меню масштаба (разница ровно в этом шаге). tsc, vitest 1198, oxlint 186 → 186, prettier 46 → 6 |
| 2026-12-17 | `e9d9e53` | `rooms/audio/music.ts` (Агент-2): файлы — класс MusicFiles с хозяином (context, disposed, onDecoded); движок решает, что держать наготове и что нужно. Порядок действий прежний. tsc, oxlint, prettier 0 → 0, music.test 30, vitest 1198. 532 строки: остальное — один класс проигрывания, дальше резать без смены устройства нечего |
| 2026-12-17 | `eea72e9` | `homebrew/world/map/vectors.ts` (Агент-2): только перенос строк (сверено). tsc, oxlint, prettier 0 → 0, vitest 1198; mapcheck — 45 состояний редактора карты мира (все инструменты, в т. ч. ущелье) совпали |
| 2026-12-17 | `73aba62` | `api/userContent.ts` (Агент-2): только перенос строк (сверено), 71 экспортируемое имя совпало. tsc, oxlint, prettier 13 → 13, vitest 1198 |
| 2026-12-17 | `76f832e` | `tools/EncounterGuidePage.tsx` (Агент-2): только перенос строк (сверено). tsc, oxlint, prettier 188 → 188, vitest 1198; новая общая сверка `scripts/pixcheck/pagecheck.mjs` — разметка статьи (70 КБ) совпала |
| 2026-12-17 | `766ecd4` | `dice/forcedFaces.ts` (Агент-2): только перенос строк (сверено). tsc, oxlint, prettier 0 → 0, vitest 1198 |
| 2026-12-17 | `1958a71` | Нарезка `pages/details/ClassDetail.tsx` (Агент-4): код без правок, хуки в прежнем порядке. tsc, vitest 1198, oxlint 186 → 186, prettier 410 → 99 (новые файлы отформатированы). Новая сверка `scripts/pixcheck/classcheck.mjs` (+ `pagelib.mjs`): 55 состояний — старый=старый, старый=новый; чувствительность — подписи «Сменить архетип» и «Убрать подкласс» (разница ровно в 13 состояниях с выбранным подклассом) |
| 2026-12-17 | 08dd86e | Агент-2: atlas/AtlasNetwork.tsx 659 → 427 (netPhysics, netDraw) | tsc, oxlint, prettier 9→8, vitest 1198; новый scripts/pixcheck/netcheck.mjs (ручной requestAnimationFrame): 34 состояния canvas совпадают, кроме шума сглаживания в 3 пикселя, который есть и у старой версии против самой себя |
| 2026-12-17 | 1154e23 | Агент-2: tools/quests/QuestBoardPage.tsx 653 → 235 (Dossier, Notice) | tsc, oxlint, prettier 0→0, vitest 1198; pagecheck с POST_TO на локальный генератор без базы: 2 доски, 12 досье, 25 карточек шагов — различий 0 |
| 2026-12-17 | `abb7236` | 4.1b ленивые маршруты (Агент-1). tsc, vitest 1198, oxlint 186 → 186, prettier 0. Новая сверка `scripts/pixcheck/routecheck.mjs`: 28 прямых заходов (гость/вошёл), переходы кликом и «назад», переход до фоновой подгрузки — 52 состояния. Dev: старый=старый, старый=новый SAME. Боевые сборки (`vite preview`) с `ROUTECHECK_STYLES=1` (вычисленные стили каждого элемента): старый=старый — одна плавающая картинка; старый=новый — только фокус в поиске существ (см. находки) и доли пикселя в ленте; CSS сборки побайтно = leaflet + прежний index. Чувствительность: подпись на ленивой странице → разница ровно в одном маршруте |
| 2026-12-17 | — | 4.2a замер списков прода (Агент-1), только GET: цифры — в строке 4.2a. Прод отвечает за 0,04–0,5 с, gzip включён (4.2b закрыт). Лишний вес: `edition_sources` в карточках заклинаний (клиент не читает), полное снаряжение на странице предысторий |
| 2026-12-17 | 1e84706 | Агент-2: dice/DiceRoller.tsx 648 → 479 (DockParts, rollMath) | tsc, oxlint, prettier 90→84, vitest 1198; новый scripts/pixcheck/dockcheck.mjs: 9 состояний меню кубиков, различие только в «бросок» (какая кость выиграла — от физики, так же у старой версии с самой собой) |
| 2026-12-17 | 844c43f | Агент-2: rooms/table/battle/ActionTray.tsx 627 → 498 (TrayMore, trayPresets) | tsc, oxlint, prettier 0→0, vitest 1198; новый стенд scripts/pixcheck/at-harness + atcheck.mjs: 4 варианта, 54 состояния, различий 0 |
| 2026-12-17 | сервер `4db33d9`, фронт `091b2bb` | 4.2c-1 (Агент-1): карточки заклинаний без `description_html` и `edition_sources` (−37% без сжатия, −20% gzip). Сервер: pytest `test_card_view_api` (проверка, что имена в `card_omit` — настоящие поля) и `test_spells_api` зелёные (тесты с базой пропущены — нет локальной Mongo). Клиент: `catcheck` с вырезанием полей = без вырезания; чувствительность — без `description` 14 различий |
| 2026-12-17 | сервер `2377aac` | 4.2e ETag (Агент-1). Проверка на маленьком приложении (скрипт в scratchpad, не в репо — тесты API не пишем): 200 с ETag и `no-cache`; повтор с `If-None-Match` (слабая, сильная форма, список) — 304 без тела и без content-type; данные изменились — 200 с новым ETag; свой `Cache-Control`, 404, text/plain, POST — без ETag. pytest сервера: 3164 passed, 1 failed + 8 errors — так же до правки (нет файлов фикстур `next2024`, `test_mech24`). Порядок middleware: CORS → RequestContext → ETag → ImageQuality |
| 2026-12-17 | 47a1d4d | Агент-2: initiative/InitiativePage.tsx 627 → 158 (InitiativeRow, AddPanel) | tsc, oxlint, prettier 71→71, vitest 1198; pagecheck (новые STORAGE, RAND, NOGL, WAIT): трекер с готовым боем, щелчки по всем кнопкам — 29 состояний, различий 0 |
| 2026-12-17 | eacb40a | Агент-2: create/steps/AbilitiesStep.tsx 608 → 397 (RollSlots, AbilityPanels) | tsc, oxlint, prettier 115→105, vitest 1198; новый стенд scripts/pixcheck/ab-harness + pagecheck: 4 способа × 2 редакции, 64 состояния, различий 0 |
| 2026-12-17 | см. git log `scenebench` | 4.3a замер сцены (Агент-1): код сцены не менялся. `scene.mjs` переведён на общий `sceneFixture.mjs` — хеши всех наборов старым и новым скриптом совпали. Главное: `bakeShadows` (выгрузка теней с GPU) — 60–80 мс из 50–97 мс полной пересборки |
| 2026-12-17 | `111dd6c` | 4.3b-1 частичная пересборка сцены при смене объектов (Агент-1). `scene.mjs` дополнен шагами «объекты» (сдвиг, поворот, объект в воде), «объекты и свет», «потом правка пути»: старый=старый и старый=новый SAME (4 набора, кадры, маска теней, анимация); чувствительность — без пересборки воды разница во всех наборах. tsc, oxlint 186, vitest scene 180. Замер `scenebench` — в строке 4.3b-1 |
| 2026-12-17 | `2b2d8bf` | Нарезка `characters/sheetView.ts` (Агент-4): 511 → 442 + `sheetWhy.ts` 71, код без правок. tsc, vitest 1198, oxlint 186 → 186, prettier 18 → 12 (новый файл отформатирован). Временный vitest-эталон (в git нет): 2 публичных листа прода × 60 вариантов (выброшенные значения, своя предыстория, флаги и var.* всех видов, скрытые/переименованные правила, естественные атаки, дарованные заклинания, ячейки договора, `sources`, вклады всех видов, атаки документа против оружия движка, каталог/словари есть и нет) — все экспорты: `buildSheetView`, `valuesOf`, `classSlugs`, `withSheetSources`, `mergeWeaponAttacks`, `contributionsOf`, `whyText`, `abilityPath`; 31 МБ JSON: старый=старый, старый=новый байт в байт; чувствительность — подпись «правка мастера» → разница только в `why`, в 74 из 122 вариантов |
| 2026-12-17 | `7e16e74` | Нарезка `users/PublicProfilePage.tsx` (Агент-5): 558 → 314 + `ProfileStudio.tsx` 187 + `profileLook.ts` 68, код без правок. tsc, vitest 1198, oxlint 186 → 185 (снято only-export-components у `ACCENTS`), prettier 0 → 0. Новая сверка `scripts/pixcheck/profilecheck.mjs` (pagelib; ответы прода подменены: закреплённое, «Обо мне», записи 7 видов и скрытая, герои, комментарии): гость (все вкладки двух профилей, `?tab=dice`, нет ника), владелец (все поля оформления, булавки до предела, отмена, пустое имя, «Настроить кости»), админ, телефон — 66 состояний. Старый=старый, старый=новый SAME. Чувствительность: подпись в `ProfileStudio` → разница ровно в состояниях с открытым оформлением, роль в `profileLook` → ровно в состояниях, где видна строка ролей. В `pagelib` добавлен необязательный `clean(снимок)`: летающая кость профиля ставится по замеру, доли пикселя плавают |
| 2026-12-17 | `dfb1c45` | Нарезка `rooms/audio/music.ts` (Агент-3): 532 → 470 + `musicVoice.ts` 71; код без правок, кроме вызова огибающей (метод → функция с замыканием `at`, вызовы `toCtx` в прежнем порядке). Временный vitest-эталон (в git нет): журнал всех вызовов поддельного Web Audio (узлы, connect/disconnect, set/ramp/cancel/target, start/stop, onended, загрузки и распаковки, onBlocked, onNeedRefresh) в 7 сценариях — нарастание и затухание клипов всех форм, опоздавший, stop_at появился и сдвинулся, смена интенсивности, вокала, удержания, пауза, смена пакета, обновление таймлайна, расхождение часов, заблокированный звук, запас наготове — ~23 600 записей. Старый=старый и старый=новый байт в байт; чувствительность — `FADE_STEPS` 12 → 11 (6 сценариев) и сдвиг конца в `ramp` (1 сценарий). tsc, vitest 1198, oxlint 186 → 186, prettier 0 → 0 |
| 2026-12-17 | `6be699e` | Нарезка `ui/directory/DirectoryList.tsx` (Агент-5): 535 → 484 + `DirHead.tsx` 69 + `RenameInput.tsx` 30; разметка прежняя, замыкания шапки переданы пропсами. tsc, vitest 1198, oxlint 185 → 185, prettier 95 → 72 (новые файлы отформатированы). Новая сверка `scripts/pixcheck/dircheck.mjs` на стенде `dl-harness` (DirectoryList на данных в памяти: полный список с папками, compact с renderItem/rowActions, поиск снаружи со скрытием пустых папок; всё, что просит список, — в `#log`): клики, клавиатура (стрелки, Home/End, Enter, пробел, F2 с Enter/Escape/уходом фокуса, Delete, Shift+F10), все пункты меню записи и папки, цвет, шапка, перетаскивание (в папку, перед/после соседа, папку в папку и в свою подпапку, в корень), память свёрнутых и порядка после перезагрузки, раскрытие пути к выбранной, ошибка операции, confirm «да» — 92 состояния. Старый=старый, старый=новый SAME. Чувствительность: подпись в `DirHead` → разница во всех состояниях проверенных прогонов, `maxLength` в `RenameInput` → ровно 6 состояний с открытым полем имени |
| 2026-12-17 | `b3b6c6c` | Нарезка `characters/useCharacterEngine.ts` (Агент-4): 542 → 478 + `engineModel.ts` 63, код без правок, хуки и эффекты не тронуты. tsc, vitest 1198, oxlint 186 → 186, prettier 77 → 65 (новый файл чистый). livecheck (6 прогонов: владелец/админ/гость/чужой, компьютер и телефон): 148 состояний — старый=старый SAME, старый=новый SAME; чувствительность — подпись `VITALS_TITLE.inspiration` → разница ровно в одном состоянии («hud вдохновение +», заголовок окна действия) |
| 2026-12-17 | `76056d3` | Нарезка `atlas/AtlasMap.tsx` (Агент-5): 535 → 373 + `MapLegend.tsx` 47 + `PlaceCard.tsx` 84 + `mapIcons.ts` 44, код без правок. tsc, vitest 1198, oxlint 185 → 185, prettier 155 → 132 (новые файлы отформатированы). Новая сверка `scripts/pixcheck/atlascheck.mjs` (pagelib, данные прода, `/settings/:id?tab=map`): Фаэрун (зум кнопками, легенда, поиск и выбор, карточка: показать/закрыть/«Вся статья»/год хронологии, клик по метке, скрытие слоя выбранного, «назад», маршрут: точки по карте и по метке, курсор, отмена, сброс, «Готово», `?place=`), Равенлофт (подписи земель), Эксандрия, телефон — 40 состояний. Панель тайлов вырезается из снимка (загрузка тайлов зависит от сети), прокрутка хронологии после перехода по году не сверяется (докручивает плавно, плавала у старого кода с самим собой); сдвиг и масштаб панелей Leaflet и разметка меток сверяются. Старый=старый, старый=новый SAME. Чувствительность: подпись в `PlaceCard` → ровно состояния с открытой карточкой, обводка булавки в `mapIcons` и подпись `MapLegend` → все состояния |
| 2026-12-17 | `20f6028` | Нарезка `pages/details/RaceDetail.tsx` (Агент-4): 544 → 211 + `raceDetail/` (179 + 91 + 113), код без правок. tsc, vitest 1198, oxlint не вырос, prettier 83 → 51 (новые файлы отформатированы). Новая сверка `scripts/pixcheck/racecheck.mjs` (на `pagelib.mjs`): 13 рас обеих редакций (статья dnd.su, текст 2024 с вариантами и рассказом, прочий текст, полёт/плавание, без книги, «Своё происхождение»), переходы в подрасы с карточек, из рассказа и назад, переключатель редакции, телефон, окно расы в мастере персонажа — 37 состояний: старый=старый, старый=новый SAME; чувствительность — по метке в каждом новом модуле: разница ровно в 15 состояниях (карточки подрас, варианты 2024, страницы подрас), только в метках |
| 2026-12-17 | `44fe56f` | `maps/MapCanvas.tsx` 566 → 184 (Агент-1): кадр, ручка, ввод и вид состояния — в `maps/canvas/`. Новый стенд `mc-harness` + `mccheck.mjs` (точные пиксели, ручное время): старый=старый и старый=новый SAME, 41 состояние; чувствительность — разброс искр у целей и шаг колеса поймались ровно в 4 состояниях. `scenecheck` SAME (89). `mfcheck` под нагрузкой (три помощника гоняют проверки) даёт 4–9 различий в анимированных кадрах и угле джойстика — столько же и у старого против старого; без нагрузки наведение 0 различий. tsc, oxlint 186 (одно исключение `exhaustive-deps` с причиной), prettier на новых файлах чисто, vitest 1198 |
| 2026-12-17 | сервер `04f0609` | 3.3 `ARCHITECTURE.md` сервера (Агент-1): модули `app/`, сборка (lifespan, слои снаружи внутрь, порядок роутеров и почему), каталог и CRUD, доступ, движок листа, путь события комнаты, карты и сцены, музыка, генераторы и квесты, медиа, миграции, тесты, список документов. Пути и ссылки проверены скриптом на существование; код не менялся |
| 2026-12-17 | сервер `da690a0` | 3.4 README админки (Агент-1): запуск и переменные, реестр разделов → меню, список, форма; свои страницы по `App.tsx`; папки; типичные правки; dev-маршруты звуков. Код не менялся |
| 2026-12-17 | сервер `f3c4376`, `c7b6f8e` | 3.20 шапки модулей сервера (Агент-1): 23 файла без docstring — auth, config, db, crud/registry, main, models, engine (errors, rest, sheet, expr), routers (auth, books, classes, media, races). Каждая сверена с кодом (например, `enforce_settings`: лишние воркеры — ошибка всегда, не только в проде). pytest 3164 passed, известные 1 failed и 8 errors — как до правки |
| 2026-12-17 | сервер `54e63d8`, `bedcc75`, `4671c04`, `dfd5b53` | 3.14 README папок сервера (Агент-1): engine, rooms, maps, scenes, music, quests — как идёт запрос или расчёт, модули, где менять типичные вещи. Имена функций и точки расширения проверены по коду, ссылки — скриптом. Код не менялся |
| 2026-12-17 | `30de23c` | 3.8 README `src/maps` и `src/scene` (Агент-1): входные точки, путь данных от события до кадра, холст и слои, сцена под холстом, свет и обзор, что менять вместе с сервером. Имена файлов проверены скриптом. Код не менялся |
| 2026-12-17 | `7b69ab1` | 3.9 README `src/scene-editor` (Агент-1): путь правки и сохранения, раскладка, файлы по группам, `furnish/`, типичные правки. Код не менялся |
| 2026-12-17 | `5c2baf9` | Нарезка `reviews/Reviews.tsx` (Агент-5): 518 → 203 + `CommentItem.tsx` 193 + `CommentParts.tsx` 89 + `Stars.tsx` 42 + `reviewText.ts` 15, код без правок. tsc, vitest 1198, oxlint 185 → 185, prettier 113 → 26 (новые файлы отформатированы). Новая сверка `scripts/pixcheck/reviewcheck.mjs`: обсуждение подставное через `page.route` (все записи отвечает сам скрипт, в прод ничего не уходит): деталь черты (гость: сортировка, «ещё», ветка, «нравится» гостем; игрок: оценка с наведением и снятием, комментарий кнопкой и Ctrl+Enter, счётчик длинного текста, ответ и ответ на ответ, правка с Escape и сохранением, удаление с confirm «нет», жалоба, ошибки 429/404/409/401 и закрытие ошибки; админ), пост (без звёзд), каталог `/feats` с `RatingMark`, обсуждение без сервера (404) — 44 состояния. Старый=старый, старый=новый SAME. Чувствительность: текст ошибки в `reviewText` и «Отмена» в `CommentParts` → ровно 2 состояния с ошибкой 429 и 5 с открытым полем «Отмена»; `Stars` и `CommentItem` → все состояния игрока |
| 2026-12-17 | `475eac0` | Нарезка `library/LibraryHub.tsx` (Агент-5): 503 → 450 + `AuthorHive.tsx` 62, код без правок. tsc, vitest 1198, oxlint 185 → 185, prettier 53 → 46 (новый файл отформатирован). Новая сверка `scripts/pixcheck/librarycheck.mjs` (pagelib, данные прода): `/library` — виды, миры и «Все миры», шапка мира, «Ещё N саг»/«Свернуть», описание саги, авторы (фокус, клик), поиск (нашлось, ничего, латиницей, с видом), `?q=`; вкладка «Библиотека» Фаэруна и Кринна; «Продолжить чтение» по позициям романов и PDF в localStorage, «убрать из ряда», перезагрузка; телефон — 37 состояний. Старый=старый, старый=новый SAME. Чувствительность: подпись сот в `AuthorHive` → ровно состояния с сотами (без поиска). В `pagelib` заход ждёт до 120 с (первый ответ прода бывает дольше 30 с), а ответ, пришедший после закрытия контекста, больше не роняет скрипт |
| 2026-12-17 | `5c8fd54`, `2c2b9d8` | 3.7 README `src/dice` (Агент-1): дизайн кубика, верстак, 3D-бросок, витрина профиля, где добавить узор или материал. Имена файлов и экспортов проверены по коду. Код не менялся |
| 2026-12-17 | `0944a21` | 3.12 README `src/tools` (Агент-1): маршруты, сложность боя и прогноз, генераторы, квесты и головоломки, ключи хранения в браузере, кто пользуется папкой снаружи. Пути проверены скриптом, импорты снаружи — grep. Код не менялся |
| 2026-12-17 | `b7037de` | 3.10 README `src/homebrew` (Агент-1): маршруты (Мастерская, лента, запись, правка, пост, карта мира), модель и формы, показ через страницы справочника, посты, встраивание в текст, мир и редактор карты, кто пользуется снаружи. Пути проверены скриптом, импорты — grep. Код не менялся |
| 2026-12-17 | `095f893` | 3.11 README `src/create` и `src/multiclass` (Агент-1): путь черновик → предпросмотр → сохранение (что уходит на сервер), шаги и их файлы, правила, внешние пользователи; мультикласс — состояние в адресе, правила, таблица развития. Пути проверены скриптом. Код не менялся |
| 2026-12-17 | `bca01e3` | 3.19 шапки файлов (Агент-1): 42 файла в `scene-editor`, `dice`, `create`, `maps`, `ui`, `input`, `favorites`, `recent`, `tours`, `homebrew` и корне `src/` — что делает файл и кто им пользуется. Дифф — только добавленные строки комментариев (151). tsc, vitest 1198, oxlint 185, prettier по этим файлам 14 → 14 |
| 2026-12-17 | `ae3fa6d` | 3.18 шапки файлов (Агент-1): 29 файлов в `creature`, `api`, `types`, `shell`, `reader`, `books`, `auth`. Только добавленные комментарии (103 строки). tsc, vitest 1198, oxlint 185, prettier по этим файлам 0 → 0 |
| 2026-12-17 | `0c65bb3` | 3.16 шапки файлов (Агент-1): 29 файлов в `characters` и `api/characters.ts`. Только добавленные комментарии (96 строк). tsc, vitest 1198, oxlint 185, prettier 0 → 0 |
| 2026-12-17 | `fdbc2d8` | 3.6 README `src/characters` (Агент-1): откуда числа (документ v2, лист сервера, `useCharacterEngine`, 409), устройство листа, правка, экран на телефоне, список героев и импорт. Пути проверены скриптом. Код не менялся |
| 2026-12-17 | `9683cec` | 3.13 README `src/pages` и `src/api` (Агент-1): списки и детали справочника, кэш записей, остальные страницы; `request` и `getJson`, модули, запросы разделов вне `src/api`, где писать новый запрос, `src/types`. Пути и вызовы проверены grep. Код не менялся |
| 2026-12-17 | `9ec200b` | Нарезка `characters/HeroStage.tsx` (Агент-4): 513 → 440 + `HeroStageArt.tsx` 82, код без правок. tsc, vitest 1198, oxlint не вырос, prettier 94 → 78 (новый файл отформатирован). livecheck: 148 состояний — старый=старый, старый=новый SAME (первый прогон оборвался на таймауте ответа прода — повторён); чувствительность — подпись кнопки портрета → разница в 19 состояниях владельца (компьютер), у гостя 0, только в метке |
| 2026-12-17 | `48f9650` | Нарезка `pages/details/SpellArea.tsx` (Агент-4): 512 → 313 + `spellAreaCanvas.tsx` 235, код без правок. tsc, vitest 1198, oxlint не вырос, prettier 86 → 33 (новый файл отформатирован). Временный vitest-эталон (в git нет): `renderToStaticMarkup` виджета для всех 904 заклинаний прода × 3 размера (обычный, compact, крупный), 720 со сценой (дистанция, касание, сфера, куб, аура, конус, стена, цилиндр, линия, «видимость», «без ограничений») — 27 МБ: старый=старый, старый=новый байт в байт; чувствительность — класс оттенка верхней грани → разница во всех 720 сценах. Новая сверка `scripts/pixcheck/areacheck.mjs`: 12 заклинаний (по виду сцены), поворот и наклон мышью, упор наклона, «вернуть ракурс», двойной клик, крупный просмотр с поворотом — 120 состояний, старый=старый и старый=новый SAME; каждый шаг меняет сцену (проверено по снимкам) |

Пункты 1a сверены попиксельно со старым main: сцена (вода, рельеф, водопады, пересборка кэша), погода (4 вида), карта мира и биомы, атласы и портреты кубиков, письма — 26 рендеров совпали байт в байт.

Намеренно не объединено: `mix` (все копии разные), JS-шум в `homebrew/world/map/masks.ts`, `dice/design/geom.ts` и `scene/ground.ts` (разные алгоритмы), геометрия полноэкранного прохода `terrainGL` (от неё зависят биомы, а значит и расстановка значков).

## 9. Находки (баги и странности, найденные по ходу; чинить отдельно)
- Деталь класса: загрузка списка подклассов (`useClassSubclasses`, бывший эффект в `ClassDetail.tsx`) идёт без флага «ответ ещё нужен». После переключения редакции на странице класса ответ для прежней пары id/редакция может прийти позже нового и показать чужие соты (в `classcheck` у Барда 2014 → 2024 то «— 9», то «— 6»; так и в старом коде). Починка — `useAsync`, но это изменение поведения.
- Сервер: чужой документ отвечает по-разному — `dice_designs`, `homebrew`, `favorites` (чтение) прячут его 404, а `music_packs`, `sound_mixes`, `assets`, `scenes` отвечают 403 «Это не ваше». Тексты 404 то по-русски, то по-английски (`book not found`, `characters not found`, `{entity} not found`). Фронт может опираться на коды и тексты, поэтому не трогал.
- Сервер, старый lint: `crud/factory.py` импортирует `Awaitable`/`Callable` дважды, в `routers/book_pdfs.py` — `Query`.
- `clampInt` (бывший `clamp` в Encounter/QuestBoard) превращает 0 в нижнюю границу. Сейчас нижняя граница везде ≥ 1, так что это безвредно, но поведение неочевидное.
- Письма (`languages/letter.ts`) считают сид 0 как 1, узоры кубиков (`dice/design/geom.ts`) тоже. Остальные генераторы — нет. Оставлено как было, ради совместимости.
- «Меньше движения»: `settings/motion.ts` требует проверять через `prefersReducedMotion()` (система ИЛИ настройка профиля). Но туры (`tours/dom.ts`), полёт кубиков (`PageDiceSet`, `ProfileDice`), сеть атласа и переходы мультикласса смотрят только на систему: настройку профиля они не видят. Сейчас они явно вызывают `systemPrefersReducedMotion()`. Чтобы починить, достаточно заменить вызов на `prefersReducedMotion()`, но это изменит поведение у тех, кто включил настройку в профиле. Решает пользователь.
- Редактор сцены: кнопки «Отменить» и «Повторить» в шапке не работают. Они шлют `KeyboardEvent` в `window`, а обработчик клавиш (`useEditorKeys`) вызывает `e.target.closest(...)`, у `window` такого метода нет: TypeError, отмены не происходит (видно в `scenecheck`: «отмена кнопкой» не меняет карту, в консоли `e.target?.closest is not a function`). Ctrl+Z работает. Починка — проверять `e.target instanceof Element`, но это изменит поведение, так что отдельно.
- `tools/combatSim.ts`: шапка говорит «Не учтены заклинания по площади», а `simulate` их считает (`SPELL_AREA`, `AREA_TARGETS`, `SAVE_FAIL`). Комментарий устарел (Агент-5).
- Читалка, `reader/Thumbnails.tsx`: если ряды миниатюр меняются (переключение «Разворот» ↔ другой режим), пока миниатюры рисуются, номера уже лежат в `done`, а готовая картинка отбрасывается (`alive = false`) — эти миниатюры остаются пустыми до закрытия книги. Видно в `readercheck` (какие именно — дело случая). Починка — убирать номер из `done`, если результат отброшен; поведение меняется, поэтому отдельно.
- Ленивые маршруты (4.1b): при **прямом заходе** на `/tools/initiative` и `/tools/encounter` поле «Поиск существ» (`CreaturePicker`, `autoFocus`) теперь получает фокус. Раньше страница монтировалась под скрытой заставкой `RouteReadyGate` (`visibility: hidden`), и `autoFocus` не срабатывал; при переходе по ссылке фокус ставился и раньше. Теперь поведение одинаковое. Если фокус при прямом заходе не нужен — решить отдельно.
- После деплоя вкладка со старой версией может не найти ленивый чанк (Vercel отдаёт `index.html` на любой путь — ошибка MIME при `import()`). Фоновая подгрузка (4.1b) закрывает это для маршрутов, но не для чанков внутри страниц (pdf.js, Babylon, dice-box…). Обработчика `vite:preloadError` (перезагрузить страницу один раз) в проекте нет — добавить отдельно, это новое поведение.
- Сервер, тесты: `tests/engine/test_mech24.py` падает при сборке (нет файла данных), `tests/next2024/test_classes_html_2024.py` — 8 ошибок и 1 падение (нет фикстур). Из-за первого `pytest tests` без `--ignore` останавливается на сборке. Было так до рефакторинга ETag (сверено stash'ем).
- Главная, карусель сеттингов (`pages/home/SettingsCarousel.tsx`): `bgUrl(art, 1000)` всегда берёт исходники — 9 плиток 287×577 на экране тянут **3,3 МБ** (по 166–707 КБ). Уменьшенная копия `.medium.webp` — 600 px по ширине; плитка узкая и высокая, при `cover` картинка масштабируется по высоте, поэтому 600 px может не хватить на «ретине» — потому, видимо, и стоит 1000. Вариант: брать копию по высоте плитки с учётом пропорций исходника, или отдельную копию побольше на сервере. Меняет качество картинки — решать пользователю (4.2a/4.1f).

- Профиль, закрепление (`users/PublicProfilePage.tsx`): предел булавок считается по `draft.pinned.length`, а туда входят id удалённых и скрытых записей — их строк нет, но место они занимают, и булавки выключаются раньше шести видимых закреплённых (Агент-5).
- Обсуждение (`reviews/`): ответ 401 на запись (оценка, комментарий) не только показывает «Войдите…», но и разлогинивает клиент — поле и действия исчезают сразу (Агент-5, сверка `reviewcheck.mjs`). Возможно, так и задумано.
- Кубики, `dice/DiceD20Mod.tsx`: компонент (кнопки преимущества и помехи у к20) нигде не импортируется, остались его стили `dice-d20-mod*` в `styles/dice/02-tray.css` и `04-results-overlay.css`. Удалить или вернуть — решение пользователя (Агент-1, 3.19).
