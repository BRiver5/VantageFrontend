/**
 * Что ставит редактор сцены по клику и протяжке: ассет (из биома или библиотеки), россыпь кистью
 * или пресетом, клетки правил местности, жетон существа или героя.
 */
import type { WheelEvent } from 'react'
import { addCreatures } from '../rooms/roomsApi'
import { cellOf } from '../maps/geometry'
import type { MapObject, MapToken, Pt } from '../maps/types'
import { flatten } from '../scene/spline'
import { errText, uid } from './batch'
import { assetPlacement, nextStampNumber, paintTerrain, snapCell } from './edit'
import type { EditorCtx } from './editorCtx'
import type { Drag } from './editorModel'
import { SIZE_CELLS } from './geometry'
import type { Pick } from './pick'
import { mapBounds, PRESETS, presetLayersIn, scatterPreset } from './scatterPresets'
import { objectFromBiome, scatter } from './sceneOps'

/** поставить ассет (из биома — свободно и с ключом биома, из библиотеки — по виду ассета) */
export function placePick(E: EditorCtx, pk: Pick, p: Pt, snapIt: boolean) {
  const { g, change, placeRot, setSel } = E
  if (pk.from === 'library') {
    const placed = assetPlacement(g, pk.asset, p)
    change((m) => {
      const next = placed.apply(m)
      if (!placed.select) return next
      return {
        ...next,
        objects: next.objects.map((o) =>
          o.id !== placed.select
            ? o
            : snapIt
              ? { ...o, rotation: placeRot }
              : { ...o, x: Math.round(p.x), y: Math.round(p.y), scale: 1, shadow: 'auto', rotation: placeRot },
        ),
      }
    })
    if (placed.select) setSel(placed.select)
    return
  }
  const o = objectFromBiome(pk.key, pk.asset, p, g.cell_px)
  const at = snapIt ? snapCell(g, p, Math.round(o.w / g.cell_px), Math.round(o.h / g.cell_px)) : p
  const placed: MapObject = { ...o, x: Math.round(at.x), y: Math.round(at.y), rotation: placeRot }
  change((m) => ({ ...m, objects: [...m.objects, placed] }))
  setSel(placed.id)
}

export function scatterAt(E: EditorCtx, p: Pt, first: boolean) {
  const { obj, view, scatterBiome, g, level, live, flash, scatterSet, pick } = E
  const preset = obj.preset ? PRESETS.find((x) => x.id === obj.preset) : null
  if (preset) {
    const avoid = (view?.scene?.paths ?? []).map((x) => ({ poly: flatten(x.points, x.closed), half: x.width / 2 }))
    const made = scatterPreset(p, obj.radius, preset, scatterBiome, view?.objects ?? [], g.cell_px, obj.density, Math.random, avoid, mapBounds(g))
    if (made.length) live((m) => ({ ...m, objects: [...m.objects, ...made.map((o) => ({ ...o, level_id: level }))] }), first)
    else if (first && !presetLayersIn(preset, scatterBiome).length) flash('В этом биоме нет ассетов для пресета')
    return
  }
  const pool = (scatterSet.length ? scatterSet : pick ? [pick] : []).filter((x): x is Extract<Pick, { from: 'biome' }> => x.from === 'biome')
  if (!pool.length) {
    if (first) flash('Россыпь: выберите ассеты биома (Ctrl+клик)')
    return
  }
  const made = scatter(
    p,
    obj.radius,
    obj.count,
    pool.map((x) => [x.key, x.asset]),
    g.cell_px,
    Math.random,
    mapBounds(g),
    view?.objects ?? [],
  )
  live((m) => ({ ...m, objects: [...m.objects, ...made] }), first)
}

export function paintCell(E: EditorCtx, p: Pt, d: Extract<Drag, { kind: 'paint' }>, first: boolean) {
  const { g, live, brush } = E
  const [c, r] = cellOf(g, p)
  if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) return
  const key = `${c},${r}`
  if (d.painted.has(key)) return
  d.painted.add(key)
  live((m) => paintTerrain(m, key, brush, d.add), first)
}

