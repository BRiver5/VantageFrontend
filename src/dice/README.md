# `src/dice/` — кубики

Всё про кости: 3D-бросок на сайте (библиотека `@3d-dice/dice-box`), броски на заданную грань для
комнаты, театр броска, редактор кубиков (`/dice`) и сам дизайн набора — данные, из которых рисуются
грани, атлас и 3D. Набор — это данные (`design/types.ts`), а не картинки: слои, заливки, система чисел.

## Части

| Часть | Где | Что делает |
|---|---|---|
| Бросок | `DiceRoller.tsx`, `diceControl.ts`, `DockParts.tsx`, `rollMath.ts` | одна 3D-сцена на всё приложение и меню кубиков; остальной код бросает через `diceControl` (`useDice().roll`), без второй сцены |
| Заданная грань | `forcedFaces.ts`, `forcedFacesMath.ts`, `forcedIds.ts` | в комнате исход решает сервер: полёт сначала считается вслепую, потом модель поворачивается так, чтобы легло нужное значение |
| Результат | `DiceResultOverlay.tsx`, `theater/RollTheater.tsx` | итог броска; бросок крупно, как в Baldur's Gate 3 |
| Дизайн | `design/` | модель набора и всё рисование (ниже) |
| Редактор | `workbench/` | страница `/dice`: слева кубик в 3D, справа грань крупным планом |
| Звук и стиль | `diceSounds.ts`, `diceStyle.ts`, `diceAssets.tsx`, `bonusDice.ts` | звуки, сцена dice-box, ассеты, прибавочные кости эффектов (Благословение, Порча…) |

## Как дизайн становится кубиком

```
design/types.ts (набор: корпус, слои, числа)
  → design/render.ts          renderAtlas: все грани в один атлас, два прохода — цвет и высота
      face.ts                 одна грань: слои и число
      brush.ts, patterns/, wrap.ts + wraps/   краска и фигуры; узоры на грани; узоры «через грани» по сфере
      numbers.ts, fonts.ts    система чисел и шрифт
      models.ts, pack.ts      модели граней и раскладка атласа; клетки под картинку в хрустале
      core.ts, shards.ts, edges.ts   хрусталь и меш, переливы внутри, скругление рёбер
  → design/theme.ts           дизайн как тема dice-box: конфиг и модель отдаёт перехват fetch, файлов нет
  → DiceRoller / Preview3D    бросок на сайте / превью в редакторе (Babylon напрямую, workbench/scene3d.ts)
```

Детерминированность: узоры берут случайность из `geom.ts` (свой ряд от зерна), поэтому один и тот же
набор у всех рисуется одинаково. Не меняй порядок вызовов случайности в узорах — изменится вид уже
сохранённых наборов.

## Наборы

- **Базовый набор Vantage** — `design/baseSet.ts`: им катятся все, кто не выбрал свой.
- **Заготовки** — `design/presets.ts` (данные в `design/sets/`): открываются в редакторе и правятся как свои.
- **Официальные наборы на страницах справочника** — `design/PageDiceSet.tsx` (данные с сервера,
  `data/dice_sets` у сервера).
- **Свои наборы** — `design/api.ts` (`/dice-designs` и черновик в браузере), файл `.dce` (`design/dce.ts`),
  проверка чужого дизайна — `design/sanitize.ts`. Доступ «Видят / Копии» — `design/AccessRows.tsx`.
- **Витрина профиля** — `users/DiceTab.tsx`: портреты (`design/SetPortrait.tsx`, снимок d20 — `portrait.ts`),
  вращение (`design/DesignSpin.tsx`).

## Редактор кубиков (`workbench/`)

`WorkbenchPage.tsx` — состояние стола и раскладка (компьютер и телефон). История правок и слои по
областям (набор / кубик / грань) — `state.ts`; где живёт набор (черновик, «Мои наборы», сохранение,
`.dce`, `?design`, `?preset`) — `useDesignStore.ts`; клавиши — `useWorkbenchKeys.ts`. Грань для рисования —
`FaceCanvas.tsx`, 3D-превью — `Preview3D.tsx` и `scene3d.ts`. Панели — `panels.tsx` (точка входа) и
`controls`, `layerOptions`, `layerProps`, `layersPanel`, `numbersPanel`, `bodyPanel`, `settingsPanel`.

## Где менять типичные вещи

- **Новый узор на грани** — запись в реестре семейства в `design/patterns/` (`STYLES`, `PEOPLES`, `CLASSES`,
  `ARCANE`), id в `PATTERN_IDS` (`design/types.ts`) и название в `PATTERN_INFO` (`design/patterns.ts`); узор «через грани» — `design/wraps/` и `design/wrap.ts`. Поле узора в редакторе —
  `workbench/layerProps.tsx`.
- **Новая заготовка** — `design/sets/` (классы, особые) и список в `design/presets.ts`.
- **Новое поле дизайна** — `design/types.ts`, проверка извне — `design/sanitize.ts`, рисование —
  `render.ts` и соседние модули; старые наборы без поля должны рисоваться как раньше.
- Проверка рисования: `scripts/pixcheck/rendercheck.mjs` (атласы, грани, меши), `wrapcheck.mjs`,
  `patcheck.mjs`, `workbenchcheck.mjs` (вся страница `/dice`).
