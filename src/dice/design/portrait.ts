/**
 * Портрет набора: d20 в 3D старшей гранью к зрителю, вполоборота, на прозрачном фоне — картинкой.
 * Снимается один раз (при сохранении в редакторе, у старых наборов — когда владелец откроет профиль)
 * и хранится на сервере: витрины и коллекции показывают картинки, а не держат по сцене на кубик.
 */
import { ArcRotateCamera, Color4, DirectionalLight, EnamelPlugin, Engine, HemisphericLight, Mesh, Scene, StandardMaterial, Texture, TransformNode, Vector3, VertexData } from '../workbench/babylon'
import { faceBasis, faceToView, viewDir } from '../workbench/orient'
import { dieMesh, layoutOf, loadDesignFonts, loadModels, modelFileOf, packDie, packUvs, renderAtlas } from './render'
import { CORE_VERTEX, ENAMEL_SHADER, applyFinish, type MatLike } from './theme'
import type { DiceDesign } from './types'
import { canvasUrl } from '../../lib/canvas'

/** Сторона снимка, px: витрина показывает его до ~160 px на экране с плотностью 2 */
export const PORTRAIT_SIZE = 384

const ALPHA = -Math.PI / 2
const BETA = 1.3
const FOV = 0.5

interface MeshJson {
  name: string
  positions: number[]
  normals: number[]
  uvs: number[]
  indices: number[]
}

/** Снять d20 набора; ответ — data-ссылка webp (или png, если браузер webp не пишет) */
export async function snapshotDesign(design: DiceDesign, size = PORTRAIT_SIZE): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  // буфер сохраняется: кадр читаем после отрисовки
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: false, alpha: true, premultipliedAlpha: false }, false)
  try {
    const scene = new Scene(engine)
    scene.clearColor = new Color4(0, 0, 0, 0)
    const camera = new ArcRotateCamera('cam', ALPHA, BETA, 1, Vector3.Zero(), scene)
    camera.fov = FOV
    camera.minZ = 0.01
    // свет полки: тёплый, ключевой слева сверху, свеча подсвечивает тень
    const hemi = new HemisphericLight('h', new Vector3(-0.3, 1, -0.4), scene)
    hemi.intensity = 0.55
    hemi.groundColor.set(0.22, 0.16, 0.12)
    const sun = new DirectionalLight('d', new Vector3(0.5, -0.8, 0.45), scene)
    sun.intensity = 0.9
    const candle = new DirectionalLight('c', new Vector3(-0.9, 0.2, 0.5), scene)
    candle.diffuse.set(1, 0.72, 0.42)
    candle.intensity = 0.3

    const shape = design.dice.d20.shape
    const [models] = await Promise.all([loadModels(design), loadDesignFonts(design)])
    const json = (modelFileOf(models, shape).meshes.find((m) => m.name === 'd20') ?? models.solid.meshes.find((m) => m.name === 'd20')) as unknown as MeshJson | undefined
    if (!json) throw new Error('нет модели d20')
    const faces = layoutOf(models, 'd20', shape).faces
    const pack = packDie(models, design, 'd20', 1)
    const atlas = await renderAtlas(design, models, ['d20'], 1, pack)
    const { mesh: data, coreTris } = dieMesh(json, models, design, 'd20')

    const node = new TransformNode('die', scene)
    const mesh = new Mesh('d20', scene)
    const vd = new VertexData()
    vd.positions = data.positions
    vd.normals = data.normals
    vd.uvs = packUvs(data.uvs, pack)
    vd.indices = data.indices
    vd.applyToMesh(mesh)
    mesh.parent = node
    const top = faces.reduce((b, f, k) => (f.value > faces[b].value ? k : b), 0)
    const basis = faceBasis(mesh, faces, faces.map((f) => f.tris ?? f.poly.length), top, coreTris)
    if (basis) mesh.rotationQuaternion = faceToView(basis[0], basis[1], viewDir(ALPHA, BETA))
    // вполоборота: видно и старшую грань, и объём
    node.rotation.set(0.08, 0.42, 0)

    // кубик целиком в кадре с небольшим полем
    let R = 0
    for (let k = 0; k < data.positions.length; k += 3) R = Math.max(R, Math.hypot(data.positions[k], data.positions[k + 1], data.positions[k + 2]))
    camera.radius = (R * 1.2) / Math.sin(FOV / 2)

    const mat = new StandardMaterial('die', scene)
    new EnamelPlugin(mat, ENAMEL_SHADER, CORE_VERTEX)
    mesh.material = mat
    const urls: string[] = []
    const url = async (c: HTMLCanvasElement | null) => {
      if (!c) return null
      const u = await canvasUrl(c)
      urls.push(u)
      return u
    }
    const tex = (u: string) => {
      const t = new Texture(u, scene, false, true, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '.png')
      t.anisotropicFilteringLevel = 8
      return t
    }
    const color = await url(atlas.color)
    if (color) mat.diffuseTexture = tex(color)
    const normal = await url(atlas.normal)
    if (normal) mat.bumpTexture = tex(normal)
    applyFinish(mat as unknown as MatLike, design.finish, scene, { metal: await url(atlas.metal), glow: await url(atlas.glow) })

    await new Promise<void>((resolve) => scene.executeWhenReady(() => resolve()))
    // пара кадров: отражение и шейдеры отделки докомпилируются после «готово»
    for (let i = 0; i < 3; i++) scene.render()
    for (const u of urls) URL.revokeObjectURL(u)
    const webp = canvas.toDataURL('image/webp', 0.9)
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png')
  } finally {
    engine.dispose()
  }
}
