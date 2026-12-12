/**
 * Витрина наборов кубиков — полка: на деревянной доске стоят d20 каждого набора в 3D.
 * Нажмите на кубик — он плавно подлетает ближе и вращается (можно крутить), ниже — его имя и кнопки.
 * Листать: стрелки, клавиши ← →, горизонтальная прокрутка; длинная полка едет за выбранным.
 */
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { DesignRecord } from './api'

// Babylon тяжёлый — отдельным куском
const ShelfScene = lazy(() => import('./ShelfScene'))

interface Props {
  items: DesignRecord[]
  /** какой набор сразу выдвинуть (например, активный) */
  startId?: string | null
  /** подписи и кнопки под выбранным набором */
  info: (rec: DesignRecord) => ReactNode
  label?: string
}

export default function DiceShelf({ items, startId, info, label = 'Полка наборов кубиков' }: Props) {
  const [picked, setPicked] = useState<number | null>(() => {
    const i = items.findIndex((r) => r.id === startId)
    return i >= 0 ? i : null
  })
  const [wheelAt, setWheelAt] = useState(0)
  const n = items.length
  const i = picked !== null && picked < n ? picked : null
  const cur = i !== null ? items[i] : null
  if (!n) return null
  const go = (d: number) => setPicked(i === null ? (d > 0 ? 0 : n - 1) : (i + d + n) % n)

  return (
    <section
      className="shelf"
      aria-label={label}
      aria-roledescription="карусель"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Escape') return setPicked(null)
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        go(e.key === 'ArrowLeft' ? -1 : 1)
      }}
    >
      <div
        className="shelf-stage"
        onWheel={(e) => {
          // горизонтальная прокрутка (тачпад, shift+колесо) листает полку
          const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0
          if (Math.abs(dx) < 12 || n < 2) return
          const now = performance.now()
          if (now - wheelAt < 350) return
          setWheelAt(now)
          go(dx > 0 ? 1 : -1)
        }}
      >
        <Suspense fallback={<span className="dice-spin is-wait" aria-hidden="true" />}>
          <ShelfScene items={items} selected={i} onSelect={setPicked} />
        </Suspense>
        {n > 1 && (
          <>
            <button type="button" className="shelf-arrow is-l" onClick={() => go(-1)} aria-label="Предыдущий набор">
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="shelf-arrow is-r" onClick={() => go(1)} aria-label="Следующий набор">
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {cur ? (
        <div className="shelf-info" key={cur.id} aria-live="polite">
          <b className="shelf-name">
            {cur.name}
            {n > 1 && (
              <small className="shelf-count">
                {(i ?? 0) + 1} из {n}
              </small>
            )}
          </b>
          {info(cur)}
        </div>
      ) : (
        <p className="shelf-hint">Нажмите на кубик на полке, чтобы рассмотреть набор</p>
      )}
    </section>
  )
}
