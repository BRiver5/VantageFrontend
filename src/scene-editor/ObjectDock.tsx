/**
 * Нижняя панель «Объекты»: слева как ставить — поштучно или кистью (роща, лес, опушка, камни, свой набор),
 * размер кисти и плотность; справа лента ассетов биома и библиотеки (клик — выбрать, Ctrl+клик — в свой
 * набор, перетащить — сразу на карту).
 */
import { Beer, Grid3x3, Hand, Mountain, Shrub, Sparkles, Stone, Trees, TreeDeciduous } from 'lucide-react'
import type { ReactNode } from 'react'
import type { BiomeSet } from '../scene/biome'
import { DockSlider, Modes } from './dockParts'
import { Button } from '../ui/kit'
import { ROOM_PRESETS } from './furnish'
import { PRESETS, presetLayersIn } from './scatterPresets'
import type { ObjectSettings } from './types'

const ICONS: Record<string, typeof Trees> = { grove: TreeDeciduous, forest: Trees, edge: Shrub, rocks: Mountain, boulders: Stone, tavern: Beer }

type Props = {
  obj: ObjectSettings
  setObj: (o: ObjectSettings) => void
  biome: BiomeSet | null
  ownCount: number
  /** лента ассетов */
  assets: ReactNode
}

export function ObjectDock({ obj, setObj, biome, ownCount, assets }: Props) {
  const mode = obj.room ? `room:${obj.room}` : !obj.scatter ? 'one' : (obj.preset ?? 'own')
  const choose = (m: string) =>
    setObj(
      m.startsWith('room:')
        ? { ...obj, scatter: false, room: m.slice(5) }
        : m === 'one'
          ? { ...obj, scatter: false, room: null }
          : { ...obj, scatter: true, room: null, preset: m === 'own' ? null : m },
    )
  return (
    <div className="se-bar se-bar-tall" role="toolbar" aria-label="Объекты">
      <span className="se-bar-title">Объекты</span>
      <div className="se-bar-col">
        <Modes
          grid
          label="Как ставить"
          value={mode}
          onChange={choose}
          options={[
            { value: 'one', label: 'Поштучно', title: 'Клик — поставить выбранный ассет', icon: <Hand aria-hidden="true" /> },
            ...PRESETS.map((p) => {
              const have = presetLayersIn(p, biome).length
              const Icon = ICONS[p.id] ?? Sparkles
              return {
                value: p.id,
                label: p.label,
                title: have ? p.hint : 'В этом биоме нет подходящих ассетов',
                disabled: !have,
                icon: <Icon aria-hidden="true" />,
              }
            }),
            { value: 'own', label: ownCount ? `Свой · ${ownCount}` : 'Свой', title: 'Свой набор: Ctrl+клик по ассетам', icon: <Sparkles aria-hidden="true" /> },
          ]}
        />
        <Modes
          grid
          label="Помещение целиком"
          value={mode}
          onChange={choose}
          options={ROOM_PRESETS.map((p) => {
            const Icon = ICONS[p.id] ?? Sparkles
            return { value: `room:${p.id}`, label: p.label, title: p.hint, icon: <Icon aria-hidden="true" /> }
          })}
        />
        {obj.room ? (
          <span className="se-bar-note">Наведите на помещение и щёлкните: обставится целиком</span>
        ) : obj.scatter ? (
          <div className="se-dsliders">
            <DockSlider label="Кисть" value={obj.radius} min={40} max={1200} step={10} onChange={(v) => setObj({ ...obj, radius: v })} />
            {mode === 'own' ? (
              <DockSlider label="Сколько" value={obj.count} min={1} max={40} onChange={(v) => setObj({ ...obj, count: v })} />
            ) : (
              <DockSlider
                label="Плотность"
                value={obj.density}
                min={0.25}
                max={3}
                step={0.05}
                show={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => setObj({ ...obj, density: v })}
              />
            )}
          </div>
        ) : (
          <Button variant="frame" size="sm" on={obj.snap} title="Ставить по клеткам; Shift меняет на время" onClick={() => setObj({ ...obj, snap: !obj.snap })}>
            <Grid3x3 aria-hidden="true" /> По сетке
          </Button>
        )}
      </div>
      <i className="se-bar-sep" />
      {assets}
    </div>
  )
}
