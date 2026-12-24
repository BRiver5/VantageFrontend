/**
 * Действие от выбора до броска: значок на панели (или заклинание из листа) → наведение на карте или
 * целях → подтверждение. Правила считает сервер: предпросмотр даёт фигуру, задетых и шансы.
 * В бою действие идёт в бой, вне боя — по карте, без карты — обычным броском.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fieldAction, fieldCast, fieldPreview } from '../../maps/api'
import { aimColor } from '../../maps/aim'
import type { AimSpec } from '../../maps/aimShape'
import type { AimRequest } from '../../maps/types'
import type { CastPreview, CastRequest, CombatActionRequest, CombatantView, FixedRolls } from '../../types/rooms'
import { useRoom } from '../RoomProvider'
import { castFromSheet, castPreview, castSpell, combatAction, rollInRoom } from '../roomsApi'
import { normDice, type Preset } from './actionPresets'
import { errText } from './battle/combatMath'
import { slotFor, type HeroKit, type SlotPick } from './battle/heroKit'
import { acOf, basicAction, countPicks, elementOf, hitChance, presetAction, targetingFor, togglePick, type Targeting } from './deed'
import type { BasicKey } from './hud/heroView'
import { fieldMode } from './units'

export type Deed =
  | { kind: 'preset'; key: string; title: string; icon: string; preset: Preset; targeting: Targeting }
  | { kind: 'basic'; key: string; title: string; icon: string; basic: BasicKey; targeting: Targeting }
  /** своё действие: числа впишут в форме, цели — на поле */
  | { kind: 'own'; key: string; title: string; icon: string; targeting: Targeting }

export interface DeedOptions {
  slot: SlotPick | null
  damageType: string | null
  advantage: 'adv' | 'dis' | null
  ritual: boolean
  repeat: boolean
  summonCount: number
  summonRef: { id: string; name: string } | null
  manual: boolean
  fixed: FixedRolls
  secret: boolean
}
const FRESH: DeedOptions = {
  slot: null, damageType: null, advantage: null, ritual: false, repeat: false,
  summonCount: 1, summonRef: null, manual: false, fixed: {}, secret: false,
}

const aimKey = (a: AimRequest | null | undefined) => (a ? `${a.x ?? ''},${a.y ?? ''},${a.angle_deg ?? ''}` : '')

