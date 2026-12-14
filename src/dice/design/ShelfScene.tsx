/**
 * Полка с кубиками: одна сцена Babylon, на деревянной доске стоят d20 каждого набора —
 * настоящие модели в их дизайне, старшей гранью к зрителю. Выбранный кубик плавно подлетает
 * ближе, растёт и медленно вращается (его можно крутить мышью/пальцем), остальные стоят на полке.
 * Если наборов больше, чем помещается, камера едет вдоль полки за выбранным.
 */
import { useEffect, useRef } from 'react'
import {
  ArcRotateCamera,
  Color4,
  CreateBox,
  CreatePlane,
  DirectionalLight,
  EnamelPlugin,
  Engine,
  HemisphericLight,
  Mesh,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
  VertexData,
} from '../workbench/babylon'
import { faceBasis, faceToView, viewDir } from '../workbench/orient'
import { canvasUrl, coreCell, layoutOf, loadDesignFonts, loadModels, modelFileOf, renderAtlas, dieMesh } from './render'
import { CORE_VERTEX, ENAMEL_SHADER, applyFinish, type MatLike } from './theme'
import type { DiceDesign } from './types'

export interface ShelfItem {
  id: string
  data: DiceDesign
}

interface Props {
  items: ShelfItem[]
  selected: number | null
  onSelect: (index: number | null) => void
}

interface MeshJson {
  name: string
  positions: number[]
  normals: number[]
  uvs: number[]
  indices: number[]
}

const ALPHA = -Math.PI / 2
const BETA = 1.36
const FOV = 0.5

interface Slot {
  node: TransformNode
  shadow: Mesh
  mat: StandardMaterial
  /** 0 — стоит на полке, 1 — подлетел к зрителю */
  lift: number
  yaw: number
  baseYaw: number
  tilt: number
}

/** Во сколько раз чётче, чем у брошенных кубиков, рисуются грани на полке */
const SHARP = 2
/** Текстура кубика на полке: только его клетки, плотно */
const PACK = 2048

type Rect = [number, number, number, number]

/**
 * Вырезать из крупного атласа (масштаб SHARP) клетки граней d20 и пустую клетку рёбер,
 * уложить их плотно в текстуру PACK×PACK и пересчитать UV модели под новую укладку.
 * Так грань на полке — 340 px вместо 170, а памяти уходит как на один обычный атлас.
 */
function packD20(sources: (HTMLCanvasElement | null)[], cells: Rect[], atlasSize: number, uvs: number[]) {
  // рядами: клетки граней одного размера, картинка хрусталя — вдвое больше
  let x = 0
  let y = 0
  let row = 0
  const dest = cells.map(([, , w, h]): [number, number] => {
    if (x + w * SHARP > PACK) {
      x = 0
      y += row
      row = 0
    }
    const at: [number, number] = [x, y]
    x += w * SHARP
    row = Math.max(row, h * SHARP)
    return at
  })
  const out = sources.map((src) => {
    if (!src) return null
    const cv = document.createElement('canvas')
    cv.width = cv.height = PACK
    const g = cv.getContext('2d')
    cells.forEach(([x, y, w, h], j) => g?.drawImage(src, x * SHARP, y * SHARP, w * SHARP, h * SHARP, dest[j][0], dest[j][1], w * SHARP, h * SHARP))
    return cv
  })
  // текстура перевёрнута по высоте (invertY): y на холсте = (1 − v) · размер
  const next = uvs.slice()
  for (let k = 0; k < uvs.length; k += 2) {
    // пометка картинки хрусталя — сдвиг u на 2 или 4 (theme.ts → CORE_VERTEX): сохраняем её
    const mark = uvs[k] > 1.5 ? Math.floor(uvs[k] / 2) * 2 : 0
    // осколки-переливы (u ≥ 6): текстуру не берут, их UV — данные для шейдера, не трогаем
    if (mark >= 6) continue
    const px = (uvs[k] - mark) * atlasSize
    const py = (1 - uvs[k + 1]) * atlasSize
    let j = cells.findIndex(([x, y, w, h]) => px >= x - 0.5 && px <= x + w + 0.5 && py >= y - 0.5 && py <= y + h + 0.5)
    if (j < 0) j = cells.length - 1
    const [x, y] = cells[j]
    next[k] = (dest[j][0] + (px - x) * SHARP) / PACK + mark
    next[k + 1] = 1 - (dest[j][1] + (py - y) * SHARP) / PACK
  }
  return { color: out[0], normal: out[1], metal: out[2], glow: out[3], uvs: next }
}

