/**
 * Сверка холста карты (maps/MapCanvas.tsx) на двух версиях кода, попиксельно и точно. Стенд —
 * scripts/pixcheck/mc-harness: один MapCanvas, карту, зрителя и наложения ставит эта проверка.
 * Время и кадры ручные: performance.now и Date.now стоят, пока проверка не шагнёт; requestAnimationFrame
 * копит колбэки, а __frame(ms) двигает часы и вызывает их. Math.random — с зерном. Поэтому анимации
 * (пинги, шаги, частицы, кольцо хода, перелёт камеры, погода) дают одни и те же пиксели в обеих версиях.
 *
 * Сценарии: карта поляны (мастер, игрок с туманом, погода, наложения), ручка холста (ping, walk, vfx,
 * panTo, centerOn, zoom, center), ввод (колесо, колесо инструмента, пан, щипок, клик по двери и жетону,
 * правая кнопка, свой обработчик), смена карты; живая сцена из sceneFixture (без биома и с биомом).
 * После каждого шага — хеш пикселей холста, размер холста, масштаб и центр камеры, журнал обработчиков.
 *
 * В прод не уходит ничего: /api отвечается здесь (биом — из sceneFixture), остальное обрывается.
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/mccheck.mjs <старый> <новый>
 * ONLY=plain,scene — выбрать сценарии; DUMP=<папка> — сохранить снимки (каждая версия пишет поверх).
 */
import { createRequire } from 'node:module'
import fs from 'node:fs'
import { installSceneFixture } from './sceneFixture.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW] = process.argv.slice(2)

