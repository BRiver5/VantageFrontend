/**
 * Нижняя полоса редактора сцены: у «Выбора» — действия над выбранным, у остальных инструментов —
 * их настройки (у «Объектов» — и лента ассетов). Смотрим глазами жетона — полосы нет.
 */
import type { BattleMap } from '../maps/types'
import type { RoomContextValue } from '../rooms/RoomProvider'
import type { BiomeSet } from '../scene/biome'
import type { MapScene } from '../scene/types'
import { DEFAULT_ROCKS } from '../scene/water'
import { AssetBrowser } from './AssetBrowser'
import { ObjectDock } from './ObjectDock'
import { ReliefDock } from './ReliefDock'
import { RoomDock } from './RoomDock'
import { SelectionBar } from './SelectionBar'
import { StampPanel } from './StampPanel'
import { PathDock, RulesDock, TokenDock } from './ToolDocks'
import type { Tool } from './types'
import type { ToolSettings } from './useToolSettings'
import { WallDock } from './WallDock'
import { WaterDock } from './WaterDock'

interface DockProps {
  tool: Tool
  ts: ToolSettings
  map: BattleMap
  scene: MapScene
  data: RoomContextValue['data']
  biome: BiomeSet | null
  /** биом с валунами библиотеки — для россыпи */
  scatterBiome: BiomeSet | null
  picked: string[]
  setPicked: (ids: string[]) => void
  change: (fn: (m: BattleMap) => BattleMap) => void
  onScene: (fn: (s: MapScene) => MapScene) => void
  /** подпись выбранного в полосе выбора */
  name: string | null
  propsOpen: boolean
  onProps: () => void
  onDuplicate: () => void
  onRemove: () => void
  flash: (t: string) => void
}

export function ToolDock(p: DockProps) {
  const { tool, ts, map, scene, onScene } = p
  if (tool === 'select')
    return (
      p.picked.length > 0 && (
        <SelectionBar
          map={map}
          picked={p.picked}
          setPicked={p.setPicked}
          change={p.change}
          onProps={p.onProps}
          propsOpen={p.propsOpen}
          onDuplicate={p.onDuplicate}
          onRemove={p.onRemove}
          name={p.name}
        />
      )
    )
  if (tool === 'object')
    return (
      <ObjectDock
        obj={ts.obj}
        setObj={ts.setObj}
        biome={p.scatterBiome}
        ownCount={ts.scatterSet.length}
        assets={<AssetBrowser biome={p.biome} picked={ts.pick} onPick={ts.setPick} scatterSet={ts.scatterSet} onScatter={ts.setScatterSet} />}
      />
    )
  if (tool === 'wall') return <WallDock mode={ts.wallMode} setMode={ts.setWallMode} wall={ts.wallDef} setWall={ts.setWallDef} biome={p.biome} />
  if (tool === 'path') return <PathDock path={ts.pathDef} setPath={ts.setPathDef} biome={p.biome} />
  if (tool === 'relief')
    return (
      <ReliefDock
        brush={ts.reliefBrush}
        setBrush={ts.setReliefBrush}
        cliff={scene.relief?.cliff}
        setCliff={(v) => onScene((s) => ({ ...s, relief: { strokes: [], ...(s.relief ?? {}), cliff: v } }))}
        face={scene.relief?.face}
        setFace={(v) => onScene((s) => ({ ...s, relief: { strokes: [], ...(s.relief ?? {}), face: v } }))}
        bridge={scene.relief?.bridge}
        setBridge={(v) => onScene((s) => ({ ...s, relief: { strokes: [], ...(s.relief ?? {}), bridge: v } }))}
        stairs={scene.relief?.stairs}
        setStairs={(v) => onScene((s) => ({ ...s, relief: { strokes: [], ...(s.relief ?? {}), stairs: v } }))}
      />
    )
  if (tool === 'water')
    return (
      <WaterDock
        brush={ts.waterBrush}
        setBrush={ts.setWaterBrush}
        style={scene.water?.style ?? 'lake'}
        setStyle={(v) => onScene((s) => ({ ...s, water: { strokes: [], waves: 1, ...(s.water ?? {}), style: v } }))}
        waves={scene.water?.waves ?? 1}
        setWaves={(v) => onScene((s) => ({ ...s, water: { strokes: [], style: 'lake', ...(s.water ?? {}), waves: v } }))}
        rocks={scene.water?.rocks ?? DEFAULT_ROCKS}
        setRocks={(v) => onScene((s) => ({ ...s, water: { strokes: [], style: 'lake', ...(s.water ?? {}), rocks: v } }))}
      />
    )
  if (tool === 'room') {
    const cur = (scene.interiors ?? []).find((r) => r.id === ts.selRoom) ?? null
    return (
      <RoomDock
        count={scene.interiors?.length ?? 0}
        selected={cur}
        light={cur ? cur.light : ts.roomLight}
        setLight={(v) =>
          cur ? onScene((s) => ({ ...s, interiors: (s.interiors ?? []).map((r) => (r.id === cur.id ? { ...r, light: v } : r)) })) : ts.setRoomLight(v)
        }
        onRemove={() => {
          onScene((s) => ({ ...s, interiors: (s.interiors ?? []).filter((r) => r.id !== ts.selRoom) }))
          ts.setSelRoom(null)
        }}
      />
    )
  }
  if (tool === 'rules') return <RulesDock brush={ts.brush} setBrush={ts.setBrush} />
  if (tool === 'token')
    return (
      <TokenDock>
        <StampPanel data={p.data} stamp={ts.stamp} setStamp={ts.setStamp} stampHidden={ts.stampHidden} setStampHidden={ts.setStampHidden} flash={p.flash} />
      </TokenDock>
    )
  return null
}
