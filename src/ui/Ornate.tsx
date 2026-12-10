/**
 * Орнаментальные примитивы в духе игровых интерфейсов: завитки у заголовков, знак-ромб,
 * огранённая рамка с уголками. Стили — styles/components/ornate.css.
 */
import { useId, type CSSProperties, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

/**
 * Завиток: волосяная линия → стрела → ромб в ромбе → точка. Рисуется слева от заголовка;
 * правый — то же зеркально (.o-flourish.is-end).
 */
export function Flourish({ end = false }: { end?: boolean }) {
  return (
    <span className={`o-flourish${end ? ' is-end' : ''}`} aria-hidden="true">
      <svg viewBox="66 0 94 16" fill="none">
        <path d="M66 8 H124" stroke="currentColor" strokeWidth="1" />
        <path d="M76 5 H122 L127 8 L122 11 H76" stroke="currentColor" strokeWidth="0.75" opacity="0.8" />
        <path d="M142 2.5 L147.5 8 L142 13.5 L136.5 8 Z" stroke="currentColor" strokeWidth="1" />
        <path d="M142 5.5 L144.5 8 L142 10.5 L139.5 8 Z" fill="currentColor" />
        <circle cx="155" cy="8" r="1.4" fill="currentColor" />
      </svg>
    </span>
  )
}

/** Заголовок между двумя завитками. sub — строка под ним курсивом */
export function OrnateTitle({ children, sub, as: Tag = 'h1', className = '' }: { children: ReactNode; sub?: ReactNode; as?: 'h1' | 'h2'; className?: string }) {
  return (
    <header className={`o-title ${className}`}>
      <div className="o-title-row">
        <Flourish />
        <Tag className="o-title-text gold-text">{children}</Tag>
        <Flourish end />
      </div>
      {sub && <p className="o-title-sub">{sub}</p>}
    </header>
  )
}

/**
 * Знак вида: иконка в двойном ромбе цвета --kind (как значок стихии над карточкой).
 * size — сторона описанного квадрата в px.
 */
export function Sigil({ icon: Icon, size = 34, className = '', title }: { icon: LucideIcon; size?: number; className?: string; title?: string }) {
  return (
    <span className={`o-sigil ${className}`} style={{ '--s': `${size}px` } as CSSProperties} title={title} aria-hidden={title ? undefined : true}>
      <Icon aria-hidden="true" />
    </span>
  )
}

/** Тонкий разделитель с ромбом посередине */
export function DiamondRule({ className = '' }: { className?: string }) {
  return (
    <span className={`o-rule ${className}`} aria-hidden="true">
      <i />
    </span>
  )
}

/**
 * Огранённая рамка карточки 3:4: внешняя линия со срезанными углами, внутренняя тоньше,
 * ромбы в углах и внизу. Цвет — --kind сверху, бронза посередине. Кладётся поверх арта.
 */
export function CardFrame() {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="o-cardframe" viewBox="0 0 300 400" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--kind, var(--gold-3))' }} />
          <stop offset="0.5" style={{ stopColor: 'var(--gold-1)' }} />
          <stop offset="1" style={{ stopColor: 'var(--kind, var(--gold-3))' }} />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} vectorEffect="non-scaling-stroke">
        <path className="o-cardframe-outer" d="M14 0.5 H286 L299.5 14 V386 L286 399.5 H14 L0.5 386 V14 Z" vectorEffect="non-scaling-stroke" />
        <path className="o-cardframe-inner" d="M18 7 H282 L293 18 V382 L282 393 H18 L7 382 V18 Z" vectorEffect="non-scaling-stroke" />
      </g>
      <g className="o-cardframe-gems" fill={`url(#${id})`}>
        <path d="M18 14 L22 18 L18 22 L14 18 Z" />
        <path d="M282 14 L286 18 L282 22 L278 18 Z" />
        <path d="M18 378 L22 382 L18 386 L14 382 Z" />
        <path d="M282 378 L286 382 L282 386 L278 382 Z" />
        <path d="M150 393 L156 399 L150 405 L144 399 Z" />
      </g>
    </svg>
  )
}

/**
 * Арочная рамка карты (как в колоде призыва): стрельчатый верх, ромб на вершине,
 * свет цвета --kind поднимается снизу. Пропорции 2:3.
 */
export function ArchFrame() {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="o-archframe" viewBox="0 -6 200 312" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'rgb(var(--bg-3-rgb))' }} />
          <stop offset="0.55" style={{ stopColor: 'rgb(var(--bg-0-rgb))' }} />
          <stop offset="1" style={{ stopColor: 'rgb(var(--bg-1-rgb))' }} />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="0.5" cy="1" r="0.75">
          <stop offset="0" style={{ stopColor: 'var(--kind, var(--gold-3))', stopOpacity: 0.75 }} />
          <stop offset="0.45" style={{ stopColor: 'var(--kind, var(--gold-3))', stopOpacity: 0.16 }} />
          <stop offset="1" style={{ stopColor: 'var(--kind, var(--gold-3))', stopOpacity: 0 }} />
        </radialGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--gold-3)' }} />
          <stop offset="0.6" style={{ stopColor: 'var(--gold-1)' }} />
          <stop offset="1" style={{ stopColor: 'var(--kind, var(--gold-3))' }} />
        </linearGradient>
      </defs>
      <path d="M8 86 C8 44 48 16 100 6 C152 16 192 44 192 86 V286 L178 298 H22 L8 286 Z" fill={`url(#${id}f)`} />
      <path className="o-archframe-glow" d="M8 86 C8 44 48 16 100 6 C152 16 192 44 192 86 V286 L178 298 H22 L8 286 Z" fill={`url(#${id}g)`} />
      <path d="M8 86 C8 44 48 16 100 6 C152 16 192 44 192 86 V286 L178 298 H22 L8 286 Z" stroke={`url(#${id}s)`} strokeWidth="1.4" />
      <path d="M16 89 C16 52 52 27 100 17 C148 27 184 52 184 89 V282 L174 290 H26 L16 282 Z" stroke={`url(#${id}s)`} strokeWidth="0.8" opacity="0.5" />
      <path d="M100 -2 L107 6 L100 14 L93 6 Z" style={{ fill: 'rgb(var(--bg-0-rgb))' }} stroke={`url(#${id}s)`} strokeWidth="1.2" />
      <path d="M100 2.5 L103 6 L100 9.5 L97 6 Z" style={{ fill: 'var(--gold-3)' }} />
      <path d="M100 292 L106 298 L100 304 L94 298 Z" style={{ fill: 'rgb(var(--bg-0-rgb))' }} stroke={`url(#${id}s)`} strokeWidth="1.2" />
    </svg>
  )
}
