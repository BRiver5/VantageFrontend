/** Журнал комнаты: подпись события для общего журнала и запись без повторов. */
import type {
  ConcentrationSave,
  SaveEndsResult,
  CombatActionResult,
  CombatView,
  DiceRollEvent,
  RoomEventMessage,
  RoomItem,
  RoomLogEntry,
  RoomRole,
  SharedNote,
} from '../types/rooms'
import { isEngineRoll, type RollPayload } from '../types/rooms'
import { drawnSummary } from './tables/logic'
import type { TableDrawn } from './tables/types'
import { ROLE_LABEL } from './perms/permissions'
import { formatCoins, formatCopper, type Coins } from './kb/money'
import type { RoomData } from './roomData'

/** Сколько записей журнала держим в памяти */
export const LOG_LIMIT = 300

type P = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const nameOf = (state: RoomData, id: string | null | undefined): string => {
  if (!id) return ''
  const card = state.characters.find((c) => c.id === id)
  if (card) return card.name
  const m = state.members.find((x) => x.user_id === id || x.room_character_id === id)
  return m?.display_name || m?.nickname || ''
}

const unitName = (state: RoomData, combatantId: string): string => {
  const c = state.combat?.combatants.find((x) => x.id === combatantId)
  const cr = c?.creature
  return c?.card?.name ?? (cr ? ('snapshot' in cr ? cr.display_name : cr.name) : '')
}

const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)

/** Грани кости для журнала: отброшенные (kh/kl/dh/dl) — в скобках */
const facesOf = (d: DiceRollEvent['dice'][number]) => d.rolls.map((v, i) => (d.dropped?.includes(i) ? `(${v})` : String(v))).join(', ')

export function rollSummary(r: DiceRollEvent): string {
  // прибавочные кости эффектов подписаны: «+ Благословение 1к4 [3]»
  const parts = r.dice.map(
    (d, i) => `${i === 0 ? (d.sign < 0 ? '−' : '') : d.sign < 0 ? '− ' : '+ '}${d.source ? `${d.source} ` : ''}${d.rolls.length}к${d.sides} [${facesOf(d)}]`,
  )
  return `${parts.join(' ')}${r.modifier ? ` ${signed(r.modifier)}` : ''} = ${r.total}`
}

