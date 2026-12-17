/**
 * Что бой показывает на фигурах (BattleScene): вылетающие числа, тряска и падение, хиты целей до кубика,
 * просьбы о спасброске концентрации и их итог. Всё — по событиям комнаты, действия строго по очереди.
 */
import { useRef, useState } from 'react'
import { playForcedRoll, type ForcedDie } from '../../../dice/diceControl'
import type { CombatActionResult, CombatantView, ConcentrationCheck, ConcentrationSave, SaveEndsResult } from '../../../types/rooms'
import { useRoomEvents } from '../../RoomProvider'
import { type Floater, type Held, dealtBy, diceOf, impactOf, landed, verdictOf, wait } from './combatMath'

/** combatants — участники боя на экране сейчас (data.combat.combatants) */
export function useBattleFx(combatants: CombatantView[] | undefined) {
  const [floaters, setFloaters] = useState<Record<string, Floater[]>>({})
  const [anims, setAnims] = useState<Record<string, string>>({})
  const [lastAction, setLastAction] = useState<string | null>(null)
  const [held, setHeld] = useState<Held>({})
  const actionQueue = useRef<Promise<void>>(Promise.resolve())

  const showFloat = (id: string, list: Floater[], anim: string) => {
    if (list.length > 0) {
      setFloaters((f) => ({ ...f, [id]: [...(f[id] ?? []), ...list] }))
      setTimeout(() => setFloaters((f) => ({ ...f, [id]: (f[id] ?? []).filter((x) => !list.includes(x)) })), 2300)
    }
    if (anim) {
      setAnims((a) => ({ ...a, [id]: anim }))
      setTimeout(() => setAnims((a) => ({ ...a, [id]: a[id] === anim ? '' : a[id] })), 680)
    }
  }

  /**
   * Сервер считает всё разом, а показываем как за столом: сначала d20, вердикт,
   * и только при попадании кости урона. Хиты целей держим до этого момента, иначе
   * дуга выдала бы исход раньше кубика.
   */
  const playAction = async (res: CombatActionResult) => {
    const targets = res.targets ?? []
    const animate = document.visibilityState === 'visible' && !res.secret
    const roll = async (dice: ForcedDie[]) => {
      if (animate && dice.length > 0) await playForcedRoll({ dice: dice.slice(0, 12) }).catch(() => undefined)
    }
    try {
      showFloat(res.actor_combatant_id, [], 'lunge')
      await roll(targets.flatMap((t) => diceOf(t.attack ?? t.save)))
      for (const t of targets) {
        showFloat(t.combatant_id, verdictOf(t, `${res.action_id}-${t.combatant_id}`), t.attack && !t.hit ? 'dodge' : '')
      }
      const hits = targets.filter((t) => landed(t) && t.damage.length > 0)
      if (hits.length > 0 && animate) {
        await wait(targets.some((t) => t.attack || t.save) ? 700 : 0)
        await roll(hits.flatMap((t) => t.damage.flatMap((d) => diceOf(d.roll))))
      }
      for (const t of targets) {
        const hurt = dealtBy(t) > 0 && landed(t)
        setHeld((h) => Object.fromEntries(Object.entries(h).filter(([k]) => k !== t.combatant_id)))
        showFloat(t.combatant_id, impactOf(t, `${res.action_id}-${t.combatant_id}`), t.crit && hurt ? 'crit' : hurt ? 'hit' : t.healed ? 'heal' : '')
      }
    } finally {
      const ids = new Set(targets.map((t) => t.combatant_id))
      setHeld((h) => Object.fromEntries(Object.entries(h).filter(([k]) => !ids.has(k))))
    }
  }

  const [concChecks, setConcChecks] = useState<ConcentrationCheck[]>([])

  // концентрация и «до успешного спасброска»: просьба бросить и итог над фигурой
  useRoomEvents((msg) => {
    const fresh = !msg.ts || Date.now() - Date.parse(msg.ts) < 20000
    if (msg.type === 'combat.concentration_check') {
      const p = msg.payload as ConcentrationCheck
      if (fresh) setConcChecks((list) => [...list.filter((x) => x.combatant_id !== p.combatant_id), p])
      return
    }
    if (msg.type === 'combat.concentration_save') {
      const p = msg.payload as ConcentrationSave
      setConcChecks((list) => list.filter((x) => x.combatant_id !== p.combatant_id))
      if (!fresh) return
      const show = () =>
        showFloat(
          p.combatant_id,
          [{ id: `conc-${msg.seq}`, text: p.success ? 'Концентрация удержана' : 'Концентрация потеряна', tone: p.success ? 'save' : 'miss', delay: 0 }],
          p.success ? '' : 'hit',
        )
      const dice = diceOf(p.roll)
      actionQueue.current = actionQueue.current
        .then(() => (document.visibilityState === 'visible' && dice.length ? playForcedRoll({ dice }).then(show, show) : show()))
        .catch(() => undefined)
      return
    }
    if (msg.type === 'combat.save_ends') {
      const p = msg.payload as SaveEndsResult
      if (fresh)
        showFloat(
          p.combatant_id,
          [{ id: `se-${msg.seq}`, text: p.success ? `Стряхивает: ${p.effect}` : `Всё ещё: ${p.effect}`, tone: p.success ? 'save' : 'fx', delay: 0 }],
          '',
        )
      return
    }
    if (msg.type !== 'combat.action') return
    const res = msg.payload as CombatActionResult
    setLastAction(res.action_id)
    // здесь экран ещё прежний: запоминаем, как цели выглядели до удара
    const before = new Map((combatants ?? []).map((c) => [c.id, c]))
    const keep: Held = {}
    for (const t of res.targets ?? []) {
      const c = before.get(t.combatant_id)
      if (c) keep[c.id] = { card: c.card, creature: c.creature, defeated: c.defeated }
    }
    setHeld((h) => ({ ...keep, ...h }))
    // действия идут строго по очереди, кости не должны наезжать друг на друга
    actionQueue.current = actionQueue.current.then(() => playAction(res)).catch(() => undefined)
  })

  return { floaters, anims, lastAction, setLastAction, held, concChecks, setConcChecks }
}
