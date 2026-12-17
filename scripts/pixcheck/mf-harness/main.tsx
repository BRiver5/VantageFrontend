// Стенд сверки карты на столе (scripts/pixcheck/mfcheck.mjs): MapField в настоящем RoomProvider.
// Снимок комнаты, карту и ответы сервера подставляет проверка; сокет комнаты поддельный (см. mfcheck.mjs).
// ?aim=1 — наводится заклинание героя (конус от себя), ?targeting=1 — выбор целей кликом.
import '../../../src/domGuard'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../../../src/index.css'
import { installSettings } from '../../../src/settings/apply'
import { RoomProvider } from '../../../src/rooms/RoomProvider'
import { MapField } from '../../../src/maps/MapField'
import type { AimInfo, AimRequest, MapToken } from '../../../src/maps/types'

installSettings()
const opt = new URLSearchParams(location.search)
const log = (s: string) => {
  const el = document.getElementById('log')
  if (el) el.textContent += s + '\n'
}

function App() {
  const [picked, setPicked] = useState<string[]>([])
  const aim = opt.get('aim')
    ? { targeting: { mode: 'area_from_self' as const, shape: 'cone' as const, size_ft: 15, range_ft: 0, joystick: { rotate: true, step_deg: 5, distance: false, snap_to_grid: false } }, casterCombatantId: 'cb-hero', color: '#ff8a3d', spell: 'Огненные ладони' }
    : null
  const aimInfo: AimInfo | null = null
  return (
    <div style={{ position: 'relative', width: 1200, height: 800 }}>
      <MapField
        targeting={!!opt.get('targeting')}
        picked={picked}
        chances={{ 'cb-gob': 0.65 }}
        onTarget={(id) => {
          log('target ' + id)
          setPicked((p) => [...p, id])
        }}
        onOpen={(t: MapToken) => log('open ' + t.id)}
        aim={aim}
        aimInfo={aimInfo}
        onAim={(req: AimRequest | null) => log('aim ' + JSON.stringify(req))}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <RoomProvider roomId="r1">
      <App />
    </RoomProvider>
    <pre id="log" />
  </BrowserRouter>,
)
