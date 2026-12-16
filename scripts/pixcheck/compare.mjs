/**
 * Попиксельная сверка графики: одни и те же модули рендера на двух dev-серверах (старый и новый код),
 * хеши кадров сравниваются байт в байт. Нужна при рефакторинге всего, что рисует (docs/REFACTOR_PLAN.md).
 *
 *   git worktree add --detach /tmp/old-front <старый коммит> && ln -s "$PWD/node_modules" /tmp/old-front/node_modules
 *   (cd /tmp/old-front && npx vite --port 5191)   # старый код
 *   npx vite --port 5192                          # текущий код
 *   PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/compare.mjs http://localhost:5191 http://localhost:5192
 *
 * playwright-core: `npx -y -p playwright-core true` кладёт его в ~/.npm/_npx/<хеш>/node_modules/playwright-core.
 * Браузер — системный Chrome (CHROME=… — другой путь) с --use-angle=metal: нужен настоящий WebGL.
 * DUMP=<папка> — сохранить несколько кадров нового сервера, чтобы посмотреть глазами
 * (одинаковыми бывают и два пустых холста).
 *
 * Dev-сервер проксирует API в прод, поэтому все запросы, кроме GET и HEAD, блокируются.
 * Новая графика в рефакторинге — добавь сюда сценарий.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright-core')

const [OLD, NEW] = process.argv.slice(2)

async function probe(page) {
  return page.evaluate(async () => {
    const out = {}
    const sha = async (s) => {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
      return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('')
    }
    const url = (c) => (c ? c.toDataURL('image/png') : 'null')
    const run = async (name, fn) => {
      try {
        const v = await fn()
        out[name] = await sha(v)
        if (/^(scene|scene:cache|weather:rain|terrain:continent:painted|atlas:wizard|portrait:wizard|letter:thorass:parchment)$/.test(name)) (window.__dump ??= {})[name] = v
      } catch (e) {
        out[name] = 'ERR ' + (e?.message ?? e)
      }
    }

    // студии отражений кубиков
    const studio = await import('/src/dice/design/studio.ts')
    await run('studio', () => studio.studio() + studio.chromeStudio() + studio.pearlStudio())

    // кубики: атлас и портрет
    const { PRESETS } = await import('/src/dice/design/presets.ts')
    const R = await import('/src/dice/design/render.ts')
    const { snapshotDesign } = await import('/src/dice/design/portrait.ts')
    for (const p of PRESETS.slice(0, 8)) {
      const design = p.make()
      await run(`atlas:${p.id}`, async () => {
        const models = await R.loadModels(design)
        await R.loadDesignFonts(design)
        const a = await R.renderAtlas(design, models, ['d20', 'd6'], 1)
        return [a.color, a.normal, a.metal, a.glow].map(url).join('|')
      })
    }
    for (const p of PRESETS.slice(0, 3)) await run(`portrait:${p.id}`, () => snapshotDesign(p.make(), 256))

    // письма
    const L = await import('/src/languages/letter.ts')
    for (const [font, paper] of [['thorass', 'parchment'], ['olde-thorass', 'night']]) {
      await run(`letter:${font}:${paper}`, async () => {
        await L.ensureFonts(font)
        const r = L.renderLetter({ font, text: 'Привет, путник. Дорога на север закрыта.', signature: 'Страж', paper, ink: L.INKS[0].color, size: 'a5', textSize: 'm', border: true, seal: true, translation: true, language: 'Общий' }, 700)
        return r.canvases.map(url).join('|')
      })
    }

    // сцена: земля, тропы, вода, рельеф
    const { demoSceneMap } = await import('/src/scene/demo.ts')
    const { blankMap } = await import('/src/maps/newMaps.ts')
    const { rebuildWalls } = await import('/src/scene/sceneWalls.ts')
    const { SceneRenderer } = await import('/src/scene/SceneRenderer.ts')
    const part = demoSceneMap(null, blankMap('Сверка'))
    const m0 = { id: 'cmp', room_id: null, revision: 0, revealed: true, description: '', ...part }
    const pts = (a) => a.map(([x, y]) => ({ x, y }))
    m0.scene = {
      ...m0.scene,
      water: { strokes: [{ id: 'w1', points: pts([[300, 300], [520, 380], [700, 360]]), radius: 90 }], style: 'lake', waves: 0.6 },
      relief: { strokes: [{ id: 'r1', points: pts([[1100, 500], [1300, 560]]), radius: 160, height_ft: 15, mode: 'raise' }] },
    }
    const map = { ...m0, walls: rebuildWalls(m0.walls ?? [], m0.scene) }
    await run('scene', async () => {
      const sr = new SceneRenderer()
      await sr.init()
      sr.sync(map, null, true)
      await new Promise((r) => setTimeout(r, 800))
      sr.sync(map, null, true, true)
      const c = sr.render({ x: 0, y: 0, k: 0.6 }, 1000, 700, 1, 1234, true)
      const s = url(c)
      sr.destroy()
      return s
    })

    // кэш сцены: вода на уступе рельефа (водопады), смена воды, возврат — три кадра подряд
    await run('scene:cache', async () => {
      const mk = (wx) => {
        const sc = {
          ...m0.scene,
          water: { strokes: [{ id: 'w2', points: pts([[wx, 520], [1250, 540], [1450, 600]]), radius: 110 }], style: 'river', waves: 0.8, rocks: 0.6 },
          relief: { strokes: [{ id: 'r2', points: pts([[1150, 420], [1250, 470]]), radius: 150, height_ft: 20, mode: 'raise' }] },
        }
        return { ...m0, scene: sc, walls: rebuildWalls(m0.walls ?? [], sc) }
      }
      const a = mk(1000)
      const b = mk(900)
      const sr = new SceneRenderer()
      await sr.init()
      const frames = []
      for (const m of [a, b, a]) {
        sr.sync(m, null, true)
        await new Promise((r) => setTimeout(r, 400))
        sr.sync(m, null, true, true)
        frames.push(url(sr.render({ x: -500, y: -200, k: 0.8 }, 900, 600, 1, 4321, true)))
      }
      sr.destroy()
      return frames.join('|')
    })

    // погода
    const { WeatherGL } = await import('/src/maps/render/weatherGL.ts')
    for (const kind of ['rain', 'snow', 'fog', 'embers']) {
      await run(`weather:${kind}`, () => {
        const c = document.createElement('canvas')
        c.width = 600
        c.height = 400
        const ctx = c.getContext('2d')
        const w = new WeatherGL()
        w.draw(ctx, { ...map, weather: { kind, intensity: 0.8, wind_deg: 30, wind: 0.5 } }, { x: 0, y: 0, k: 0.5 }, 600, 400, 0, false)
        return url(c)
      })
    }

    // карта мира: рельеф шейдером и биомы для значков
    const { MaskSet } = await import('/src/homebrew/world/map/masks.ts')
    const { TerrainGL } = await import('/src/homebrew/world/map/terrainGL.ts')
    for (const preset of ['continent', 'archipelago']) {
      const masks = new MaskSet(1024, 640)
      masks.generate(42, preset)
      const c = document.createElement('canvas')
      c.width = 1024
      c.height = 640
      const t = new TerrainGL(c, masks)
      for (const style of ['painted', 'parchment']) {
        await run(`terrain:${preset}:${style}`, () => {
          t.render(style, 42, 0.5)
          return url(c)
        })
      }
      await run(`biomes:${preset}`, () => {
        const b = t.classify(42, 0.5)
        const v = []
        for (const kind of ['land', 'mountain', 'forest', 'desert', 'snow', 'swamp']) for (let y = 0; y < 640; y += 7) for (let x = 0; x < 1024; x += 7) v.push(b.at(kind, x, y))
        return v.join(',')
      })
      t.dispose()
    }
    return out
  })
}

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal'] })
const results = []
for (const base of [OLD, NEW]) {
  const page = await browser.newPage()
  // только чтение: никаких записей в прод через прокси
  await page.route('**/*', (r) => (r.request().method() === 'GET' || r.request().method() === 'HEAD' ? r.continue() : r.abort()))
  page.on('pageerror', (e) => console.error(base, 'pageerror', e.message))
  await page.goto(base + '/tools', { waitUntil: 'networkidle' })
  results.push(await probe(page))
  if (base === NEW && process.env.DUMP) {
    const fs = await import('node:fs')
    const d = await page.evaluate(() => window.__dump)
    for (const [k, v] of Object.entries(d)) {
      const first = String(v).split('|')[0]
      const m = first.match(/^data:image\/(\w+);base64,(.*)$/)
      if (m) fs.writeFileSync(`${process.env.DUMP}/${k.replace(/:/g, '_')}.${m[1]}`, Buffer.from(m[2], 'base64'))
    }
  }
  await page.close()
}
await browser.close()
const [a, b] = results
let bad = 0
for (const k of Object.keys({ ...a, ...b })) {
  const same = a[k] === b[k] && !String(a[k]).startsWith('ERR')
  if (!same) bad++
  console.log(`${same ? 'same' : 'DIFF'}  ${k.padEnd(34)} ${a[k]}  ${b[k]}`)
}
console.log(bad ? `\n${bad} расхождений` : '\nвсё совпадает')
