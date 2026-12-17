/**
 * Синтетическая сцена для сверок и замеров (scene.mjs, scenebench.mjs): биом из canvas-текстур, который
 * покрывает все ветки с ассетами, и карта демо с водой, рельефом, мостами, лестницами, домом с дверями,
 * помещением и скрытыми объектами. Ставит в страницу `window.__sceneFixture = { biome, make }`:
 * `make(biome | null)` — карта (с биомом или цветом). Страница должна быть с vite dev (импорты /src/…).
 */
export async function installSceneFixture(page) {
  await page.evaluate(async () => {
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
    window.__sceneFixture = { biome, make }
  })
}
