/**
 * Замер живой сцены (scene/SceneRenderer) на синтетической карте из sceneFixture.mjs: сколько стоит полная
 * пересборка (sync с force), пересборка только мирового света, сдвиг одного объекта, новый мазок воды и рельефа, кадр (неподвижный и с анимацией ветра и
 * воды) на компьютере и на «ретине». Плюс профиль Chrome: время по функциям сборки слоёв (включая вложенные).
 * drag — промежуток между кадрами, пока объект тащат (60 кадров подряд, вместе с доставкой теней).
 * Цифры — медиана из N повторов; первый прогон (холодные кэши) — отдельно.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/scenebench.mjs <адрес vite dev> [повторов]
 */
import { createRequire } from 'node:module'
import { installSceneFixture } from './sceneFixture.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)

const [base, repeat = '7'] = process.argv.slice(2)
const N = Number(repeat)

// функции сборки, время которых видно в профиле (включая всё, что они вызывают)
const WATCH = [
  'sync',
  'buildGround',
  'buildImages',
  'buildWater',
  'buildPath',
  'buildRelief',
  'buildCrossings',
  'buildFloors',
  'buildObjects',
  'buildWall',
  'bakeShadows',
  'render',
]

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  // на Windows metal нет: Chrome молча ушёл бы в программную отрисовку
  args: [`--use-angle=${process.platform === 'win32' ? 'd3d11' : 'metal'}`, '--disable-accelerated-2d-canvas'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
await page.route('**/*', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.abort()))
await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
await installSceneFixture(page)
await page.evaluate(async () => {
  const { SceneRenderer } = await import('/src/scene/SceneRenderer.ts')
  window.__bench = { SceneRenderer }
})

const cdp = await page.context().newCDPSession(page)
await cdp.send('Profiler.enable')
await cdp.send('Profiler.setSamplingInterval', { interval: 100 })

/** Время каждого шага в странице (мс): массив повторов */
async function timings(withBiome) {
  return page.evaluate(
    async ({ withBiome, N }) => {
      const { biome, make } = window.__sceneFixture
      const { SceneRenderer } = window.__bench
      const set = withBiome ? biome : null
      const map = make(set)
      const sr = new SceneRenderer()
      await sr.init()
      // ассеты биома грузятся асинхронно: несколько пересборок, пока всё не доедет (как в scene.mjs)
      for (let i = 0; i < 5; i++) {
        sr.sync(map, set, true, true)
        await new Promise((r) => setTimeout(r, 300))
      }
      const out = { full: [], world: [], objects: [], water: [], relief: [], still1: [], still2: [], anim1: [], anim2: [] }
      const t = (f) => {
        const a = performance.now()
        f()
        return performance.now() - a
      }
      for (let i = 0; i < N; i++) {
        out.full.push(t(() => sr.sync(map, set, true, true)))
        const m2 = { ...map, scene: { ...map.scene, world: { ...map.scene.world, shadow_angle: 30 + i, light_intensity: 0.6 } } }
        out.world.push(t(() => sr.sync(m2, set, true)))
        sr.sync(map, set, true, true)
        // перетаскивание объекта в редакторе: новый массив objects, сцена та же
        const m3 = { ...map, objects: map.objects.map((o, j) => (j === 0 ? { ...o, x: o.x + 5 * (i + 1) } : o)) }
        out.objects.push(t(() => sr.sync(m3, set, true)))
        // новый мазок воды и рельефа (кисть в редакторе): поля считаются заново, без кэша
        const stroke = (id, r) => ({
          id,
          points: [
            { x: 300 + 13 * i, y: 300 },
            { x: 700, y: 500 + 11 * i },
          ],
          radius: r,
        })
        const sc = map.scene
        const mw = { ...map, scene: { ...sc, water: { ...sc.water, strokes: [...sc.water.strokes, stroke('wb' + i, 70)] } } }
        out.water.push(t(() => sr.sync(mw, set, true)))
        const mr = { ...map, scene: { ...sc, relief: { strokes: [...sc.relief.strokes, { ...stroke('rb' + i, 110), height_ft: 10, mode: 'raise' }] } } }
        out.relief.push(t(() => sr.sync(mr, set, true)))
        sr.sync(map, set, true, true)
        // кадр: gl.finish через readPixels не нужен — Pixi рисует синхронно, время до возврата и меряем
        out.still1.push(t(() => sr.render({ x: 0, y: 0, k: 0.45 }, 1100, 760, 1, 1000, true)))
        out.still2.push(t(() => sr.render({ x: 0, y: 0, k: 0.45 }, 1100, 760, 2, 1000, true)))
        out.anim1.push(t(() => sr.render({ x: -200, y: -100, k: 0.8 }, 1100, 760, 1, 1000 + i * 16, false)))
        out.anim2.push(t(() => sr.render({ x: -200, y: -100, k: 0.8 }, 1100, 760, 2, 1000 + i * 16, false)))
        await new Promise((r) => setTimeout(r, 50))
      }
      // перетаскивание вживую: каждый кадр новое место объекта, как в MapCanvas
      out.drag = []
      let last = 0
      for (let i = 0; i < 60; i++) {
        const now = await new Promise((r) => requestAnimationFrame(() => r(performance.now())))
        if (i > 5) out.drag.push(now - last)
        last = now
        sr.sync({ ...map, objects: map.objects.map((o, j) => (j === 0 ? { ...o, x: o.x + 3 * i } : o)) }, set, true)
        sr.render({ x: 0, y: 0, k: 0.45 }, 1100, 760, 1, 1000, true)
      }
      const counts = {
        objects: map.objects.length,
        paths: map.scene.paths.length,
        walls: map.scene.walls_art.length,
        size: `${map.grid.cols}×${map.grid.rows}×${map.grid.cell_px}`,
      }
      sr.destroy()
      return { out, counts }
    },
    { withBiome, N },
  )
}

