/**
 * Замер карт без живой сцены (живая сцена — scenebench.mjs):
 *  - карта мира (homebrew/world/map): копия масок перед мазком, отпечатки кисти, заливка в текстуры, отрисовка
 *    рельефа, чтение биомов (classify), значки куска и всей карты, проверка «пусто» на отпускании, случайный мир;
 *  - боевая карта (maps/MapCanvas): время кадра на стенде mc-harness — неподвижный мастер, игрок с честным туманом,
 *    бегущее кольцо хода, мерцающий свет — и какие функции его занимают (профиль, вместе с вложенными).
 * Цифры — медианы. Видеокарта настоящая (ANGLE по умолчанию), её имя печатается первой строкой.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> CHROME=<путь к Chrome> node scripts/pixcheck/mapbench.mjs <адрес vite dev> [world|battle]
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [BASE, ONLY] = process.argv.slice(2)
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu'],
})
const newPage = async () => {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage()
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url())
    return u.pathname.startsWith('/api') || u.pathname.startsWith('/media') || r.request().method() !== 'GET' ? r.abort() : r.continue()
  })
  return page
}

/* ---------- карта мира ---------- */

async function world() {
  const page = await newPage()
  await page.goto(BASE + '/scripts/pixcheck/mc-harness/index.html', { waitUntil: 'load' })
  await page.waitForTimeout(2500)
  const res = await page.evaluate(async () => {
    const { MaskSet, emptyRect, MASK_SCALE } = await import('/src/homebrew/world/map/masks.ts')
    const { TerrainGL } = await import('/src/homebrew/world/map/terrainGL.ts')
    const { drawGlyphs } = await import('/src/homebrew/world/map/glyphs.ts')
    const W = 2048
    const H = 1280
    const cv = () => Object.assign(document.createElement('canvas'), { width: W, height: H })
    const m = new MaskSet(W, H)
    const t = new TerrainGL(cv(), m)
    const gl = t.gl
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const one = new Uint8Array(4)
    // readPixels одного пикселя дожидается видеокарты: без этого меряется только постановка команд
    const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one)
    const ctx = cv().getContext('2d')
    const out = { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?', rows: {} }
    const time = (name, n, fn) => {
      const a = []
      for (let i = 0; i < n; i++) {
        const s = performance.now()
        fn(i)
        a.push(performance.now() - s)
      }
      out.rows[name] = a
    }
    time('случайный мир (generate)', 3, (i) => m.generate(7 + i, 'continent'))
    t.upload()
    finish()
    let bio
    const brush = (size) => ({ channel: 'forest', radius: size / 2, strength: 0.3, erase: false, noise: 0.5 })
    const full = (r) => ({ x0: r.x0 * MASK_SCALE, y0: r.y0 * MASK_SCALE, x1: r.x1 * MASK_SCALE, y1: r.y1 * MASK_SCALE })
    time('нажатие: копия масок (snapshot)', 15, () => m.snapshot())
    for (const size of [60, 300]) {
      const at = (i) => [500 + ((i * 37) % 900), 400 + ((i * 53) % 500)]
      let r
      // движение мыши — около 24 px карты между событиями
      time(`кисть ${size}: отпечатки за одно движение`, 25, (i) => {
        r = emptyRect()
        const [x, y] = at(i)
        const n = Math.max(1, Math.ceil(24 / Math.max(2, (size / 2) * 0.25)))
        for (let k = 0; k < n; k++) m.stamp(brush(size), x + (24 * k) / n, y, 7, r)
      })
      time(`кисть ${size}: заливка куска в текстуры`, 25, () => {
        t.upload(r)
        finish()
      })
      time(`кисть ${size}: рельеф (render)`, 25, () => {
        t.render('painted', 7, 0.5)
        finish()
      })
      time(`кисть ${size}: биомы (classify)`, 25, () => (bio = t.classify(7, 0.5)))
      time(`кисть ${size}: значки куска`, 25, () => {
        drawGlyphs(ctx, bio, 'painted', 7, full(r))
        ctx.getImageData(0, 0, 1, 1)
      })
    }
    time('значки всей карты', 7, () => {
      drawGlyphs(ctx, bio, 'painted', 7)
      ctx.getImageData(0, 0, 1, 1)
    })
    time('отпускание: пусто ли (isBlank)', 15, () => m.isBlank())
    const empty = new MaskSet(W, H)
    time('isBlank на пустой карте', 15, () => empty.isBlank())
    time('кисть «сгладить» 300: одно движение', 15, () => m.smooth(900, 600, 150, 0.3, emptyRect()))
    return out
  })
  console.log('видеокарта:', res.gpu)
  console.log('карта мира 2048×1280')
  for (const [k, a] of Object.entries(res.rows)) console.log(`  ${k.padEnd(44)} ${median(a).toFixed(2).padStart(8)} мс  (первый ${a[0].toFixed(2)})`)
}

/* ---------- боевая карта ---------- */

