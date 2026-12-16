/**
 * Наложение редактора сцены для MapCanvas: выбранные сплайны с точками и ручками, рамки объектов,
 * черновик, кисти рельефа и воды, призрак ставимого ассета, контур объекта под колесом, помещения,
 * пересечения стен с кусками (красный — убрать, плюс — вернуть), а также игровые наложения выбора.
 */
import { useMemo, type RefObject } from 'react'
import { assetImage } from '../maps/assets'
import type { MapCanvasHandle } from '../maps/MapCanvas'
import type { SceneEditOverlay } from '../maps/render/types'
import { gridSize } from '../maps/hex'
import type { BattleMap, Pt } from '../maps/types'
import { interiorAt } from '../scene/interiors'
import { reliefField } from '../scene/relief'
import { reliefContours } from '../scene/reliefContours'
import { textureUrl } from '../scene/SceneRenderer'
import { flatten } from '../scene/spline'
import { pieceAt, plusAt, plusOf, wallCuts, withTwins } from '../scene/wallCuts'
import { snapCell } from './edit'
import type { EditorCtx, ObjectMenu, RoomFill } from './editorCtx'
import type { Drag } from './editorModel'
import type { Pick } from './pick'
import type { ReliefBrush } from './ReliefDock'
import { cornerHandlesOf, rotateHandleOf } from './rotateHandle'
import { shapePoints, splineKindOf, splineOf, type PathDefaults, type SplineRef, type WallDefaults } from './sceneOps'
import type { ObjectSettings, Tool, WallMode } from './types'
import type { WaterBrush } from './WaterDock'

/** призрак ставимого ассета: размер — как встанет (клетки по footprint), по сетке — в центр клетки */
function ghostOf(g: BattleMap['grid'] | undefined, pk: Pick, p: Pt, snap: boolean, rotation: number): SceneEditOverlay['ghost'] {
  if (!g) return null
  const cell = g.cell_px
  let w: number
  let h: number
  let url: string
  if (pk.from === 'biome') {
    const a = pk.asset
    w = Math.max(0.25, a.footprint?.w_cells || (a.w ?? cell) / cell)
    h = Math.max(0.25, a.footprint?.h_cells || (a.h ?? cell) / cell)
    url = a.urls.medium || a.urls.original
  } else {
    if (pk.asset.kind === 'map_background' || pk.asset.kind === 'terrain' || pk.asset.kind === 'token') return null
    w = Math.max(0.5, pk.asset.footprint?.w_cells ?? 1)
    h = Math.max(0.5, pk.asset.footprint?.h_cells ?? 1)
    url = pk.asset.urls.medium || assetImage(pk.asset)
  }
  const at = snap ? snapCell(g, p, Math.round(w), Math.round(h)) : p
  return { url: textureUrl(url), x: at.x, y: at.y, w: w * cell, h: h * cell, rotation }
}

interface OverlayArgs {
  view: BattleMap | null
  /** смотрим глазами жетона — редакторского наложения нет */
  eyes: string | null
  tool: Tool
  canvas: RefObject<MapCanvasHandle | null>
  drag: { current: Drag | null }
  hover: Pt | null
  picked: string[]
  sel: string | null
  selSpline: SplineRef | null
  box: EditorCtx['box']
  draft: Pt[]
  wallMode: WallMode
  wallDef: WallDefaults
  pathDef: PathDefaults
  reliefBrush: ReliefBrush
  waterBrush: WaterBrush
  obj: ObjectSettings
  pick: Pick | null
  placeRot: number
  fill: RoomFill | null
  roomHover: Pt[] | null
  objMenu: ObjectMenu | null
  /** картинка для контура объекта догрузилась — пересчитать */
  outlineReady: number
  selRoom: string | null
  level: string | null
}