export function placeToken(E: EditorCtx, p: Pt) {
  const { stamp, data, g, map, roomId, change, stampHidden, setError, flash } = E
  if (!stamp) return flash('Выберите в панели снизу, кого ставить')
  const cr = stamp.creature_id ? data?.creatures.find((x) => x.id === stamp.creature_id) : null
  const size = cr && 'snapshot' in cr ? (SIZE_CELLS[String((cr.snapshot as { size?: string })?.size ?? 'medium').toLowerCase()] ?? 1) : 1
  const at = snapCell(g, p, size, size)
  // один жетон — одно существо; уже стоит — добавляем в комнату ещё одного такого же
  if (stamp.creature_id && map.tokens.some((x) => x.creature_id === stamp.creature_id)) {
    if (!cr || !('snapshot' in cr)) return
    const base = cr as { catalog_ref?: string | null; snapshot: unknown; image_url?: string | null }
    const n = nextStampNumber(
      map.tokens.map((x) => x.label),
      stamp.label,
    )
    void addCreatures(
      roomId,
      base.catalog_ref
        ? { catalog_ref: base.catalog_ref, count: 1, on_screen_only: true }
        : ({ snapshot: base.snapshot, image_url: base.image_url ?? null, count: 1, on_screen_only: true } as Parameters<typeof addCreatures>[1]),
    ).then(
      ([made]) => {
        if (!made) return
        change((m) => ({
          ...m,
          tokens: [
            ...m.tokens,
            {
              id: uid('t'),
              creature_id: made.id,
              label: `${stamp.label} ${n}`,
              x: at.x,
              y: at.y,
              elevation_ft: 0,
              size,
              rotation: 0,
              vision_mode: 'normal',
              senses: {},
              flying: false,
              hidden: stampHidden,
              side: 'enemies',
            },
          ],
        }))
      },
      (err) => setError(errText(err)),
    )
    return
  }
  const t: MapToken = {
    id: uid('t'),
    ...(stamp.creature_id ? { creature_id: stamp.creature_id } : {}),
    ...(stamp.character_id ? { character_id: stamp.character_id } : {}),
    label: stamp.label,
    x: at.x,
    y: at.y,
    elevation_ft: 0,
    size,
    rotation: 0,
    vision_mode: 'normal',
    senses: {},
    flying: false,
    hidden: !!stamp.creature_id && stampHidden,
    side: stamp.character_id ? 'party' : 'enemies',
  }
  change((m) => ({ ...m, tokens: [...m.tokens, t] }))
}

/**
 * Колёсико над картой: с выбранным ассетом в «Объектах» — поворот того, что поставим (15°, с Shift — 5°);
 * Alt — поворот выделенных объектов на карте. Ctrl (и щипок трекпада) — как обычно, масштаб.
 * wheel копит прокрутку тачпада до шага; false — колёсико холсту (масштаб).
 */
export function wheelRotate(
  E: EditorCtx,
  wheel: { current: { acc: number; at: number } },
  setPlaceRot: (f: (r: number) => number) => void,
  e: WheelEvent,
): boolean {
  const { tool, obj, pick, picked, view, live } = E
  if (e.ctrlKey || e.metaKey) return false
  const placing = tool === 'object' && !obj.scatter && !!pick
  const ids = e.altKey ? new Set(picked) : null
  const rotSel = !!ids && view.objects.some((o) => ids.has(o.id))
  if (!placing && !rotSel) return false
  const w = wheel.current
  const raw = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 40 : 1)
  const now = performance.now()
  if (now - w.at > 400) w.acc = 0
  w.acc += raw
  const fresh = now - w.at > 700
  w.at = now
  if (Math.abs(w.acc) < 40) return true
  const d = (w.acc > 0 ? 1 : -1) * (e.shiftKey ? 5 : 15)
  w.acc = 0
  const norm = (a: number) => ((Math.round(a) % 360) + 360) % 360
  if (placing && !e.altKey) setPlaceRot((r) => norm(r + d))
  else if (ids) live((m) => ({ ...m, objects: m.objects.map((o) => (ids.has(o.id) ? { ...o, rotation: norm(o.rotation + d) } : o)) }), fresh)
  return true
}