/** Доска: тёплое дерево с волокнами */
function woodCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const g = c.getContext('2d')
  if (!g) return c
  const base = g.createLinearGradient(0, 0, 0, 256)
  base.addColorStop(0, '#6b4429')
  base.addColorStop(0.5, '#5a3820')
  base.addColorStop(1, '#4a2d19')
  g.fillStyle = base
  g.fillRect(0, 0, 1024, 256)
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let k = 0; k < 70; k++) {
    const y0 = rand() * 256
    const amp = 2 + rand() * 6
    const f = 0.004 + rand() * 0.01
    const ph = rand() * 6
    g.strokeStyle = rand() < 0.5 ? `rgba(30,16,8,${0.12 + rand() * 0.2})` : `rgba(140,96,58,${0.08 + rand() * 0.12})`
    g.lineWidth = 0.6 + rand() * 2
    g.beginPath()
    for (let x = 0; x <= 1024; x += 8) {
      const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1 + ph) * amp * 0.3
      if (x) g.lineTo(x, y)
      else g.moveTo(x, y)
    }
    g.stroke()
  }
  return c
}

/** Мягкая тень под кубиком */
function shadowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  if (!g) return c
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(0,0,0,0.6)')
  r.addColorStop(0.55, 'rgba(0,0,0,0.25)')
  r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return c
}

