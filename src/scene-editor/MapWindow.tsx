/**
 * Окно «Настройки карты» редактора сцены: вкладки «Карта» (фон, сетка, свет и туман, погода, правила),
 * «Этажи» и «Сценарий» (триггеры и появления).
 */
import { pruneLevels } from '../maps/levels'
import type { BattleMap } from '../maps/types'
import { LevelsPanel } from './LevelsPanel'
import { SeWindow } from './SeWindow'
import { SidePanel } from './SidePanel'
import type { Change, PatchProps } from './types'
import { Tabs } from '../ui/kit'

export type MapSide = 'map' | 'levels' | 'script'

interface MapWindowProps {
  roomId: string
  mapId: string
  map: BattleMap
  /** окно слева, когда справа уже открыты свойства или мир */
  left: boolean
  onClose: () => void
  side: MapSide
  setSide: (s: MapSide) => void
  level: string | null
  setLevel: (id: string | null) => void
  eyes: string | null
  setEyes: (id: string | null) => void
  creatureRefs: { ref: string; name: string }[]
  change: Change
  save: () => Promise<void>
  patchProps: PatchProps
  flash: (t: string) => void
  setError: (t: string | null) => void
}

export function MapWindow(p: MapWindowProps) {
  const { map, side, setSide, change, patchProps, flash } = p
  const script = (map.triggers?.length ?? 0) + (map.spawns?.length ?? 0)
  return (
    <SeWindow title="Настройки карты" onClose={p.onClose} width={380} side={p.left ? 'left' : 'right'}>
      <div className="me-props se-inspect">
        <Tabs<MapSide>
          className="me-tabs is-top"
          label="Настройки карты"
          value={side}
          onChange={setSide}
          options={[
            { value: 'map', label: 'Карта' },
            { value: 'levels', label: `Этажи${map.levels?.length ? ` · ${map.levels.length}` : ''}` },
            { value: 'script', label: `Сценарий${script ? ` · ${script}` : ''}` },
          ]}
        />
        {side === 'levels' ? (
          <LevelsPanel
            map={map}
            current={p.level}
            onCurrent={p.setLevel}
            flash={flash}
            onLevels={(levels, removed) => {
              void patchProps({ levels }).then(() => {
                if (removed) change((m) => pruneLevels(m))
              })
            }}
          />
        ) : (
          <SidePanel
            tabs={false}
            map={map}
            roomId={p.roomId}
            mapId={p.mapId}
            side={side}
            setSide={setSide}
            eyes={p.eyes}
            setEyes={p.setEyes}
            creatureRefs={p.creatureRefs}
            change={change}
            save={p.save}
            patchProps={patchProps}
            flash={flash}
            setError={p.setError}
          />
        )}
      </div>
    </SeWindow>
  )
}
