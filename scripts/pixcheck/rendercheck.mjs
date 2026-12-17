/**
 * Сверка рисования кубиков (dice/design/render.ts и models/brush/face/pack/core): для всех пресетов —
 * полный атлас, укладка одного d20, грани во всех проходах, меши с packUvs, coreDisc, coreCell, paintCore.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/rendercheck.mjs <старый> <новый>
 * (например http://localhost:5192 http://localhost:5191). Порядок запуска серверов — в docs/REFACTOR_PLAN.md.
 */
// node rendercheck.mjs http://localhost:5192 http://localhost:5191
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
    const url = (x) => (x ? x.toDataURL('image/png') : 'null')
    const R = await import('/src/dice/design/render.ts')
    const { PRESETS } = await import('/src/dice/design/presets.ts')
    const { DIE_KINDS } = await import('/src/dice/design/types.ts')
    const run = async (name, fn) => {
      try {
        out[name] = await sha(await fn())
      } catch (e) {
        out[name] = 'ERR ' + (e?.stack ?? e?.message ?? e)
      }
    }
    for (const p of PRESETS) {
      const design = p.make()
      const models = await R.loadModels(design)
      await R.loadDesignFonts(design)
      // прогрев: первая отрисовка в странице бывает другой (шрифты/картинки догружаются) — и у старого кода
      await R.renderAtlas(design, models)
      await run('full:' + p.id, async () => {
        const a = await R.renderAtlas(design, models)
        return [a.color, a.normal, a.metal, a.glow].map(url).join('|')
      })
      await run('pack:' + p.id, async () => {
        const pack = R.packDie(models, design, 'd20', 2)
        const a = await R.renderAtlas(design, models, ['d20'], 2, pack)
        return JSON.stringify(pack) + [a.color, a.normal, a.metal, a.glow].map(url).join('|')
      })
      await run('face:' + p.id, async () => {
        const parts = []
        for (const die of ['d20', 'd6', 'd4', 'd10']) {
          const lay = R.layoutOf(models, die, design.dice[die].shape)
          const face = lay.faces[1] ?? lay.faces[0]
          for (const pass of ['color', 'height', 'metal', 'glow', 'enamel']) {
            const c = document.createElement('canvas')
            c.width = c.height = 220
            const g = c.getContext('2d')
            g.translate(110, 110)
            g.scale(80, -80)
            R.drawFace(g, design, die, face, { pass, k: 80 })
            parts.push(url(c))
          }
        }
        return parts.join('|')
      })
      await run('mesh:' + p.id, async () => {
        const parts = []
        for (const die of DIE_KINDS) {
          const shaped = R.modelFileOf(models, design.dice[die].shape)
          const file = shaped.colliderFaceMap[die] ? shaped : models.solid
          const raw = file.meshes.find((m) => m.name === die)
          if (!raw) continue
          const r = R.dieMesh(raw, models, design, die)
          const pk = R.packDie(models, design, die, 1)
          parts.push(JSON.stringify(r), JSON.stringify(R.packUvs(r.mesh.uvs, pk)), JSON.stringify(R.coreDisc(models, design, die) ?? null))
        }
        parts.push(
          JSON.stringify(R.coreCell(models, design)),
          ['metal', 'glow', 'enamel', 'paint'].map((m) => R.usesMaterial(design, m)).join(','),
          R.hasEngraving(design),
        )
        const c = document.createElement('canvas')
        c.width = c.height = 200
        const g = c.getContext('2d')
        g.translate(100, 100)
        g.scale(80, -80)
        R.paintCore(g, design)
        parts.push(url(c))
        return parts.join('|')
      })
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
    Object.entries(r)
      .filter(([, v]) => String(v).startsWith('ERR'))
      .map(([k, v]) => k + ': ' + String(v).slice(0, 300)),
  )
}
await browser.close()
if (results.length === 2) {
  const [a, b] = results
  const keys = Object.keys(a)
  const diff = keys.filter((k) => a[k] !== b[k] || String(a[k]).startsWith('ERR'))
  console.log(diff.length ? 'РАЗНИЦА: ' + diff.join(', ') : 'SAME (' + keys.length + ' наборов)')
}
