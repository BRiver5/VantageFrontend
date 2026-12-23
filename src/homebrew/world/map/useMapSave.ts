/** Редактор карты мира: сохранение и скачивание. */
import { useCallback, type Dispatch, type RefObject, type SetStateAction } from 'react'

import {
  getHomebrew,
  updateHomebrew,
  uploadMedia,
  type HomebrewMapGen,
  type HomebrewMapRoute,
  type HomebrewMapUnderlay,
  type HomebrewOf,
  type HomebrewWikiPage,
  type HomebrewWorldMap,
} from '../../../api'
import { MaskSet } from './masks'
import { HEIGHT_MAX, HEIGHT_MIN, heightsBlob } from './height'
import type { ClimateOpts } from './climate'
import { drawScaleBar, SNOW_AUTO } from './relief'
import { TerrainGL } from './terrainGL'
import { drawVectors } from './vectors'
import { canvas2d, canvasBlob } from '../../../lib/canvas'
import { downloadBlob } from '../../../lib/download'
import type { SaveState, Live } from './painterTools'

/** Сохранение: маски и готовая картинка — в медиа, карта — в данные мира; скачивание PNG. */
export function useMapSave({
  W,
  H,
  world,
  newPages,
  setNewPages,
  save,
  setSave,
  setSaveError,
  masks,
  terrain,
  glCanvas,
  glyphCanvas,
  landAt,
  live,
  flush,
  relief,
  heightsNow,
}: {
  W: number
  H: number
  world: HomebrewOf<'setting'>
  newPages: HomebrewWikiPage[]
  setNewPages: Dispatch<SetStateAction<HomebrewWikiPage[]>>
  save: SaveState
  setSave: Dispatch<SetStateAction<SaveState>>
  setSaveError: Dispatch<SetStateAction<string | null>>
  masks: RefObject<MaskSet | null>
  terrain: RefObject<TerrainGL | null>
  glCanvas: RefObject<HTMLCanvasElement | null>
  glyphCanvas: RefObject<HTMLCanvasElement | null>
  /** доля суши в точке карты */
  landAt: (x: number, y: number) => number
  live: RefObject<Live>
  flush: () => void
  /** снеговая линия, шаг горизонталей и масштаб — пишутся в карту */
  relief: {
    snowLine: number
    contour: number | null
    kmPerPx: number | null
    climate: ClimateOpts
    underlay: HomebrewMapUnderlay | null
    routes: HomebrewMapRoute[]
    /** рецепт мира от сида; null — не трогать прежний */
    gen: HomebrewMapGen | null
  }
  /** свежие высоты из движка: основа рельефа плюс правки кистей */
  heightsNow: () => Promise<Float32Array>
}) {
  const exportImage = useCallback(
    /** bare — только рельеф, без названий и линий: его видят игроки под туманом в комнате */
    async (type: 'image/webp' | 'image/png' = 'image/webp', bare = false): Promise<Blob> => {
      const gl = terrain.current!
      const l = live.current
      gl.render(l.style, l.seed, l.roughness)
      const [c, ctx] = canvas2d(W, H)
      ctx.drawImage(glCanvas.current!, 0, 0)
      ctx.drawImage(glyphCanvas.current!, 0, 0)
      if (bare) return canvasBlob(c, type, 0.85, 'Не удалось собрать картинку')
      drawVectors(ctx, l.vec, { style: l.style, land: landAt })
      if (relief.kmPerPx) drawScaleBar(ctx, relief.kmPerPx, W, H, l.style)
      return canvasBlob(c, type, 0.9, 'Не удалось собрать картинку')
    },
    [W, H, terrain, glCanvas, glyphCanvas, landAt, live, relief.kmPerPx],
  )

  const doSave = useCallback(async () => {
    const m = masks.current
    if (!m || !terrain.current || save === 'saving') return
    setSave('saving')
    setSaveError(null)
    try {
      flush()
      const l = live.current
      // высоты такими, как их видит редактор: основа рельефа плюс правки кистей
      const z = await heightsNow()
      const [a, b, img, bare, hm] = await Promise.all([m.toBlob(0), m.toBlob(1), exportImage(), exportImage('image/webp', true), heightsBlob(z, m.w, m.h)])
      const [ua, ub, ui, ut, uh] = await Promise.all([
        uploadMedia(new File([a], 'world-mask-a.png', { type: 'image/png' })),
        uploadMedia(new File([b], 'world-mask-b.png', { type: 'image/png' })),
        uploadMedia(new File([img], 'world-map.webp', { type: 'image/webp' })),
        uploadMedia(new File([bare], 'world-terrain.webp', { type: 'image/webp' })),
        uploadMedia(new File([hm], 'world-height.png', { type: 'image/png' })),
      ])
      // берём свежие данные мира: статьи могли поменяться в соседней вкладке
      const fresh = await getHomebrew(world.id)
      if (fresh.kind !== 'setting') throw new Error('Запись больше не мир')
      const map: HomebrewWorldMap = {
        // уровень моря, масштаб и прочие настройки карты, которых нет в редакторе, — как были
        ...fresh.data.map,
        width: W,
        height: H,
        layers: [ua.url, ub.url],
        image: ui.url,
        terrain: ut.url,
        style: l.style,
        seed: l.seed,
        roughness: l.roughness,
        pins: l.vec.pins,
        labels: l.vec.labels.filter((x) => x.text.trim()),
        lines: l.vec.lines,
        version: 2,
        heightmap: uh.url,
        height_min: HEIGHT_MIN,
        height_max: HEIGHT_MAX,
        snow_line: relief.snowLine === SNOW_AUTO ? null : relief.snowLine,
        contour_step: relief.contour,
        km_per_px: relief.kmPerPx,
        climate: relief.climate,
        sketch: l.vec.sketch,
        fords: l.vec.fords,
        realms: l.vec.realms,
        underlay: relief.underlay,
        routes: relief.routes,
        gen: relief.gen ?? fresh.data.map?.gen ?? null,
      }
      const have = new Set(fresh.data.pages.map((p) => p.id))
      const pagesNext = [...fresh.data.pages, ...newPages.filter((p) => !have.has(p.id))]
      await updateHomebrew(world.id, {
        data: { ...fresh.data, pages: pagesNext, map, map_image: null },
      })
      setNewPages([])
      setSave('saved')
    } catch (e) {
      setSave('error')
      setSaveError(e instanceof Error ? e.message : 'Не удалось сохранить карту')
    }
  }, [
    W,
    H,
    world.id,
    newPages,
    exportImage,
    flush,
    save,
    terrain,
    setNewPages,
    setSaveError,
    setSave,
    masks,
    live,
    relief.snowLine,
    relief.contour,
    relief.kmPerPx,
    relief.climate,
    relief.underlay,
    relief.routes,
    relief.gen,
    heightsNow,
  ])

  const download = async () => {
    if (!terrain.current) return
    downloadBlob(await exportImage('image/png'), `${(world.data.name || 'Мир').replace(/[\\/:*?"<>|]+/g, ' ').trim()} — карта.png`)
  }

  return { doSave, download }
}
