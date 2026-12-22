/**
 * Шаг 5 — характеристики. Четыре способа: настоящие 3D-броски 4к6 с отбросом
 * младшей кости, стандартный набор, покупка за очки и ручной ввод.
 *
 * Броски и стандартный набор работают одинаково: выпавшие значения попадают в
 * «пул», откуда игрок раскладывает их по характеристикам.
 */
import { useCallback, useMemo, useState } from 'react'
import { Dices, RotateCcw, Undo2 } from 'lucide-react'
import { ABILITY_KEYS, ABILITY_LABELS } from '../../types/character'
import type { AbilityName } from '../../types/character'
import { ABILITY_RU } from '../../api'
import { skillKeysFromNames } from '../../skills'
import { abilityMod, formatMod, proficiencyBonus } from '../dnd5e'
import { POINT_BUY_BUDGET, POINT_BUY_COST, STANDARD_ARRAY, pointBuySpent, scoreOf, type AbilityMethod, type StepProps } from '../draft'
import { finalScores, racialBonuses } from '../deriveCharacter'
import { useDice } from '../../dice/diceControl'
import { FactChip, StepHeader, StepPanel } from './ui'
import { backgroundAsiOptions, backgroundBonuses, originAsiNote } from '../originAsi'
import { BackgroundAsiPanel, OriginAsiHint } from './BackgroundAsiPanel'
import { EmptySlot, ValueSlot } from './RollSlots'
import { PointsPanel, SkillsPanel } from './AbilityPanels'
import { Button } from '../../ui/kit'

const METHODS: { id: AbilityMethod; label: string; hint: string }[] = [
  { id: 'roll', label: 'Броски костей', hint: '6 раз по 4к6, младшая кость отбрасывается' },
  { id: 'array', label: 'Стандартный набор', hint: '15, 14, 13, 12, 10, 8 — разложить по вкусу' },
  { id: 'pointbuy', label: 'Покупка за очки', hint: `27 очков, значения от 8 до 15` },
  { id: 'manual', label: 'Вручную', hint: 'Если мастер выдал цифры сам' },
]

/** Бросок 4d6 с отбрасыванием младшей кости */
function dropLowest(values: number[]): { kept: number[]; dropped: number; total: number } {
  const sorted = [...values].sort((a, b) => a - b)
  const dropped = sorted[0] ?? 0
  const kept = sorted.slice(1)
  return { kept, dropped, total: kept.reduce((s, v) => s + v, 0) }
}

/** У расы бонусы на выбор (MPMM, полуэльф): поле origin.ability_patterns с сервера */
function hasFlexibleBoosts(src: unknown): boolean {
  const origin = (src as { origin?: { ability_patterns?: unknown[] } } | null)?.origin
  return Array.isArray(origin?.ability_patterns) && origin.ability_patterns.length > 0
}

const MAX_ROLLS = 6

/**
 * Какая карточка какой характеристике отдана. Значения равного номинала
 * взаимозаменяемы, поэтому сопоставляем по значению: первую подходящую
 * карточку — первой характеристике с таким числом.
 */
function slotOwners(totals: number[], scores: Record<AbilityName, number | null>): (AbilityName | null)[] {
  const owners: (AbilityName | null)[] = totals.map(() => null)
  for (const ability of ABILITY_KEYS) {
    const value = scores[ability]
    if (value == null) continue
    const i = totals.findIndex((t, k) => t === value && owners[k] === null)
    if (i !== -1) owners[i] = ability
  }
  return owners
}

