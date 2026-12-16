/**
 * Правки редактора сцены по клавишам и кнопкам: закончить ломаную (зона, игровая стена, стена
 * линией, путь), удалить выбранное, копия выбранного рядом.
 */
import { useCallback, type Dispatch, type SetStateAction } from 'react'
import type { BattleMap, MapZone, Pt } from '../maps/types'
import { uid } from './batch'
import { wallOf } from './geometry'
import { removeIds } from './placeables'
import { newPath, newWall, removeSplines, shapePoints, withScene, type PathDefaults, type WallDefaults } from './sceneOps'
import { duplicateMany } from './selection'
import type { Tool, WallMode } from './types'

interface ActionsArgs {
  map: BattleMap | null
  change: (fn: (m: BattleMap) => BattleMap) => void
  tool: Tool
  setTool: (t: Tool) => void
  draft: Pt[]
  setDraft: Dispatch<SetStateAction<Pt[]>>
  wallMode: WallMode
  wallDef: WallDefaults
  pathDef: PathDefaults
  level: string | null
  picked: string[]
  setPicked: Dispatch<SetStateAction<string[]>>
  setSel: (id: string | null) => void
  setInspect: Dispatch<SetStateAction<boolean>>
}

export function useEditActions(a: ActionsArgs) {
  const { map, change, tool, setTool, draft, setDraft, wallMode, wallDef, pathDef, level, picked, setPicked, setSel, setInspect } = a
  /** закончить ломаную: стена (линией или игровая), путь, зона, дверь */
  const finishDraft = useCallback(() => {
    if (!map) return
    if (tool === 'zone' && draft.length > 0) {
      const shape: MapZone['shape'] = draft.length >= 3 ? { kind: 'polygon', points: draft } : { kind: 'circle', center: draft[0], radius_ft: 10 }
      const z: MapZone = {
        id: uid('z'),
        name: 'Зона',
        shape,
        visible_to_players: true,
        enabled: true,
        frequency: 'every_time',
        affects: 'all',
        obscured: 'none',
        difficult_terrain: false,
        on_enter: [],
        on_start_turn: [],
        on_end_turn: [],
        on_leave: [],
        source: { kind: 'dm' },
      }
      change((m) => ({ ...m, zones: [...m.zones, z] }))
      setSel(z.id)
      setTool('select')
      setInspect(true)
    } else if (tool === 'wall' && wallMode === 'game' && draft.length >= 2) {
      const segs = draft.slice(1).map((b, i) => wallOf('wall', draft[i], b))
      change((m) => ({ ...m, walls: [...m.walls, ...segs] }))
    } else if (tool === 'wall' && draft.length >= 2) {
      const { points, closed } = shapePoints('line', draft)
      const w = newWall(wallDef, 'line', points, closed, level)
      change((m) => withScene(m, (s) => ({ ...s, walls_art: [...s.walls_art, w] })))
      setSel(w.id)
    } else if (tool === 'path' && draft.length >= 2) {
      const p = newPath(pathDef, shapePoints('free', draft, 0).points, level)
      change((m) => withScene(m, (s) => ({ ...s, paths: [...s.paths, p] })))
      setSel(p.id)
    }
    setDraft([])
    // сеттеры состояния стабильны — как и раньше, в зависимостях их нет
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, tool, draft, wallMode, wallDef, pathDef, level, change, setSel, setTool])

  const removeMany = useCallback(
    (ids: string[]) => {
      change((m) => removeSplines(removeIds(m, ids), ids))
      setPicked([])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [change],
  )

  /** копии выбранного рядом; выбор переходит на копии */
  const duplicate = useCallback(() => {
    if (!map || !picked.length) return
    const { map: next, ids } = duplicateMany(map, picked, map.grid.cell_px)
    if (!ids.length) return
    change(() => next)
    setPicked(ids)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, picked, change])
  return { finishDraft, removeMany, duplicate }
}
