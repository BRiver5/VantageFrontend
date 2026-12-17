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
import { installSceneFixture } from './sceneFixture.mjs'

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

    const { biome, make } = window.__sceneFixture
    const { SceneRenderer } = await import('/src/scene/SceneRenderer.ts')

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
          // поменялись только объекты (перетаскивание в редакторе): первый сдвинут и повёрнут, тот, что в воде, — тоже
          const shot = (m) => {
            frames.push(`gen+${sr.generation - g0}`)
            frames.push(url(sr.render({ x: 0, y: 0, k: 0.45 }, 1100, 760, 1, 1234, true)))
            frames.push(sr.sunShadow ? url(sr.sunShadow.canvas) : 'nosun')
            frames.push(url(sr.render({ x: -200, y: -100, k: 0.8 }, 800, 600, 1, 98765, false)))
            frames.push(`anim=${sr.animating}`)
          }
          const moved = (o, i) => (i === 0 ? { ...o, x: o.x + 70, y: o.y - 35, rotation: 30 } : o.id === 'inwater' ? { ...o, x: o.x + 40 } : o)
          const m3 = { ...m2, objects: m2.objects.map(moved) }
          sr.sync(m3, set(map), isDm)
          // тени после сдвига объекта читаются с видеокарты отложенно: дождаться
          await new Promise((r) => setTimeout(r, 300))
          shot(m3)
          // объекты и свет вместе
          const m4 = { ...m3, objects: m3.objects.filter((_, i) => i !== 1), scene: { ...m3.scene, world: { ...m3.scene.world, shadow_angle: 75 } } }
          sr.sync(m4, set(map), isDm)
          shot(m4)
          // потом обычная правка сцены (путь убран) — полная пересборка
          const m5 = { ...m4, scene: { ...m4.scene, paths: m4.scene.paths.slice(0, -1) } }
          sr.sync(m5, set(map), isDm)
          shot(m5)
          sr.destroy()
          return frames.join('|')
        })
      }
    }
    return out
  })
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  // на Windows metal нет: Chrome молча ушёл бы в программную отрисовку
  args: [`--use-angle=${process.platform === 'win32' ? 'd3d11' : 'metal'}`, '--disable-accelerated-2d-canvas'],
})
const results = []
for (const base of bases) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  await page.route('**/*', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.abort()))
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
  await installSceneFixture(page)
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
