/**
 * Тип урона для кнопки «Нанести урон»: Select кита, у каждого типа свой знак и цвет.
 */
import {
  AudioWaveform,
  Axe,
  Ban,
  Biohazard,
  Brain,
  Flame,
  FlaskConical,
  Hammer,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Sword,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Select } from '../ui/kit'

interface DamageStyle {
  icon: LucideIcon
  /** цвет в виде «r, g, b» — из него и текст, и подсветка */
  tone: string
}

/** Ключ — английское значение движка или начало русской подписи */
const STYLES: [string[], DamageStyle][] = [
  [['bludgeoning', 'дроб'], { icon: Hammer, tone: '201, 206, 214' }],
  [['piercing', 'колю'], { icon: Sword, tone: '214, 196, 160' }],
  [['slashing', 'руб'], { icon: Axe, tone: '226, 150, 132' }],
  [['thunder', 'звук', 'гром'], { icon: AudioWaveform, tone: '150, 178, 255' }],
  [['radiant', 'излуч'], { icon: Sun, tone: '255, 222, 128' }],
  [['acid', 'кисл'], { icon: FlaskConical, tone: '196, 232, 90' }],
  [['necrotic', 'некро'], { icon: Skull, tone: '170, 140, 220' }],
  [['fire', 'огон', 'огн'], { icon: Flame, tone: '255, 138, 76' }],
  [['cold', 'холод'], { icon: Snowflake, tone: '140, 216, 255' }],
  [['lightning', 'электр', 'молни'], { icon: Zap, tone: '126, 170, 255' }],
  [['poison', 'яд'], { icon: Biohazard, tone: '120, 214, 120' }],
  [['psychic', 'псих'], { icon: Brain, tone: '240, 138, 216' }],
  [['force', 'силов'], { icon: Sparkles, tone: '199, 155, 255' }],
]
const NEUTRAL: DamageStyle = { icon: Ban, tone: '168, 175, 186' }

export function damageStyle(value: string, label = ''): DamageStyle {
  const keys = [value.toLowerCase(), label.toLocaleLowerCase('ru')]
  for (const [names, style] of STYLES) {
    if (names.some((n) => keys.some((k) => k === n || k.startsWith(n)))) return style
  }
  return NEUTRAL
}

export function DamageTypePicker({
  types,
  value,
  onChange,
}: {
  types: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  const options = [{ value: '', label: 'без типа', icon: <Ban aria-hidden="true" /> }].concat(
    types.map((t) => {
      const s = damageStyle(t.value, t.label)
      const Icon = s.icon
      return { value: t.value, label: t.label, icon: <Icon aria-hidden="true" style={{ color: `rgb(${s.tone})` }} /> }
    }),
  )
  return (
    <span className="cw-dmg" title="Тип урона: сопротивления и иммунитеты учтутся">
      <Select look="bare" label="Тип урона" placeholder="тип урона" value={value} options={options} onChange={onChange} />
    </span>
  )
}
