/**
 * Карта на весь экран комнаты. В свой ход жетон выбран сразу: контур показывает, докуда он дойдёт,
 * под курсором — настоящий маршрут от сервера; клик или перетаскивание — ход (map.drag видят все).
 * Двери — кликом. Пинг — долгим нажатием, у игрока и правой кнопкой. Наводят действие: область едет
 * за мышью, нажатие подтверждает, правая кнопка отменяет; кто внутри и с каким шансом — от сервера.
 * Участник (unit) в бою — это combatant, вне боя — сам жетон (rooms/table/units.ts).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { parsePortrait } from '../characters/portrait'
import { useRoom } from '../rooms/RoomProvider'
import { creatureArt } from '../rooms/table/parts'
import { SceneLight } from './SceneLight'
import { activateMap, doorAction, movePreview, pickUp } from './api'
import type { MapObject } from './types'
import { MapUnits } from './MapUnits'
import { cellOf, dist, pathPoints } from './geometry'
import { MapCanvas, type MapCanvasHandle } from './MapCanvas'
import { pingColor, pingKindFor, userColor, type PingKind } from './pings'
import { PAUSE_HINT, isPausedStatus } from '../rooms/pause'
import { RulerHud } from './ruler/RulerHud'
import { useRuler } from './ruler/useRuler'
import { StairsAsk } from './StairsAsk'
import { tokenAt as hitToken } from './render/hit'
import { TokenHud } from './hud/TokenHud'
import { useMapHud } from './hud/useMapHud'
import { onTokenFocus } from './focus'
import { tokenHealth, turnTokenId } from './partyOverlays'
import { isAnimated, tokenLooks } from './tokenLooks'
import { useAttackFx } from './useAttackFx'
import type { AimInfo, AimRequest, MapToken, MovePreview, Pt } from './types'
import { useFieldLayers } from './layers/useFieldLayers'
import { DrawBar } from './drawings/DrawBar'
import { MapSoundsPlayer } from './sounds/MapSoundsPlayer'
import { NotePopup } from './notes/NotePopup'
import { mapOnLevel, othersInView, tokenLevel, viewLevel } from './levels'
import { LevelSwitcher } from './LevelSwitcher'
import { DmRadial } from './radial/DmRadial'
import { useDayWeather } from './radial/useDayWeather'
import { aimMessage, aimOverlayOf, aimShape, aimVolumeOf, tokensIn, type AimShape, type AimSpec } from './aimShape'
import { errText } from './errText'
import { Button } from '../ui/kit'
import { Credits, DmMapTools, ObjectMenu } from './FieldParts'
import { useMapFeed } from './useMapFeed'
import { useMyUnits } from './useMyUnits'
import { useHoverRoute } from './useHoverRoute'
import { feet } from './ruler/math'
import { useRoomCommand } from '../rooms/commands'
import { fieldMode, tokenOfUnit, unitOfToken } from '../rooms/table/units'

export type { AimSpec } from './aimShape'

export function MapField({
  targeting,
  picked,
  chances,
  struck,
  badges,
  onTarget,
  onHoverUnit,
  onCancel,
  onSelect,
  onRoute,
  onOpen,
  aim,
  aimInfo,
  onAim,
  onCommit,
  faces,
}: {
  /** выбор целей кликом по жетонам */
  targeting?: boolean
  picked?: string[]
  /** участник → шанс */
  chances?: Record<string, number>
  /** участник → кем приходится: обвести */
  struck?: Record<string, string>
  /** жетон → значки состояний */
  badges?: Record<string, string[]>
  onTarget?: (unit: string) => void
  onHoverUnit?: (unit: string | null) => void
  /** правая кнопка во время наведения */
  onCancel?: () => void
  /** выбран жетон, которым можно ходить */
  onSelect?: (tokenId: string | null) => void
  /** сколько футов уйдёт на путь под курсором */
  onRoute?: (ft: number | null) => void
  /** клик по жетону вне наведения: открыть карточку */
  onOpen?: (t: MapToken) => void
  aim?: AimSpec | null
  aimInfo?: AimInfo | null
  onAim?: (req: AimRequest | null) => void
  /** нажали по карте: сотворить сюда */
  onCommit?: (req: AimRequest) => void
  /** картинки героев, у которых своей нет: расы или класса, как в листе */
  faces?: Record<string, string | null>
}) {
  const { data, roomId, isDm, isOwner, sendEphemeral } = useRoom()
  // карта целиком; ниже map — этаж, который сейчас виден (без этажей — та же карта)
  const fullMap = data?.activeMap ?? null
  const canvas = useRef<MapCanvasHandle>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [reach, setReach] = useState<Map<string, number> | null>(null)
  const [hover, setHover] = useState<Pt | null>(null)
  const [drags, setDrags] = useState<Record<string, Pt>>({})
  const [aimPt, setAimPt] = useState<Pt | null>(null)
  const [left, setLeft] = useState<number | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const volumeAt = useRef(0)
  const [note, setNote] = useState<string | null>(null)
  const [objMenu, setObjMenu] = useState<MapObject | null>(null)
  const [moveMode, setMoveMode] = useState<'walk' | 'fly'>('walk')
  const [flyHeight, setFlyHeight] = useState(10)
  const dragging = useRef<{ id: string; from: Pt } | null>(null)
  const lastDrag = useRef(0)
  const lastAim = useRef(0)
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const meUser = data?.me.user_id
  const mine = data?.me.room_character_id ?? null
  const combat = data?.combat
  const mode = data ? fieldMode(data) : 'map'
  // пауза: игроку ход, двери и объекты закрыты (сервер всё равно ответит 423)
  const frozen = !isDm && isPausedStatus(data?.room.status)
  useEffect(() => {
    if (!frozen) return
    dragging.current = null
    setSelected(null)
    setReach(null)
  }, [frozen])

  const { units, setUnitsTick, myTokens } = useMyUnits({ roomId, fullMap, isDm, combat, meUser, mine })

  // Сервер ставит жетоны участникам боя только при «На стол». Начали бой или
  // добавили врагов после этого — мастер повторяет activate: недостающие жетоны
  // появятся, уже стоящие на карте свяжутся с участниками
  const relinked = useRef('')
  useEffect(() => {
    if (!isDm || !fullMap || !combat || combat.status === 'ended') return
    const linked = new Set(fullMap.tokens.map((t) => t.combatant_id).filter(Boolean))
    const missing = combat.combatants.filter((c) => !c.defeated && !linked.has(c.id)).map((c) => c.id)
    if (!missing.length) return
    const key = `${fullMap.id}:${combat.id}:${missing.sort().join(',')}`
    if (relinked.current === key) return
    relinked.current = key
    void activateMap(roomId, fullMap.id).catch(() => undefined)
  }, [isDm, fullMap, combat, roomId])

  // этажи: мастер выбирает сам (null — все), игрок видит этаж выбранного или своего жетона
  const [dmLevel, setDmLevel] = useState<string | null>(null)
  const level = viewLevel(fullMap, { isDm, chosen: dmLevel, selected, mine: myTokens })
  const map = useMemo(() => (fullMap ? mapOnLevel(fullMap, level) : null), [fullMap, level])
  // бойцы другого этажа, которых видно через проём: только показ
  const nextFloor = useMemo(() => (fullMap?.openings?.length ? othersInView(fullMap, level) : undefined), [fullMap, level])
  const canMove = useCallback((t: MapToken) => isDm || myTokens.some((x) => x.id === t.id), [isDm, myTokens])

  // p1/hud: панель жетона (правый клик, долгое нажатие) и цели (T, Shift + клик, Shift + рамка)
  const hud = useMapHud({
    map,
    isDm,
    tokenAt: (p) => (map ? (hitToken(map, isDm, new Map(), p) ?? undefined) : undefined),
    onOpenCard: onOpen,
    onTakeOver: () => {
      clearTimeout(press.current)
      const dg = dragging.current
      dragging.current = null
      if (dg) setDrags((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== dg.id)))
    },
    // Shift + клик по пустому без протягивания: у мастера — пинг «сюда» (рамка целей — при протягивании)
    onEmptyShiftClick: (p) => {
      if (isDm) sendPing(p, 'pan')
    },
  })
  // игроку — имена существ, которые ему открыты; здоровье под жетонами; кольцо хода
  const characters = data?.characters
  const creatures = data?.creatures
  // время суток комнаты: солнце и тени у всех; мастер тянет время в круговом меню (ПКМ)
  const day = useDayWeather(map, creatures, isDm)
  const [radial, setRadial] = useState<{ x: number; y: number; p: Pt } | null>(null)
  const health = useMemo(
    () => (map ? tokenHealth(map, { characters: characters ?? [], creatures: creatures ?? [], combat: combat ?? null }, isDm) : {}),
    [map, characters, creatures, combat, isDm],
  )
  const turnToken = map ? turnTokenId(map, combat ?? null) : null
  // состояния на жетонах (невидим, горит, отравлен…) и анимация атак без map.vfx
  const looks = useMemo(
    () => (map ? tokenLooks(map, { characters: characters ?? [], creatures: creatures ?? [], combat: combat ?? null }) : {}),
    [map, characters, creatures, combat],
  )
  const looksLive = useMemo(() => Object.values(looks).some(isAnimated), [looks])
  useAttackFx(canvas, map)

  // «Показать на карте» из панели отряда: камера на жетон, свой — выбрать
  const focusRef = useRef<(id: string) => void>(() => undefined)
  useEffect(() => onTokenFocus((id) => focusRef.current(id)), [])

  const flash = (text: string) => {
    setNote(text)
    setTimeout(() => setNote((n) => (n === text ? null : n)), 2600)
  }

  // картинка жетона: своя, героя (кадр портрета), существа
  const artOf = useCallback(
    (t: MapToken): string | null => {
      if (t.image_url) return t.image_url
      if (t.character_id) {
        const card = data?.characters.find((c) => c.id === t.character_id)
        return parsePortrait(card?.avatar_url || faces?.[t.character_id]).src
      }
      if (t.creature_id) {
        const cr = data?.creatures.find((c) => c.id === t.creature_id)
        return cr ? creatureArt(cr) : null
      }
      return null
    },
    [data?.characters, data?.creatures, faces],
  )

  // события карты: шаги, чужое перетаскивание, пинги, эффекты, чужое наведение
  const { ghosts, messages, fired } = useMapFeed({ map, canvas, meUser, setDrags, setUnitsTick, flash })

  const caster = aim ? (tokenOfUnit(map, aim.casterCombatantId) ?? null) : null

  /** из положения мыши — запрос наведения и своя фигура до ответа сервера */
  const aimFrom = useCallback((p: Pt): AimShape | null => (aim && map && caster ? aimShape(aim, map, caster, p) : null), [aim, map, caster])

  const pushAim = useCallback(
    (p: Pt) => {
      const a = aimFrom(p)
      if (!a || !map || !caster || !aim) return
      setAimPt(p)
      const now = performance.now()
      if (now - lastAim.current > 70) {
        lastAim.current = now
        onAim?.(a.req)
        sendEphemeral(aimMessage(aim, map, caster, a))
      }
    },
    [aimFrom, map, caster, aim, onAim, sendEphemeral],
  )
  useEffect(() => {
    volumeAt.current = performance.now()
    if (!aim) setAimPt(null)
  }, [aim])

  /** вне боя ход не ограничен — области нет, есть только маршрут */
  const showReach = (pv: MovePreview) => {
    setLeft(pv.left ?? null)
    setReach(pv.left == null ? null : new Map(pv.cells.map((c) => [`${c.cell[0]},${c.cell[1]}`, c.cost])))
  }
  const select = async (t: MapToken) => {
    if (!map) return
    setSelected(t.id)
    setReach(null)
    try {
      const pv = await movePreview(roomId, map.id, t.id, moveMode)
      showReach(pv)
    } catch (e) {
      flash(errText(e))
    }
  }
  // линейка и маршрут перетаскивания: точки, высота, цена и атаки по возможности
  const fieldRef = useRef<HTMLDivElement>(null)
  const ruler = useRuler({
    map,
    roomId,
    field: fieldRef,
    moveMode,
    flyHeight,
    canPlace: isDm && combat?.status !== 'active',
    onError: flash,
    onMoved: () => {
      setReach(null)
      setSelected(null)
    },
  })
  focusRef.current = (id) => {
    const t = fullMap?.tokens.find((x) => x.id === id)
    if (!t || (!isDm && t.hidden)) return
    if (isDm && fullMap?.levels?.length) setDmLevel(tokenLevel(fullMap, t))
    canvas.current?.centerOn({ x: t.x, y: t.y })
    canvas.current?.ping({ x: t.x, y: t.y })
    // в бою мастер смотрит на героя, а не ведёт его вместо того, чей ход
    if (canMove(t) && !aim && !targeting && !(isDm && mode === 'combat' && t.id !== turnToken)) void select(t)
  }
  // свой ход — жетон уже выбран; вне боя игрок всегда ведёт своего героя. Шагнул — область пересчитывается
  const autoId = frozen ? null : mode === 'combat' ? turnToken : isDm ? null : (myTokens.find((t) => t.character_id === mine)?.id ?? null)
  const auto = autoId ? map?.tokens.find((t) => t.id === autoId) : undefined
  const autoKey =
    auto && canMove(auto) && !(isDm && auto.character_id) ? `${auto.id}:${Math.round(auto.x)}:${Math.round(auto.y)}:${combat?.revision ?? ''}` : null
  const selectRef = useRef(select)
  selectRef.current = select
  useEffect(() => {
    if (autoKey && auto) void selectRef.current(auto)
    // ход, место и правки боя — всё в ключе
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoKey])
  // герой шагнул, ход перешёл или началось наведение — жетон не прячется под панелью
  const lead = (aim && map?.tokens.find((t) => t.combatant_id === aim.casterCombatantId)) || auto
  const leadKey = lead ? `${lead.id}:${Math.round(lead.x)}:${Math.round(lead.y)}:${!!aim}` : null
  const seenLead = useRef<string | null>(null)
  useEffect(() => {
    if (lead && seenLead.current && seenLead.current !== leadKey) canvas.current?.reveal({ x: lead.x, y: lead.y })
    if (leadKey) seenLead.current = leadKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadKey])
  // ход перешёл — прежняя область больше ничья
  useEffect(() => {
    if (autoKey) return
    setSelected(null)
    setReach(null)
    // только смена хода
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnToken])
  useEffect(() => onSelect?.(selected), [selected, onSelect])

  // открыли карту — камера у отряда, а не над всей местностью
  const mapId = map?.id
  const homeRef = useRef<() => void>(() => undefined)
  homeRef.current = () => {
    const el = fieldRef.current
    if (!map || !el) return
    const own = myTokens.length ? myTokens : map.tokens.filter((t) => t.character_id || t.side === 'party')
    if (!own.length) return
    const at = { x: own.reduce((n, t) => n + t.x, 0) / own.length, y: own.reduce((n, t) => n + t.y, 0) / own.length }
    const cell = map.grid.cell_px
    canvas.current?.panTo(at, Math.max(el.clientWidth / (30 * cell), el.clientHeight / (18 * cell)))
  }
  useEffect(() => {
    if (!mapId) return
    const t = setTimeout(() => homeRef.current(), 80)
    return () => clearTimeout(t)
  }, [mapId])

  useRoomCommand(
    'map.sky',
    () => {
      const r = fieldRef.current?.getBoundingClientRect()
      if (r) setRadial({ x: r.left + r.width / 2, y: r.top + r.height / 2, p: canvas.current?.center() ?? { x: 0, y: 0 } })
    },
    isDm,
  )

  const busy = !!aim || !!targeting
  const walker = !busy && selected && (mode !== 'combat' || isDm || left != null) ? (map?.tokens.find((t) => t.id === selected) ?? null) : null
  const route = useHoverRoute({ roomId, map, token: walker, hover: ruler.pending ? null : hover, mode: moveMode, height: flyHeight })
  const routeCost = route?.cost ?? null
  // шкала движения — про того, чей ход: чужой жетон её не трогает
  const barCost = walker && turnToken && walker.id !== turnToken ? null : routeCost
  useEffect(() => onRoute?.(barCost), [barCost, onRoute])

  // p2/layers: метки, звуки местности, рисунки
  const lay = useFieldLayers({ map, canvas, myTokens, selected, level, onError: flash })

  if (!map) return null

  /** пинг: себе сразу, другим через сокет; «сюда» несёт масштаб мастера */
  const sendPing = (p: Pt, kind: PingKind = 'basic') => {
    const zoom = kind === 'pan' ? canvas.current?.zoom() : undefined
    sendEphemeral({ type: 'map.ping', map_id: map.id, x: Math.round(p.x), y: Math.round(p.y), kind, ...(zoom ? { zoom: Math.round(zoom * 1000) / 1000 } : {}) })
    canvas.current?.ping(p, pingColor(kind, userColor(meUser)), kind)
  }

  const tokenAt = (p: Pt) =>
    map.tokens
      .filter((t) => (isDm || !t.hidden) && canvas.current?.sees(t.id) !== false && Math.hypot(t.x - p.x, t.y - p.y) <= (t.size * map.grid.cell_px) / 2)
      .sort((a, b) => a.size - b.size)[0]
  const onPointer = (kind: 'down' | 'move' | 'up', p: Pt, e: RPointerEvent): boolean | void => {
    if (busy && e.button === 2) {
      if (kind === 'down') onCancel?.()
      return true
    }
    if (aim) {
      if (kind === 'move') pushAim(p)
      // пальцем область ведут и отпускают, подтверждает кнопка; мышью — само нажатие
      if (kind === 'up') {
        pushAim(p)
        const a = aimFrom(p)
        if (a && e.pointerType !== 'touch') {
          onAim?.(a.req)
          onCommit?.(a.req)
        }
      }
      return true
    }
    if (kind === 'move') {
      const id = tokenAt(p)?.id ?? null
      if (id !== over) {
        setOver(id)
        const t = id ? map.tokens.find((x) => x.id === id) : null
        onHoverUnit?.(t ? unitOfToken(t, mode) : null)
      }
    }
    if (lay.pointer(kind, p, e, !!dragging.current)) return true
    if (ruler.pointer(kind, p, e)) return true
    if (hud.handle(kind, p, e)) return true
    if (kind === 'down') {
      clearTimeout(press.current)
      // Alt+клик — «внимание», Shift+клик мастера — «сюда»
      const special = e.button === 0 ? pingKindFor(e, isDm) : null
      if (special) {
        sendPing(p, special)
        return true
      }
      if (e.button === 2) {
        // мастеру — круговое меню (время, погода, пинг); игроку — пинг
        if (isDm) setRadial({ x: e.clientX, y: e.clientY, p })
        else sendPing(p)
        return true
      }
      const t = tokenAt(p)
      if (t && canMove(t) && !targeting && frozen) {
        flash(PAUSE_HINT)
        return true
      }
      if (t && canMove(t) && !targeting) {
        dragging.current = { id: t.id, from: { x: t.x, y: t.y } }
        ruler.dragBegin(t)
        return true
      }
      // долгое нажатие — пинг
      press.current = setTimeout(() => sendPing(p), 600)
      return false
    }
    if (kind === 'move') {
      clearTimeout(press.current)
      const dg = dragging.current
      if (dg) {
        setDrags((d) => ({ ...d, [dg.id]: p }))
        ruler.dragMove(p)
        const now = performance.now()
        if (now - lastDrag.current > 66) {
          lastDrag.current = now
          const t = map.tokens.find((x) => x.id === dg.id)
          sendEphemeral({
            type: 'map.drag',
            map_id: map.id,
            token_id: dg.id,
            x: Math.round(p.x),
            y: Math.round(p.y),
            elevation_ft: ruler.dragElevation ?? t?.elevation_ft ?? 0,
            ...(t?.hidden ? { hidden: true } : {}),
          })
        }
        return
      }
      if (walker) setHover(p)
      return
    }
    // up
    clearTimeout(press.current)
    if (e.button === 2 || targeting) return
    const dg = dragging.current
    dragging.current = null
    if (dg) {
      const t = map.tokens.find((x) => x.id === dg.id)
      setDrags((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== dg.id)))
      if (!t) return ruler.dragCancel()
      if (dist(dg.from, p) < map.grid.cell_px * 0.4) {
        ruler.dragCancel()
        // это был клик: выбрать или открыть
        if (selected === t.id) {
          setSelected(null)
          setReach(null)
        } else void select(t)
        void ruler.askStairs(t)
        return
      }
      // по клеткам маршрута с точками; атака по возможности — сначала вопрос
      void ruler.dragDrop(t, p)
      return
    }
    // объект с действиями: «Обыскать», «Открыть»… — если не идём на эту клетку
    const [oc, orr] = cellOf(map.grid, p)
    const obj = [...map.objects].reverse().find((o) => (o.interactions?.length ?? 0) > 0 && Math.abs(p.x - o.x) <= o.w / 2 && Math.abs(p.y - o.y) <= o.h / 2)
    if (obj && (obj.blocks_move || !(selected && reach?.has(`${oc},${orr}`)))) {
      setObjMenu(obj)
      return
    }
    // клик по предмету рядом со своим юнитом — поднять
    const item = map.items.find((i) => !i.carried_by && !i.container_object_id && Math.hypot(i.x - p.x, i.y - p.y) < map.grid.cell_px * 0.35)
    if (item) {
      const who = units.find((u) => u.token_id === selected && u.reach_items.includes(item.id)) ?? units.find((u) => u.reach_items.includes(item.id))
      if (who) {
        void pickUp(roomId, map.id, item.id, who.token_id).then(
          () => setUnitsTick((n) => n + 1),
          (e) => flash(errText(e)),
        )
        return
      }
      if (units.length) {
        flash('Слишком далеко: подойдите на 5 футов')
        return
      }
    }
    if (walker) {
      const [c, r] = cellOf(map.grid, p)
      // пальцем: первое касание показывает путь, второе в ту же клетку — идёт
      if (e.pointerType === 'touch') {
        const was = hover && cellOf(map.grid, hover)
        setHover(p)
        if (!was || was[0] !== c || was[1] !== r) return
      }
      if (reach && !isDm && !reach.has(`${c},${r}`)) return
      void ruler.moveTo(walker, [c, r])
    }
  }

  const routeOver = !!route && (!route.valid || (left != null && (routeCost ?? 0) > left))
  const pathLine = route && routeCost != null && route.path.length > 1 && !ruler.dragging ? pathPoints(map.grid, route.path) : null

  // наведение: фигура от сервера, а до ответа — своя
  const local = aimPt ? aimFrom(aimPt) : null
  const isArea = aim?.targeting.mode === 'area_from_self' || aim?.targeting.mode === 'area_at_point'
  const aimOverlay = aim && !isArea ? aimOverlayOf(aim, aimInfo, local, map.grid) : null
  const volume = aim && isArea ? aimVolumeOf(aim, aimInfo, local, map, volumeAt.current) : null
  const others = Object.values(ghosts)
  const byCombatant = (cid: string) => tokenOfUnit(map, cid)?.id
  // кого обвести: задетые своей и чужой областью, выбранные цели, враги с ударом по пути
  const visible = map.tokens.filter((t) => isDm || !t.hidden)
  const kin = (t: MapToken, side: string | null | undefined): string => ((t.side ?? 'neutral') === (side ?? 'party') ? 'ally' : 'enemy')
  const outlined: Record<string, string> = {
    ...Object.fromEntries(others.flatMap((g) => (g.volume ? tokensIn(g.volume.cells, visible, map.grid).map((t) => [t.id, kin(t, 'party')]) : []))),
    ...(volume ? Object.fromEntries(tokensIn(volume.cells, visible, map.grid).map((t) => [t.id, t.id === caster?.id ? 'self' : kin(t, caster?.side)])) : {}),
    ...(isArea && aimInfo ? Object.fromEntries(aimInfo.tokens.map((t) => [t.token_id, t.relation])) : {}),
    ...Object.fromEntries(Object.entries(struck ?? {}).flatMap(([id, rel]) => (byCombatant(id) ? [[byCombatant(id)!, rel]] : []))),
    ...(pathLine ? Object.fromEntries(route!.provokes.map((pv) => [pv.token_id, 'enemy'])) : {}),
  }
  // область от себя: эмблема заклинателя не горит, если его самого не заденет
  if (isArea && aimInfo && caster && !aimInfo.tokens.some((t) => t.token_id === caster.id)) delete outlined[caster.id]
  const relations = isArea ? {} : Object.fromEntries((aimInfo?.tokens ?? []).map((t) => [t.token_id, t.relation]))
  // крона просвечивает над своими, выбранным и под курсором; в бою — над всеми, кого видно
  const clear = mode === 'combat' ? visible : visible.filter((t) => t.side === 'party' || t.character_id || t.id === selected || t.id === over)
  const tokenChances = Object.fromEntries(
    Object.entries(chances ?? {})
      .map(([cid, ch]) => [byCombatant(cid), ch])
      .filter(([k]) => !!k),
  )
  const pickedTokens = (picked ?? []).map(byCombatant).filter((x): x is string => !!x)
  const hudToken = hud.hud ? map.tokens.find((t) => t.id === hud.hud!.tokenId && (isDm || !t.hidden)) : undefined

  return (
    <div
      ref={fieldRef}
      data-tour="map-field"
      className={`mp-field${busy ? ' is-aiming' : ''}${ruler.active ? ' is-measuring' : ''}`}
      onPointerLeave={() => {
        hud.leave()
        setHover(null)
        setOver(null)
        onHoverUnit?.(null)
      }}
      onDragOver={lay.dragOver}
      onDrop={lay.drop}
    >
      {radial && isDm && <DmRadial at={radial} day={day} map={map} roomId={roomId} onPing={sendPing} onNote={setNote} onClose={() => setRadial(null)} />}
      <MapCanvas
        ref={canvas}
        map={day.shownMap ?? map}
        viewer={{ isDm, eyes: myTokens.map((t) => t.id) }}
        artOf={artOf}
        overlays={{
          reach: busy ? null : reach,
          reachOutline: true,
          pathLabel: routeCost != null ? { text: feet(routeCost), over: routeOver } : null,
          labels: 'hover',
          others: nextFloor,
          hovered: over,
          volume,
          struck: Object.keys(outlined).length ? outlined : undefined,
          crowns: { fade: clear.map((t) => ({ x: t.x, y: t.y })) },
          badges,
          reachItems: (selected ? units.filter((u) => u.token_id === selected) : units).flatMap((u) => u.reach_items),
          path: pathLine,
          selected,
          drags,
          aim: aimOverlay,
          relations,
          chances: tokenChances,
          picked: pickedTokens,
          ghosts: others,
          ruler: ruler.overlay,
          targets: hud.targets,
          targetBox: hud.box,
          health,
          turn: turnToken,
          looks,
          looksLive,
          ...lay.overlays,
        }}
        onPointer={onPointer}
        onToken={(t) => {
          if (hud.tookTap()) return
          const unit = unitOfToken(t, mode)
          if (targeting) return unit ? onTarget?.(unit) : undefined
          if (canMove(t)) return
          onOpen?.(t)
        }}
        onDoor={(wallId) => {
          if (frozen) return flash(PAUSE_HINT)
          const w = map.walls.find((x) => x.id === wallId)
          const me = myTokens[0]
          void doorAction(roomId, map.id, wallId, w?.door?.open ? 'close' : 'open', me?.id).catch((e) => flash(errText(e)))
        }}
      />
      {!aim && (
        <RulerHud
          active={ruler.active}
          started={ruler.started}
          total={ruler.total}
          offset={ruler.offset}
          route={ruler.route}
          pending={ruler.pending}
          onToggle={ruler.toggle}
          onConfirm={ruler.confirm}
          onDismiss={ruler.dismiss}
        />
      )}
      {ruler.stairs && !ruler.pending && !aim && <StairsAsk offer={ruler.stairs} onGo={() => void ruler.climb()} onStay={ruler.stay} />}
      {hud.hud && hudToken && (
        <TokenHud
          key={hudToken.id}
          map={map}
          token={hudToken}
          anchor={hud.hud}
          targeted={hud.targets.includes(hudToken.id)}
          onClose={hud.closeHud}
          onOpenCard={onOpen}
        />
      )}
      {note && (
        <p className="mp-note" role="alert">
          {note}
        </p>
      )}
      {!aim && !isDm && units.length > 0 && (
        <MapUnits
          roomId={roomId}
          map={map}
          units={units}
          selected={units.some((u) => u.token_id === selected) ? selected : null}
          onSelect={(id) => {
            const t = id ? (fullMap ?? map).tokens.find((x) => x.id === id) : null
            if (t) {
              void select(t)
              canvas.current?.ping({ x: t.x, y: t.y }, '#78c8ff')
            } else {
              setSelected(null)
              setReach(null)
            }
          }}
          onDone={() => setUnitsTick((n) => n + 1)}
          onError={flash}
          moveMode={moveMode}
          flyHeight={flyHeight}
          onMoveMode={(mode, h) => {
            setMoveMode(mode)
            setFlyHeight(h)
            const t = selected ? map.tokens.find((x) => x.id === selected) : null
            if (t) {
              setReach(null)
              void movePreview(roomId, map.id, t.id, mode).then(showReach, (e) => flash(errText(e)))
            }
          }}
        />
      )}
      {messages.length > 0 && (
        <div className="mp-messages" role="status">
          {messages.map((m) => (
            <p key={m.id}>{m.text}</p>
          ))}
        </div>
      )}
      <Credits map={fullMap ?? map} />
      {(fullMap?.levels?.length ?? 0) > 0 && <LevelSwitcher levels={fullMap?.levels ?? []} level={level} onLevel={isDm ? setDmLevel : undefined} />}
      {!aim && <DrawBar draw={lay.draw} playersCanDraw={lay.playersCanDraw} onPlayersCanDraw={isOwner ? lay.togglePlayersDraw : undefined} />}
      <MapSoundsPlayer
        map={map}
        sounds={lay.sounds}
        listener={lay.listener}
        view={isDm && !lay.listening ? () => canvas.current?.seen() ?? null : undefined}
        isDm={isDm}
        listening={lay.listening}
        onListening={lay.setListening}
      />
      {lay.popup && <NotePopup key={lay.popup.id} note={lay.popup} onClose={lay.closePopup} />}
      {lay.placing && (
        <p className="mp-note is-soft ly-placing">
          Нажмите на карту, чтобы поставить метку «{lay.placing.title}»{' '}
          <Button variant="quiet" onClick={lay.cancelPlacing}>
            отмена
          </Button>
        </p>
      )}
      {objMenu && <ObjectMenu obj={objMenu} roomId={roomId} map={map} units={units} selected={selected} flash={flash} onClose={() => setObjMenu(null)} />}
      {isDm && !aim && <DmMapTools map={fullMap ?? map} roomId={roomId} onError={flash} onDone={flash} />}
      {isDm && !aim && <SceneLight map={fullMap ?? map} roomId={roomId} onError={flash} onDone={flash} />}
      {isDm && fired.length > 0 && (
        <ul className="mp-fired" aria-label="Сработавшие триггеры">
          {fired.map((f) => (
            <li key={f.id}>{f.text}</li>
          ))}
        </ul>
      )}
      {frozen && <p className="mp-note is-soft mp-paused-hint">{PAUSE_HINT}</p>}
      {!isDm && map.fog?.mode !== 'off' && !map.fog?.honest && myTokens.length === 0 && <p className="mp-note is-soft">Вашего героя нет на карте</p>}
    </div>
  )
}
