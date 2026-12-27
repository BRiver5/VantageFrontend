/**
 * Один кадр холста карты. Рисует, только если кадр помечен (dirty) или что-то движется: линейка
 * с угрозами, зоны с эффектом, частицы, шаги, пинги, перелёт камеры, числа, чужое перетаскивание,
 * анимированный свет и темнота, кольцо хода, погода и живые состояния жетонов, анимация сцены.
 *
 * Порядок слоёв: кадр живой сцены (WebGL) → картинки-слои → объекты → местность → сетка → зоны и
 * следы → рисунки → досягаемость и путь → предметы → стены → конструктор → жетоны, цели, здоровье →
 * метки и звуки → погода → свет и туман → метки поверх тумана → чужие шаблоны → наведение →
 * линейка → пинги → частицы → числа; вне камеры — стрелки пингов у края и вспышка.
 */
import { pxPerFt } from '../geometry'
import { gridSize } from '../hex'
import { floorUnder } from '../levels'
import type { Pt } from '../types'
import { drawGrid, drawLayers, drawObjects, drawTerrain } from '../render/background'
import { eyeSights, inSight } from '../../scene/light/engine'
import { drawLighting } from '../../scene/light/lightmap'
import { darknessAt, darknessMoving, lightsAnimating, serverNow } from '../render/lighting'
import { allLights } from '../objectLight'
import { drawFloats } from '../render/floats'
import { drawHeights, drawStairs } from '../render/floors'
import { drawCarriedItems, drawFloorItems } from '../render/items'
import { drawLightMarkers } from '../render/lights'
import { drawAreaGround, drawAreaVolume, drawStruck } from '../render/areaVolume'
import { drawBadges } from '../render/badges'
import { drawReachArea } from '../render/reachOutline'
import { drawAim, drawDraft, drawGhosts, drawPath, drawReach } from '../render/overlays'
import { drawSelection } from '../render/selection'
import { drawSceneEdit } from '../render/sceneEdit'
import { drawPingEdges, drawPingMarkers } from '../render/pings'
import { pingLife } from '../pings'
import { isPingCalm, prefersReducedMotion } from '../pingSettings'
import { lightsStill } from '../../settings/motion'
import { drawRuler } from '../render/ruler'
import { drawTokens } from '../render/tokens'
import { drawTargetBox, drawTargets } from '../render/targets'
import { drawHealth } from '../render/health'
import { drawTurnRing } from '../render/turn'
import { drawWalls } from '../render/walls'
import { drawZones } from '../render/zones'
import { WeatherGL } from '../render/weatherGL'
import { drawDrawingDraft, drawDrawings } from '../render/drawings'
import { drawNotes, drawSoundMarkers } from '../render/notes'
import { screenDpr } from '../../lib/canvas'
import type { CanvasState } from './state'