export default function AbilitiesStep({ draft, update }: StepProps) {
  const dice = useDice()
  // номер выбранной карточки значения (броска или числа стандартного набора)
  const [pickedSlot, setPickedSlot] = useState<number | null>(null)
  const [diceError, setDiceError] = useState<string | null>(null)

  const racial = useMemo(() => racialBonuses(draft), [draft])
  // предыстория 2024 повышает характеристики по выбору; у 2014 — нет
  const bgOpts = useMemo(() => backgroundAsiOptions(draft.background), [draft.background])
  const bgBonus = useMemo(() => backgroundBonuses(draft.background, draft.backgroundAsi), [draft.background, draft.backgroundAsi])
  const originNote = originAsiNote({
    racial,
    raceFlexible: hasFlexibleBoosts(draft.subrace?.replaces_race ? draft.subrace : draft.race),
    hasRace: !!draft.race,
    hasBackground: !!draft.background,
    background: draft.background,
  })
  const usesPool = draft.abilityMethod === 'roll' || draft.abilityMethod === 'array'
  const spent = pointBuySpent(draft.baseScores)
  const scores = useMemo(() => finalScores(draft), [draft])
  // навыки, которые уже даёт выбранное: класс (решения 1 уровня) и предыстория
  const proficient = useMemo(
    () =>
      new Set([
        ...draft.levels.flatMap((l) => l.skills),
        ...skillKeysFromNames(draft.background?.skill_proficiencies),
      ]),
    [draft.levels, draft.background],
  )
  const assigned = (key: AbilityName) => !usesPool || draft.baseScores[key] != null

  const rolls = draft.abilityRolls
  // карточки значений: броски с костями или числа стандартного набора
  const slotTotals = draft.abilityMethod === 'roll' ? rolls.map((r) => r.total) : STANDARD_ARRAY
  const owners = slotOwners(slotTotals, draft.baseScores)
  const picked = pickedSlot != null && owners[pickedSlot] == null ? slotTotals[pickedSlot] : null

  const setMethod = (method: AbilityMethod) => {
    setPickedSlot(null)
    setDiceError(null)
    const blank = Object.fromEntries(ABILITY_KEYS.map((k) => [k, null])) as Record<
      AbilityName,
      number | null
    >
    if (method === 'array') {
      update({
        abilityMethod: method,
        baseScores: blank,
        rolledPool: [...STANDARD_ARRAY],
        abilityRolls: [],
      })
      return
    }
    if (method === 'pointbuy') {
      const eight = Object.fromEntries(ABILITY_KEYS.map((k) => [k, 8])) as Record<
        AbilityName,
        number | null
      >
      update({ abilityMethod: method, baseScores: eight, rolledPool: [], abilityRolls: [] })
      return
    }
    if (method === 'manual') {
      const ten = Object.fromEntries(ABILITY_KEYS.map((k) => [k, 10])) as Record<
        AbilityName,
        number | null
      >
      update({ abilityMethod: method, baseScores: ten, rolledPool: [], abilityRolls: [] })
      return
    }
    update({ abilityMethod: method, baseScores: blank, rolledPool: [], abilityRolls: [] })
  }

  const rollOne = useCallback(async () => {
    if (rolls.length >= MAX_ROLLS || dice.rolling) return
    setDiceError(null)
    try {
      const values = await dice.roll('4d6')
      const { total } = dropLowest(values)
      update({
        rolledPool: [...draft.rolledPool, total],
        abilityRolls: [...draft.abilityRolls, { values, total }],
      })
    } catch {
      // кости могли не подняться (WebGL) — честно говорим и оставляем ручной ввод
      setDiceError('Кости не отозвались. Выберите «Вручную» или попробуйте снова.')
    }
  }, [dice, draft.rolledPool, draft.abilityRolls, rolls.length, update])

  const resetRolls = () => {
    setPickedSlot(null)
    update({
      rolledPool: [],
      abilityRolls: [],
      baseScores: Object.fromEntries(ABILITY_KEYS.map((k) => [k, null])) as Record<
        AbilityName,
        number | null
      >,
    })
  }

  /** Кладёт выбранное из пула значение в характеристику, прежнее возвращает в пул */
  const place = (ability: AbilityName) => {
    if (picked == null) return
    const pool = [...draft.rolledPool]
    const at = pool.indexOf(picked)
    if (at === -1) return
    pool.splice(at, 1)

    const previous = draft.baseScores[ability]
    if (previous != null) pool.push(previous)

    update({
      rolledPool: pool,
      baseScores: { ...draft.baseScores, [ability]: picked },
    })
    setPickedSlot(null)
  }

  /** Клик по карточке: свободную — выбрать/снять выбор, назначенную — вернуть */
  const clickSlot = (index: number) => {
    const owner = owners[index]
    if (owner) {
      unplace(owner)
      setPickedSlot(null)
      return
    }
    setPickedSlot(pickedSlot === index ? null : index)
  }

  /** Снимает значение с характеристики обратно в пул */
  const unplace = (ability: AbilityName) => {
    const value = draft.baseScores[ability]
    if (value == null) return
    update({
      rolledPool: [...draft.rolledPool, value],
      baseScores: { ...draft.baseScores, [ability]: null },
    })
  }

  const adjust = (ability: AbilityName, delta: number) => {
    const current = scoreOf(draft.baseScores, ability)
    const next = current + delta
    if (draft.abilityMethod === 'pointbuy') {
      if (next < 8 || next > 15) return
      const cost = (POINT_BUY_COST[next] ?? 0) - (POINT_BUY_COST[current] ?? 0)
      if (spent + cost > POINT_BUY_BUDGET) return
    } else if (next < 1 || next > 20) {
      return
    }
    update({ baseScores: { ...draft.baseScores, [ability]: next } })
  }

  const poolLeft = draft.rolledPool.length
  const hint =
    poolLeft === 0
      ? 'Всё распределено — нажмите на карточку, чтобы вернуть значение'
      : picked != null
        ? `Теперь нажмите на характеристику, чтобы положить ${picked}`
        : 'Выберите карточку, затем нажмите на характеристику'

  return (
    <div className="cw-step">
      <StepHeader
        title="Из чего ты сделан?"
        lead="Бонусы расы и предыстории добавляются поверх, а навыки справа сразу пересчитываются."
      />

      {bgOpts && <BackgroundAsiPanel key={draft.background?.id} draft={draft} update={update} opts={bgOpts} />}
      <OriginAsiHint note={originNote} />

      <div className="cw-methods" role="tablist" aria-label="Способ получения характеристик">
        {METHODS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={draft.abilityMethod === m.id}
            className={`cw-method${draft.abilityMethod === m.id ? ' is-active' : ''}`}
            onClick={() => setMethod(m.id)}
          >
            <span className="cw-method-label">{m.label}</span>
            <span className="cw-method-hint">{m.hint}</span>
          </button>
        ))}
      </div>

      {draft.abilityMethod === 'roll' && (
        <StepPanel className="cw-roll-panel">
          <div className="cw-roll-actions">
            <Button
              variant="primary"
              className="cw-roll-btn"
              onClick={() => void rollOne()}
              disabled={rolls.length >= MAX_ROLLS || dice.rolling}
            >
              <Dices aria-hidden="true" />
              {dice.rolling
                ? 'Кости катятся…'
                : rolls.length >= MAX_ROLLS
                  ? 'Все шесть брошены'
                  : `Бросить 4к6 (${rolls.length + 1} из ${MAX_ROLLS})`}
            </Button>
            {rolls.length > 0 && (
              <Button variant="secondary" onClick={resetRolls}>
                <RotateCcw aria-hidden="true" /> Перебросить всё
              </Button>
            )}
          </div>

          {diceError && <p className="auth-error">{diceError}</p>}

          {rolls.length > 0 && <p className="cw-pool-label">{hint}</p>}
          <div className="cw-rollslots">
            {Array.from({ length: MAX_ROLLS }, (_, i) =>
              rolls[i] ? (
                <ValueSlot
                  key={i}
                  index={i}
                  total={rolls[i].total}
                  values={rolls[i].values}
                  owner={owners[i]}
                  picked={pickedSlot === i}
                  onClick={() => clickSlot(i)}
                />
              ) : (
                <EmptySlot key={i} index={i} rolling={dice.rolling && i === rolls.length} />
              ),
            )}
          </div>
        </StepPanel>
      )}

      {draft.abilityMethod === 'pointbuy' && (
        <PointsPanel spent={spent} scores={draft.baseScores} />
      )}

      {draft.abilityMethod === 'array' && (
        <StepPanel className="cw-roll-panel">
          <p className="cw-pool-label">{hint}</p>
          <div className="cw-rollslots">
            {STANDARD_ARRAY.map((value, i) => (
              <ValueSlot
                key={i}
                index={i}
                total={value}
                values={null}
                owner={owners[i]}
                picked={pickedSlot === i}
                onClick={() => clickSlot(i)}
              />
            ))}
          </div>
        </StepPanel>
      )}

      <div className="cw-ab-layout">
        <div className="cw-abilities">
          {ABILITY_KEYS.map((key) => {
            const label = ABILITY_LABELS[key]
            const base = draft.baseScores[key]
            const raceBonus = racial[key] ?? 0
            const bgBonusHere = bgBonus[key] ?? 0
            const total = Math.min(20, (base ?? 8) + raceBonus + bgBonusHere)
            const empty = usesPool && base == null

            return (
              <div
                key={key}
                className={`cw-ability${empty ? ' is-empty' : ''}${picked != null && usesPool ? ' is-droppable' : ''}`}
              >
                <span className="cw-ability-name">{label.label}</span>

                {usesPool ? (
                  <button
                    type="button"
                    className="cw-ability-slot"
                    onClick={() => (picked != null ? place(key) : unplace(key))}
                    disabled={base == null && picked == null}
                    title={
                      picked != null
                        ? `Положить ${picked}`
                        : base != null
                          ? 'Вернуть значение на карточку'
                          : 'Сначала выберите карточку'
                    }
                  >
                    {base ?? '—'}
                    {base != null && <Undo2 aria-hidden="true" className="cw-ability-undo" />}
                  </button>
                ) : (
                  <div className="cw-ability-stepper">
                    <button type="button" onClick={() => adjust(key, -1)} aria-label="Меньше">
                      −
                    </button>
                    <span className="cw-ability-slot is-static">{scoreOf(draft.baseScores, key)}</span>
                    <button type="button" onClick={() => adjust(key, 1)} aria-label="Больше">
                      +
                    </button>
                  </div>
                )}

                <span className="cw-ability-total">
                  {raceBonus > 0 && <i className="cw-ability-bonus">+{raceBonus} от расы</i>}
                  {bgBonusHere > 0 && <i className="cw-ability-bonus">+{bgBonusHere} от предыстории</i>}
                  <b>{total}</b>
                  <em>{formatMod(abilityMod(total))}</em>
                </span>
              </div>
            )
          })}
        </div>

        <SkillsPanel
          scores={scores}
          assigned={assigned}
          proficient={proficient}
          pb={proficiencyBonus(draft.targetLevel)}
        />
      </div>

      <div className="cw-card-chips cw-abilities-foot">
        {Object.entries(racial).map(([k, v]) => (
          <FactChip key={k}>
            {ABILITY_RU[k] ?? k} +{v} от расы
          </FactChip>
        ))}
        {Object.entries(bgBonus).map(([k, v]) => (
          <FactChip key={`bg-${k}`}>
            {ABILITY_LABELS[k as AbilityName].label} +{v} от предыстории
          </FactChip>
        ))}
      </div>
    </div>
  )
}
