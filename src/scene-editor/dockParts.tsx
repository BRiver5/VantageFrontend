/**
 * Детали нижней панели инструмента: короткий ползунок, лента текстур, выпадашка «ещё» для редких настроек.
 * Нижняя панель — одна на все инструменты, как полоса действий в BG2: частое — на виду, редкое — за шестерёнкой.
 */
import { Settings2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode, type WheelEvent } from 'react'
import type { BiomeSet } from '../scene/biome'
import { useTextureOptions, type TextureUse } from './TexturePicker'

/** колесо мыши крутит ленту вбок */
export const wheelSideways = (e: WheelEvent<HTMLElement>) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY
}

type SliderProps = { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: (v: number) => string; title?: string }

export function DockSlider({ label, value, min, max, step = 1, onChange, show, title }: SliderProps) {
  return (
    <label className="se-dslider" title={title}>
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(+e.target.value)} />
      <output>{show ? show(value) : value}</output>
    </label>
  )
}

/** шестерёнка с выпадающими вверх настройками */
export function DockMore({ children, label = 'Ещё настройки' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [open])
  return (
    <div className="se-more" ref={box}>
      <button type="button" className={`se-bbtn is-icon${open ? ' is-on' : ''}`} aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((v) => !v)}>
        <Settings2 aria-hidden="true" />
      </button>
      {open && (
        <div className="se-pop" role="dialog" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  )
}

type RibbonProps = { use: TextureUse; value: string | null | undefined; onChange: (v: string | null) => void; biome: BiomeSet | null; allowNone?: boolean; label: string; noneTitle?: string }

/** лента текстур: из биома и из библиотеки, клик — выбрать */
export function TexRibbon({ use, value, onChange, biome, allowNone = true, label, noneTitle = 'Без текстуры' }: RibbonProps) {
  const { fromBiome, libOpts } = useTextureOptions(use, biome, true, '')
  return (
    <div className="se-ribbon" onWheel={wheelSideways} role="radiogroup" aria-label={label}>
      {allowNone && (
        <button type="button" role="radio" aria-checked={!value} className={`se-tile${!value ? ' is-on' : ''}`} title={noneTitle} onClick={() => onChange(null)}>
          <span className="se-tex-none" />
        </button>
      )}
      {[...fromBiome, ...libOpts].map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={`se-tile${o.value === value ? ' is-on' : ''}`} title={o.title} onClick={() => onChange(o.value)}>
          <img src={o.thumb} alt="" loading="lazy" />
        </button>
      ))}
    </div>
  )
}

/** кнопка-режим в панели: значок и подпись под ним */
export function ModeBtn({ on, onClick, icon: Icon, label, title, disabled }: { on: boolean; onClick: () => void; icon: typeof Settings2; label: string; title?: string; disabled?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`se-mode${on ? ' is-on' : ''}`} title={title ?? label} disabled={disabled} onClick={onClick}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </button>
  )
}
