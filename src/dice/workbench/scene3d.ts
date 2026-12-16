/**
 * Сцена одного кубика на Babylon напрямую (не dice-box): превью в редакторе (Preview3D)
 * и снимок-портрет набора (design/portrait). Общие куски — сцена с камерой, три лампы,
 * меш кубика из модели набора и материал с эмалью; дальше каждый настраивает своё.
 */
import {
  ArcRotateCamera,
  Color4,
  DirectionalLight,
  EnamelPlugin,
  Engine,
  HemisphericLight,
  Mesh,
  Scene,
  StandardMaterial,
  Vector3,
  VertexData,
} from './babylon'
import { dieMesh, modelFileOf, packUvs, type MeshData, type Models, type Packing } from '../design/render'
import { CORE_VERTEX, ENAMEL_SHADER } from '../design/theme'
import type { DiceDesign, DieKind } from '../design/types'
import type { Lights } from './stage'

interface SceneOptions {
  /** настройки движка Babylon (буфер, прозрачность) */
  engine: Record<string, unknown>
  /** учитывать плотность экрана: на телефоне без этого кубик рассыпается на пиксели */
  adaptToDeviceRatio: boolean
  /** откуда смотрит камера: углы и расстояние до кубика */
  alpha: number
  beta: number
  radius: number
  fov: number
}

/** Движок, сцена на прозрачном фоне и камера вокруг центра */
export function dieScene(canvas: HTMLCanvasElement, o: SceneOptions) {
  const engine = new Engine(canvas, true, o.engine, o.adaptToDeviceRatio)
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0, 0, 0, 0)
  const camera = new ArcRotateCamera('cam', o.alpha, o.beta, o.radius, Vector3.Zero(), scene)
  camera.minZ = 0.01
  camera.fov = o.fov
  return { engine, scene, camera }
}

export interface Lamps {
  hemi: HemisphericLight
  sun: DirectionalLight
  candle: DirectionalLight
}

type Dirs = Record<keyof Lamps, [number, number, number]>

/** Три лампы: небо, ключевой свет и тёплая свеча, подсвечивающая тень */
export function addLamps(scene: Scene, light: Lights, dirs: Dirs = { hemi: [0, 1, 0], sun: [0, -1, 0], candle: [-1, 0, 0] }): Lamps {
  const lamps = {
    hemi: new HemisphericLight('h', new Vector3(...dirs.hemi), scene),
    sun: new DirectionalLight('d', new Vector3(...dirs.sun), scene),
    candle: new DirectionalLight('c', new Vector3(...dirs.candle), scene),
  }
  setLamps(lamps, light)
  return lamps
}

/** Свет сцены по таблице (stage.ts) */
export function setLamps({ hemi, sun, candle }: Lamps, l: Lights) {
  hemi.intensity = l.hemi
  hemi.diffuse.set(...l.sky)
  hemi.groundColor.set(...l.ground)
  sun.intensity = l.sun
  sun.diffuse.set(...l.sunColor)
  sun.specular.set(...l.sunColor)
  candle.intensity = l.candle
  candle.diffuse.set(...l.candleColor)
}

/**
 * Меш кубика die из модели набора (форма, скругление, пластинка внутри хрусталя);
 * uv — под упаковку pack. Нет модели — null. coreTris — сколько треугольников
 * пластинки идут перед гранями.
 */
export function dieMeshOf(scene: Scene, models: Models, design: DiceDesign, die: DieKind, pack: Packing) {
  const shape = design.dice[die].shape
  const find = (meshes: { name: string }[]) => meshes.find((m) => m.name === die) as unknown as (MeshData & { name: string }) | undefined
  const json = find(modelFileOf(models, shape).meshes) ?? find(models.solid.meshes)
  if (!json) return null
  const { mesh: data, coreTris } = dieMesh(json, models, design, die)
  const mesh = new Mesh(die, scene)
  const vd = new VertexData()
  vd.positions = data.positions
  vd.normals = data.normals
  vd.uvs = packUvs(data.uvs, pack)
  vd.indices = data.indices
  vd.applyToMesh(mesh)
  return { mesh, data, coreTris }
}

/** Материал кубика: стандартный Babylon плюс код эмали (тот же, что у брошенных кубиков) */
export function dieMaterial(scene: Scene): StandardMaterial {
  const mat = new StandardMaterial('die', scene)
  new EnamelPlugin(mat, ENAMEL_SHADER, CORE_VERTEX)
  return mat
}