/** Полные пересборки под профилировщиком: время по функциям из WATCH (включая вложенные вызовы) */
async function profileFull(withBiome) {
  await page.evaluate(
    async ({ withBiome }) => {
      const { biome, make } = window.__sceneFixture
      const set = withBiome ? biome : null
      const map = make(set)
      const sr = new window.__bench.SceneRenderer()
      await sr.init()
      for (let i = 0; i < 5; i++) {
        sr.sync(map, set, true, true)
        await new Promise((r) => setTimeout(r, 300))
      }
      window.__bench.go = () => {
        for (let i = 0; i < 10; i++) {
          sr.sync(map, set, true, true)
          sr.render({ x: 0, y: 0, k: 0.45 }, 1100, 760, 1, 1000, true)
        }
        sr.destroy()
      }
    },
    { withBiome },
  )
  await cdp.send('Profiler.start')
  await page.evaluate(() => window.__bench.go())
  const { profile } = await cdp.send('Profiler.stop')
  const byId = new Map(profile.nodes.map((n) => [n.id, n]))
  const self = new Map()
  const dt = profile.timeDeltas
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (dt[i + 1] ?? 0) / 1000))
  const total = (n) => (self.get(n.id) ?? 0) + (n.children ?? []).reduce((s, c) => s + total(byId.get(c)), 0)
  // включительное время по имени; рекурсия по тому же имени не считается дважды
  const res = {}
  const walk = (n, inside) => {
    const name = n.callFrame.functionName
    const hit = WATCH.includes(name) && n.callFrame.url.includes('/src/') && !inside.has(name)
    if (hit) res[name] = (res[name] ?? 0) + total(n)
    const next = hit ? new Set([...inside, name]) : inside
    for (const c of n.children ?? []) walk(byId.get(c), next)
  }
  walk(byId.get(profile.nodes[0].id), new Set())
  return Object.fromEntries(Object.entries(res).map(([k, v]) => [k, +(v / 10).toFixed(1)]))
}

const med = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return +s[Math.floor(s.length / 2)].toFixed(1)
}
for (const withBiome of [true, false]) {
  const { out, counts } = await timings(withBiome)
  const row = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, med(v)]))
  console.log(withBiome ? 'с биомом' : 'без биома', JSON.stringify(counts))
  console.log('  медиана, мс:', JSON.stringify(row), '| первый full:', +out.full[0].toFixed(1))
  console.log('  профиль, мс на пересборку + кадр:', JSON.stringify(await profileFull(withBiome)))
}
await browser.close()
