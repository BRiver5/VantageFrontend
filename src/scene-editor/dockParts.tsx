/**
 * Детали нижней панели инструмента: короткий ползунок, лента текстур, выпадашка «ещё» для редких настроек.
 * Нижняя панель — одна на все инструменты, как полоса действий в BG2: частое — на виду, редкое — за шестерёнкой.
 */
import { Settings2 } from 'lucide-react'
import { useRef, useState, type ReactNode, type WheelEvent } from 'react'
import type { BiomeSet } from '../scene/biome'
import { useTextureOptions, type TextureUse } from './TexturePicker'
import { useDismiss } from '../input/useDismiss'
import { IconButton, Segmented, Slider } from '../ui/kit'

/** колесо мыши крутит ленту вбок */
export const wheelSideways = (e: WheelEvent<HTMLElement>) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY
}

type SliderProps = {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  show?: (v: number) => string
  title?: string
}

export function DockSlider({ label, value, min, max, step = 1, onChange, show, title }: SliderProps) {
  return (
    <div className="se-dslider-box" title={title}>
      <Slider className="se-dslider" showLabel label={label} value={value} min={min} max={max} step={step} format={show ?? ((v) => v)} onChange={onChange} />
    </div>
  )
}

/** шестерёнка с выпадающими вверх настройками */
export function DockMore({ children, label = 'Ещё настройки' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(box, () => setOpen(false), { enabled: open, capture: true, escape: false })
  return (
    <div className="se-more" ref={box}>
      <IconButton label={label} on={open} aria-pressed={undefined} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Settings2 aria-hidden="true" />
      </IconButton>
      {open && (
        <div className="se-pop" role="dialog" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  )
}

type RibbonProps = {
  use: TextureUse
  value: string | null | undefined
  onChange: (v: string | null) => void
  biome: BiomeSet | null
  allowNone?: boolean
  label: string
  noneTitle?: string
}

/** лента текстур: из биома и из библиотеки, клик — выбрать */
export function TexRibbon({ use, value, onChange, biome, allowNone = true, label, noneTitle = 'Без текстуры' }: RibbonProps) {
  const { fromBiome, libOpts } = useTextureOptions(use, biome, true, '')
  return (
    <div className="se-ribbon" onWheel={wheelSideways} role="radiogroup" aria-label={label}>
      {allowNone && (
        <button
          type="button"
          role="radio"
          aria-checked={!value}
          className={`se-tile${!value ? ' is-on' : ''}`}
          title={noneTitle}
          onClick={() => onChange(null)}
        >
          <span className="se-tex-none" />
        </button>
      )}
      {[...fromBiome, ...libOpts].map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={`se-tile${o.value === value ? ' is-on' : ''}`}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          <img src={o.thumb} alt="" loading="lazy" />
        </button>
      ))}
    </div>
  )
}

export type ModeOption<T extends string> = { value: T; label: string; icon?: ReactNode; title?: string; disabled?: boolean }

/** режимы в панели — сегменты кита: значок и подпись под ним; подсказка — на всей кнопке */
export function Modes<T extends string>({
  label,
  value,
  options,
  onChange,
  grid,
}: {
  label: string
  value: T
  options: readonly ModeOption<T>[]
  onChange: (v: T) => void
  grid?: boolean
}) {
  return (
    <Segmented
      className={`se-modes${grid ? ' is-grid' : ''}`}
      label={label}
      value={value}
      onChange={onChange}
      options={options.map((o) => ({
        value: o.value,
        disabled: o.disabled,
        label: (
          <span className="se-mode" title={o.title ?? o.label}>
            {o.icon}
            <span>{o.label}</span>
          </span>
        ),
      }))}
    />
  )
}