const C = 70
const blocks = { move: true, sight: true, light: true, sound: true }
/** Подземелье 40×28: комнаты 8×7 клеток с дверями, 16 жетонов, 10 источников света */
const battleMap = (flicker) => {
  const walls = []
  for (let rx = 0; rx <= 5; rx++)
    for (let ry = 0; ry < 4; ry++) {
      const x = C * rx * 8
      const y = C * ry * 7
      walls.push({ id: `v${rx}-${ry}a`, a: { x, y }, b: { x, y: y + C * 3 }, kind: 'wall', height_ft: 10, base_ft: 0, blocks })
      walls.push({ id: `v${rx}-${ry}b`, a: { x, y: y + C * 4 }, b: { x, y: y + C * 7 }, kind: 'wall', height_ft: 10, base_ft: 0, blocks })
    }
  for (let ry = 0; ry <= 4; ry++)
    for (let rx = 0; rx < 5; rx++) {
      const x = C * rx * 8
      const y = C * ry * 7
      walls.push({ id: `h${rx}-${ry}a`, a: { x, y }, b: { x: x + C * 4, y }, kind: 'wall', height_ft: 10, base_ft: 0, blocks })
      walls.push({ id: `h${rx}-${ry}b`, a: { x: x + C * 5, y }, b: { x: x + C * 8, y }, kind: 'wall', height_ft: 10, base_ft: 0, blocks })
    }
  return {
    id: 'm1',
    room_id: 'r1',
    name: 'Подземелье',
    description: '',
    revision: 1,
    revealed: true,
    grid: { kind: 'square', cell_px: C, feet_per_cell: 5, cols: 40, rows: 28, offset_x: 0, offset_y: 0, area_rule: 'touch', diagonal: '5' },
    layers: [],
    terrain: { elevation: {}, difficult: ['6,6', '7,6', '8,6'], water: ['2,12', '3,12'], climbable: [] },
    objects: [],
    walls,
    lights: Array.from({ length: 10 }, (_, i) => ({
      id: 'l' + i,
      x: C * (4 + (i % 5) * 8),
      y: C * (3 + Math.floor(i / 5) * 14),
      elevation_ft: 5,
      bright_ft: 20,
      dim_ft: 40,
      color: '#ffb060',
      angle: 360,
      rotation: 0,
      flicker,
      enabled: true,
    })),
    ambient: { level: 'dark', color: null },
    tokens: Array.from({ length: 16 }, (_, i) => ({
      id: 't' + i,
      label: 't' + i,
      x: C * (2 + (i % 8) * 4) + C / 2,
      y: C * (4 + Math.floor(i / 8) * 8) + C / 2,
      elevation_ft: 0,
      size: 1,
      rotation: 0,
      vision_mode: 'darkvision',
      senses: { darkvision: 60 },
      flying: false,
      hidden: false,
      side: i < 4 ? 'party' : 'enemies',
    })),
    items: [],
    zones: [],
    fog: { mode: 'manual', honest: true, shared_party_vision: true },
    triggers: [],
  }
}

async function battle() {
  const page = await newPage()
  await page.addInitScript(() => {
    // время кадров холста: сумма колбэков requestAnimationFrame
    const raf = window.requestAnimationFrame.bind(window)
    window.__frames = []
    window.requestAnimationFrame = (f) =>
      raf((t) => {
        const s = performance.now()
        f(t)
        window.__frames.push(performance.now() - s)
      })
  })
  await page.goto(BASE + '/scripts/pixcheck/mc-harness/index.html', { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__set, null, { timeout: 60000 })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 })
  console.log('боевая карта 40×28, 85 стен, 16 жетонов, 10 источников света; холст 1000×700')
  const party = ['t0', 't1', 't2', 't3']
  const cases = [
    ['мастер, ничего не движется', { map: battleMap(false), viewer: { isDm: true, eyes: [] }, overlays: {} }],
    ['мастер, кольцо хода', { map: battleMap(false), viewer: { isDm: true, eyes: [] }, overlays: { turn: 't0' } }],
    ['игрок, туман, ничего не движется', { map: battleMap(false), viewer: { isDm: false, eyes: party }, overlays: {} }],
    ['игрок, туман, кольцо хода', { map: battleMap(false), viewer: { isDm: false, eyes: party }, overlays: { turn: 't0' } }],
    ['игрок, туман, мерцающий свет', { map: battleMap(true), viewer: { isDm: false, eyes: party }, overlays: {} }],
  ]
  for (const [name, set] of cases) {
    await page.evaluate((s) => window.__set(s), set)
    await page.waitForTimeout(1500)
    await page.evaluate(() => (window.__frames.length = 0))
    await cdp.send('Profiler.start')
    await page.waitForTimeout(3000)
    const frames = await page.evaluate(() => window.__frames.slice())
    const { profile } = await cdp.send('Profiler.stop')
    // время функции вместе с вложенными; рекурсия не считается дважды
    const byId = new Map(profile.nodes.map((n) => [n.id, n]))
    const self = new Map()
    const step = (profile.endTime - profile.startTime) / profile.samples.length / 1000
    for (const id of profile.samples) self.set(id, (self.get(id) ?? 0) + step)
    const incl = new Map()
    const walk = (n, seen) => {
      const f = n.callFrame.functionName
      let sum = self.get(n.id) ?? 0
      const first = f && !seen.has(f)
      const next = first ? new Set(seen).add(f) : seen
      for (const c of n.children ?? []) sum += walk(byId.get(c), next)
      if (first) incl.set(f, (incl.get(f) ?? 0) + sum)
      return sum
    }
    walk(profile.nodes[0], new Set())
    const top = [...incl]
      .filter(([f]) => !/^\(|^draw$|requestAnimationFrame/.test(f))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 9)
      .map(([f, v]) => `${f} ${(v / Math.max(1, frames.length)).toFixed(2)}`)
    const p95 = [...frames].sort((a, b) => a - b)[Math.floor(frames.length * 0.95)] ?? 0
    console.log(`  ${name.padEnd(34)} кадров ${frames.length}, медиана ${median(frames).toFixed(2)} мс, p95 ${p95.toFixed(2)}  | ${top.join(', ')}`)
  }
}

if (!ONLY || ONLY === 'world') await world()
if (!ONLY || ONLY === 'battle') await battle()
await browser.close()
