/**
 * Сверка узоров граней (dice/design/patterns.ts, patterns/*): drawPattern для всех плоских узоров
 * на пяти формах граней с разными параметрами (и отступом), плюс атласы всех пресетов.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/patcheck.mjs <старый> <новый>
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
    const W = await import('/src/dice/design/wrap.ts')
    const P = await import('/src/dice/design/patterns.ts')
    const norm = (a) => {
      const l = Math.hypot(...a) || 1
      return a.map((x) => x / l)
    }
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const frameOf = (n, top) => {
      n = norm(n)
      const a = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]
      const r = norm(cross(a, n))
      const u = cross(n, r)
      return { o: n.map((x) => x * 0.8), r, u, n, s: 0.32, top }
    }
    const normals = [
      [0, 0, 1],
      [1, 0.2, 0.3],
      [-0.4, 1, 0.1],
      [0.3, -0.6, -1],
      [-1, -0.3, 0.5],
      [0.1, 0.9, -0.7],
    ]
    const tops = [
      undefined,
      { n: norm([0.2, 0.1, 1]), r: norm([1, 0, -0.2]), ang: 0.42 },
      { n: norm([0.2, 0.1, 1]), r: norm([1, 0, -0.2]), ang: 0.42, blank: true },
    ]
    const shapes = [3, 4, 5, 6, 10].map((k) =>
      Array.from({ length: k }, (_, i) => [Math.cos((i / k) * Math.PI * 2 + 0.3), Math.sin((i / k) * Math.PI * 2 + 0.3)]),
    )
    const polyOf = (n) => shapes[n ? Math.round(Math.abs(n[0] * 7 + n[1] * 3)) % shapes.length : 4]
    const poly = Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * Math.PI * 2), Math.sin((i / 6) * Math.PI * 2)])
    const variants = [
      { seed: 3, density: 1, width: 0.05, rot: 0 },
      { seed: 17, density: 3, width: 0.08, rot: 35 },
      { seed: 42, density: 5, width: 0.03, rot: 0, inset: 0.12 },
    ]
    const c = document.createElement('canvas')
    c.width = 160
    c.height = 160
    const g = c.getContext('2d')
    for (const id of Object.keys(P.PATTERN_INFO).filter((x) => !W.isWrap(x))) {
      const parts = []
      for (const v of variants) {
        const layer = { t: 'pattern', pattern: id, paint: { kind: 'solid', color: '#000' }, inset: 0, opacity: 1, ...v }
        if (layer.inset === undefined) layer.inset = 0
        for (const top of tops) {
          for (const n of [...normals, null]) {
            g.setTransform(1, 0, 0, 1, 0, 0)
            g.clearRect(0, 0, 160, 160)
            g.setTransform(70, 0, 0, 70, 80, 80)
            g.fillStyle = '#7a3'
            g.strokeStyle = '#7a3'
            P.drawPattern(g, layer, polyOf(n), n ? frameOf(n, top) : undefined)
            parts.push(c.toDataURL())
          }
        }
      }
      out[id] = await sha(parts.join('|'))
    }

    // настоящие атласы пресетов, где есть обёртки
    const { PRESETS } = await import('/src/dice/design/presets.ts')
    const R = await import('/src/dice/design/render.ts')
    const url = (x) => (x ? x.toDataURL('image/png') : 'null')
    for (const p of PRESETS) {
      const design = p.make()

      try {
        const models = await R.loadModels(design)
        await R.loadDesignFonts(design)
        const a = await R.renderAtlas(design, models, ['d20', 'd6', 'd8'], 1)
        out['atlas:' + p.id] = await sha([a.color, a.normal, a.metal, a.glow].map(url).join('|'))
      } catch (e) {
        out['atlas:' + p.id] = 'ERR ' + (e?.message ?? e)
      }
    }
    return out
  })
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
const results = []
for (const base of bases) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } })
  await page.route('**/*', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.abort()))
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
  const r = await probe(page)
  results.push(r)
  console.log(
    base,
    Object.keys(r).length,
    'наборов',
    Object.entries(r).filter(([, v]) => String(v).startsWith('ERR')),
  )
}
await browser.close()
if (results.length === 2) {
  const [a, b] = results
  const keys = Object.keys(a)
  const diff = keys.filter((k) => a[k] !== b[k] || String(a[k]).startsWith('ERR'))
  console.log(
    diff.length ? 'РАЗНИЦА: ' + diff.join(', ') : 'SAME (' + keys.length + ' наборов: ' + keys.filter((k) => k.startsWith('atlas:')).length + ' атласов)',
  )
}
