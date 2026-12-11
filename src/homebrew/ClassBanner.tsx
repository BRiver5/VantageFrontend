/**
 * Подкласс в ленте: слева — круглая иконка класса (арт героя из справочника или своя картинка),
 * от неё вправо на всю ширину строки развевается полотно знамени. Фиолетовое — подкласс колдует
 * (класс-заклинатель или свои заклинания), красное — обходится сталью. На полотне — особенности по уровням.
 */
import { useEffect, useId, useState } from 'react'
import { fetchAll, type GameClass, type HomebrewSubclassData } from '../api'
import { useReducedMotion } from '../settings/motion'

export interface ClassInfo {
  name: string
  image: string | null
  caster: boolean
}
interface ClassIndex {
  of: (d: Pick<HomebrewSubclassData, 'parent_class_id' | 'parent_class_name'>) => ClassInfo | null
}

type Loaded = { byId: Map<string, ClassInfo>; byName: Map<string, ClassInfo> }

/* классы обеих редакций — один раз на всё приложение */
let loading: Promise<Loaded> | null = null
function loadClasses(): Promise<Loaded> {
  loading ??= Promise.all([fetchAll<GameClass>('classes', { edition: '2024' }), fetchAll<GameClass>('classes', { edition: '2014' })])
    .catch(() => [[], []] as GameClass[][])
    .then(([a, b]) => {
      const byId = new Map<string, ClassInfo>()
      const byName = new Map<string, ClassInfo>()
      for (const c of [...b, ...a]) {
        const info = { name: c.class_name, image: c.image_gallery?.[0] ?? null, caster: c.is_caster }
        byId.set(c.id, info)
        const key = c.class_name.trim().toLowerCase()
        if (!byName.get(key)?.image) byName.set(key, info)
      }
      return { byId, byName }
    })
  return loading
}

const EMPTY: ClassIndex = { of: () => null }

/** Классы справочника для подписи и арта подклассов (загружаются, только когда нужны) */
export function useClassIndex(enabled = true): ClassIndex {
  const [index, setIndex] = useState<ClassIndex>(EMPTY)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    void loadClasses().then((all) => {
      if (!alive) return
      setIndex({
        of: (d) => {
          const byId = d.parent_class_id ? all.byId.get(d.parent_class_id) : undefined
          const byName = all.byName.get((d.parent_class_name || '').trim().toLowerCase())
          // у класса 2024 может не быть картинки — берём её у одноимённого класса 2014
          if (byId && !byId.image && byName?.image) return { ...byId, image: byName.image }
          return byId ?? byName ?? null
        },
      })
    })
    return () => {
      alive = false
    }
  }, [enabled])
  return index
}

/** Заклинатель ли подкласс: свои заклинания или класс-заклинатель */
export function subclassCasts(d: HomebrewSubclassData, cls: ClassInfo | null): boolean {
  return (d.spell_count ?? d.spells?.length ?? 0) > 0 || !!cls?.caster
}

/* Полотно в координатах 1000×64: верхняя кромка — синусоида, размах растёт от древка к хвосту,
   на конце — ласточкин хвост. Фазы волны — кадры анимации. */
const W = 1000
const STEPS = 28
const THICK = 42
const FRAMES = 8

function cloth(phase: number): string {
  const top: [number, number][] = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    top.push([t * W, 9 + (1 + 7 * t) * Math.sin(t * Math.PI * 3 - phase)])
  }
  const [ex, ey] = top[STEPS]
  const pts = top.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`)
  const bottom = [...top].reverse().map(([x, y]) => `${x.toFixed(1)} ${(y + THICK).toFixed(1)}`)
  return `M${pts.join(' L')} L${(ex - 46).toFixed(1)} ${(ey + THICK / 2).toFixed(1)} L${bottom.join(' L')} Z`
}
const STILL = cloth(0.6)
const WAVE = Array.from({ length: FRAMES + 1 }, (_, i) => cloth(0.6 + (i / FRAMES) * Math.PI * 2)).join(';')
// длина волны полотна — 2/3 ширины: складки бегут вместе с ней
const FOLD = (W * 2) / 3

export function ClassFlag({ caster, children }: { caster: boolean; children?: React.ReactNode }) {
  const id = useId().replace(/:/g, '')
  const still = useReducedMotion()
  return (
    <span className={`fl-cloth ${caster ? 'is-caster' : 'is-martial'}`}>
      <svg viewBox={`0 0 ${W} 64`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--fl-hi)" />
            <stop offset="1" stopColor="var(--fl-lo)" />
          </linearGradient>
          <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={FOLD} y2="0" spreadMethod="repeat">
            <stop offset="0" stopColor="#000" stopOpacity="0.32" />
            <stop offset="0.3" stopColor="#fff" stopOpacity="0.14" />
            <stop offset="0.55" stopColor="#000" stopOpacity="0.04" />
            <stop offset="1" stopColor="#000" stopOpacity="0.32" />
            {!still && <animateTransform attributeName="gradientTransform" type="translate" values={`0 0; ${FOLD} 0`} dur="5s" repeatCount="indefinite" />}
          </linearGradient>
        </defs>
        {[`url(#${id}c)`, `url(#${id}f)`].map((fill, i) => (
          <path key={i} d={STILL} fill={fill} className={i ? undefined : 'fl-cloth-base'} vectorEffect="non-scaling-stroke">
            {!still && <animate attributeName="d" values={WAVE} dur="5s" repeatCount="indefinite" />}
          </path>
        ))}
      </svg>
      {children && <span className="fl-cloth-text">{children}</span>}
    </span>
  )
}
