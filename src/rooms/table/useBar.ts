/**
 * Панель действий собирается сама: оружие и заклинания из листа (или атаки статблока), действия умений,
 * приёмы для всех, расходники из сумки и то, что игрок сам положил в панель. Нажатие начинает действие.
 */
import { useEffect, useMemo, useState } from 'react'
import { getEngineDictionaries, roomCharacterRef, runAction, type EngineDictionaries, type Spell } from '../../api'
import { useCatalogList } from '../../create/useCatalog'
import { readJson, writeJson } from '../../lib/storage'
import { spellTone } from '../../spellIcon'
import type { CombatantView } from '../../types/rooms'
import { useRoom } from '../RoomProvider'
import { consumeItem } from '../roomsApi'
import { loadBeastPresets, spellLookup, type Preset } from './actionPresets'
import { slotFor, type HeroKit, type SlotPick } from './battle/heroKit'
import { trayPresets } from './battle/trayPresets'
import type { BarItem } from './hud/ActionBar'
import { actionId, actionItem, BASICS, bagOf, weaponItem } from './hud/heroView'
import { icon } from './hud/icons'
import type { DeedApi } from './useDeed'

const OWN = 'own'
const barKey = (heroId: string) => `vantage-room-bar:${heroId}`

export function useBar({
  actor,
  kit,
  inCombat,
  onSheet,
  onBag,
}: {
  actor: CombatantView | undefined
  kit: HeroKit
  inCombat: boolean
  onSheet: () => void
  onBag: () => void
}) {
  const { roomId } = useRoom()
  const hero = actor?.card ?? null
  const heroId = hero?.id ?? null
  const { items: catalog } = useCatalogList<Spell>('spells', !!hero)
  const [dict, setDict] = useState<EngineDictionaries | null>(null)
  useEffect(() => void getEngineDictionaries().then(setDict, () => undefined), [])
  const [pinned, setPinned] = useState<string[]>([])
  useEffect(() => {
    const saved = heroId ? readJson(barKey(heroId)) : null
    setPinned(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : [])
  }, [heroId])
  // приём, запомненный в форме «Своё действие», должен появиться сразу
  const [tick, setTick] = useState(0)

  const beastId = actor?.creature?.id ?? null
  const presets = useMemo(() => {
    void tick
    const base = {
      hero: !!hero,
      doc: kit.doc,
      weapons: kit.weapons,
      natural: kit.natural,
      granted: kit.granted,
      creature: actor?.creature,
      beastOwn: beastId ? loadBeastPresets(beastId) : [],
      dict,
      catalog,
      hints: kit.hints,
    }
    return { attacks: trayPresets({ ...base, cmd: 'attack' }), spells: trayPresets({ ...base, cmd: 'spell' }) }
  }, [hero, kit, actor?.creature, beastId, dict, catalog, tick])

  const items = kit.doc?.inventory.items
  const bag = useMemo(() => bagOf(items ?? []), [items])

  const groups = useMemo(() => {
    const find = spellLookup(catalog)
    const spells = [...presets.spells]
      .sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name, 'ru'))
      .map((p): BarItem => {
        const s = find({ name: p.spellName ?? p.name, level: p.level ?? 0 } as Parameters<typeof find>[0])
        const free = !p.level || !!slotFor(p.level, kit.slots) || !!p.mech?.ritual
        return {
          id: p.key,
          title: p.name,
          icon: s?.icon_url ?? icon('ability'),
          tone: s ? spellTone(s) : 'arcane',
          level: p.level || undefined,
          cost: p.bonusAction ? 'bonus' : undefined,
          disabled: !free,
        }
      })
    const mine = [...bag.filter((x) => x.usable), ...bag.filter((x) => !x.usable && pinned.includes(x.id))]
    return [
      presets.attacks.slice(0, hero ? 6 : 12).map(weaponItem),
      spells,
      (kit.sheet?.actions ?? []).filter((a) => a.enabled || a.reason).map(actionItem),
      inCombat ? BASICS.map((b): BarItem => ({ id: `basic-${b.key}`, title: b.title, icon: icon(b.key), tone: 'steel' })) : [],
      [
        ...mine.map((x): BarItem => ({
          id: `item-${x.id}`,
          title: x.name,
          icon: x.icon,
          art: x.art,
          tone: x.tone,
          count: (x.count ?? 1) > 1 || x.usable ? x.count : undefined,
        })),
        { id: OWN, title: 'Своё действие', icon: icon('custom'), tone: 'steel' as const },
      ],
    ].filter((g) => g.length)
  }, [presets, catalog, kit.slots, kit.sheet, bag, pinned, hero, inCombat])

  const all: Preset[] = [...presets.attacks, ...presets.spells]

  /** Заклинание из книги: по имени в каталоге */
  const spellPreset = (name: string) => presets.spells.find((p) => (p.spellName ?? p.name) === name || p.name === name)

  const press = (d: DeedApi, it: BarItem) => {
    if (d.deed?.key === it.id) return d.cancel()
    if (it.id === OWN) return d.start({ own: true, title: it.title, icon: it.icon })
    const preset = all.find((p) => p.key === it.id)
    if (preset) return d.start({ key: it.id, title: it.title, icon: it.icon, preset })
    const basic = BASICS.find((b) => `basic-${b.key}` === it.id)
    if (basic) return d.start({ key: it.id, title: it.title, icon: it.icon, basic: basic.key })
    if (it.id.startsWith('item-') && heroId) {
      const inst = it.id.slice(5)
      if (!bag.find((x) => x.id === inst)?.usable) return onBag()
      d.cancel()
      return void d.run(() => consumeItem(roomId, heroId, inst).then(kit.reload))
    }
    const act = kit.sheet?.actions.find((a) => actionId(a) === it.id)
    if (!act || !heroId) return
    d.cancel()
    void d.run(async () => {
      const r = await runAction(roomCharacterRef(roomId, heroId), act.grant_id, act.key)
      // умение спрашивает, кого или сколько, — эти вопросы задаёт полный лист
      if (r.status === 'needs_input') onSheet()
      else if (r.status !== 'completed') throw new Error(r.message ?? r.log?.find((l) => l.message)?.message ?? 'Сейчас не получится')
      kit.reload()
    })
  }

  const pin = (inst: string) => {
    if (!heroId) return
    const next = pinned.includes(inst) ? pinned : [...pinned, inst]
    setPinned(next)
    writeJson(barKey(heroId), next)
  }

  return { groups, bag, press, pin, spellPreset, refresh: () => setTick((t) => t + 1) }
}

/** Заклинание, выбранное в книге листа: экран комнаты заберёт его и начнёт наводить */
export interface AskedSpell {
  characterId: string
  spell: string
  slot: SlotPick | null
  ritual: boolean
}
let asked: AskedSpell | null = null
const subs = new Set<() => void>()
export const askSpell = (s: AskedSpell) => {
  asked = s
  subs.forEach((fn) => fn())
}
export const takeSpell = (characterId: string): AskedSpell | null => {
  if (asked?.characterId !== characterId) return null
  const s = asked
  asked = null
  return s
}
export const onAskedSpell = (fn: () => void) => {
  subs.add(fn)
  return () => void subs.delete(fn)
}
