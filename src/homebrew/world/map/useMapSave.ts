/** Редактор карты мира: сохранение и скачивание. */
import { useCallback, type Dispatch, type RefObject, type SetStateAction } from 'react'

import { getHomebrew, updateHomebrew, uploadMedia, type HomebrewOf, type HomebrewWikiPage, type HomebrewWorldMap } from '../../../api'
import { MaskSet } from './masks'
import { deriveHeights, HEIGHT_MAX, HEIGHT_MIN, heightsBlob, inputFromBiomes } from './height'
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
  live,
  flush,
  relief,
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
  live: RefObject<Live>
  flush: () => void
  /** снеговая линия, шаг горизонталей и масштаб — пишутся в карту */
  relief: { snowLine: number; contour: number | null; kmPerPx: number | null }
}) {
  const exportImage = useCallback(
    async (type: 'image/webp' | 'image/png' = 'image/webp'): Promise<Blob> => {
      const gl = terrain.current!
      const l = live.current
      gl.render(l.style, l.seed, l.roughness)
      const [c, ctx] = canvas2d(W, H)
      ctx.drawImage(glCanvas.current!, 0, 0)
      ctx.drawImage(glyphCanvas.current!, 0, 0)
      drawVectors(ctx, l.vec, { style: l.style })
      if (relief.kmPerPx) drawScaleBar(ctx, relief.kmPerPx, W, H, l.style)
      return canvasBlob(c, type, 0.9, 'Не удалось собрать картинку')
    },
    [W, H, terrain, glCanvas, glyphCanvas, live, relief.kmPerPx],
  )

  const doSave = useCallback(async () => {
    const m = masks.current
    if (!m || !terrain.current || save === 'saving') return
    setSave('saving')
    setSaveError(null)
    try {
      flush()
      const l = live.current
      // высоты по суше и горам такими, как их нарисовал шейдер: берег высот совпадает с картинкой
      const z = deriveHeights(inputFromBiomes(terrain.current.classify(l.seed, l.roughness)), l.seed)
      const [a, b, img, hm] = await Promise.all([m.toBlob(0), m.toBlob(1), exportImage(), heightsBlob(z, m.w, m.h)])
      const [ua, ub, ui, uh] = await Promise.all([
        uploadMedia(new File([a], 'world-mask-a.png', { type: 'image/png' })),
        uploadMedia(new File([b], 'world-mask-b.png', { type: 'image/png' })),
        uploadMedia(new File([img], 'world-map.webp', { type: 'image/webp' })),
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
  ])

  const download = async () => {
    if (!terrain.current) return
    downloadBlob(await exportImage('image/png'), `${(world.data.name || 'Мир').replace(/[\\/:*?"<>|]+/g, ' ').trim()} — карта.png`)
  }

  return { doSave, download }
}
