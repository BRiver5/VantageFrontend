/** Мир: биом (с подменой ассетов по ключу), земля и мировой свет, ветер, тени. */
import { useEffect, useState } from 'react'
import { listBiomes, loadBiome, type BiomeInfo, type BiomeSet } from '../scene/biome'
import { DEFAULT_WIND_ANGLE } from '../scene/sway'
import type { MapScene, SceneWorld } from '../scene/types'
import { Color, Range } from './fields'
import { TexturePicker } from './TexturePicker'

type Props = {
  scene: MapScene
  biome: BiomeSet | null
  onScene: (fn: (s: MapScene) => MapScene) => void
  onBiome: (set: BiomeSet, keepWorld: boolean) => void
  flash: (t: string) => void
}

const FAMILY: Record<string, string> = { biomes: 'Биомы', biomes2: 'Биомы 2', test: 'Пробные' }

export function WorldPanel({ scene, biome, onScene, onBiome, flash }: Props) {
  const [list, setList] = useState<BiomeInfo[]>([])
  const [keepWorld, setKeepWorld] = useState(false)
  useEffect(() => {
    void listBiomes().then(setList)
  }, [])
  const w = scene.world
  const setWorld = (patch: Partial<SceneWorld>) => onScene((s) => ({ ...s, world: { ...s.world, ...patch } }))
  const families = [...new Set(list.map((b) => b.family))]

  return (
    <div className="se-panel-body">
      <label className="se-select">
        <span className="se-label">Биом</span>
        <select
          value={scene.biome}
          onChange={(e) => {
            const id = e.target.value
            void loadBiome(id).then((set) => (set ? onBiome(set, keepWorld) : flash('Биом не загрузился')))
          }}
        >
          {!list.some((b) => b.id === scene.biome) && <option value={scene.biome}>{scene.biome}</option>}
          {families.map((f) => (
            <optgroup key={f} label={FAMILY[f] ?? f}>
              {list
                .filter((b) => b.family === f)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="se-check" title="При смене биома не трогать свет">
        <input type="checkbox" checked={keepWorld} onChange={(e) => setKeepWorld(e.target.checked)} />
        Свет не менять
      </label>
      {!list.length && <p className="se-hint">Паки биомов не найдены в библиотеке</p>}

      <h4 className="se-h">Земля</h4>
      <TexturePicker
        use="ground"
        label="Текстура"
        value={scene.ground.base ?? biome?.ground}
        biome={biome}
        onChange={(v) => onScene((s) => ({ ...s, ground: { ...s.ground, base: v } }))}
      />
      <Range
        label="Размер плитки"
        value={scene.ground.tile_px}
        min={64}
        max={4096}
        step={16}
        unit="px"
        onChange={(v) => onScene((s) => ({ ...s, ground: { ...s.ground, tile_px: v } }))}
      />
      <Color label="Оттенок" value={scene.ground.tint} onChange={(v) => onScene((s) => ({ ...s, ground: { ...s.ground, tint: v } }))} />

      <h4 className="se-h">Свет мира</h4>
      <Color label="Цвет света" value={w.light_color} onChange={(v) => setWorld({ light_color: v ?? '#ffffff' })} />
      <Range label="Сила света" value={w.light_intensity} min={0} max={3} step={0.05} onChange={(v) => setWorld({ light_intensity: v })} />
      <Range label="Непрямой свет" value={w.indirect} min={0} max={2} step={0.05} onChange={(v) => setWorld({ indirect: v })} />
      <Range label="Свет неба" value={w.sky_intensity} min={0} max={3} step={0.05} onChange={(v) => setWorld({ sky_intensity: v })} />
      <h4 className="se-h">Тени и ветер</h4>
      <Range label="Угол теней" value={w.shadow_angle} min={0} max={360} step={5} unit="°" onChange={(v) => setWorld({ shadow_angle: v })} />
      <Range label="Длина теней" value={w.shadow_length} min={0} max={3} step={0.05} onChange={(v) => setWorld({ shadow_length: v })} />
      <Range label="Ветер" value={w.wind_strength} min={0} max={2} step={0.05} onChange={(v) => setWorld({ wind_strength: v })} />
      <Range label="Куда дует" value={w.wind_angle ?? DEFAULT_WIND_ANGLE} min={0} max={360} step={5} unit="°" onChange={(v) => setWorld({ wind_angle: v })} />
    </div>
  )
}