/** Что показать в общем журнале; null — событие в журнал не идёт */
export function describeEvent(state: RoomData, msg: RoomEventMessage): RoomLogEntry | null {
  const p = (msg.payload ?? {}) as P
  const key = `${msg.seq ?? `t${msg.ts ?? ''}`}:${msg.type}`
  const base = { key, seq: msg.seq, ts: msg.ts ?? new Date().toISOString(), type: msg.type }
  const who = msg.actor?.label ?? null

  switch (msg.type) {
    case 'dice.rolled': {
      const roll = p as unknown as RollPayload
      if (isEngineRoll(roll)) {
        return {
          ...base,
          kind: 'roll',
          who: nameOf(state, roll.character_id) || who,
          text: `${roll.label}: ${roll.engine.dice} [${roll.engine.rolls.join(', ')}] = ${roll.engine.total}`,
        }
      }
      const hidden = roll.visibility && roll.visibility !== 'public' ? (roll.visibility === 'blind' ? 'вслепую · ' : 'скрыто · ') : ''
      return {
        ...base,
        kind: 'roll',
        who: nameOf(state, roll.character_id) || who,
        text: `${hidden}${roll.label || roll.expression}: ${rollSummary(roll)}`,
        roll,
      }
    }
    case 'dice.revealed': {
      const roll = p as unknown as DiceRollEvent
      if (!roll.dice) return null
      return {
        ...base,
        kind: 'roll',
        who: nameOf(state, roll.character_id) || who,
        text: `раскрыт бросок · ${roll.label || roll.expression}: ${rollSummary(roll)}`,
        roll: { ...roll, visibility: 'public' },
      }
    }
    case 'combat.effect_applied': {
      const label = (p.effect as { label?: string } | undefined)?.label ?? 'состояние'
      const names = ((p.targets ?? []) as { combatant_id: string }[]).map((t) => unitName(state, t.combatant_id)).filter(Boolean)
      return { ...base, kind: 'combat', who, text: `${label}: ${names.join(', ') || 'цели'}` }
    }
    case 'concentration.ended':
    case 'effect.ended': {
      const removed = ((p.removed ?? []) as { label?: string }[]).map((r) => r.label).filter(Boolean)
      const what = String(p.label ?? '').replace(/^концентрация:\s*/i, '')
      return {
        ...base,
        kind: 'combat',
        who,
        text: `${msg.type === 'concentration.ended' ? 'Концентрация прервана' : 'Действие закончилось'}${what ? `: ${what}` : ''}${removed.length ? ` — сняты ${removed.join(', ')}` : ''}`,
      }
    }
    case 'table.drawn':
      return { ...base, kind: 'room', who, text: drawnSummary(p as unknown as TableDrawn) }
    case 'room.rest':
      return { ...base, kind: 'room', who, text: p.kind === 'long' ? 'Партия отдыхает: продолжительный отдых' : 'Партия делает короткий привал' }
    case 'note.shared':
      return { ...base, kind: 'room', who, text: `Мастер открыл заметку «${(p.note as SharedNote | undefined)?.title ?? ''}»` }
    case 'combat.concentration_save': {
      const c = p as unknown as ConcentrationSave
      const name = unitName(state, c.combatant_id)
      return {
        ...base,
        kind: 'combat',
        who: name,
        text: c.success
          ? `держит концентрацию (${c.roll.total} против Сл ${c.dc})`
          : `теряет концентрацию (${c.roll.total} против Сл ${c.dc})${c.lost.length ? `: ${c.lost.join(', ')}` : ''}`,
      }
    }
    case 'combat.save_ends': {
      const c = p as unknown as SaveEndsResult
      return {
        ...base,
        kind: 'combat',
        who: unitName(state, c.combatant_id),
        text: c.success ? `стряхивает «${c.effect}» (${c.roll.total} против Сл ${c.dc})` : `всё ещё под «${c.effect}» (${c.roll.total} против Сл ${c.dc})`,
      }
    }
    case 'item.issued': {
      if (p.item) {
        const it = p.item as RoomItem
        const name = it.equipment?.equipment_name ?? it.magic_item?.item_name ?? 'предмет'
        return { ...base, kind: 'item', who, text: `${it.holder === 'screen' ? 'За ширму' : 'На стол'}: ${name}${it.quantity > 1 ? ` ×${it.quantity}` : ''}` }
      }
      return { ...base, kind: 'item', who, text: `${nameOf(state, p.character_id) || 'Персонаж'} получает ${p.name}${p.quantity > 1 ? ` ×${p.quantity}` : ''}` }
    }
    case 'item.claimed':
      return { ...base, kind: 'item', who: p.character_name, text: `забирает ${p.name}${p.quantity > 1 ? ` ×${p.quantity}` : ''} со стола` }
    case 'item.transferred':
      return {
        ...base,
        kind: 'item',
        who: nameOf(state, p.from_character_id),
        text: `передаёт ${p.name}${p.quantity > 1 ? ` ×${p.quantity}` : ''}: ${nameOf(state, p.to_character_id) || 'другому персонажу'}`,
      }
    case 'item.taken_back':
      return { ...base, kind: 'item', who, text: p.from === 'table' ? 'Предмет убран со стола' : `Мастер забирает ${p.name ?? 'предмет'}` }
    case 'shop.purchase':
      return {
        ...base,
        kind: 'item',
        who: p.character_name ?? nameOf(state, p.character_id),
        text: `покупает ${p.name}${p.quantity > 1 ? ` ×${p.quantity}` : ''} в «${p.shop}» за ${formatCopper(p.price_cp ?? 0)}`,
      }
    case 'shop.sale':
      return {
        ...base,
        kind: 'item',
        who: p.character_name ?? nameOf(state, p.character_id),
        text: `продаёт ${p.name}${p.quantity > 1 ? ` ×${p.quantity}` : ''} в «${p.shop}» за ${formatCopper(p.price_cp ?? 0)}`,
      }
    case 'currency.split': {
      const ids = (p.character_ids ?? []) as string[]
      const rest = p.remainder
        ? ` · остаток ${formatCoins(p.remainder as Coins)}${p.remainder_to ? `: ${nameOf(state, p.remainder_to) || 'одному из партии'}` : p.from_character_id ? ' остаётся в источнике' : ' не роздан'}`
        : ''
      return {
        ...base,
        kind: 'item',
        who,
        text: `Монеты ${formatCoins(p.amount as Coins)} разделены на ${ids.length}: по ${formatCoins(p.share as Coins)}${rest}`,
      }
    }
    case 'currency.transferred': {
      const amount = Object.entries(p.amount ?? {})
        .map(([k, v]) => `${v} ${k}`)
        .join(', ')
      return {
        ...base,
        kind: 'item',
        who: nameOf(state, p.from_character_id),
        text: `передаёт ${amount}: ${nameOf(state, p.to_character_id) || 'другому персонажу'}`,
      }
    }
    case 'combat.started':
      return { ...base, kind: 'combat', who, text: 'Бой начался' }
    case 'combat.ended':
      return { ...base, kind: 'combat', who, text: 'Бой окончен' }
    case 'combat.turn': {
      const v = p as unknown as CombatView
      const cur = v.combatants?.find((c) => c.id === v.current_combatant_id)
      const cr = cur?.creature
      const name = cur?.card?.name ?? (cr ? ('snapshot' in cr ? cr.display_name : cr.name) : '')
      return name ? { ...base, kind: 'combat', who, text: `Ход: ${name} (раунд ${v.round})` } : null
    }
    case 'combat.action': {
      const a = p as unknown as CombatActionResult
      if (a.secret) return { ...base, kind: 'combat', who, text: 'Скрытое действие' }
      const unit = (id: string) => {
        const c = state.combat?.combatants.find((x) => x.id === id)
        const cr = c?.creature
        return c?.card?.name ?? (cr ? ('snapshot' in cr ? cr.display_name : cr.name) : 'цель')
      }
      const parts = (a.targets ?? []).map((t) => {
        const dmg = t.damage.reduce((sum, d) => sum + (d.taken ?? d.amount ?? d.roll.total), 0)
        const res = t.attack
          ? `${t.crit ? 'крит' : t.hit ? 'попал' : 'промах'}${t.attack.high_ground ? ', с высоты' : ''}`
          : t.save
            ? t.saved
              ? 'спас'
              : 'провал'
            : ''
        return `${unit(t.combatant_id)}${res ? ` (${res})` : ''}${dmg > 0 && (t.hit || !t.attack) ? ` −${dmg}` : ''}${t.healed ? ` +${t.healed}` : ''}`
      })
      const head = `${unit(a.actor_combatant_id)}: ${a.label || 'действие'}`
      return { ...base, kind: 'combat', who, text: parts.length ? `${head} → ${parts.join(', ')}` : head }
    }
    case 'member.approved':
      return { ...base, kind: 'member', who: p.card?.name, text: 'вступает в партию' }
    case 'member.left':
      return { ...base, kind: 'member', who, text: 'покидает партию' }
    case 'member.kicked':
      return { ...base, kind: 'member', who, text: 'исключён из комнаты' }
    case 'member.role': {
      const m = state.members.find((x) => x.user_id === p.user_id)
      return { ...base, kind: 'member', who: m?.display_name || m?.nickname || who, text: `теперь: ${ROLE_LABEL[p.role as RoomRole] ?? p.role}` }
    }
    case 'room.status':
      return { ...base, kind: 'room', who, text: p.status === 'paused' ? 'Мастер поставил игру на паузу' : `Статус комнаты: ${statusRu(p.status)}` }
    case 'character.updated':
      return p.label ? { ...base, kind: 'room', who: p.card?.name, text: String(p.label) } : null
    default:
      return null
  }
}

export const statusRu = (s: string): string => ({ lobby: 'сбор', active: 'идёт игра', paused: 'пауза', closed: 'закрыта' })[s] ?? s

/** Добавить запись в журнал без дубликатов; старейшие обрезаем */
export function pushLog(state: RoomData, entry: RoomLogEntry): RoomData {
  if (state.log.some((e) => e.key === entry.key)) return state
  const log = [...state.log, entry]
  return { ...state, log: log.length > LOG_LIMIT ? log.slice(log.length - LOG_LIMIT) : log }
}