const C = 70
const tok = (id, x, y, extra = {}) => ({
  id,
  label: id,
  x: C * x + C / 2,
  y: C * y + C / 2,
  elevation_ft: 0,
  size: 1,
  rotation: 0,
  vision_mode: 'normal',
  senses: {},
  flying: false,
  hidden: false,
  ...extra,
})
const wall = (id, a, b, extra = {}) => ({
  id,
  a,
  b,
  kind: 'wall',
  height_ft: 10,
  base_ft: 0,
  blocks: { move: true, sight: true, light: true, sound: true },
  ...extra,
})
const light = (id, x, y, extra = {}) => ({
  id,
  x: C * x,
  y: C * y,
  elevation_ft: 5,
  bright_ft: 20,
  dim_ft: 40,
  color: '#ffb060',
  angle: 360,
  rotation: 0,
  flicker: false,
  enabled: true,
  ...extra,
})
const MAP = {
  id: 'm1',
  room_id: 'r1',
  name: 'Поляна',
  description: '',
  revision: 3,
  revealed: true,
  grid: { kind: 'square', cell_px: C, feet_per_cell: 5, cols: 24, rows: 16, offset_x: 0, offset_y: 0, area_rule: 'touch', diagonal: '5' },
  layers: [],
  terrain: { elevation: {}, difficult: ['6,6', '7,6'], water: ['2,12', '3,12'], climbable: [] },
  objects: [
    {
      id: 'o-chest',
      name: 'Сундук',
      x: C * 10 + C / 2,
      y: C * 4 + C / 2,
      w: C,
      h: C,
      rotation: 0,
      z: 1,
      height_ft: 3,
      base_ft: 0,
      climbable: false,
      cover: 'half',
      blocks_move: true,
      blocks_sight: false,
      blocks_light: false,
      walkable_top: false,
      container: true,
      interactions: [],
    },
  ],
  walls: [
    wall('w1', { x: C * 14, y: C * 2 }, { x: C * 14, y: C * 6 }),
    wall('w-door', { x: C * 14, y: C * 6 }, { x: C * 14, y: C * 7 }, { kind: 'door', door: { open: false, locked: false } }),
    wall('w2', { x: C * 14, y: C * 7 }, { x: C * 14, y: C * 12 }),
  ],
  lights: [light('l1', 6, 6), light('l2', 18, 4, { color: '#60a0ff', flicker: true, bright_ft: 10, dim_ft: 25 })],
  ambient: { level: 'dim', color: null },
  tokens: [
    tok('t-hero', 4, 4, {
      character_id: 'c1',
      combatant_id: 'cb-hero',
      side: 'party',
      asset_id: 'a-hero',
      vision_mode: 'darkvision',
      senses: { darkvision: 60 },
    }),
    tok('t-gob', 8, 8, { creature_id: 'cr1', combatant_id: 'cb-gob', side: 'enemies' }),
    tok('t-wolf', 16, 10, { creature_id: 'cr2', group: 'Логово', dormant: true, hidden: true }),
    tok('t-noart', 18, 6, { creature_id: 'cr3', side: 'enemies', size: 2 }),
  ],
  items: [
    { id: 'i1', name: 'Кинжал', x: C * 5 + C / 2, y: C * 4 + C / 2 },
    { id: 'i2', name: 'Факел', x: C * 19 + C / 2, y: C * 9 + C / 2 },
  ],
  zones: [
    {
      id: 'z1',
      name: 'Туман',
      shape: { kind: 'circle', center: { x: C * 11, y: C * 11 }, radius_ft: 10 },
      visible_to_players: true,
      enabled: true,
      obscured: 'lightly',
    },
  ],
  fog: { mode: 'manual', honest: true, shared_party_vision: true },
  triggers: [],
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
// часы, кадры и Math.random под контролем проверки; захват указателя — пустышка (указатели синтетические)
const INIT = `(() => {
  let s = 12345
  Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  let T = 1000
  performance.now = () => T
  Date.now = () => 1767225600000 + Math.round(T)
  let id = 0
  let q = new Map()
  window.requestAnimationFrame = (f) => { q.set(++id, f); return id }
  window.cancelAnimationFrame = (i) => { q.delete(i) }
  window.__frame = (ms) => { T += ms; const fs = [...q.values()]; q = new Map(); for (const f of fs) f(T) }
  HTMLElement.prototype.setPointerCapture = function () {}
  HTMLElement.prototype.releasePointerCapture = function () {}
  try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}
})()`

async function run(base, variant) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 1 })
  await ctx.addInitScript(INIT)
  await ctx.route('**/*', async (route) => {
    const u = new URL(route.request().url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    return route.abort()
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  if (process.env.DEBUG) page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text().slice(0, 300)))
  const url = base + '/scripts/pixcheck/mc-harness/index.html'
  await page.goto(url, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(2500)
  await page.goto(url, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => !!window.__set)
  if (variant === 'scene') {
    await installSceneFixture(page)
    // биом приходит «с сервера»: подменяем fetch этой страницы
    await page.evaluate(() => {
      const real = window.fetch
      window.fetch = (u, o) =>
        String(u).includes('/assets/biomes/synthetic')
          ? Promise.resolve(new Response(JSON.stringify(window.__sceneFixture.biome), { status: 200, headers: { 'content-type': 'application/json' } }))
          : real(u, o)
    })
  }
  const out = {}
  const shots = {}
  const frames = (n, ms = 50) =>
    page.evaluate(
      ([n, ms]) => {
        for (let i = 0; i < n; i++) window.__frame(ms)
      },
      [n, ms],
    )
  // асинхронное (картинки, сцена, биом) успевает между кадрами: кадр, пауза, пока хеш не устоится
  const settle = async (wait = 300) => {
    let prev = ''
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(wait)
      await frames(1)
      const h = await page.evaluate(() => {
        const c = document.querySelector('canvas.mp-canvas')
        return c ? c.toDataURL().length + ':' + c.toDataURL().slice(-64) : ''
      })
      if (h === prev) break
      prev = h
    }
  }
  const snap = async (name) => {
    const st = await page.evaluate(async () => {
      const c = document.querySelector('canvas.mp-canvas')
      if (!c) return { hash: 'нет холста' }
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      const b = await crypto.subtle.digest('SHA-256', d)
      const hash = [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
      const h = window.__h.current
      const r = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`
      return {
        hash,
        size: `${c.width}x${c.height}`,
        cls: c.className,
        zoom: h.zoom().toFixed(5),
        center: r(h.center()),
        toMap: r(h.toMap(500, 400)),
        toClient: r(h.toClient({ x: 700, y: 500 })),
        log: window.__log.splice(0).join(' | '),
      }
    })
    out[variant + ': ' + name] = JSON.stringify(st)
    if (process.env.DUMP) {
      const png = await (await page.$('canvas.mp-canvas'))?.screenshot()
      if (png)
        fs.writeFileSync(`${process.env.DUMP}/${variant}-${String(Object.keys(out).length).padStart(2, '0')}-${name.replace(/[^\wа-я]+/gi, '_')}.png`, png)
    }
    shots[variant + ': ' + name] = st.hash
  }
  const set = (patch) => page.evaluate((p) => window.__set(p), patch)
  const setScene = (withBiome) => page.evaluate((b) => window.__set({ map: window.__sceneFixture.make(b ? window.__sceneFixture.biome : null) }), withBiome)
  // синтетические указатели и колесо по экранным точкам холста
  const ptr = (type, x, y, extra = {}) =>
    page.evaluate(
      ([type, x, y, extra]) => {
        const c = document.querySelector('canvas.mp-canvas')
        const r = c.getBoundingClientRect()
        c.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: r.left + x,
            clientY: r.top + y,
            pointerId: 1,
            button: 0,
            isPrimary: true,
            ...extra,
          }),
        )
      },
      [type, x, y, extra],
    )
  const wheel = (x, y, deltaY) =>
    page.evaluate(
      ([x, y, deltaY]) => {
        const c = document.querySelector('canvas.mp-canvas')
        const r = c.getBoundingClientRect()
        c.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: r.left + x, clientY: r.top + y, deltaY }))
      },
      [x, y, deltaY],
    )
  // точка карты → экран холста через ручку (одинаковая в обеих версиях, если камера одинакова)
  const scr = (x, y) =>
    page.evaluate(
      ([x, y]) => {
        const c = document.querySelector('canvas.mp-canvas').getBoundingClientRect()
        const p = window.__h.current.toClient({ x, y })
        return [p.x - c.left, p.y - c.top]
      },
      [x, y],
    )
  const click = async (x, y, extra = {}) => {
    await ptr('pointerdown', x, y, extra)
    await ptr('pointerup', x, y, extra)
  }
  const call = (fn, ...args) => page.evaluate(([fn, args]) => new Function('h', 'args', fn)(window.__h.current, args), [fn, args])

  if (variant === 'plain') {
    await set({ map: MAP, viewer: { isDm: true, eyes: [] } })
    await settle()
    await snap('старт мастер')
    // ручка: пинги трёх видов, кадры до угасания
    await call('h.ping({x:420,y:420}); h.ping({x:900,y:300},"#ff4040","alert"); h.ping({x:3000,y:300},"#40ff40","pan")')
    await frames(4)
    await snap('пинги')
    await frames(30, 100)
    await snap('пинги угасли')
    await call('h.walk("t-hero",[{x:315,y:315},{x:385,y:315},{x:455,y:385},{x:525,y:385}])')
    await frames(3)
    await snap('шаг, середина')
    await frames(20)
    await snap('шаг, конец')
    await call('h.walk("t-gob",[{x:595,y:595}])')
    await frames(1)
    await snap('шаг из одной точки')
    // vfx без представления: искры по пути, по области, попадания и числа
    await call(
      `const pts = {"cb-hero":{x:315,y:315},"cb-gob":{x:595,y:595}}
       h.vfx({damage_type:"fire",path:[[315,315],[595,595]],polygon:[[500,500],[700,500],[700,700],[500,700]],targets:[{combatant_id:"cb-gob",hit:true,saved:false,damage:7},{combatant_id:"cb-hero",hit:false,saved:true,damage:0},{combatant_id:"cb-none",hit:true,damage:1},{combatant_id:"cb-hero",healed:4,damage:0}]}, (id) => pts[id] ?? null)`,
    )
    await frames(2)
    await snap('vfx искры')
    await frames(8)
    await snap('vfx числа')
    await call(
      `h.vfx({caster_token_id:"t-hero",damage_type:"cold",presentation:{palette:["#fff","#8cf","#48f"],damage_number:{color:"#0ff"}},targets:[{combatant_id:"cb-gob",hit:false,saved:false,damage:0}]}, () => ({x:595,y:595}))`,
    )
    await frames(3)
    await snap('vfx своя палитра')
    await frames(40, 100)
    await snap('vfx угасли')
    // камера: перелёт, центр, колесо
    await call('h.panTo({x:1200,y:800}, 2)')
    await frames(4)
    await snap('перелёт, середина')
    await frames(12)
    await snap('перелёт, конец')
    await call('h.panTo({x:200,y:200}, 99)')
    await frames(20)
    await snap('перелёт, предел масштаба')
    await call('h.centerOn({x:840,y:560})')
    await frames(1)
    await snap('centerOn')
    for (let i = 0; i < 25; i++) await wheel(600, 500, 100)
    await frames(1)
    await snap('колесо дальше до предела')
    await wheel(300, 200, -100)
    await frames(1)
    await snap('колесо ближе')
    await call('h.panTo({x:840,y:560}, 0.6)')
    await frames(20)
    await set({ wheelTool: true })
    await wheel(300, 200, -100)
    await frames(1)
    await snap('колесо съел инструмент')
    await set({ wheelTool: false })
    // пан мышью: мелкое движение — не пан (клик), большое — пан
    await ptr('pointerdown', 500, 300)
    await ptr('pointermove', 502, 301)
    await ptr('pointermove', 560, 340)
    await ptr('pointermove', 600, 380)
    await ptr('pointerup', 600, 380)
    await frames(1)
    await snap('пан')
    await ptr('pointerdown', 500, 300)
    await ptr('pointermove', 502, 301)
    await ptr('pointerup', 502, 301)
    await frames(1)
    await snap('клик без пана')
    // клик по двери и жетону
    const door = await scr(C * 14, C * 6.5)
    await click(door[0], door[1])
    const gob = await scr(C * 8.5, C * 8.5)
    await click(gob[0], gob[1])
    await click(gob[0], gob[1], { button: 2 })
    await frames(1)
    await snap('дверь, жетон, правая')
    await set({ usePointer: true })
    await ptr('pointerdown', 400, 300)
    await ptr('pointermove', 480, 360)
    await ptr('pointerup', 480, 360)
    await frames(1)
    await snap('свой обработчик')
    await set({ usePointer: false })
    // щипок двумя пальцами и отмена
    await ptr('pointerdown', 400, 400, { pointerId: 1 })
    await ptr('pointerdown', 600, 400, { pointerId: 2, isPrimary: false })
    await ptr('pointermove', 350, 400, { pointerId: 1 })
    await ptr('pointermove', 680, 420, { pointerId: 2, isPrimary: false })
    await ptr('pointerup', 680, 420, { pointerId: 2, isPrimary: false })
    await ptr('pointercancel', 350, 400, { pointerId: 1 })
    await frames(1)
    await snap('щипок')
    // наложения
    const reach = Object.fromEntries([...Array(9)].map((_, i) => [`${3 + (i % 3)},${3 + Math.floor(i / 3)}`, i * 5]))
    await page.evaluate(
      (reach) =>
        window.__set({
          overlays: {
            reach: new Map(Object.entries(reach)),
            path: [
              { x: 315, y: 315 },
              { x: 385, y: 385 },
              { x: 455, y: 385 },
            ],
            turn: 't-hero',
            targets: ['t-gob'],
            targetBox: { a: { x: 500, y: 500 }, b: { x: 700, y: 650 } },
            health: {
              't-hero': { kind: 'exact', ratio: 0.75, current: 9, max: 12, temp: 2, band: 'healthy' },
              't-gob': { kind: 'band', ratio: 0.4, band: 'bloodied' },
            },
            drags: { 't-noart': { x: 1300, y: 300 } },
            ghosts: [
              {
                polygon: [
                  { x: 900, y: 900 },
                  { x: 1000, y: 900 },
                  { x: 950, y: 1000 },
                ],
                color: '#f0f',
              },
            ],
            aim: {
              polygon: [
                { x: 600, y: 600 },
                { x: 800, y: 600 },
                { x: 700, y: 760 },
              ],
              color: '#ff8a3d',
              origin: { x: 600, y: 600 },
              ok: true,
              cells: [
                [8, 8],
                [9, 8],
              ],
            },
            reachItems: ['i1'],
            selected: 't-hero',
          },
        }),
      reach,
    )
    await frames(3)
    await snap('наложения игры')
    await frames(10)
    await snap('наложения игры, анимация')
    await set({
      overlays: {
        editor: true,
        draft: [
          { x: 100, y: 100 },
          { x: 300, y: 120 },
          { x: 260, y: 300 },
        ],
        closeDraft: true,
        multi: ['o-chest'],
        selectBox: { a: { x: 650, y: 250 }, b: { x: 800, y: 400 } },
        sceneEdit: {
          lines: [
            {
              poly: [
                { x: 100, y: 900 },
                { x: 400, y: 1000 },
              ],
              width: 40,
              hot: true,
            },
          ],
          points: [{ p: { x: 100, y: 900 }, hot: true }],
          handles: [],
          frames: [],
        },
      },
    })
    await frames(2)
    await snap('наложения конструктора')
    await set({ overlays: undefined })
    // игрок: туман по глазам героя
    await set({ viewer: { isDm: false, eyes: ['t-hero'] } })
    await frames(2)
    await snap('игрок')
    await set({ viewer: { isDm: true, eyes: ['t-hero'], asPlayer: true } })
    await frames(2)
    await snap('мастер глазами игрока')
    // погода и темнота
    await set({
      viewer: { isDm: true, eyes: [] },
      map: { ...MAP, ambient: { level: 'dark', color: '#203040' }, weather: { kind: 'rain', intensity: 0.8, wind_deg: 30, wind: 0.5 } },
    })
    await settle()
    await frames(5)
    await snap('дождь и тьма')
    await frames(10)
    await snap('дождь идёт')
    // другая карта: вписывание заново
    await set({ map: { ...MAP, id: 'm2', grid: { ...MAP.grid, cols: 12, rows: 20 } } })
    await frames(2)
    await snap('другая карта')
    await page.setViewportSize({ width: 900, height: 700 })
    await frames(2)
    await snap('другой размер окна')
  }
  if (variant === 'scene') {
    await setScene(false)
    await settle(600)
    await snap('сцена без биома')
    await frames(10)
    await snap('сцена без биома, кадры')
    await setScene(true)
    await settle(800)
    await snap('сцена с биомом')
    await frames(10)
    await snap('сцена, кадры')
    await call('h.ping({x:900,y:700}); h.panTo({x:1000,y:800}, 1.5)')
    await frames(16)
    await snap('сцена, перелёт')
    await set({ viewer: { isDm: false, eyes: [] } })
    await frames(3)
    await snap('сцена, игрок')
    await call('h.vfx({damage_type:"lightning",path:[[800,700],[1200,900]],targets:[]}, () => null)')
    await frames(4)
    await snap('сцена, vfx')
    await set({ map: MAP })
    await settle()
    await snap('сцена ушла')
  }
  out[variant + ': ошибки'] = errors.join('\n')
  await ctx.close()
  return { out, shots }
}

const A = {}
const B = {}
for (const v of (process.env.ONLY ?? 'plain,scene').split(',')) {
  Object.assign(A, (await run(OLD, v)).out)
  Object.assign(B, (await run(NEW, v)).out)
}
if (process.env.PRINT) for (const [k, v] of Object.entries(B)) console.log(k, v.slice(0, 220))
let diff = 0
for (const k of Object.keys({ ...A, ...B })) {
  if (A[k] === B[k]) continue
  diff++
  console.log('РАЗНИЦА', k, '\n  старый:', (A[k] ?? '—').slice(0, 400), '\n  новый: ', (B[k] ?? '—').slice(0, 400))
}
const errs = Object.entries(B).filter(([k, v]) => k.endsWith('ошибки') && v)
for (const [k, v] of errs) console.log('ОШИБКИ', k, v.slice(0, 600))
console.log(diff ? `РАЗНИЦА в ${diff} из ${Object.keys(A).length} состояний` : `SAME: ${Object.keys(A).length} состояний`)
await browser.close()
