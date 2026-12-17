// Стенд сверки холста карты (scripts/pixcheck/mccheck.mjs): один MapCanvas без комнаты.
// Карту, зрителя и наложения ставит проверка через window.__set; ручка холста — window.__h,
// вызовы обработчиков (onPointer, onToken, onDoor, колесо) пишутся в window.__log.
// Время и кадры подменяет проверка (performance.now, Date.now, requestAnimationFrame).
import '../../../src/domGuard'
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../../../src/index.css'
import { installSettings } from '../../../src/settings/apply'
import { MapCanvas, type MapCanvasHandle, type MapOverlays, type MapViewer } from '../../../src/maps/MapCanvas'
import type { BattleMap, MapToken } from '../../../src/maps/types'

installSettings()
const w = window as unknown as Record<string, unknown>
const log: string[] = []
w.__log = log

// картинки жетонов — свои, из canvas (без сети)
const art = new Map<string, string>()
const artUrl = (id: string) => {
  let u = art.get(id)
  if (!u) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const h = [...id].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 360, 7)
    g.fillStyle = `hsl(${h} 60% 45%)`
    g.fillRect(0, 0, 64, 64)
    g.fillStyle = `hsl(${(h + 120) % 360} 70% 70%)`
    g.fillRect(16, 10, 32, 20)
    u = c.toDataURL()
    art.set(id, u)
  }
  return u
}

type S = { map: BattleMap | null; viewer: MapViewer; overlays?: MapOverlays; wheelTool?: boolean; usePointer?: boolean }

function App() {
  const [s, setS] = useState<S>({ map: null, viewer: { isDm: true, eyes: [] } })
  w.__set = (patch: Partial<S>) => setS((p) => ({ ...p, ...patch }))
  const h = useRef<MapCanvasHandle>(null)
  w.__h = h
  if (!s.map) return null
  return (
    <div style={{ position: 'relative', width: 1000, height: 700 }}>
      <MapCanvas
        ref={h}
        map={s.map}
        viewer={s.viewer}
        overlays={s.overlays}
        artOf={(t: MapToken) => (t.id === 't-noart' ? null : artUrl(t.id))}
        onPointer={(kind, p) => {
          log.push(`pointer ${kind} ${Math.round(p.x)},${Math.round(p.y)}`)
          return s.usePointer && kind === 'down'
        }}
        onWheelTool={(e) => {
          log.push('wheel ' + Math.sign(e.deltaY))
          return !!s.wheelTool
        }}
        onToken={(t) => log.push('token ' + t.id)}
        onDoor={(id) => log.push('door ' + id)}
        className="mc-test"
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