export default function ShelfScene({ items, selected, onSelect }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sel = useRef(selected)
  sel.current = selected
  const pick = useRef(onSelect)
  pick.current = onSelect
  const world = useRef<{ scene: Scene; build: (items: ShelfItem[]) => () => void } | null>(null)

  // сцена — один раз
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false, alpha: true }, true)
    const scene = new Scene(engine)
    scene.clearColor = new Color4(0, 0, 0, 0)
    const camera = new ArcRotateCamera('cam', ALPHA, BETA, 1, Vector3.Zero(), scene)
    camera.fov = FOV
    camera.minZ = 0.01
    const hemi = new HemisphericLight('h', new Vector3(-0.3, 1, -0.4), scene)
    hemi.intensity = 0.55
    hemi.groundColor.set(0.22, 0.16, 0.12)
    const sun = new DirectionalLight('d', new Vector3(0.5, -0.8, 0.45), scene)
    sun.intensity = 0.9
    const candle = new DirectionalLight('c', new Vector3(-0.9, 0.2, 0.5), scene)
    candle.diffuse.set(1, 0.72, 0.42)
    candle.intensity = 0.3

    // доска полки и тени — общие материалы
    const woodUrl = canvasUrl(woodCanvas())
    const shadowUrl = canvasUrl(shadowCanvas())
    const woodMat = new StandardMaterial('wood', scene)
    woodMat.specularColor.set(0.08, 0.06, 0.04)
    const shadowMat = new StandardMaterial('shadow', scene)
    shadowMat.disableLighting = true
    shadowMat.diffuseColor.set(0, 0, 0)
    shadowMat.emissiveColor.set(0, 0, 0)
    shadowMat.useAlphaFromDiffuseTexture = true
    void woodUrl.then((u) => (woodMat.diffuseTexture = new Texture(u, scene, false, true, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '.png')))
    void shadowUrl.then((u) => {
      const t = new Texture(u, scene, false, true, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '.png')
      t.hasAlpha = true
      shadowMat.diffuseTexture = t
    })

    let slots: Slot[] = []
    let R = 0.1
    let spacing = 0.3
    let plank: Mesh | null = null
    let camX = 0

    const build = (list: ShelfItem[]) => {
      let alive = true
      for (const s of slots) {
        s.node.dispose()
        s.shadow.dispose()
        s.mat.dispose()
      }
      plank?.dispose()
      slots = []
      const n = list.length
      void (async () => {
        // размер кубика — по первой модели (у всех d20 он одинаковый)
        const first = list[0]
        if (!first) return
        const m0 = await loadModels(first.data)
        if (!alive) return
        const j0 = (modelFileOf(m0, first.data.dice.d20.shape).meshes.find((m) => m.name === 'd20') ?? m0.solid.meshes.find((m) => m.name === 'd20')) as unknown as MeshJson
        R = 0
        for (let k = 0; k < j0.positions.length; k += 3) R = Math.max(R, Math.hypot(j0.positions[k], j0.positions[k + 1], j0.positions[k + 2]))
        spacing = R * 2.7
        const width = Math.max(1, n) * spacing + R * 1.6
        plank = CreateBox('plank', { width, height: R * 0.28, depth: R * 3 }, scene)
        plank.material = woodMat
        plank.isPickable = false
        plank.position.set(((n - 1) * spacing) / 2, -R - R * 0.14, R * 0.2)
        camX = sel.current !== null ? sel.current * spacing : ((n - 1) * spacing) / 2

        const toCam = viewDir(ALPHA, BETA)
        for (let i = 0; i < n; i++) {
          const node = new TransformNode(`die${i}`, scene)
          const baseYaw = (((i * 7919) % 100) / 100 - 0.5) * 0.7
          node.position.set(i * spacing, 0, 0)
          const shadow = CreatePlane(`sh${i}`, { width: R * 2.3, height: R * 1.5 }, scene)
          shadow.material = shadowMat
          shadow.isPickable = false
          shadow.rotation.set(Math.PI / 2, 0, 0)
          shadow.position.set(i * spacing, -R + 0.001, 0)
          const mat = new StandardMaterial(`m${i}`, scene)
          new EnamelPlugin(mat, ENAMEL_SHADER, CORE_VERTEX)
          slots.push({ node, shadow, mat, lift: 0, yaw: baseYaw, baseYaw, tilt: (((i * 104729) % 100) / 100 - 0.5) * 0.12 })
        }
        // кубики — по одному: полка наполняется, пока рисуются атласы
        for (let i = 0; i < n && alive; i++) {
          const design = list[i].data
          const shape = design.dice.d20.shape
          const [models] = await Promise.all([loadModels(design), loadDesignFonts(design)])
          if (!alive) return
          const json = (modelFileOf(models, shape).meshes.find((m) => m.name === 'd20') ?? models.solid.meshes.find((m) => m.name === 'd20')) as unknown as MeshJson | undefined
          if (!json) continue
          // грани — вдвое чётче, чем у броска; текстура — только клетки d20
          const faces = layoutOf(models, 'd20', shape).faces
          const atlas = await renderAtlas(design, models, ['d20'], SHARP)
          if (!alive) return
          const info = models.solid.vantageLayout.atlas
          // хрусталь: пластинка с картинкой внутри и её клетка атласа
          const { mesh: data, coreTris } = dieMesh(json, models, design, 'd20')
          const cells: Rect[] = [...faces.map((f) => f.rect), info.blank]
          if (coreTris) cells.push(coreCell(models, design))
          const packed = packD20([atlas.color, atlas.normal, atlas.metal, atlas.glow], cells, info.size, data.uvs)
          const mesh = new Mesh(`d20-${i}`, scene)
          const vd = new VertexData()
          vd.positions = data.positions
          vd.normals = data.normals
          vd.uvs = packed.uvs
          vd.indices = data.indices
          vd.applyToMesh(mesh)
          const slot = slots[i]
          mesh.material = slot.mat
          mesh.parent = slot.node
          mesh.metadata = i
          // старшая грань — к зрителю, числом вверх
          const top = faces.reduce((b, f, k) => (f.value > faces[b].value ? k : b), 0)
          const basis = faceBasis(mesh, faces, faces.map((f) => f.tris ?? f.poly.length), top, coreTris)
          if (basis) mesh.rotationQuaternion = faceToView(basis[0], basis[1], toCam)
          const tex = (u: string) => {
            const t = new Texture(u, scene, false, true, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '.png')
            // грани под углом не мылятся
            t.anisotropicFilteringLevel = 8
            return t
          }
          if (packed.color) slot.mat.diffuseTexture = tex(await canvasUrl(packed.color))
          if (packed.normal) slot.mat.bumpTexture = tex(await canvasUrl(packed.normal))
          const metal = packed.metal ? await canvasUrl(packed.metal) : null
          const glow = packed.glow ? await canvasUrl(packed.glow) : null
          if (!alive) return
          applyFinish(slot.mat as unknown as MatLike, design.finish, scene, { metal, glow })
        }
      })()
      return () => {
        alive = false
      }
    }
    world.current = { scene, build }

    // выбор кубика: щелчок без перетаскивания
    scene.onPointerObservable.add((info) => {
      if (info.type !== 32) return // POINTERTAP
      const picked = info.pickInfo?.pickedMesh
      const i = picked && typeof picked.metadata === 'number' ? picked.metadata : null
      pick.current(i === null || i === sel.current ? null : i)
    })

    // перетаскивание крутит выбранный кубик
    let drag: { x: number; yaw: number } | null = null
    const down = (e: PointerEvent) => {
      const s = sel.current !== null ? slots[sel.current] : null
      if (s) drag = { x: e.clientX, yaw: s.yaw }
    }
    const move = (e: PointerEvent) => {
      const s = sel.current !== null ? slots[sel.current] : null
      if (drag && s) s.yaw = drag.yaw + (e.clientX - drag.x) * 0.012
    }
    const up = () => (drag = null)
    canvas.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)

    let last = performance.now()
    scene.onBeforeRenderObservable.add(() => {
      const now = performance.now()
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const w = engine.getRenderWidth()
      const h = engine.getRenderHeight()
      const aspect = w / Math.max(1, h)
      const n = slots.length
      // сколько кубиков видно: на узком экране меньше
      const visible = Math.min(Math.max(1, n), aspect < 1.2 ? 3 : 5)
      const halfW = (visible * spacing) / 2 + R * 0.4
      const t = Math.tan(FOV / 2)
      camera.radius = Math.max(halfW / (t * aspect), (R * 2.9) / t)
      // камера едет вдоль полки, если она не помещается
      const mid = ((n - 1) * spacing) / 2
      const span = Math.max(0, ((n - visible) * spacing) / 2)
      const want = sel.current !== null && n > visible ? Math.min(mid + span, Math.max(mid - span, sel.current * spacing)) : n > visible ? Math.min(mid + span, Math.max(mid - span, camX)) : mid
      camX += (want - camX) * Math.min(1, dt * 4)
      // полка — в нижней трети кадра: сверху место подлетевшему кубику
      camera.target.set(camX, R * 0.62, 0)
      for (let i = 0; i < n; i++) {
        const s = slots[i]
        const on = sel.current === i
        // плавный подлёт: экспонента к цели
        s.lift += ((on ? 1 : 0) - s.lift) * Math.min(1, dt * 5)
        const e = s.lift * s.lift * (3 - 2 * s.lift)
        if (on && !drag) s.yaw += dt * 0.55
        else if (!on) s.yaw += (s.baseYaw - s.yaw) * Math.min(1, dt * 4)
        s.node.position.set(i * spacing, e * R * 1.1 + Math.sin(e * Math.PI) * R * 0.35, -e * R * 2.2)
        const k = 1 + e * 0.5
        s.node.scaling.set(k, k, k)
        s.node.rotation.set(s.tilt * (1 - e), s.yaw, 0)
        s.shadow.scaling.set(1 + e * 0.4, 1 + e * 0.4, 1)
        s.shadow.position.set(i * spacing, -R + 0.001, -e * R * 1.2)
        // тень бледнеет, когда кубик взлетает
        s.shadow.visibility = 1 - e * 0.7
      }
    })
    engine.runRenderLoop(() => scene.render())
    const resize = new ResizeObserver(() => engine.resize())
    resize.observe(canvas)
    return () => {
      resize.disconnect()
      canvas.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      engine.dispose()
      world.current = null
    }
  }, [])

  // наборы на полке
  const key = items.map((i) => i.id).join('|')
  useEffect(() => {
    return world.current?.build(items)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- перестраиваем по составу полки
  }, [key])

  return <canvas ref={canvasRef} className="shelf-canvas" aria-label="Полка с кубиками: нажмите на набор, чтобы рассмотреть его" />
}
