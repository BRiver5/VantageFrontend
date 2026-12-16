/**
 * Сверка живой сцены (scene/SceneRenderer и scene/render/*): синтетический биом из canvas-текстур
 * покрывает все ветки с ассетами — шейдер земли, ленты троп, мосты и лестницы, вода с камнями и
 * водопадами, рельеф, полы, стены с декором, двери и окна; плюс сцена без биома. Мастер и игрок, два
 * ракурса, маска солнечных теней, смена только мирового света, кадр с анимацией.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/scene.mjs <старый> <новый>
 * (например http://localhost:5192 http://localhost:5191). Порядок запуска серверов — в docs/REFACTOR_PLAN.md.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)

const bases = process.argv.slice(2)

async function probe(page) {
  return page.evaluate(async () => {
    const out = {}
    const sha = async (s) => {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
      return [...new Uint8Array(b)]
        .slice(0, 8)
        .map((x) => x.toString(16).padStart(2, '0'))
        .join('')
    }
    const url = (c) => (c ? c.toDataURL('image/png') : 'null')

    // текстура по ключу: цвет от хеша, полосы; у путей — прозрачная кромка, у объектов — круг с альфой
    const hue = (k) => [...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 360
    const img = (key, w, h, kind) => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const g = c.getContext('2d')
      const H = hue(key)
      if (kind === 'blob') {
        g.fillStyle = `hsl(${H} 55% 40%)`
        g.beginPath()
        g.ellipse(w / 2, h / 2, w * 0.45, h * 0.42, 0, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = `hsla(${(H + 60) % 360} 60% 60% / 0.6)`
        g.fillRect(w * 0.3, h * 0.3, w * 0.2, h * 0.15)
        return c.toDataURL()
      }
      for (let y = 0; y < h; y += 8) {
        g.fillStyle = `hsl(${(H + y) % 360} 45% ${30 + ((y / 8) % 4) * 8}%)`
        g.fillRect(0, y, w, 8)
      }
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = `hsla(${(H + 180) % 360} 50% 50% / 0.35)`
        g.fillRect(x, 0, 5, h)
      }
      if (kind === 'strip') {
        // рваная кромка: верх и низ прозрачные
        const d = g.getImageData(0, 0, w, h)
        for (let y = 0; y < h; y++) {
          const t = Math.min(y, h - 1 - y) / (h / 2)
          const a = t < 0.3 ? t / 0.3 : 1
          for (let x = 0; x < w; x++) d.data[(y * w + x) * 4 + 3] = Math.round(255 * a * (0.7 + (0.3 * ((x * 7 + y * 3) % 5)) / 4))
        }
        g.putImageData(d, 0, 0)
      }
      return c.toDataURL()
    }
    const { DEFAULT_BRIDGE, DEFAULT_STAIRS } = await import('/src/scene/crossings.ts')
    const spec = {
      'terrain/grass_base': [256, 256, 'tile'],
      'terrain/grass_detail': [256, 256, 'tile'],
      'terrain/dirt_base': [256, 256, 'tile'],
      'terrain/floor_planks': [128, 128, 'tile'],
      'terrain/floor_stone': [128, 128, 'tile'],
      'paths/trail_river': [256, 64, 'strip'],
      'paths/trail_road': [256, 64, 'strip'],
      'walls/stone_wall': [256, 64, 'tile'],
      'walls/wood_fence': [256, 32, 'tile'],
      'objects/pillar_01': [64, 64, 'blob'],
      'objects/tree_oak_01': [200, 200, 'blob'],
      'objects/tree_pine_02': [180, 200, 'blob'],
      'objects/tree_oak_03': [220, 210, 'blob'],
      'objects/bush_01': [90, 80, 'blob'],
      'objects/bush_02': [80, 90, 'blob'],
      'objects/rock_01': [120, 100, 'blob'],
      'objects/rock_02': [90, 90, 'blob'],
      'objects/rock_03': [70, 60, 'blob'],
      'objects/bridge_tall': [64, 192, 'tile'],
      'portals/door_wood': [128, 40, 'tile'],
      'portals/window_glass': [128, 24, 'tile'],
      [DEFAULT_BRIDGE]: [256, 96, 'strip'],
      [DEFAULT_STAIRS]: [256, 48, 'strip'],
    }
    const assets = {}
    for (const [k, [w, h, kind]] of Object.entries(spec))
      assets[k] = {
        id: k,
        kind: 'image',
        category: k.split('/')[0],
        title: { en: k },
        w,
        h,
        footprint: { w_cells: 1, h_cells: 1 },
        data: kind === 'tile' && k.startsWith('terrain/') ? { tile_px: 256, src_px: [256], ppc: 128 } : null,
        urls: { original: img(k, w, h, kind) },
      }
    const biome = { id: 'synthetic', title: 'Синтетика', family: 'forest', label: 'Синтетика', season: null, world: {}, ground: 'terrain/grass_base', assets }

    const { demoSceneMap } = await import('/src/scene/demo.ts')
    const { blankMap } = await import('/src/maps/newMaps.ts')
    const { rebuildWalls } = await import('/src/scene/sceneWalls.ts')
    const { SceneRenderer } = await import('/src/scene/SceneRenderer.ts')
    const pts = (a) => a.map(([x, y]) => ({ x, y }))

    const make = (set) => {
      const part = demoSceneMap(set, blankMap('Сверка'))
      const m = { id: 'cmp', room_id: null, revision: 0, revealed: true, description: '', ...part }
      const sc = structuredClone(m.scene)
      sc.world = { ...sc.world, wind_strength: 0.6, shadow_length: 1, light_intensity: 0.9 }
      // вода с камнями через дорогу и на уступе рельефа (водопады), рельеф поперёк дороги — авто-мосты и лестницы
      sc.water = {
        strokes: [
          {
            id: 'w1',
            points: pts([
              [200, 1150],
              [600, 1250],
              [1000, 1200],
            ]),
            radius: 90,
          },
          {
            id: 'w2',
            points: pts([
              [1500, 700],
              [1700, 760],
              [1900, 800],
            ]),
            radius: 80,
          },
        ],
        style: 'river',
        waves: 0.8,
        rocks: 0.7,
      }
      sc.relief = {
        strokes: [
          {
            id: 'r1',
            points: pts([
              [1600, 500],
              [1700, 900],
            ]),
            radius: 170,
            height_ft: 20,
            mode: 'raise',
          },
          {
            id: 'r2',
            points: pts([
              [500, 700],
              [700, 900],
            ]),
            radius: 120,
            height_ft: 10,
            mode: 'raise',
          },
        ],
      }
      if (set) {
        const road = sc.paths[1]
        road.texture = 'paths/trail_road'
        road.segments = [
          { id: 's1', from_t: 0.3, to_t: 0.36, kind: 'bridge', style_key: 'objects/bridge_tall' },
          { id: 's2', from_t: 0.43, to_t: 0.53, kind: 'bridge', style_key: null },
          { id: 's3', from_t: 0.78, to_t: 0.84, kind: 'stairs', style_key: null },
        ]
        // ещё тропа без текстуры (грунт в земле) и путь-грунт с текстурой земли
        sc.paths.push({
          id: 'p3',
          points: pts([
            [100, 300],
            [500, 420],
            [900, 380],
          ]),
          closed: false,
          width: 60,
          texture: null,
          edge_soft: 0.4,
          opacity: 1,
          z: 1,
          segments: [],
          level_id: null,
        })
        sc.paths.push({
          id: 'p4',
          points: pts([
            [1200, 1300],
            [1500, 1350],
            [2000, 1250],
          ]),
          closed: false,
          width: 80,
          texture: 'terrain/dirt_base',
          edge_soft: 0.9,
          opacity: 1,
          z: 2,
          segments: [],
          level_id: null,
        })
        const house = sc.walls_art[1]
        house.room = true
        house.floor = 'terrain/floor_planks'
        house.floor_tile_px = 140
        house.tint = '#c0a080'
        house.doors = [
          { id: 'd1', from_t: 0.08, to_t: 0.14, kind: 'door', asset: 'portals/door_wood', open: true, swing: -1 },
          { id: 'd2', from_t: 0.3, to_t: 0.36, kind: 'door', asset: 'portals/door_wood' },
          { id: 'd3', from_t: 0.6, to_t: 0.66, kind: 'window', asset: 'portals/window_glass' },
          { id: 'd4', from_t: 0.8, to_t: 0.86, kind: 'window' },
        ]
        sc.interiors = [
          {
            id: 'i1',
            points: pts([
              [300, 1300],
              [600, 1300],
              [600, 1500],
              [300, 1500],
            ]),
            floor: 'terrain/floor_stone',
            floor_tile_px: 90,
            roof: true,
            level_id: null,
          },
        ]
        m.objects = [
          ...m.objects,
          { ...m.objects[0], id: 'hid', x: 1100, y: 900, hidden: true, tint: '#ff8080', flip_x: true, sway: false },
          { ...m.objects[0], id: 'nomg', x: 1200, y: 1000, image_url: null },
          { ...m.objects[0], id: 'inwater', x: 600, y: 1250, sway: false },
        ]
      }
      m.scene = sc
      return { ...m, walls: rebuildWalls(m.walls ?? [], sc) }
    }

    const settle = async (sr, map, isDm) => {
      for (let i = 0; i < 5; i++) {
        sr.sync(map, set(map), isDm, true)
        await new Promise((r) => setTimeout(r, 300))
      }
    }
    const set = (m) => (m.__biome === undefined ? null : m.__biome)

    const run = async (name, fn) => {
      try {
        const v = await fn()
        out[name] = await sha(v)
      } catch (e) {
        out[name] = 'ERR ' + (e?.stack ?? e?.message ?? e)
      }
    }

    for (const withBiome of [true, false]) {
      const tag = withBiome ? 'biome' : 'plain'
      const map = make(withBiome ? biome : null)
      map.__biome = withBiome ? biome : null
      for (const isDm of [true, false]) {
        await run(`${tag}:${isDm ? 'dm' : 'player'}`, async () => {
          const sr = new SceneRenderer()
          await sr.init()
          await settle(sr, map, isDm)
          const frames = [
            url(sr.render({ x: 0, y: 0, k: 0.45 }, 1100, 760, 1, 1234, true)),
            url(sr.render({ x: -700, y: -300, k: 1.3 }, 900, 700, 2, 1234, true)),
            sr.sunShadow ? url(sr.sunShadow.canvas) + `:${sr.sunShadow.w}x${sr.sunShadow.h}:${sr.sunShadow.alpha}` : 'nosun',
            `anim=${sr.animating}`,
          ]
          // поменялся только мировой свет — короткая пересборка
          const m2 = { ...map, scene: { ...map.scene, world: { ...map.scene.world, shadow_angle: 40, shadow_length: 1.4, light_intensity: 0.6 } } }
          m2.__biome = map.__biome
          const g0 = sr.generation
          sr.sync(m2, set(m2), isDm)
          frames.push(`gen+${sr.generation - g0}`)
          frames.push(url(sr.render({ x: 0, y: 0, k: 0.45 }, 1100, 760, 1, 1234, true)))
          frames.push(sr.sunShadow ? url(sr.sunShadow.canvas) : 'nosun')
          // анимированный кадр с фиксированным временем
          frames.push(url(sr.render({ x: -200, y: -100, k: 0.8 }, 800, 600, 1, 98765, false)))
          sr.destroy()
          return frames.join('|')
        })
      }
    }
    return out
  })
}

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
const results = []
for (const base of bases) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  await page.route('**/*', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.abort()))
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
  const r = await probe(page)
  const port = new URL(base).port
  results.push(r)
  console.log(base, JSON.stringify(r, null, 1), errs.length ? errs : '')
  await page.close()
}
await browser.close()
if (results.length === 2) {
  const [a, b] = results
  const keys = Object.keys(a)
  const diff = keys.filter((k) => a[k] !== b[k] || String(a[k]).startsWith('ERR'))
  console.log(diff.length ? 'РАЗНИЦА: ' + diff.join(', ') : 'SAME (' + keys.length + ' наборов)')
}
