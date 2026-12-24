/**
 * Экран комнаты: карта во всё окно (без карты — столешница), поверх — отряд слева, порядок хода сверху,
 * панель действий снизу, разделы справа. Бой ничего не перемонтирует: карта и камера остаются на месте.
 *
 * Кости бросает сервер; экран меняют только события.
 */
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Dices, Flag, Hourglass, Plus, Undo2 } from 'lucide-react'
import { MapField } from '../../maps/MapField'
import { focusToken } from '../../maps/focus'
import { targetCombatants, targetStore } from '../../maps/hud/targets'
import type { AimRequest, MapToken } from '../../maps/types'
import { PopOutButton, PopOutSlot } from '../../popout/PopOutWindow'
import { useAppShell } from '../../shell'
import type { CharacterCard, CombatantView } from '../../types/rooms'
import { isFullCreature } from '../../types/rooms'
import { Button, CloseButton, IconButton } from '../../ui/kit'
import { PadHost } from '../aim/PadHost'
import { selectParty } from '../party/partyData'
import { canClaimItem } from '../perms/permissions'
import { useRoom, useRoomEvents } from '../RoomProvider'
import { forcedDiceOf, useRoomRoll } from '../RoomDice'
import * as api from '../roomsApi'
import { useEffectRemover } from './useEffects'
import { AddUnits } from './battle/AddUnits'
import { artOf, effectsOf, nameOf } from './battle/combatMath'
import { Figure } from './battle/Figure'
import { useHeroKit } from './battle/heroKit'
import { useBattleFx } from './battle/useBattleFx'
import { CreatureCard, LootCard } from './Cards'
import { DmRail } from './DmRail'
import { ActionBar, type BarTool } from './hud/ActionBar'
import { CallPanel } from './hud/CallPanel'
import { CheckFan, type CheckAbility, type CheckLine, type RollMode } from './hud/CheckFan'
import { DeedStrip } from './hud/DeedStrip'
import { checksOf, checkTitle, findCheck, poolsOf, slotsOf, stateOf } from './hud/heroView'
import { BagHost, BriefHost, StateHost, useGive } from './hud/hosts'
import { icon } from './hud/icons'
import { PartyColumn } from './hud/PartyColumn'
import { RollCall, type Call } from './hud/RollCall'
import { Setup } from './hud/Setup'
import { signed } from './hud/signed'
import { TurnBar, type TurnUnit } from './hud/TurnBar'
import { OwnDeed } from './OwnDeed'
import { cardRatio, creatureHp, originOf, useHeroArts, type Origin } from './parts'
import { Loot, Token } from './scene/Props'
import { NotesMapOpen } from './scene/Notes'
import { TopBar } from './TopBar'
import { fieldUnits, tokenOfUnit } from './units'
import { onAskedSpell, takeSpell, useBar } from './useBar'
import { useDeed } from './useDeed'
import { useTableEvents } from './useTableEvents'

type Side = { kind: 'checks' } | { kind: 'bag' } | { kind: 'ask' } | { kind: 'brief' | 'states'; id: string }
interface Asked extends Call {
  key: string
  characterId: string | null
  checkId?: string
  rollKind: 'check' | 'save'
}

