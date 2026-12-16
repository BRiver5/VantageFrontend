/**
 * /demo/scene — демо-карта без сервера: живая сцена, свет и туман на столе.
 * Ничего не сохраняет. Жетоны тянутся мышью, двери открываются кликом,
 * темнота — ползунком, «Глазами игрока» включает туман и обзор героев.
 * Набор биома берётся с сервера, если он его отдаёт; нет — сцена рисуется цветом.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { MapCanvas } from '../maps/MapCanvas'
import { blankMap } from '../maps/newMaps'
import type { BattleMap, MapToken, Pt } from '../maps/types'
import { defaultBiome, listBiomes, loadBiome, type BiomeInfo } from './biome'
import { demoSceneMap } from './demo'
import { rebuildWalls } from './sceneWalls'

function build(set: Awaited<ReturnType<typeof loadBiome>>): BattleMap {
  const part = demoSceneMap(set, blankMap('Демо: поляна у форта'))
  const m = { id: 'demo', room_id: null, revision: 0, revealed: true, description: '', ...part } as BattleMap
  return { ...m, walls: rebuildWalls(m.walls ?? [], m.scene) }
}

export default function DemoScenePage() {
  const [map, setMap] = useState<BattleMap>(() => build(null))
  const [asPlayer, setAsPlayer] = useState(false)
  const [biomes, setBiomes] = useState<BiomeInfo[]>([])
  const [biomeId, setBiomeId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const drag = useRef<string | null>(null)

  useEffect(() => {
    let live = true
    void listBiomes().then((items) => {
      if (!live) return
      setBiomes(items)
      setBiomeId(defaultBiome(items)?.id ?? null)
      if (!items.length) setLoading(false)
    })
    return () => {
      live = false
    }
  }, [])

  // смена биома пересобирает демо из его набора; темнота остаётся как была
  useEffect(() => {
    if (!biomeId) return
    let live = true
    setLoading(true)
    void loadBiome(biomeId).then((set) => {
      if (!live) return
      setLoading(false)
      if (set) setMap((m) => ({ ...build(set), ambient: m.ambient }))
    })
    return () => {
      live = false
    }
  }, [biomeId])

  const current = biomes.find((b) => b.id === biomeId)
  const biome = current ? current.label : loading ? 'загрузка…' : 'цветом (набора биома нет — войдите на сайт)'

  const party = useMemo(() => map.tokens.filter((t) => t.side === 'party').map((t) => t.id), [map.tokens])
  const viewer = useMemo(() => ({ isDm: true, asPlayer, eyes: asPlayer ? party : [] }), [asPlayer, party])
  const cell = map.grid.cell_px

  const tokenAt = (p: Pt): MapToken | undefined => map.tokens.find((t) => Math.hypot(t.x - p.x, t.y - p.y) <= (cell * t.size) / 2)
  const onPointer = (kind: 'down' | 'move' | 'up', p: Pt) => {
    if (kind === 'down') {
      const t = tokenAt(p)
      drag.current = t?.id ?? null
      return !!t
    }
    const id = drag.current
    if (!id) return
    setMap((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === id ? { ...t, x: Math.round(p.x), y: Math.round(p.y) } : t)) }))
    if (kind === 'up') drag.current = null
    return true
  }
  const onDoor = (id: string) => setMap((m) => ({ ...m, walls: m.walls.map((w) => (w.id === id && w.door ? { ...w, door: { ...w.door, open: !w.door.open } } : w)) }))

  const dark = map.ambient.darkness ?? 0
  return (
    <div style={{ position: 'relative', height: 'calc(100dvh - 2rem)', minHeight: 480 }}>
      <MapCanvas map={map} viewer={viewer} artOf={() => null} onPointer={onPointer} onDoor={onDoor} className="scene-demo-canvas" />
      <aside
        style={{ position: 'absolute', top: 12, left: 12, display: 'grid', gap: 8, padding: '10px 12px', borderRadius: 10, background: 'rgb(20 18 16 / 0.82)', color: '#eee', font: '13px/1.35 system-ui, sans-serif', maxWidth: 300 }}
        aria-label="Демо сцены"
      >
        <b>Демо сцены</b>
        {biomes.length > 0 ? (
          <label style={{ display: 'grid', gap: 2 }}>
            Биом{loading ? ' (загрузка…)' : ''}
            <select value={biomeId ?? ''} onChange={(e) => setBiomeId(e.target.value)}>
              {biomes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label} · {b.family === 'biomes2' ? 'New' : b.family === 'test' ? 'Test' : 'v1'}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span>Биом: {biome}</span>
        )}
        <label style={{ display: 'grid', gap: 2 }}>
          Темнота: {Math.round(dark * 100)} %
          <input type="range" min={0} max={1} step={0.01} value={dark} onChange={(e) => setMap((m) => ({ ...m, ambient: { ...m.ambient, darkness: Number(e.target.value), darkness_started_at: null } }))} />
        </label>
        <label>
          <input type="checkbox" checked={asPlayer} onChange={(e) => setAsPlayer(e.target.checked)} /> Глазами игрока (туман)
        </label>
        <small style={{ opacity: 0.75 }}>
          Тяните жетоны, клик по двери дома — открыть. Лучник стоит на высоте 15 футов и видит поверх забора, эльфийка — нет. Валун закрывает обзор и свет, ящик низкий.
        </small>
        <button
          type="button"
          onClick={() => {
            // без биома демо раньше сбрасывалось в «цветом»; теперь пересобирается из текущего набора
            if (!biomeId) return setMap((m) => ({ ...build(null), ambient: m.ambient }))
            void loadBiome(biomeId).then((set) => setMap((m) => ({ ...build(set), ambient: m.ambient })))
          }}
        >
          Сбросить расстановку
        </button>
      </aside>
    </div>
  )
}