export function useDeed({ units, actor, kit, reaction, grip }: {
  units: CombatantView[]
  actor: CombatantView | undefined
  kit: HeroKit
  /** не свой ход: действие уходит реакцией */
  reaction: boolean
  /** Сила + мастерство: Сл толчка и захвата */
  grip: number
}) {
  const { data, roomId, isDm } = useRoom()
  const mode = data ? fieldMode(data) : 'table'
  const map = data?.activeMap ?? null
  const combatId = mode === 'combat' ? data!.combat!.id : null
  const [deed, setDeed] = useState<Deed | null>(null)
  const [picks, setPicks] = useState<string[]>([])
  const [hover, setHover] = useState<string | null>(null)
  const [aim, setAim] = useState<AimRequest | null>(null)
  const [opts, setOpts] = useState<DeedOptions>(FRESH)
  const [preview, setPreview] = useState<{ data: CastPreview; aim: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const patch = useCallback((p: Partial<DeedOptions>) => setOpts((o) => ({ ...o, ...p })), [])

  const cancel = useCallback(() => {
    setDeed(null)
    setPicks([])
    setHover(null)
    setAim(null)
    setPreview(null)
    setOpts(FRESH)
  }, [])

  // действующий сменился (ход ушёл) — наведение снимаем
  const actorId = actor?.id
  useEffect(() => cancel(), [actorId, mode, cancel])

  const mech = deed?.kind === 'preset' ? (deed.preset.mech ?? null) : null
  const choices = mech?.damage.find((d) => d.type === 'choice')?.choices ?? []
  const element = elementOf(mech, opts.damageType)

  const start = (d: Omit<Extract<Deed, { kind: 'preset' }>, 'kind' | 'targeting'> | Omit<Extract<Deed, { kind: 'basic' }>, 'kind' | 'targeting'> | { own: true; title: string; icon: string }, slot?: SlotPick | null) => {
    setPicks([])
    setHover(null)
    setAim(null)
    setPreview(null)
    setError(null)
    if ('own' in d) {
      setOpts(FRESH)
      setDeed({ kind: 'own', key: 'own', title: d.title, icon: d.icon, targeting: { kind: 'pick', max: 30, repeat: false } })
      return
    }
    if ('basic' in d) {
      setOpts(FRESH)
      const single = d.basic === 'help' || d.basic === 'push' || d.basic === 'grab'
      setDeed({ ...d, kind: 'basic', targeting: single ? { kind: 'pick', max: 1, repeat: false } : { kind: 'none', self: true } })
      return
    }
    const p = d.preset
    const free = p.level ? (slot ?? slotFor(p.level, kit.slots)) : null
    setOpts({ ...FRESH, slot: free, ritual: !!p.level && !free && !!p.mech?.ritual, damageType: p.mech?.damage.find((x) => x.type === 'choice')?.choices?.[0] ?? null })
    setDeed({ ...d, kind: 'preset', targeting: targetingFor(p, mode !== 'table' && !!map) })
  }

  /* ---------- запрос сотворения ---------- */

  const spellName = deed?.kind === 'preset' ? (deed.preset.spellName ?? deed.preset.name) : ''
  const castBody = useCallback(
    (targets: string[], at: AimRequest | null): Omit<CastRequest, 'actor_combatant_id'> => ({
      spell_name: spellName,
      ...(opts.slot && (mech?.level ?? 0) > 0 && !opts.ritual && !opts.repeat ? { slot_level: opts.slot.level, pool: opts.slot.pool } : {}),
      target_ids: [...new Set(targets)],
      ...(opts.ritual ? { ritual: true } : {}),
      ...(opts.repeat ? { repeat: true } : {}),
      ...(opts.damageType ? { damage_type: opts.damageType } : {}),
      ...(opts.advantage ? { advantage: opts.advantage } : {}),
      ...(mech?.projectiles && targets.length ? { projectiles: countPicks(targets) } : {}),
      ...(mech?.summons?.some((s) => s.choose_count) ? { summon_count: opts.summonCount } : {}),
      ...(opts.summonRef ? { summon_ref: opts.summonRef.id } : {}),
      ...(at ? { aim: at } : {}),
    }),
    [spellName, mech, opts],
  )

  const targeting = deed?.targeting
  const selfOnly = targeting?.kind === 'none' && targeting.self
  // под курсором — уже почти цель: шанс виден до нажатия
  const looking = useMemo(() => {
    if (selfOnly && actorId) return [actorId]
    return hover && !picks.includes(hover) ? [...picks, hover] : picks
  }, [selfOnly, actorId, hover, picks])

  const seq = useRef(0)
  useEffect(() => {
    if (!mech || !actorId || mode === 'table') return
    const my = ++seq.current
    const key = aimKey(aim)
    const t = setTimeout(() => {
      const body = castBody(looking, aim)
      const req = combatId
        ? castPreview(roomId, combatId, { ...body, actor_combatant_id: actorId })
        : fieldPreview(roomId, map!.id, { ...body, caster_token_id: actorId })
      req.then(
        (p) => my === seq.current && setPreview({ data: p, aim: key }),
        () => undefined,
      )
    }, 130)
    return () => clearTimeout(t)
    // карта меняется на каждый шаг — нужен только её id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mech, actorId, mode, combatId, map?.id, castBody, looking, aim, roomId])

  /* ---------- отправка ---------- */

  const run = async (fn: () => Promise<unknown>, keep = false) => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      await fn()
      if (!keep) cancel()
    } catch (e) {
      setError(errText(e))
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  /** Любое действие без заклинания: бой, карта или просто кости на столе */
  const send = async (body: Omit<CombatActionRequest, 'actor_combatant_id'>) => {
    if (!actor) return
    const full = { ...body, ...(isDm && opts.secret ? { secret: true } : {}) }
    if (combatId) return combatAction(roomId, combatId, { ...full, actor_combatant_id: actor.id, ...(reaction ? { as_reaction: true, marks: undefined } : {}) })
    if (mode === 'map') return fieldAction(roomId, map!.id, { ...full, caster_token_id: actor.id })
    const cid = actor.card?.id ?? null
    const visibility = opts.secret ? ('dm' as const) : ('public' as const)
    const say = (expression: string, label: string, extra: object = {}) => rollInRoom(roomId, { expression, label, character_id: cid, visibility, ...extra })
    if (full.attack_bonus != null) {
      await say(`1d20${full.attack_bonus < 0 ? '-' : '+'}${Math.abs(full.attack_bonus)}`, full.label ?? 'Атака', { mode: full.advantage ?? null, kind: 'attack' })
    }
    for (const d of full.damage ?? []) await say(normDice(d.dice).replace('−', '-'), `${full.label ?? 'Урон'}: урон`)
    if (full.heal_dice) await say(full.heal_dice, full.label ?? 'Лечение')
  }

  const commit = (o: { picks?: string[]; aim?: AimRequest } = {}) => {
    if (!deed || !actor || deed.kind === 'own') return
    const targets = o.picks ?? (selfOnly ? [actor.id] : picks)
    const at = o.aim ?? aim
    void run(async () => {
      if (deed.kind === 'basic') return send(basicAction(deed.basic, actor.id, targets, grip))
      const p = deed.preset
      if (!p.mech) {
        const fixed = opts.manual ? { fixed: opts.fixed } : {}
        return send({ ...presetAction(p, targets, { advantage: opts.advantage, slot: opts.slot, dc: kit.hints.dc }), ...fixed })
      }
      const body = {
        ...castBody(targets, at),
        mode: opts.manual ? ('manual' as const) : ('auto' as const),
        ...(opts.manual ? { fixed: opts.fixed } : {}),
        ...(isDm && opts.secret ? { secret: true } : {}),
      }
      if (combatId) return castSpell(roomId, combatId, { ...body, actor_combatant_id: actor.id })
      if (mode === 'map') return fieldCast(roomId, map!.id, { ...body, caster_token_id: actor.id })
      return castFromSheet(roomId, actor.card!.id, {
        spell_name: body.spell_name,
        slot_level: body.slot_level,
        pool: body.pool,
        ritual: body.ritual,
        repeat: body.repeat,
        damage_type: body.damage_type,
        summon_count: body.summon_count,
        target: targets.length === 1 && targets[0] === actor.id ? 'self' : 'other',
      })
    })
  }

  /** Нажали на участника (жетон, портрет, фигуру). true — нажатие забрало наведение */
  const pick = (id: string): boolean => {
    if (!deed) return false
    if (deed.targeting.kind !== 'pick') return deed.targeting.kind === 'none'
    const u = units.find((x) => x.id === id)
    if (!u) return true
    const t = deed.targeting
    const max = t.repeat ? (preview?.data.spell.projectiles?.count ?? t.max) : (preview?.data.spell.max_targets ?? t.max)
    const next = togglePick(picks, id, { max, repeat: t.repeat })
    setPicks(next)
    // одна цель или набралось сколько нужно — бьём сразу, если не вписывают кости руками
    if (deed.kind !== 'own' && !opts.manual && next.length === max && next.includes(id)) commit({ picks: next })
    return true
  }

  useEffect(() => {
    if (!deed) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.ui-modal-layer, .tb-layer')) return
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [deed, cancel])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  /* ---------- что показать на поле ---------- */

  const aimSpec = useMemo<(AimSpec & { element: string }) | null>(
    () =>
      targeting?.kind === 'area' && actorId && mech
        ? { targeting: targeting.aim, casterCombatantId: actorId, color: aimColor(mech), spell: spellName, element }
        : null,
    [targeting, actorId, mech, spellName, element],
  )

  const chances = useMemo<Record<string, number>>(() => {
    if (!deed) return {}
    if (mech) return Object.fromEntries((preview?.data.targets ?? []).filter((t) => t.kind !== 'auto').map((t) => [t.combatant_id, t.chance]))
    if (deed.kind !== 'preset') return {}
    const p = deed.preset
    if (p.bonus == null) return {}
    return Object.fromEntries(
      units.flatMap((u) => {
        const ac = acOf(u)
        return ac == null || !looking.includes(u.id) ? [] : [[u.id, hitChance(p.bonus!, ac, opts.advantage)]]
      }),
    )
  }, [deed, mech, preview, units, opts.advantage, looking])

  /** кого обвести: выбранные и тот, что под курсором */
  const struck = useMemo<Record<string, string>>(() => {
    if (!deed || targeting?.kind === 'area') return {}
    return Object.fromEntries(
      looking.flatMap((id) => {
        const u = units.find((x) => x.id === id)
        return u ? [[id, id === actorId ? 'self' : u.side === actor?.side ? 'ally' : 'enemy']] : []
      }),
    )
  }, [deed, targeting, looking, units, actorId, actor?.side])

  const fresh = preview && preview.aim === aimKey(aim) ? (preview.data.aim ?? null) : null
  return {
    deed, picks, hover, aim, opts, preview: preview?.data ?? null, error, busy, mech, choices, element, mode,
    aimSpec,
    /** ответ сервера про фигуру — только если он про нынешнее положение */
    aimInfo: fresh,
    chances, struck, selfOnly,
    start, cancel, patch, pick, commit, send, setPicks, setHover, setAim, setError, run,
  }
}
export type DeedApi = ReturnType<typeof useDeed>
