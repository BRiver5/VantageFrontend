# `src/scene-editor/` — редактор сцены

Редактор боевой карты для мастера (компьютер): живая сцена (земля, пути, вода, рельеф, объекты,
стены-сплайны, помещения, мировой свет) и игровое (двери и окна, свет, жетоны, находки, зоны, метки,
звуки, правила местности, этажи, сценарий). Открывается из раздела «Карты» колонки мастера
(`maps/MapsShelf.tsx`). Рисует тот же холст, что стол, — `maps/MapCanvas` со сценой из `src/scene/`
([`maps/README.md`](../maps/README.md), [`scene/README.md`](../scene/README.md)).

## Как устроено

```
SceneEditor.tsx                состояние редактора и раскладка
  useMapDoc                    карта: загрузка, стек отмены, автосохранение раз в пару секунд
                               (пакет /edit по разнице версий — batch.ts; рельеф и сцена — PATCH)
  editorCtx (на каждой отрисовке)  всё для обработчиков мыши: значения, ссылки, сеттеры
    pointerDraw / pointerPlace / pointerSelect   мышь по инструментам
    placing, spaces, sceneOps, edit             что ставим, помещения, правки сцены и карты
  useSceneOverlay              наложение для MapCanvas: сплайны, точки, рамки, кисть, призрак
  MapCanvas                    холст (overlays.sceneEdit)
```

- Правки идут **локально** (`setMap` со стеком отмены), на сервер уходит пакет разницы. Игровые стены из
  стен-сплайнов собирает **сервер** (`app/maps/scene_walls.py`): после PATCH сцены берём его стены.
- Чистые правки сцены (сплайны, точки, касательные, вода, рельеф) — `sceneOps.ts`, без React; их проще
  тестировать и переиспользовать.
- Раскладка в духе BG2/NWN: холст на весь экран, слева колонка инструментов (`Toolbar`), снизу одна полоса
  по активному инструменту (`ToolDock` и `*Dock.tsx`), свойства выбранного и настройки карты — плавающие
  окна (`PropsWindow`, `MapWindow`, `SeWindow`). ПКМ открывает колёса (`CanvasMenus`, `*Wheel.tsx`).

## Файлы по группам

| Группа | Файлы |
|---|---|
| Каркас | `SceneEditor`, `EditorHead`, `Toolbar`, `ToolDock`, `ToolDocks`, `SidePanel`, `SeWindow`, `SelectionBar`, `dockParts`, `fields` |
| Инструменты и клавиши | `tools.ts`, `types.ts`, `useToolSettings`, `useEditorKeys`, `useEditActions` |
| Мышь | `editorCtx`, `editorModel`, `pointerDraw`, `pointerPlace`, `pointerSelect`, `rotateHandle`, `lightRings`, `selection` |
| Карта и сохранение | `useMapDoc`, `batch`, `edit`, `sceneOps`, `layering`, `geometry` |
| Наложение холста | `useSceneOverlay` |
| Объекты и ассеты | `ObjectDock`, `AssetBrowser`, `AssetCatalog`, `AssetTile`, `assetData`, `assetSearch`, `assetPrefs`, `pick`, `placing`, `scatterPresets`, `libraryRocks`, `useSceneBiome` |
| Стены, двери, пространства | `WallDock`, `WallLibrary`, `OpeningWheels`, `PortalPicker`, `portals`, `SpaceWheel`, `FloorPicker`, `spaces`, `RoomDock`, `RoomFillBar` |
| Вода и рельеф | `WaterDock`, `ReliefDock` |
| Свойства | `PropsWindow`, `ObjectProps`, `ObjectArtFields`, `ObjectLightFields`, `ObjectWheel`, `SplineProps`, `WallProps`, `LightProps`, `TokenProps`, `ItemProps`, `ZoneProps`, `TexturePicker` |
| Карта и мир | `MapWindow`, `WorldPanel`, `GridFields`, `WeatherFields`, `LevelsPanel`, `LevelField` |
| Игровое | `StampPanel`, `BeastSearch`, `useRoomArt`, `TriggersPanel`, `SpawnsPanel`, `zoneTemplates`, `useRefs`, `PlaceablesPanel`, `placeables` |
| Колёса | `Wheel`, `wheelGeom`, `CanvasMenus`, `useCanvasMenus` |
| Обстановка помещений | `furnish/` (ниже) |

## Обстановка помещений (`furnish/`)

Пресет «помещение» (сейчас — таверна) раскладывает ассеты библиотеки по контуру помещения,
детерминированно от зерна, без сети. `index.ts` — вход; `geometry` (контур, стены с нормалью), `roles`
(что ставится), `kit` (роль → запросы к библиотеке), `picker` (один пак и одна порода дерева на комнату),
`tavern` (контекст и порядок этапов), `tavernWalls` (стойка, камин, сцена), `tavernHall` (зал),
`layout.ts` — прежняя точка входа с теми же именами.

## Где менять типичные вещи

- **Новый инструмент** — запись в `tools.ts` (подпись, клавиша, значок, группа) и `Tool` в `types.ts`;
  мышь — ветка в нужном `pointer*.ts`; нижняя панель — `*Dock.tsx` и выбор в `ToolDock`; настройки —
  `useToolSettings`.
- **Новая правка сцены** — чистая функция в `sceneOps.ts` (с тестом), вызов из обработчика мыши или окна
  свойств; рисование выделения — `useSceneOverlay` и `maps/render/sceneEdit.ts`.
- **Новое поле в окне свойств** — соответствующий `*Props.tsx`; общий ползунок и поля — `fields.tsx`
  (ползунок отдаёт значение, когда его отпустили: один шаг отмены).
- **Новая клавиша** — реестр `src/input/keybindings.ts` (Настройки → Управление → «Редактор карт») и
  `useEditorKeys`.
- Проверка: `scripts/pixcheck/scenecheck.mjs` (стенд `se-harness`: 89 шагов по всем инструментам, JSON карты,
  разметка и пропсы холста).
