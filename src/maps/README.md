# `src/maps/` — боевая карта на столе

Карта комнаты в игре и в бою: холст с жетонами, стенами, светом, туманом, погодой и эффектами;
ход жетона, линейка, наведение заклинаний, пинги, панель жетона, слои (метки, звуки, рисунки), этажи.
Живая сцена под картой (земля, вода, рельеф, объекты на WebGL) — [`src/scene/`](../scene/README.md);
редактор карты и сцены — `src/scene-editor/`. Контракт с сервером —
`vantageserver/docs/MAPS_FRONTEND.md`, типы — `types.ts`.

## Входные точки

| Что | Где используется |
|---|---|
| `MapField.tsx` — карта на столе: свой жетон, ход, двери, пинги, наведение, меню мастера | `rooms/table/RoomStage.tsx` |
| `MapCanvas.tsx` — только холст: рисование и камера, без комнаты | `MapField`, `scene-editor/SceneEditor.tsx`, `scene/DemoScenePage.tsx` |
| `MapsShelf.tsx` — раздел «Карты» колонки мастера | `rooms/table/dm/LeafMaps.tsx` |

## Как идут данные

```
событие комнаты map.activated / map.updated / map.patch / map.token_moved / map.door
  → rooms/applyEvent.ts            карта на столе в состоянии комнаты (activeMap);
                                   map.patch — только изменения (mapPatch.ts), не подошёл — карта перечитывается
  → MapField                       пропсы холста: карта, зритель, наложения (MapOverlays)
  → MapCanvas → canvas/frame.ts    кадр по requestAnimationFrame, только если что-то изменилось
эфемерное (map.drag, map.aim, map.ping), шаги, эффекты
  → useMapFeed.ts                  → ручка холста (MapCanvasHandle: walk, ping, vfx, panTo…)
действие игрока (ход, дверь, подобрать) → api.ts (REST) → сервер пришлёт событие
```

Кто куда может дойти и кто попал в область, решает **сервер** (`movePreview`, `cast/preview`); клиент
только рисует. Сетка и расстояния (`hex.ts`, `geometry.ts`, `ruler/math.ts`) повторяют серверную
математику, чтобы подсказки совпадали с ответом.

## Холст (`MapCanvas.tsx`, `canvas/`, `render/`)

- `MapCanvas.tsx` держит ссылки состояния, живую сцену и цикл кадров; кадр — `canvas/frame.ts`, ручка —
  `canvas/handle.ts`, мышь и пальцы — `canvas/input.ts`, вид состояния — `canvas/state.ts`.
- Порядок слоёв кадра (снизу вверх) — в шапке `canvas/frame.ts`. Каждый слой — функция в `render/`:
  `background` (картинки, объекты, местность, сетка), `zones`, `drawings`, `overlays` (досягаемость, путь,
  наведение), `items`, `walls`, `tokens`, `targets`, `health`, `turn`, `notes`, `weatherGL`, `ruler`,
  `pings`, `floats`; конструктор — `lights`, `selection`, `sceneEdit`. Попадание курсором — `render/hit.ts`.
- Свет и туман считает `scene/light` (`drawLighting`); темнота сцены — `render/lighting.ts` (те же формулы,
  что на сервере).
- Эффекты: `vfx.ts` (движок частиц по пресетам сервера), `vfxDraw.ts`, `vfxPresets.ts`; анимация атаки без
  `map.vfx` — `attackFx.ts`, `useAttackFx.ts`. Погода — `weather.ts`, `weatherMask.ts`, `render/weatherGL.ts`.

## Папки

| Папка | Что там |
|---|---|
| `canvas/` | кадр, ручка, ввод холста |
| `render/` | слои кадра (функции рисования без состояния) |
| `hud/` | панель жетона (как Token HUD в Foundry), быстрая правка хитов, цели игрока |
| `radial/` | круговое меню мастера: время суток, погода, пинг |
| `ruler/` | линейка и маршрут перетаскивания с ценой хода и атаками по возможности |
| `layers/` | слои карты: метки, звуки местности, рисунки (загрузка, события, редактор) |
| `notes/`, `sounds/`, `drawings/` | метки и связь с базой знаний; звуки местности (микшер, громкость у слушателя); рисование на столе |

## Где менять типичные вещи

- **Новое, что рисуется поверх карты** — поле в `MapOverlays` (`render/types.ts`), функция в `render/`,
  вызов на своём месте в `canvas/frame.ts`. Если оно анимировано, добавь условие в «надо ли рисовать» в
  начале `drawMapFrame`, иначе кадр не обновится.
- **Новое действие с картой из ручки** (например, новый вид эффекта) — `MapCanvasHandle` (`render/types.ts`)
  и `canvas/handle.ts`.
- **Новое событие карты от сервера** — постоянное состояние карты в `rooms/applyEvent.ts`, эфемерное — в
  `useMapFeed.ts`.
- **Новое поле карты** — `types.ts` (повторяет `schemas/battle_map.py` сервера).
- Проверка холста: `scripts/pixcheck/mccheck.mjs` (точные пиксели, ручное время), карты на столе —
  `mfcheck.mjs`; порядок запуска — `docs/REFACTOR_PLAN.md`.