export function useSceneOverlay(a: OverlayArgs) {
  const { view, eyes, tool, canvas, drag, hover, picked, sel, selSpline, box, draft, wallMode, wallDef, pathDef, reliefBrush, waterBrush, obj } = a
  const { pick, placeRot, fill, roomHover, objMenu, outlineReady, selRoom, level } = a
  const g = view?.grid
  // пересечения стен: ромбики, кусок под курсором (красный — убрать), вырезанные (пунктир и плюс — вернуть)
  const cutsOn = !eyes && (tool === 'select' || tool === 'wall')
  const cuts = useMemo(() => (view?.scene && cutsOn ? wallCuts(view.scene.walls_art) : null), [view?.scene, cutsOn])
  // режим «Рельеф»: контуры уровней и метки высот — пересчёт только при правке мазков или размера карты
  const reliefStrokes = tool === 'relief' ? view?.scene?.relief?.strokes : undefined
  const reliefGrid = view?.grid
  const reliefHints = useMemo(() => {
    if (!reliefStrokes?.length || !reliefGrid) return null
    const size = gridSize(reliefGrid)
    return reliefContours(reliefField(reliefStrokes, size.w + reliefGrid.offset_x, size.h + reliefGrid.offset_y))
  }, [reliefStrokes, reliefGrid])
  const zoomK = canvas.current?.zoom() ?? 1
  const plusR = 11 / zoomK
  const hotPlus = cuts && tool === 'select' && hover ? plusAt(cuts, hover, plusR) : null
  const hotPiece = cuts && tool === 'select' && hover && !hotPlus && !drag.current ? pieceAt(cuts, hover, 4 / zoomK) : null

  // наложение редактора: выбранные сплайны с точками, рамки объектов, черновик, кисть
  const sceneEdit = useMemo<SceneEditOverlay | null>(() => {
    if (!view || eyes) return null
    const s = view.scene
    const out: SceneEditOverlay = { lines: [], points: [], handles: [], frames: [], cursor: null }
    for (const id of picked) {
      const kind = splineKindOf(s, id)
      if (kind && s) {
        const x = splineOf(s, { kind, id })!
        out.lines.push({ poly: flatten(x.points, x.closed), width: x.width, closed: x.closed, hot: true })
        if (picked.length === 1) {
          for (const q of x.points) {
            out.points.push({ p: q })
            if (q.h_in) out.handles.push({ from: q, to: { x: q.x + q.h_in.x, y: q.y + q.h_in.y } })
            if (q.h_out) out.handles.push({ from: q, to: { x: q.x + q.h_out.x, y: q.y + q.h_out.y } })
          }
        }
        continue
      }
      const o = view.objects.find((x) => x.id === id)
      if (o)
        out.frames.push({
          x: o.x,
          y: o.y,
          w: o.w * (o.scale ?? 1),
          h: o.h * (o.scale ?? 1),
          rotation: o.rotation,
          rotate: picked.length === 1 ? rotateHandleOf(o, 24 / zoomK) : undefined,
          corners: picked.length === 1 ? cornerHandlesOf(o) : undefined,
        })
    }
    const d = drag.current
    if (tool === 'wall' && wallMode !== 'game' && d?.kind === 'shape' && d.raw.length > 1) {
      const sp = shapePoints(wallMode === 'line' ? 'free' : wallMode, d.raw, 0)
      out.lines.push({ poly: flatten(sp.points, sp.closed), width: wallDef.width, closed: sp.closed })
    }
    if (tool === 'path' && d?.kind === 'path' && d.free && d.raw.length > 1) out.lines.push({ poly: d.raw, width: pathDef.width })
    if ((tool === 'path' || (tool === 'wall' && wallMode === 'line')) && draft.length) {
      const pts = [...draft, ...(hover ? [hover] : [])]
      out.lines.push({
        poly: tool === 'path' && pts.length > 2 ? flatten(shapePoints('free', pts, 0).points, false) : pts,
        width: tool === 'path' ? pathDef.width : wallDef.width,
      })
    }
    if (fill) out.room = { poly: fill.poly, pending: true }
    else if (tool === 'object' && obj.room && roomHover) out.room = { poly: roomHover }
    if (tool === 'object' && obj.scatter && !obj.room && hover) out.cursor = { p: hover, r: obj.radius }
    if (tool === 'object' && !obj.scatter && !obj.room && pick && hover) out.ghost = ghostOf(g, pick, hover, obj.snap, placeRot)
    const menuObj = objMenu ? view.objects.find((o) => o.id === objMenu.id) : undefined
    if (menuObj) {
      const k = menuObj.scale ?? 1
      out.outline = {
        url: menuObj.image_url ? textureUrl(menuObj.image_url) : '',
        x: menuObj.x,
        y: menuObj.y,
        w: menuObj.w * k,
        h: menuObj.h * k,
        rotation: menuObj.rotation,
        flip: !!menuObj.flip_x,
      }
    }
    if (tool === 'relief') {
      out.relief = reliefHints
      if (hover) out.cursor = { p: hover, r: reliefBrush.radius }
      if (d?.kind === 'relief' && d.raw.length)
        out.lines.push({ poly: d.raw.length > 1 ? d.raw : [d.raw[0], { x: d.raw[0].x + 0.1, y: d.raw[0].y }], width: reliefBrush.radius * 2 })
    }
    if (tool === 'water') {
      if (hover) out.cursor = { p: hover, r: waterBrush.radius }
      if (d?.kind === 'water' && d.raw.length)
        out.lines.push({ poly: d.raw.length > 1 ? d.raw : [d.raw[0], { x: d.raw[0].x + 0.1, y: d.raw[0].y }], width: waterBrush.radius * 2 })
    }
    if (tool === 'room') {
      const over = hover ? interiorAt(s, hover, level) : null
      out.areas = (s?.interiors ?? []).map((r) => ({ poly: r.points, hot: r.id === selRoom || r.id === over?.id }))
    }
    if (cuts) {
      out.crossings = cuts.points
      out.cuts = cuts.pieces.filter((pc) => pc.cutId).map((pc) => ({ polys: pc.polys, plus: plusOf(pc), hot: pc === hotPlus }))
      if (hotPiece && cuts) out.danger = { polys: withTwins(cuts, hotPiece, false).flatMap((x) => x.polys), width: hotPiece.width }
    }
    return out
    // drag.current меняется вместе с map (протяжка правит карту) или hover
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    view,
    eyes,
    picked,
    tool,
    wallMode,
    wallDef.width,
    pathDef.width,
    draft,
    hover,
    obj.scatter,
    obj.radius,
    cuts,
    hotPiece,
    hotPlus,
    zoomK,
    reliefBrush.radius,
    waterBrush.radius,
    selRoom,
    level,
    reliefHints,
    pick,
    placeRot,
    obj.snap,
    objMenu,
    outlineReady,
    fill,
    roomHover,
    obj.room,
  ])

  const viewer = useMemo(() => ({ isDm: !eyes, eyes: eyes ? [eyes] : [], asPlayer: !!eyes }), [eyes])
  const gameDraft = (tool === 'wall' && wallMode === 'game') || tool === 'door' || tool === 'window' || tool === 'zone'
  const overlays = useMemo(
    () => ({
      editor: !eyes,
      heights: !eyes && tool === 'rules',
      selected: sel && !selSpline ? sel : null,
      multi: picked.length > 1 ? picked : undefined,
      selectBox: box,
      draft: gameDraft && draft.length ? [...draft, ...(hover ? [hover] : [])] : null,
      closeDraft: tool === 'zone',
      sceneEdit,
    }),
    [eyes, tool, sel, selSpline, picked, box, gameDraft, draft, hover, sceneEdit],
  )
  return { cuts, zoomK, plusR, viewer, gameDraft, overlays }
}