/** кадр в момент now (dt — с прошлого кадра); perf — режим производительности из настроек устройства */
export function drawMapFrame(s: CanvasState, c: HTMLCanvasElement, now: number, dt: number, perf: boolean): void {
  const { props, fx, anim, pings, flight, floats, scene, sceneOff, dirty, cam, biome, weather, dark, drawnPos, unseen, img, posOf } = s
  const zoneFx = props.current.map.zones.some((z) => z.enabled && z.vfx_preset)
  const busy =
    (props.current.overlays?.ruler?.threats.length ?? 0) > 0 ||
    zoneFx ||
    fx.current.busy ||
    (props.current.overlays?.reachItems?.length ?? 0) > 0 ||
    anim.current.size > 0 ||
    pings.current.length > 0 ||
    !!flight.current ||
    floats.current.length > 0 ||
    Object.keys(props.current.overlays?.drags ?? {}).length > 0
  // анимированный свет и переход темноты сцены — каждый кадр (в щадящем режиме свет стоит)
  const amb = props.current.map.ambient
  const sNow = serverNow()
  const flick = darknessMoving(amb, sNow) || (!lightsStill() && lightsAnimating(allLights(props.current.map), darknessAt(amb, sNow)))
  // кольцо хода бежит по кругу, пока движение не отключено
  const turning = !!props.current.overlays?.turn && !prefersReducedMotion()
  // погода и живые состояния на жетонах (пульс, огонь, рябь) — каждый кадр; в режиме производительности погоды нет
  const living =
    (!perf && WeatherGL.active(props.current.map)) ||
    (!!props.current.overlays?.looksLive && !isPingCalm()) ||
    ((!!props.current.overlays?.volume || !!props.current.overlays?.struck || !!props.current.overlays?.ghosts?.length) && !isPingCalm()) ||
    (!perf && !lightsStill() && !!scene.current?.animating)
  if (!dirty.current && !busy && !flick && !turning && !living) return
  dirty.current = false
  const { map: m, viewer: vw, overlays: ov = {}, artOf: art } = props.current
  // режим производительности: холст в CSS-пикселях
  const dpr = screenDpr(perf ? 1 : 2)
  const W = c.clientWidth
  const H = c.clientHeight
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr)
    c.height = Math.round(H * dpr)
  }
  const g = m.grid
  const size = gridSize(g)
  const mapW = size.w + g.offset_x
  const mapH = size.h + g.offset_y
  // вписать карту при первом показе
  const fitKey = `${m.id}:${Math.round(W / 40)}x${Math.round(H / 40)}`
  if (W > 0 && (cam.current.fitted.split(':')[0] !== m.id || (!cam.current.touched && cam.current.fitted !== fitKey))) {
    const k = Math.min(W / mapW, H / mapH) * 0.95
    cam.current = {
      k,
      x: (W - mapW * k) / 2,
      y: (H - mapH * k) / 2,
      fitted: fitKey,
      touched: cam.current.fitted.split(':')[0] === m.id && cam.current.touched,
    }
  }
  // перелёт к пингу «сюда»: 600 мс с замедлением, при reduced-motion — сразу
  const fl = flight.current
  if (fl && W > 0) {
    const t = Math.min(1, (now - fl.t0) / 600)
    const e = 1 - (1 - t) ** 3
    const k = fl.from.k + (fl.k - fl.from.k) * e
    const cx0 = (W / 2 - fl.from.x) / fl.from.k
    const cy0 = (H / 2 - fl.from.y) / fl.from.k
    const cx = cx0 + (fl.to.x - cx0) * e
    const cy = cy0 + (fl.to.y - cy0) * e
    cam.current.k = k
    cam.current.x = W / 2 - cx * k
    cam.current.y = H / 2 - cy * k
    if (t >= 1) flight.current = null
  }
  const ctx = c.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#0d0a07'
  ctx.fillRect(0, 0, W, H)
  const v = cam.current
  fx.current.unit = g.cell_px / 70
  fx.current.ppf = pxPerFt(g)
  fx.current.update(dt)
  const sh = fx.current.shake()
  // живая сцена: кадр WebGL в экранных координатах, камера та же (с тряской)
  const sr = m.scene ? scene.current : null
  // пока движок сцены грузится, вещи не рисуем: иначе каждая картинка скачается дважды
  const inScene = !!m.scene && !sceneOff.current
  // кроны поверх жетонов — вторым проходом; в режиме производительности остаются под ними
  const crowns = sr && !perf ? ov.crowns : null
  if (sr) {
    sr.sync(m, biome.current, vw.isDm)
    const frame = sr.render({ x: v.x + sh.x, y: v.y + sh.y, k: v.k }, W, H, dpr, now, perf || lightsStill(), !!crowns)
    if (frame) ctx.drawImage(frame, 0, 0, W, H)
  }
  ctx.save()
  ctx.translate(v.x + sh.x, v.y + sh.y)
  ctx.scale(v.k, v.k)

  // слои
  const tokens = m.tokens.filter((t) => vw.isDm || !t.hidden)
  // у сцены земля и объекты — в WebGL; картинки-слои остаются только поверх (навесы, крыши)
  drawLayers(ctx, inScene ? { ...m, layers: m.layers.filter((l) => l.kind === 'overlay' || l.kind === 'roof') } : m, tokens, img)
  // объекты
  drawObjects(ctx, m, vw.isDm, ov, v, img, inScene)
  // сложная местность и вода — штриховка
  drawTerrain(ctx, m, ov, v)
  // сетка
  drawGrid(ctx, g, ov, v)

  // зоны
  drawZones(ctx, m, vw.isDm, ov, v, fx.current, dt)
  fx.current.drawDecals(ctx)
  // p2/layers: рисунки — над полом и зонами, под жетонами
  if (ov.drawings?.length) drawDrawings(ctx, ov.drawings, v, vw.isDm && !vw.asPlayer, ov.layerSelected)
  if (ov.drawingDraft) drawDrawingDraft(ctx, ov.drawingDraft.drawing, v, ov.drawingDraft.open, ov.drawingDraft.cursor)

  // досягаемые клетки
  if (ov.reach && !ov.reachOutline) drawReach(ctx, g, ov.reach)
  if (!ov.reachOutline && ov.path && ov.path.length > 1) drawPath(ctx, ov.path, v, ov.pathLabel)

  // туман игрока: чужие жетоны и предметы вне обзора своих жетонов не рисуем
  const sights = eyeSights(m, vw, (t) => posOf(t, now))
  const seenTokens = sights ? tokens.filter((t) => vw.eyes.includes(t.id) || inSight(sights, posOf(t, now))) : tokens
  const seenIds = sights ? new Set(seenTokens.map((t) => t.id)) : null
  const itemsMap = sights ? { ...m, items: m.items.filter((i) => (i.carried_by ? seenIds!.has(i.carried_by) : inSight(sights, i))) } : m
  // предметы на полу
  drawFloorItems(ctx, itemsMap, vw.isDm, ov, v, now, img)
  // предметы в руках призванных — у их жетонов
  drawCarriedItems(ctx, itemsMap, vw.isDm, v, now, posOf)

  // стены: мастеру и в конструкторе все, игроку — двери и окна
  drawWalls(ctx, m, vw.isDm, ov, v)
  // конструктор: источники света значками
  if (ov.editor) drawLightMarkers(ctx, m, ov, v)
  if (ov.draft && ov.draft.length) drawDraft(ctx, ov.draft, ov.closeDraft, v)
  // p2/editor: выбор нескольких и рамка
  if (ov.editor && (ov.multi?.length || ov.selectBox)) drawSelection(ctx, m, ov.multi ?? [], ov.selectBox, v)
  if (ov.sceneEdit) drawSceneEdit(ctx, ov.sceneEdit, v)

  const volumes = [ov.volume, ...(ov.ghosts ?? []).map((gh) => gh.volume)].filter((x) => !!x)
  for (const vol of volumes) drawAreaGround(ctx, vol, g, v, now)

  // жетоны
  const pos = new Map<string, Pt>()
  for (const t of tokens) pos.set(t.id, posOf(t, now))
  drawnPos.current = pos
  unseen.current = seenIds && new Set(m.tokens.filter((t) => !seenIds.has(t.id)).map((t) => t.id))
  // при проёмах между этажами высота — от пола своего этажа: иначе при смене этажа жетон сдвигается; приподнят только тот, кто летит
  const standing = ov.others ? seenTokens.map((t) => ({ ...t, elevation_ft: (t.elevation_ft ?? 0) - floorUnder(m, t) })) : seenTokens
  const turnTk = ov.turn ? standing.find((t) => t.id === ov.turn) : undefined
  if (turnTk) drawTurnRing(ctx, turnTk, pos.get(turnTk.id)!, g, v, now, prefersReducedMotion())
  // бойцы других этажей — под своими; высоту пишет плашка поверх темноты, поэтому здесь они «на полу»
  const others = (ov.others ?? []).filter((t) => (vw.isDm || !t.hidden) && (!sights || inSight(sights, t)))
  const otherPos = new Map<string, Pt>(others.map((t) => [t.id, { x: t.x, y: t.y }]))
  if (others.length) drawTokens(ctx, others.map((t) => ({ ...t, elevation_ft: 0 })), otherPos, g, {}, v, img, art, now, true)
  drawTokens(ctx, standing, pos, g, ov, v, img, art, now, isPingCalm())
  // p1/hud: цели игрока и рамка выделения
  if (ov.targets?.length) drawTargets(ctx, standing, pos, g, ov.targets, v)
  if (ov.targetBox) drawTargetBox(ctx, ov.targetBox, v)
  if (ov.health) drawHealth(ctx, standing, pos, g, ov.health, v)
  if (crowns) {
    const frame = sr!.renderCrowns(sights ? crowns.fade.filter((p) => inSight(sights, p)) : crowns.fade)
    if (frame) {
      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.drawImage(frame, 0, 0, W, H)
      ctx.restore()
    }
  }
  // p2/layers: метки под темнотой; звуки — значками мастеру
  if (ov.notes?.length) drawNotes(ctx, ov.notes, v, { aboveFog: false, selected: ov.layerSelected, isDm: vw.isDm })
  if (ov.sounds?.length || ov.listener) drawSoundMarkers(ctx, ov.sounds ?? [], pxPerFt(g), v, ov.layerSelected, ov.listener)

  // погода: над сценой, под темнотой; под крышами и в зонах «без погоды» её нет
  if (!perf) weather.current!.draw(ctx, m, v, W, H, dt, isPingCalm())

  // свет и обзор: карта освещённости умножается на кадр (переоткрывает ctx.save камеры — с той же тряской)
  drawLighting(ctx, c, dark, m, vw, { x: v.x + sh.x, y: v.y + sh.y, k: v.k }, dpr, pos, now, sights, img, sr?.sunShadow ?? null)

  if (ov.others) {
    const high = seenTokens.filter((t) => t.elevation_ft)
    drawHeights(ctx, [...others, ...high], new Map([...otherPos, ...pos]), g)
  }
  if (ov.stairs?.length) drawStairs(ctx, sights ? ov.stairs.filter((s) => inSight(sights, s.at)) : ov.stairs, g)
  // p2/layers: «видна всегда» — поверх тумана
  if (ov.notes?.length) drawNotes(ctx, ov.notes, v, { aboveFog: true, selected: ov.layerSelected, isDm: vw.isDm })
  // ход и магия светятся сами: контур досягаемости, путь, кубики области и задетые — поверх темноты
  if (ov.reachOutline) {
    if (ov.reach) drawReachArea(ctx, g, ov.reach, v)
    if (ov.path && ov.path.length > 1) drawPath(ctx, ov.path, v, ov.pathLabel)
  }
  if (volumes.length) {
    const holes = standing.flatMap((t) => {
      const p = ov.struck?.[t.id] ? pos.get(t.id) : null
      return p ? [{ x: p.x, y: p.y - Math.min(18, (t.elevation_ft ?? 0) / 2), r: (t.size * g.cell_px) / 2 }] : []
    })
    for (const vol of volumes) drawAreaVolume(ctx, vol, g, v, now, isPingCalm(), holes)
  }
  if (ov.badges) drawBadges(ctx, standing, pos, g, ov.badges, v, img)
  if (ov.struck) drawStruck(ctx, standing, pos, g, ov.struck, ov.chances, v, now, isPingCalm())
  // чужие шаблоны
  drawGhosts(ctx, ov.ghosts ?? [], v)
  // наведение
  if (ov.aim && ov.aim.polygon.length) drawAim(ctx, ov.aim, v, g)
  // линейка и маршрут перетаскивания
  if (ov.ruler) drawRuler(ctx, ov.ruler, v, now)

  // пинги
  const calm = isPingCalm()
  pings.current = pings.current.filter((pg) => now - pg.t0 < pingLife(pg.kind ?? 'basic', calm))
  drawPingMarkers(ctx, pings.current, now, v, calm)
  // частицы и свет эффектов
  fx.current.draw(ctx)
  floats.current = floats.current.filter((f) => (f.life += dt) < 1600)
  drawFloats(ctx, floats.current, g)
  ctx.restore()
  // пинги вне экрана — стрелкой у края
  drawPingEdges(ctx, pings.current, now, v, W, H, calm)
  fx.current.drawFlash(ctx, W, H)
}
