# src/create — конструктор героя и повышение уровня

| Путь | Файл | Что это |
|---|---|---|
| `/characters/new` | `CreateCharacterWizard.tsx` | пошаговый конструктор нового героя (только вошедшим) |
| `/characters/:id/level-up` | `LevelUpWizard.tsx` | повышение уровня сохранённого героя тем же мастером |
| `/__cw-preview` | `CreateCharacterWizard.tsx` | служебный адрес: конструктор без входа, для просмотра |

## Как идут данные

1. **Черновик.** `draft.ts` — `CharacterDraft`: выбранные объекты каталога (раса, класс, предыстория…) и
   решения по уровням. Шаги меняют его через `DraftUpdate`. `draftStore.ts` держит черновик в браузере
   (`vantage.create.draft.v1`), так что перезагрузка ничего не теряет. Для повышения уровня черновик
   строит `draftFromCharacter.ts`.
2. **Каталог.** `useCatalog.ts` грузит списки для шагов (расы, классы, черты, заклинания, снаряжение),
   `useClassBundle.ts` — полный класс, его подклассы и умения по уровням. Редакция героя и каталогов
   шагов — `createEdition.ts`, переключатель на шаге — `steps/StepEdition.tsx`.
3. **Предпросмотр.** `deriveCharacter.ts`: `buildCharacter` собирает лист для шага «Итог» (характеристики с
   бонусами, хиты, владения, ячейки, умения), только чтобы показать героя до сохранения.
4. **Сохранение.** На сервер уходит не лист, а выбор игрока: `draftToInput` → `createCharacter`, уровни выше
   первого — по одному через `levelUpPlan` и `POST /level-up`, затем ответы на выборы способностей
   (`autoDecisions.ts` — теми же решениями, что игрок уже принял на шагах). Все числа сохранённого героя
   считает серверный движок (`app/engine/` в vantageserver).

## Шаги (`steps/`)

Порядок задаёт `steps` в `CreateCharacterWizard.tsx`: раса → подраса (если есть) → класс → предыстория →
характеристики → снаряжение → имя → уровень → прокачка → заклинания (только у заклинателей или если есть
дарованные заклинания) → итог.

| Шаг | Файлы |
|---|---|
| Раса, подраса | `RaceStep.tsx`, `SubraceStep.tsx` (родословное древо) |
| Класс | `ClassStep.tsx` |
| Предыстория | `BackgroundStep.tsx`, повышение характеристик предыстории 2024 — `BackgroundAsiPanel.tsx` |
| Характеристики | `AbilitiesStep.tsx` (3D-броски 4к6, стандартный набор, покупка за очки, ручной ввод), `AbilityPanels.tsx`, `RollSlots.tsx` |
| Снаряжение | `EquipmentStep.tsx`, `CustomItemEditor.tsx`, `InventoryManager.tsx` (сетка с перетаскиванием) |
| Имя | `IdentityStep.tsx` (генератор имён — `src/tools/generators/NamePicker.tsx`), `AppearanceSection.tsx`, `AlignmentChart.tsx` |
| Уровень | `LevelStep.tsx` (дорога из 20 узлов) |
| Прокачка | `LevelUpStep.tsx` и блоки уровня в `steps/levelup/` (хиты, навыки, подкласс, усиление или черта, магия, замена заклинания, дорога уровней); выбор заклинаний уровня — `levelup/SpellPicker.tsx` |
| Черты | `FeatPicker.tsx`, `FeatChoicesPanel.tsx` (выборы внутри черты) |
| Заклинания | `SpellsStep.tsx` |
| Итог | `ReviewStep.tsx` (вид листа общий с сохранённым героем) |

`steps/ui.tsx` — общие кирпичики шагов: заголовок, карточка выбора с попапом, плитка факта.
`CelebrationOverlay.tsx` — полноэкранные заставки на каждое приобретение.

## Правила

- `dnd5e.ts` — табличные правила PHB, которых нет в API: бонус мастерства, уровни усиления
  характеристик, прогрессия заклинателей и ячейки, наборы навыков классов.
- `originAsi.ts` — повышение характеристик от происхождения (раса 2014, предыстория 2024).
- `prereq.ts` — требования черт по тексту («Сила 13 или выше», раса, уровень).
- `grantedSpells.ts` — заклинания от расы и подкласса.
- `startingGear.ts` — стартовое снаряжение: варианты «а / б / в» и конкретные предметы.
- `flavor.ts` — подсказки шага «Имя» из статей каталога; `featureText.ts` — текст умения без повтора заголовка.

## Кто пользуется этой папкой снаружи

Лист героя и его части берут отсюда каталог (`useCatalog`), правила (`dnd5e`), снаряжение (`startingGear`,
`steps/InventoryManager`), схему мировоззрений (`steps/AlignmentChart`), подсказки (`flavor`) и кирпичики
(`steps/ui`) — см. `src/characters/`. Ещё `useCatalog` нужен `src/pages/RoomsPage.tsx` и
`src/rooms/table/battle/ActionTray.tsx`, `createEdition` — списку героев (`src/pages/CharactersPage.tsx`,
`src/pages/heroes/useHeroFilters.ts`), `dnd5e` — `src/pages/CatalogPage.tsx`.

## Тесты

`createEdition.test.ts`, `originAsi.test.ts`, `multiclassSlots.test.ts` (ячейки в `dnd5e.ts`) —
`npx vitest run src/create`.
