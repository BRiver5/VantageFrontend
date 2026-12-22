/**
 * Нижняя панель «Вода»: кисть (вода / суша), размер, вид воды (озеро, река, море, болото), сила волн и камни в воде.
 * Вода — мазки сцены (scene.water.strokes), рисует их шейдер с волнами и пеной у берега.
 */
import { Droplets, Eraser } from 'lucide-react'
import type { WaterStyle } from '../scene/types'
import { WATER_STYLES } from '../scene/water'
import { DockSlider, Modes } from './dockParts'

export type WaterBrush = { radius: number; erase: boolean }
export const WATER_BRUSH: WaterBrush = { radius: 110, erase: false }

const SWATCH: Record<WaterStyle, string> = { lake: '#2f6f78', river: '#3d7f7a', sea: '#1d4f7a', swamp: '#4b5530' }

type Props = {
  brush: WaterBrush
  setBrush: (b: WaterBrush) => void
  style: WaterStyle
  setStyle: (s: WaterStyle) => void
  waves: number
  setWaves: (v: number) => void
  rocks: number
  setRocks: (v: number) => void
}

export function WaterDock({ brush, setBrush, style, setStyle, waves, setWaves, rocks, setRocks }: Props) {
  return (
    <div className="se-bar" role="toolbar" aria-label="Вода">
      <span className="se-bar-title">Вода</span>
      <Modes
        label="Кисть"
        value={brush.erase ? 'land' : 'water'}
        onChange={(v) => setBrush({ ...brush, erase: v === 'land' })}
        options={[
          { value: 'water', label: 'Вода', title: 'Ведите кистью — вода', icon: <Droplets aria-hidden="true" /> },
          { value: 'land', label: 'Суша', title: 'Стереть воду (или Shift с кистью воды)', icon: <Eraser aria-hidden="true" /> },
        ]}
      />
      <i className="se-bar-sep" />
      <div className="se-dsliders">
        <DockSlider
          label="Кисть"
          value={brush.radius}
          min={20}
          max={600}
          step={5}
          onChange={(v) => setBrush({ ...brush, radius: v })}
          title="[ ] — меньше и больше"
        />
        <DockSlider label="Волны" value={waves} min={0} max={1.5} step={0.05} show={(v) => `${Math.round(v * 100)}%`} onChange={setWaves} />
        <DockSlider
          label="Камни"
          value={rocks}
          min={0}
          max={1}
          step={0.05}
          show={(v) => `${Math.round(v * 100)}%`}
          onChange={setRocks}
          title="Камни в воде с кругами вокруг"
        />
      </div>
      <i className="se-bar-sep" />
      <Modes
        label="Вид воды"
        value={style}
        onChange={setStyle}
        options={WATER_STYLES.map((s) => ({
          value: s.id,
          label: s.label,
          icon: <i className="se-swatch" style={{ background: SWATCH[s.id] }} aria-hidden="true" />,
        }))}
      />
    </div>
  )
}
