// Стенд сверки редактора сцены (scripts/pixcheck/scenecheck.mjs): SceneEditor с поддельной картой m1
import '../../../src/domGuard'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../../../src/index.css'
import { AuthProvider } from '../../../src/auth/AuthContext'
import { RoomProvider } from '../../../src/rooms/RoomProvider'
import { SceneEditor } from '../../../src/scene-editor/SceneEditor'
import { emptyScene } from '../../../src/scene/types'
import { installSettings } from '../../../src/settings/apply'

installSettings()
const fixture = {
  id: 'm1',
  room_id: 'r1',
  name: 'Стенд',
  description: '',
  revision: 1,
  revealed: false,
  grid: { kind: 'square', cell_px: 70, feet_per_cell: 5, cols: 24, rows: 14, offset_x: 0, offset_y: 0, area_rule: 'center', diagonal: '5' },
  layers: [],
  terrain: { elevation: {}, difficult: [], water: [], climbable: [] },
  // два объекта (без картинок): выбор, ручки, колесо, поворот и масштаб, находка в контейнере
  objects: [
    {
      id: 'o1',
      name: 'Бочка',
      x: 1435,
      y: 735,
      w: 140,
      h: 70,
      rotation: 0,
      z: 0,
      height_ft: 3,
      base_ft: 0,
      climbable: false,
      cover: 'half',
      blocks_move: true,
      blocks_sight: false,
      blocks_light: false,
      walkable_top: false,
      container: false,
      scale: 1,
    },
    {
      id: 'o2',
      name: 'Сундук',
      x: 1575,
      y: 875,
      w: 70,
      h: 70,
      rotation: 0,
      z: 1,
      height_ft: 2,
      base_ft: 0,
      climbable: false,
      cover: 'none',
      blocks_move: true,
      blocks_sight: false,
      blocks_light: false,
      walkable_top: false,
      container: true,
      scale: 1,
    },
  ],
  walls: [],
  lights: [],
  ambient: { level: 'bright', color: null },
  tokens: [],
  items: [],
  zones: [],
  fog: { mode: 'off', honest: false, shared_party_vision: false },
  scene: emptyScene('summer'),
}
const realFetch = window.fetch.bind(window)
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const method = (init?.method ?? 'GET').toUpperCase()
  if (method === 'GET' && /\/api\/rooms\/r1\/maps\/m1(\?|$)/.test(url))
    return Promise.resolve(new Response(JSON.stringify(fixture), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  // запись не уходит никуда и не завершается: автосохранение не влияет на сверку по времени
  if (method !== 'GET' && method !== 'HEAD') return new Promise<Response>(() => undefined)
  return realFetch(input, init)
}
// состояние карты редактора — из хуков React (useMapDoc: первое состояние с grid и revision)
;(() => {
  type Fiber = { child: Fiber | null; sibling: Fiber | null; type: { name?: string } | string | null; memoizedState: unknown; memoizedProps: unknown }
  // текущее дерево — от корня (у волокна из DOM может оказаться устаревшая копия)
  const find = (ok: (f: Fiber) => boolean): Fiber | null => {
    const rootEl = document.getElementById('root') as unknown as Record<string, { stateNode: { current: Fiber } }>
    const ck = Object.keys(rootEl).find((k) => k.startsWith('__reactContainer$'))
    if (!ck) return null
    const stack: Fiber[] = [rootEl[ck].stateNode.current]
    while (stack.length) {
      const x = stack.pop()!
      if (ok(x)) return x
      if (x.sibling) stack.push(x.sibling)
      if (x.child) stack.push(x.child)
    }
    return null
  }
  const w = window as unknown as { __seMap: () => unknown; __seCanvas: () => unknown }
  // карта редактора: первое состояние SceneEditor с grid и revision (useMapDoc)
  w.__seMap = () => {
    const f = find((x) => !!x.type && typeof x.type !== 'string' && x.type.name === 'SceneEditor')
    let h = f?.memoizedState as { memoizedState: unknown; next: unknown } | null
    while (h) {
      const v = h.memoizedState as { grid?: unknown; revision?: unknown } | null
      if (v && typeof v === 'object' && 'grid' in v && 'revision' in v) return v
      h = h.next as typeof h
    }
    return 'нет карты'
  }
  // что редактор отдал холсту: карта вида, наложения, класс курсора
  w.__seCanvas = () => {
    const f = find((x) => {
      const p = x.memoizedProps as Record<string, unknown> | null
      return !!p && typeof p === 'object' && 'overlays' in p && 'onPointer' in p && typeof x.type !== 'string'
    })
    if (!f) return 'нет холста'
    const p = f.memoizedProps as Record<string, unknown>
    return JSON.stringify({ map: p.map, viewer: p.viewer, overlays: p.overlays, className: p.className }, (_k, v) =>
      v instanceof Set ? [...v] : v instanceof Map ? [...v] : v,
    )
  }
})()
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <AuthProvider>
      <RoomProvider roomId="r1">
        <SceneEditor mapId="m1" onClose={() => undefined} />
      </RoomProvider>
    </AuthProvider>
  </BrowserRouter>,
)
