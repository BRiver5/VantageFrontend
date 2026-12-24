/**
 * Выбранное действие: кого и как им наводят, шанс попасть и что уйдёт на сервер. Чистая логика под тесты;
 * состояние — в useDeed.
 */
import type { SpellMechanics } from '../../api'
import { targetingOf } from '../../maps/aim'
import type { SpellTargeting } from '../../maps/types'
import type { CombatActionRequest, CombatantView } from '../../types/rooms'
import { isFullCreature } from '../../types/rooms'
import { normDice, type Preset } from './actionPresets'
import type { BasicKey } from './hud/heroView'

export type Targeting =
  /** фигура на карте: целей выбирает сервер */
  | { kind: 'area'; aim: SpellTargeting }
  /** нажать на цели; repeat — в одну цель можно несколько раз (снаряды) */
  | { kind: 'pick'; max: number; repeat: boolean }
  /** на себя, призыв, рассказ: подтверждают кнопкой */
  | { kind: 'none'; self: boolean }

const ANY = 30

export function targetingFor(p: Preset, onMap: boolean): Targeting {
  const m = p.mech
  if (!m) return p.self ? { kind: 'none', self: true } : { kind: 'pick', max: p.look === 'spell' ? ANY : 1, repeat: false }
  const aim = onMap ? targetingOf(m) : null
  if (aim) return { kind: 'area', aim }
  if (m.projectiles) return { kind: 'pick', max: m.projectiles.count, repeat: true }
  if (m.area) return { kind: 'pick', max: ANY, repeat: false }
  if (m.targets?.kind === 'self' || (m.range.kind === 'self' && !m.targets)) return { kind: 'none', self: true }
  const acts = !!(m.attack || m.save || m.damage.length || m.heal || m.temp_hp || m.effect)
  if (!acts || m.summons?.length) return { kind: 'none', self: false }
  const n = m.targeting?.max_targets ?? m.targets?.count
  return { kind: 'pick', max: n === 'any' ? ANY : (n ?? 1), repeat: false }
}

/** Стихия заклинания — ключ палитры карты */
export const elementOf = (m: SpellMechanics | null | undefined, chosen?: string | null): string => {
  const t = m?.damage[0]?.type ?? m?.projectiles?.damage.type
  const type = t === 'choice' ? chosen : t
  return type ?? (m?.heal || m?.temp_hp ? 'heal' : 'arcane')
}

/** КД цели, если зритель её знает */
export const acOf = (c: CombatantView): number | null =>
  c.card?.ac ?? (c.creature ? ((isFullCreature(c.creature) ? c.creature.snapshot.ac : c.creature.ac) ?? null) : null)

/** Шанс попасть: 1 всегда мимо, 20 всегда в цель */
export function hitChance(bonus: number, ac: number, adv?: 'adv' | 'dis' | null): number {
  const p = Math.max(0.05, Math.min(0.95, (21 + bonus - ac) / 20))
  return adv === 'adv' ? 1 - (1 - p) ** 2 : adv === 'dis' ? p * p : p
}

/** Нажали на цель: добавить, снять или заменить */
export function togglePick(picks: readonly string[], id: string, t: { max: number; repeat: boolean }): string[] {
  if (t.repeat) return picks.length < t.max ? [...picks, id] : [...picks.slice(1), id]
  if (picks.includes(id)) return picks.filter((x) => x !== id)
  return t.max === 1 ? [id] : [...picks, id].slice(-t.max)
}

export const countPicks = (picks: readonly string[]): Record<string, number> => picks.reduce<Record<string, number>>((o, id) => ({ ...o, [id]: (o[id] ?? 0) + 1 }), {})

type Body = Omit<CombatActionRequest, 'actor_combatant_id'>

/** Удар оружием, приём существа, заклинание без разобранной механики */
export function presetAction(p: Preset, targets: string[], o: { advantage?: 'adv' | 'dis' | null; slot?: CombatActionRequest['slot']; dc?: number }): Body {
  const dc = p.dc ?? o.dc
  return {
    kind: p.look === 'spell' ? 'spell' : 'attack',
    label: p.name,
    target_ids: targets,
    ...(p.dice ? { damage: [{ dice: normDice(p.dice), type: p.type || null }] } : {}),
    ...(p.heal ? { heal_dice: normDice(p.heal) } : {}),
    ...(p.bonus != null ? { attack_bonus: p.bonus } : {}),
    ...(o.advantage ? { advantage: o.advantage } : {}),
    ...(p.save && dc != null ? { save: { ability: p.save.ability, dc, half_on_success: p.save.half } } : {}),
    ...(o.slot ? { slot: o.slot } : {}),
    ...(p.conc || p.saveEnds
      ? {
          effect: {
            label: p.name,
            modifiers: [],
            expires: p.saveEnds ? ('save_ends' as const) : ('never' as const),
            rounds_left: null,
            concentration: !!p.conc,
            ...(p.saveEnds ? { save_ability: p.saveEnds, save_dc: dc ?? 10 } : {}),
          },
        }
      : {}),
    marks: p.bonusAction ? 'bonus' : 'action',
  }
}

/** Приёмы, доступные каждому. Толчок и захват — спасбросок цели против Сл 8 + Сила + мастерство */
export function basicAction(key: BasicKey, self: string, targets: string[], grip: number): Body {
  const mark = { marks: 'action' as const }
  const effect = (label: string, expires: 'turn_start' | 'turn_end') => ({ label, modifiers: [], expires, rounds_left: null, concentration: false })
  switch (key) {
    case 'dash':
      return { kind: 'ability', label: 'Рывок', target_ids: [], dash: true, ...mark }
    case 'dodge':
      return { kind: 'ability', label: 'Уклонение', target_ids: [self], effect: effect('Уклонение', 'turn_start'), ...mark }
    case 'disengage':
      return { kind: 'ability', label: 'Отход', target_ids: [self], effect: effect('Отход', 'turn_end'), ...mark }
    case 'help':
      return { kind: 'ability', label: 'Помощь', target_ids: targets, effect: effect('Помощь', 'turn_start'), ...mark }
    case 'push':
    case 'grab':
      return {
        kind: 'ability',
        label: key === 'push' ? 'Толчок' : 'Захват',
        target_ids: targets,
        save: { ability: 'str', dc: 8 + grip, half_on_success: false },
        effect: { label: key === 'push' ? 'Сбит с ног' : 'Схвачен', modifiers: [], expires: 'never', rounds_left: null, concentration: false },
        ...mark,
      }
  }
}