export function RoomStage() {
  const { data, roomId, isDm } = useRoom()
  const navigate = useNavigate()
  const { app, coarse } = useAppShell()
  const rollApi = useRoomRoll()
  const { rolls, claim, claimError, origins } = useTableEvents()
  const mine = data?.me.room_character_id ?? null
  const map = data?.activeMap ?? null
  const combat = data?.combat && data.combat.status !== 'ended' ? data.combat : null
  const setup = combat?.status === 'setup'
  const fighting = combat?.status === 'active'

  const fx = useBattleFx(combat?.combatants)
  const [side, setSide] = useState<Side | null>(null)
  const [call, setCall] = useState<Asked | null>(null)
  const [creatureOpen, setCreatureOpen] = useState<{ id: string; origin: Origin } | null>(null)
  const [lootOpen, setLootOpen] = useState<{ id: string; origin: Origin } | null>(null)
  const [notes, setNotes] = useState<Origin | null>(null)
  const [adding, setAdding] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [need, setNeed] = useState<number | null>(null)

  const units = useMemo(() => (data ? fieldUnits(data).map((c) => (fx.held[c.id] ? { ...c, ...fx.held[c.id] } : c)) : []), [data, fx.held])
  const byId = useMemo(() => new Map(units.map((u) => [u.id, u])), [units])
  const current = combat?.current_combatant_id ?? null
  const meUser = data?.me.user_id
  const ruled = (c: CombatantView | undefined) =>
    !!c && !!meUser && (c.controller_id === meUser || (!!c.creature && 'controller_id' in c.creature && c.creature.controller_id === meUser))

  // за кого действуем: игрок — за героя или призванного в его ход, мастер — за того, чей ход или кто выбран на карте
  const own = units.find((u) => u.kind === 'character' && u.ref_id === mine)
  const now = current ? byId.get(current) : undefined
  const chosen = map && token ? units.find((u) => tokenOfUnit(map, u.id)?.id === token) : undefined
  const actor = isDm ? (fighting ? (now ?? chosen) : chosen) : ruled(now) ? now : own
  const myTurn = !!now && (now.id === own?.id || ruled(now))
  const heroId = actor?.card?.id ?? null
  const kit = useHeroKit(roomId, heroId, actor?.card?.level ?? 1)
  const values = kit.sheet?.values
  const grip = (Number(values?.['char.abilities.str.mod']) || 0) + (Number(values?.['char.pb']) || 2)
  const d = useDeed({ units, actor, kit, reaction: fighting && !isDm && !myTurn, grip })

  const openSheet = useCallback((id: string | null) => id && navigate(`/rooms/${roomId}?hero=${id === mine ? 'me' : id}`), [navigate, roomId, mine])
  const bar = useBar({ actor, kit, inCombat: fighting, onSheet: () => openSheet(heroId), onBag: () => setSide({ kind: 'bag' }) })
  const { give, dialog } = useGive(heroId, (fn) => void d.run(() => fn().then(kit.reload), true))
  const dropState = useEffectRemover()
  const heroArts = useHeroArts(roomId, data?.characters ?? [], mine, isDm)
  const checks = useMemo(() => checksOf(values), [values])

  const toggle = (kind: 'checks' | 'bag' | 'ask') => setSide((s) => (s?.kind === kind ? null : { kind }))

  /* ---------- проверка посреди экрана ---------- */

  const [asks, setAsks] = useState<{ id: string; check: string; label: string; dc: number | null }[]>([])
  useRoomEvents((msg) => {
    if (msg.type !== 'check.requested' || (msg.ts && Date.now() - Date.parse(msg.ts) > 120000)) return
    const p = msg.payload as { id: string; character_ids: string[]; check: string; label: string; dc: number | null }
    if (!isDm && mine && p.character_ids.includes(mine)) setAsks((l) => [...l.filter((x) => x.id !== p.id), p])
  })
  const asked = asks[0]
  useEffect(() => {
    if (!asked || call || !kit.sheet || heroId !== mine) return
    const hit = findCheck(checks, asked.check)
    setAsks((l) => l.slice(1))
    setSide(null)
    setCall({
      key: asked.id,
      checkId: asked.id,
      characterId: mine,
      dc: asked.dc,
      rollKind: asked.check.startsWith('save:') ? 'save' : 'check',
      title: hit ? checkTitle(hit.ability, hit.line) : asked.label,
      ability: hit?.ability.label ?? '',
      bonus: hit?.line.bonus ?? 0,
    })
  }, [asked, call, kit.sheet, heroId, mine, checks])

  const rollLine = (a: CheckAbility, l: CheckLine, mode: RollMode) => {
    setSide(null)
    setCall({
      key: String(Date.now()),
      characterId: heroId,
      title: checkTitle(a, l),
      ability: a.label,
      bonus: l.bonus,
      mode,
      auto: true,
      rollKind: l.key.startsWith('save:') ? 'save' : 'check',
    })
  }
  /** кости бросает сервер; сюда возвращаются их грани, оставленная — первой */
  const rollCall = async (c: Asked): Promise<number[]> => {
    try {
      const r = await rollApi!.roll({
        expression: `1d20${c.bonus ? signed(c.bonus).replace('−', '-') : ''}`,
        label: c.title,
        mode: c.mode ?? null,
        kind: c.rollKind,
        character_id: c.characterId,
        ...(c.checkId ? { check_id: c.checkId } : {}),
      })
      await rollApi!.whenPlayed(r.seq)
      const faces = forcedDiceOf(r).filter((x) => x.sides === 20)
      return faces.length ? faces.map((x) => x.value) : [r.total - c.bonus]
    } catch (e) {
      setCall(null)
      d.setError(e instanceof Error ? e.message : 'Не удалось бросить')
      throw e
    }
  }

  /* ---------- заклинание из книги листа ---------- */

  const [spellTick, setSpellTick] = useState(0)
  useEffect(() => onAskedSpell(() => setSpellTick((t) => t + 1)), [])
  useEffect(() => {
    if (!heroId || !kit.sheet) return
    const s = takeSpell(heroId)
    if (!s) return
    const preset = bar.spellPreset(s.spell)
    const item = preset && bar.groups.flat().find((x) => x.id === preset.key)
    if (!preset || !item) return
    d.start({ key: item.id, title: item.title, icon: item.icon, preset }, s.slot)
    if (s.ritual) d.patch({ ritual: true, slot: null })
    // забираем один раз: когда книга попросила и лист уже загружен
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spellTick, heroId, kit.sheet, bar.groups])

  const onAim = useCallback((a: AimRequest | null) => d.setAim(a), [d.setAim]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return null

  const closed = data.room.status === 'closed'
  const party = selectParty(data.characters, { mine, map, combat })
  const faceOf = (card: CharacterCard) => artOf({ card: { ...card, avatar_url: card.avatar_url || heroArts[card.id] || null } } as CombatantView)
  const unitArt = (u: CombatantView) => (u.card ? faceOf(u.card) : artOf(u))
  const mates = party.filter((m) => m.card.id !== heroId).map((m) => ({ id: m.card.id, name: m.card.name, art: faceOf(m.card) }))
  const run = (fn: () => Promise<unknown>) => void d.run(fn, true)
  const statesOf = (u: CombatantView) => effectsOf(u).map((e) => stateOf(e))
  const badges = map
    ? Object.fromEntries(
        units.flatMap((u) => {
          const t = tokenOfUnit(map, u.id)
          const list = t ? statesOf(u) : []
          return t && list.length ? [[t.id, list.map((s) => s.icon)]] : []
        }),
      )
    : undefined

  const openUnit = (u: CombatantView | undefined) => {
    if (!u) return
    if (u.creature) return setCreatureOpen({ id: u.creature.id, origin: originOf(null) })
    if (!u.card) return
    if (isDm || u.card.id === mine) return void openSheet(u.card.id)
    setSide((s) => (s?.kind === 'brief' && s.id === u.card!.id ? null : { kind: 'brief', id: u.card!.id }))
  }
  /** нажали на участника: при наведении — цель, иначе — карточка */
  const onUnit = (id: string) => {
    if (d.deed && d.pick(id)) return
    openUnit(byId.get(id))
  }
  const press: typeof bar.press = (deed, it) => {
    setSide(null)
    // цели, отмеченные на карте (T, Shift + клик), сразу становятся целями действия
    const marked = targetCombatants(map?.tokens ?? [], targetStore.get()).filter((id) => byId.get(id) && !byId.get(id)!.defeated)
    bar.press(deed, it)
    if (marked.length && deed.deed?.key !== it.id) deed.setPicks(marked)
  }

  const turnUnits: (TurnUnit & { surprised?: boolean })[] = units.map((u) => {
    const s = statesOf(u)[0]
    return {
      id: u.id,
      name: nameOf(u),
      art: unitArt(u),
      side: u.side,
      initiative: u.initiative,
      defeated: u.defeated,
      surprised: u.surprised,
      hp: u.card ? cardRatio(u.card) : u.creature ? creatureHp(u.creature).ratio : null,
      state: s ? { label: s.label, icon: s.icon, tone: s.tone } : undefined,
    }
  })
  const speed = Number(values?.['char.speed.walk']) || (actor?.creature && isFullCreature(actor.creature) ? speedOf(actor.creature.snapshot.speed) : 30)
  const total = speed + (actor?.movement_bonus ?? 0)
  const hp = actor?.card ? { ...actor.card.hp } : actor?.creature ? creatureHp(actor.creature) : null
  const ac = actor?.card?.ac ?? (actor?.creature ? (isFullCreature(actor.creature) ? actor.creature.snapshot.ac : actor.creature.ac) : null)
  const death = { successes: Number(values?.['char.death_saves.success']) || 0, failures: Number(values?.['char.death_saves.failure']) || 0 }
  const loot = data.items.filter((i) => i.holder === 'table')
  const openLoot = lootOpen ? loot.find((i) => i.id === lootOpen.id) : null
  const briefCard = side?.kind === 'brief' ? data.characters.find((c) => c.id === side.id) : undefined
  const stateCard = side?.kind === 'states' ? data.characters.find((c) => c.id === side.id) : undefined
  const targeting = d.deed?.targeting.kind === 'pick'
  const casterToken = d.aimSpec ? tokenOfUnit(map, actor?.id) : undefined
  const eyes = map ? units.filter((u) => u.id === own?.id || ruled(u)).flatMap((u) => tokenOfUnit(map, u.id)?.id ?? []) : []
  const tokenArt = (t: MapToken) => {
    if (t.image_url) return t.image_url
    const u = units.find((x) => tokenOfUnit(map, x.id)?.id === t.id)
    return u ? unitArt(u) : null
  }

  const figure = (c: CombatantView) => (
    <Figure
      key={c.id}
      c={c}
      art={unitArt(c)}
      current={c.id === current}
      mine={c.id === own?.id}
      targeting={!!targeting && !c.defeated}
      picked={d.picks.includes(c.id)}
      floaters={fx.floaters[c.id] ?? []}
      anim={fx.anims[c.id] || null}
      setup={false}
      isDm={isDm}
      onClick={() => onUnit(c.id)}
      onInit={() => undefined}
      onLegendary={isDm && c.creature ? (kind, amount) => run(() => api.spendLegendary(roomId, c.creature!.id, kind, amount)) : undefined}
      chance={d.chances[c.id] != null ? { chance: d.chances[c.id], kind: d.mech?.save ? 'save' : 'attack' } : undefined}
      busy={d.busy}
    />
  )
  const checksOpen = fx.concChecks.filter((x) => isDm || x.character_id === mine)
  const after: BarTool[] = actor?.card
    ? [
        { id: 'bag', title: 'Сумка', icon: icon('backpack'), on: side?.kind === 'bag', onClick: () => toggle('bag') },
        { id: 'sheet', title: 'Полный лист', icon: icon('sheet'), onClick: () => openSheet(heroId) },
      ]
    : actor
      ? [{ id: 'sheet', title: 'Карточка', icon: icon('sheet'), onClick: () => openUnit(actor) }]
      : []

  return (
    <div className={`bh-stage${d.deed ? ' is-aiming' : ''}${isDm ? ' is-dm' : ''}`}>
      {map ? (
        <PopOutSlot kind="map" id={map.id} title={map.name || 'Карта'}>
          <MapField
            targeting={targeting}
            picked={d.picks}
            chances={d.chances}
            struck={d.deed ? d.struck : undefined}
            badges={badges}
            faces={heroArts}
            onTarget={onUnit}
            onHoverUnit={d.setHover}
            onCancel={d.cancel}
            onSelect={setToken}
            onRoute={setNeed}
            onOpen={(t) => openUnit(units.find((u) => tokenOfUnit(map, u.id)?.id === t.id))}
            aim={d.aimSpec}
            aimInfo={d.aimInfo}
            onAim={onAim}
            onCommit={(aim) => !d.opts.manual && d.commit({ aim })}
          />
        </PopOutSlot>
      ) : (
        <div className="bh-wood">
          {fighting ? (
            <div className="bt-field">
              <div className="bt-row is-enemies" style={{ '--n': units.filter((u) => u.side === 'enemies').length } as CSSProperties}>
                {units
                  .filter((u) => u.side === 'enemies')
                  .sort((a, b) => a.slot - b.slot)
                  .map(figure)}
              </div>
              <div className="bt-row is-party" style={{ '--n': units.filter((u) => u.side === 'party').length } as CSSProperties}>
                {units
                  .filter((u) => u.side === 'party')
                  .sort((a, b) => a.slot - b.slot)
                  .map(figure)}
              </div>
            </div>
          ) : (
            <div className="tb-tokens" aria-label="Существа на столе">
              {data.creatures
                .filter((c) => !isFullCreature(c) || !c.on_screen_only)
                .map((c, _, all) => (
                  <Token key={c.id} c={c} count={all.length} onOpen={(origin) => setCreatureOpen({ id: c.id, origin })} />
                ))}
            </div>
          )}
        </div>
      )}
      <span className="bh-vignette" aria-hidden="true" />

      <TopBar onNotes={mine ? setNotes : undefined}>
        {map && !app && <PopOutButton kind="map" id={map.id} title={map.name || 'Карта'} className="" compact />}
        {isDm && <DmRail onAsk={() => toggle('ask')} asking={side?.kind === 'ask'} />}
      </TopBar>

      {combat && !setup && (
        <div className="bh-fight">
          <TurnBar
            units={turnUnits}
            current={current}
            round={combat.round}
            onPick={onUnit}
            onReorder={isDm && !closed ? (order) => run(() => api.setTurnOrder(roomId, combat.id, order)) : undefined}
          />
          {isDm && (
            <nav aria-label="Управление боем">
              <IconButton label="Добавить участников" on={adding} onClick={() => setAdding((v) => !v)}>
                <Plus aria-hidden="true" />
              </IconButton>
              <IconButton label="Вернуть ход назад" disabled={d.busy || closed} onClick={() => run(() => api.prevTurn(roomId, combat.id))}>
                <ChevronLeft aria-hidden="true" />
              </IconButton>
              <IconButton
                label="Отменить последнее действие"
                disabled={d.busy || closed || !fx.lastAction}
                onClick={() => run(() => api.revertCombatAction(roomId, combat.id, fx.lastAction!).then(() => fx.setLastAction(null)))}
              >
                <Undo2 aria-hidden="true" />
              </IconButton>
              <IconButton label="Отложить ход" disabled={d.busy || closed || !current} onClick={() => run(() => api.delayTurn(roomId, combat.id))}>
                <Hourglass aria-hidden="true" />
              </IconButton>
              <IconButton
                label="Закончить бой"
                danger
                disabled={d.busy || closed}
                onClick={() => confirm('Закончить бой?') && run(() => api.endCombat(roomId, combat.id))}
              >
                <Flag aria-hidden="true" />
              </IconButton>
            </nav>
          )}
        </div>
      )}
      {combat && setup && (
        <>
          <Setup
            units={turnUnits}
            isDm={isDm}
            canRoll={!isDm && !!own && own.initiative == null}
            busy={d.busy || closed}
            onRollMine={() => run(() => api.rollInitiative(roomId, combat.id, { combatant_ids: [own!.id] }))}
            onRollAll={(group) => run(() => api.rollInitiative(roomId, combat.id, group ? { group: true } : {}))}
            onSet={(id, v) => run(() => api.setInitiative(roomId, combat.id, { [id]: v }))}
            onSurprise={(id, on) => run(() => api.patchCombatant(roomId, combat.id, id, { surprised: on }))}
            onBegin={() => run(() => api.beginCombat(roomId, combat.id))}
          />
          {isDm && (
            <nav className="bh-setup-tools" aria-label="Состав боя">
              <IconButton label="Добавить участников" on={adding} onClick={() => setAdding((v) => !v)}>
                <Plus aria-hidden="true" />
              </IconButton>
              <IconButton
                label="Отменить бой"
                danger
                disabled={d.busy}
                onClick={() => confirm('Закончить бой?') && run(() => api.endCombat(roomId, combat.id))}
              >
                <Flag aria-hidden="true" />
              </IconButton>
            </nav>
          )}
        </>
      )}
      {adding && combat && <AddUnits onClose={() => setAdding(false)} />}

      <PartyColumn
        units={party.map((m) => ({
          id: m.card.id,
          name: m.card.name,
          art: faceOf(m.card),
          hp: m.card.hp.current,
          max: m.card.hp.max,
          temp: m.card.hp.temp || undefined,
          states: effectsOf({ card: m.card } as CombatantView).map((e) => stateOf(e)),
          mine: m.mine,
          current: m.current,
          roll: rolls[m.card.id],
          death: m.card.id === heroId ? { ok: death.successes, fail: death.failures } : undefined,
        }))}
        picked={side?.kind === 'brief' || side?.kind === 'states' ? side.id : null}
        onPick={(id) => {
          const u = units.find((x) => x.card?.id === id)
          if (d.deed && u && d.pick(u.id)) return
          openUnit(u ?? ({ card: data.characters.find((c) => c.id === id) } as CombatantView))
        }}
        onFocus={(id) => {
          const t = party.find((m) => m.card.id === id)?.tokenId
          if (t) focusToken(t)
        }}
        onGive={
          heroId
            ? (item, to) =>
                give(
                  kit.doc?.inventory.items.find((x) => x.instance_id === item),
                  to,
                )
            : undefined
        }
        onState={isDm ? (id) => setSide((s) => (s?.kind === 'states' && s.id === id ? null : { kind: 'states', id })) : undefined}
        onStateOff={isDm ? (id, s) => run(() => dropState(id, s)) : undefined}
      />

      {loot.length > 0 && (
        <div className={`bh-loots${map || combat ? ' is-aside' : ''}`} aria-label="Находки на столе">
          {loot.map((it) => (
            <Loot key={it.id} item={it} origin={origins.current.get(it.id)} onOpen={(origin) => setLootOpen({ id: it.id, origin })} />
          ))}
        </div>
      )}

      {stateCard && <StateHost card={stateCard} run={run} onClose={() => setSide(null)} />}
      {briefCard && (
        <BriefHost
          card={briefCard}
          art={faceOf(briefCard)}
          player={data.members.find((m) => m.room_character_id === briefCard.id)?.display_name || undefined}
          onClose={() => setSide(null)}
        />
      )}
      {side?.kind === 'bag' && actor?.card && (
        <BagHost
          card={actor.card}
          art={faceOf(actor.card)}
          kit={kit}
          mates={mates}
          run={run}
          onGive={give}
          onClose={() => setSide(null)}
          onUse={(inst) => run(() => api.consumeItem(roomId, heroId!, inst).then(kit.reload))}
        />
      )}
      {side?.kind === 'ask' && (
        <CallPanel
          units={mates.concat(actor?.card ? [{ id: actor.card.id, name: actor.card.name, art: faceOf(actor.card) }] : [])}
          checks={checks.flatMap((a) => a.lines.map((l) => ({ value: l.key, label: l.key.startsWith('skill:') ? l.label : `${l.label}: ${a.label}` })))}
          onClose={() => setSide(null)}
          onAsk={(q) => {
            const hit = findCheck(checks, q.check)!
            run(() =>
              api
                .askCheck(roomId, { character_ids: q.to, check: q.check, label: checkTitle(hit.ability, hit.line), dc: q.dc, hidden: q.hidden })
                .then(() => setSide(null)),
            )
          }}
        />
      )}
      {call && <RollCall key={call.key} call={call} onRoll={() => rollCall(call)} onClose={() => setCall(null)} />}

      {checksOpen.length > 0 && combat && (
        <div className="bh-concs" role="alert">
          {checksOpen.map((x) => (
            <div key={x.combatant_id}>
              <span>
                <b>{byId.get(x.combatant_id) ? nameOf(byId.get(x.combatant_id)!) : 'Герой'}</b> Концентрация · Сл {x.dc}
              </span>
              <Button variant="frame" size="sm" disabled={d.busy} onClick={() => run(() => api.concentrationSave(roomId, combat.id, x.combatant_id))}>
                <Dices aria-hidden="true" /> Бросить
              </Button>
              <CloseButton size="sm" label="Скрыть" onClick={() => fx.setConcChecks((l) => l.filter((y) => y.combatant_id !== x.combatant_id))} />
            </div>
          ))}
        </div>
      )}

      {actor && hp && !setup && (
        <footer className="bh-foot">
          <DeedStrip d={d} slots={kit.slots} units={units} isDm={isDm} touch={coarse} />
          {d.deed?.kind === 'own' && <OwnDeed key={actor.id} d={d} actor={actor} kit={kit} units={units} onSaved={bar.refresh} />}
          <ActionBar
            hero={{ name: nameOf(actor), art: unitArt(actor), hp: hp.current ?? 0, max: hp.max ?? 0, temp: hp.temp || undefined, ac: ac ?? 10 }}
            economy={fighting ? { action: !actor.action_used, bonus: !actor.bonus_used, reaction: !actor.reaction_used } : null}
            states={statesOf(actor)}
            slots={slotsOf(kit.slots)}
            pools={poolsOf(kit.sheet)}
            groups={bar.groups}
            selected={d.deed?.key ?? null}
            move={
              fighting && (isDm || myTurn)
                ? { max: total, left: Math.max(0, total - (actor.movement_used ?? 0)), need: d.deed ? undefined : (need ?? undefined) }
                : null
            }
            before={
              actor.card ? { id: 'checks', title: 'Проверки', icon: icon('d20'), on: side?.kind === 'checks', onClick: () => toggle('checks') } : undefined
            }
            fan={side?.kind === 'checks' && <CheckFan abilities={checks} onRoll={rollLine} />}
            after={after}
            onHero={() => openUnit(actor)}
            onPick={(it) => !closed && press(d, it)}
            onEnd={
              combat && fighting && (isDm || myTurn) && !closed
                ? () => {
                    d.cancel()
                    run(() => api.nextTurn(roomId, combat.id))
                  }
                : undefined
            }
            onDropItem={actor.card ? bar.pin : undefined}
          />
        </footer>
      )}

      {app && d.aimSpec && map && casterToken && (
        <PadHost key={d.deed?.key} d={d} map={map} caster={casterToken} eyes={eyes} artOf={tokenArt} slots={kit.slots} />
      )}

      {(d.error || claimError) && (
        <p className="bh-error" role="alert">
          {d.error || claimError}
        </p>
      )}
      {dialog}
      {creatureOpen && <CreatureCard id={creatureOpen.id} origin={creatureOpen.origin} onClose={() => setCreatureOpen(null)} />}
      {openLoot && lootOpen && (
        <LootCard
          item={openLoot}
          origin={lootOpen.origin}
          canClaim={!!mine && !closed && canClaimItem(openLoot, isDm)}
          onClaim={() => void claim(openLoot)}
          onClose={() => setLootOpen(null)}
        />
      )}
      {notes && mine && <NotesMapOpen characterId={mine} origin={notes} onClose={() => setNotes(null)} />}
    </div>
  )
}

/** «30 фт., летая 60 фт.» → 30 */
const speedOf = (s: unknown): number => (typeof s === 'number' ? s : Number(/\d+/.exec(typeof s === 'string' ? s : JSON.stringify(s ?? ''))?.[0]) || 30)
