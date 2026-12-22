/**
 * Существо: броски у записей статблока — попадание (к20 + бонус) и урон по разобранной атаке
 * или спасброску (Creature.attacks / save_effects). Результат — всплывающий RollToast панели.
 */
import { useCallback, useState } from 'react'
import { Axe, Biohazard, Brain, Droplets, Flame, Hammer, Hexagon, Skull, Snowflake, Sun, Sword, Volume2, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CreatureAttack, CreatureDamage, CreatureSaveEffect, CreatureUse } from '../api'
import { DieChipIcon } from '../dice/diceAssets'
import { parseDice, signed, useCreatureDice } from './dice'
import type { BoardRoll, DamagePart } from './BoardParts'

/** код вида урона (app.rules.codes) -> значок */
const DAMAGE_CODE_ICONS: Record<string, LucideIcon> = {
  bludgeoning: Hammer,
  piercing: Sword,
  slashing: Axe,
  acid: Droplets,
  cold: Snowflake,
  fire: Flame,
  force: Hexagon,
  lightning: Zap,
  necrotic: Skull,
  poison: Biohazard,
  psychic: Brain,
  radiant: Sun,
  thunder: Volume2,
}

const SAVE_SHORT: Record<string, string> = {
  strength: 'Сил',
  dexterity: 'Лов',
  constitution: 'Тел',
  intelligence: 'Инт',
  wisdom: 'Мдр',
  charisma: 'Хар',
}

/** основной урон с костями: без условного «если…» и альтернатив через «или» */
const mainDamage = (list: CreatureDamage[] | null | undefined) =>
  (list ?? []).flatMap((d) => {
    const dice = !d.conditional ? parseDice(d.dice) : null
    return dice ? [{ ...dice, d }] : []
  })

/** «2к10 + 8» */
const formulaOf = (n: number, sides: number, bonus: number) => `${n}к${sides}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''}`

export type StatblockRoller = ReturnType<typeof useStatblockRoller>

export function useStatblockRoller() {
  const [roll, setRoll] = useState<BoardRoll | null>(null)
  const clearRoll = useCallback(() => setRoll(null), [])
  const dice = useCreatureDice()

  const hit = async (label: string, bonus: number) => {
    const values = await dice.roll(1, 20)
    if (values) setRoll((prev) => ({ id: (prev?.id ?? 0) + 1, label, bonus, die: values[0] }))
  }

  const damage = async (label: string, list: CreatureDamage[] | null | undefined) => {
    const parts = mainDamage(list)
    if (!parts.length) return
    const values = await dice.rollGroups(parts.map((p) => ({ n: p.n, sides: p.sides })))
    if (!values) return
    const rolled: DamagePart[] = parts.map((p, i) => ({
      formula: `${p.n}к${p.sides}`,
      values: values[i],
      bonus: p.bonus,
      type: p.d.damage_type_label?.toLocaleLowerCase('ru') ?? null,
    }))
    const total = rolled.reduce((s, p) => s + Math.max(0, p.values.reduce((a, v) => a + v, 0) + p.bonus), 0)
    setRoll((prev) => ({ id: (prev?.id ?? 0) + 1, label, parts: rolled, total }))
  }

  const recharge = async (label: string, min: number) => {
    const values = await dice.roll(1, 6)
    if (values) setRoll((prev) => ({ id: (prev?.id ?? 0) + 1, label, recharge: { die: values[0], min } }))
  }

  /** случайный вариант записи: номер выпавшей грани (1…sides) или null, если бросок не состоялся */
  const pick = async (label: string, sides: number, nameOf: (n: number) => string): Promise<number | null> => {
    const values = await dice.roll(1, sides)
    if (!values) return null
    setRoll((prev) => ({ id: (prev?.id ?? 0) + 1, label, pick: { die: values[0], sides, name: nameOf(values[0]) } }))
    return values[0]
  }

  return { roll, clearRoll, hit, damage, recharge, pick, rolling: dice.rolling }
}

export function HitButton({ name, bonus, roller }: { name: string; bonus: number; roller: StatblockRoller }) {
  return (
    <button
      type="button"
      className="beast-roll-btn trait-roll"
      onClick={() => void roller.hit(`${name}, попадание`, bonus)}
      disabled={roller.rolling}
      title={`Бросок атаки: к20 ${signed(bonus)}`}
    >
      <DieChipIcon type={20} />
      <b>{signed(bonus)}</b>
    </button>
  )
}

export function DamageButton({ name, damage, roller }: { name: string; damage: CreatureDamage[] | null | undefined; roller: StatblockRoller }) {
  const parts = mainDamage(damage)
  if (!parts.length) return null
  const Icon = DAMAGE_CODE_ICONS[parts[0].d.damage_type ?? ''] ?? Flame
  const avg = parts.reduce((s, p) => s + (p.d.average ?? 0), 0)
  return (
    <button
      type="button"
      className="beast-roll-btn trait-roll"
      onClick={() => void roller.damage(`${name}, урон`, damage)}
      disabled={roller.rolling}
      title={`Бросок урона${avg ? ` (в среднем ${avg})` : ''}`}
    >
      <Icon aria-hidden="true" />
      <b>{parts.map((p) => formulaOf(p.n, p.sides, p.bonus)).join(' + ')}</b>
    </button>
  )
}

/** Порог перезарядки к6: из разобранного limited_uses, иначе из имени «(перезарядка 5–6)» */
export function rechargeMin(name: string, uses: CreatureUse | undefined): number | null {
  if (uses?.recharge_min) return uses.recharge_min
  const m = /перезарядка\s+(\d)/i.exec(name)
  return m ? Number(m[1]) : null
}

export function RechargeButton({ name, min, roller }: { name: string; min: number; roller: StatblockRoller }) {
  return (
    <button
      type="button"
      className="beast-roll-btn trait-roll"
      onClick={() => void roller.recharge(`${name.replace(/\s*\([^)]*\)\s*$/, '')}, перезарядка`, min)}
      disabled={roller.rolling}
      title={`Перезарядка: к6, нужно ${min} или больше`}
    >
      <DieChipIcon type={6} />
      <b>{min < 6 ? `${min}–6` : '6'}</b>
    </button>
  )
}

export function SaveMark({ ability, dc }: { ability?: string | null; dc?: number | null }) {
  if (dc == null) return null
  return (
    <span className="trait-dc" title="Сложность спасброска">
      Сл {dc}
      {ability && SAVE_SHORT[ability] ? ` ${SAVE_SHORT[ability]}` : ''}
    </span>
  )
}

/** Кнопки и метки у имени записи */
export function EntryRolls({ name, attack, save, roller }: { name: string; attack?: CreatureAttack; save?: CreatureSaveEffect; roller: StatblockRoller }) {
  if (attack) {
    return (
      <>
        {attack.attack_bonus != null && <HitButton name={name} bonus={attack.attack_bonus} roller={roller} />}
        <DamageButton name={name} damage={attack.damage} roller={roller} />
        <SaveMark ability={attack.save_ability} dc={attack.save_dc} />
      </>
    )
  }
  if (save) {
    return (
      <>
        <SaveMark ability={save.ability} dc={save.dc} />
        <DamageButton name={name} damage={save.damage} roller={roller} />
      </>
    )
  }
  return null
}
