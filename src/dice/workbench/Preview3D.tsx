/**
 * 3D-превью кубика на редакторе кубиков: Babylon напрямую (не dice-box), та же модель
 * и тот же атлас, что у брошенных кубиков. Вращение мышью, автоповорот, клик по
 * грани выбирает её в редакторе; выбранная грань поворачивается к зрителю.
 */
import { useEffect, useRef } from 'react'
import { ArcRotateCamera, Color4, DirectionalLight, EnamelPlugin, Engine, HemisphericLight, Mesh, Scene, StandardMaterial, Texture, Vector3, VertexData } from './babylon'
import { canvasUrl, layoutOf, modelFileOf, renderAtlas, type Models } from '../design/render'
import { ENAMEL_SHADER, applyFinish, type MatLike } from '../design/theme'
import type { DiceDesign, DieKind } from '../design/types'

interface Props {
  models: Models
  design: DiceDesign
  die: DieKind
  /** выбранная грань (номер в раскладке) */
  face: number
  autoRotate: boolean
  onPickFace: (index: number) => void
  /** витрина в профиле: без зума колесом (иначе страница не листается) */
  showcase?: boolean
  /** скорость автоповорота, которую меняет снаружи анимация (рад/с); без неё — 0.35 */
  spinRef?: { current: number }
}

interface MeshJson {
  name: string
  positions: number[]
  normals: number[]
  uvs: number[]
  indices: number[]
}

export default function Preview3D({ models, design, die, face, autoRotate, onPickFace, showcase, spinRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<{ scene: Scene; camera: ArcRotateCamera; mat: StandardMaterial; mesh: Mesh | null; tex: Texture; bump: Texture | null } | null>(null)
  const pickRef = useRef(onPickFace)
  pickRef.current = onPickFace
  const rangesRef = useRef<number[]>([])
  const shape = design.dice[die].shape

  // сцена — один раз
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // четвёртый аргумент — плотность экрана: на телефоне без него кубик в окошке рассыпается на пиксели
    const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false, alpha: true }, true)
    const scene = new Scene(engine)
    scene.clearColor = new Color4(0, 0, 0, 0)
    const camera = new ArcRotateCamera('cam', -Math.PI / 2.4, 1.05, 0.55, Vector3.Zero(), scene)
    camera.minZ = 0.01
    camera.fov = 0.6
    camera.lowerRadiusLimit = 0.3
    camera.upperRadiusLimit = 1.2
    camera.wheelPrecision = 400
    camera.panningSensibility = 0
    if (showcase) camera.inputs.removeByType('ArcRotateCameraMouseWheelInput')
    camera.attachControl(canvas, true)
    // зум колесом не должен листать страницу вместе с кубиком
    const stopScroll = (e: WheelEvent) => e.preventDefault()
    if (!showcase) canvas.addEventListener('wheel', stopScroll, { passive: false })
    camera.useAutoRotationBehavior = true
    if (camera.autoRotationBehavior) {
      camera.autoRotationBehavior.idleRotationSpeed = 0.35
      camera.autoRotationBehavior.idleRotationWaitTime = 2500
    }
    const hemi = new HemisphericLight('h', new Vector3(0.2, 1, -0.3), scene)
    hemi.intensity = 0.55
    const sun = new DirectionalLight('d', new Vector3(-0.6, -1, 0.8), scene)
    sun.intensity = 0.9
    // тёплая свеча сбоку
    const candle = new DirectionalLight('c', new Vector3(1, -0.2, -0.6), scene)
    candle.diffuse.set(1, 0.72, 0.42)
    candle.intensity = 0.35
    const mat = new StandardMaterial('die', scene)
    new EnamelPlugin(mat, ENAMEL_SHADER)
    const tex = new Texture('/assets/themes/blank.png', scene, false, true)
    mat.diffuseTexture = tex
    sceneRef.current = { scene, camera, mat, mesh: null, tex, bump: null }
    scene.onPointerObservable.add((info) => {
      // 2 = POINTERTAP: щелчок без перетаскивания
      if (info.type !== 2 || !info.pickInfo?.hit) return
      const tri = info.pickInfo.faceId
      const ranges = rangesRef.current
      let start = 0
      for (let i = 0; i < ranges.length; i++) {
        if (tri < start + ranges[i]) return pickRef.current(i)
        start += ranges[i]
      }
    })
    if (spinRef)
      scene.onBeforeRenderObservable.add(() => {
        if (camera.autoRotationBehavior) camera.autoRotationBehavior.idleRotationSpeed = spinRef.current
      })
    engine.runRenderLoop(() => scene.render())
    const resize = new ResizeObserver(() => engine.resize())
    resize.observe(canvas)
    return () => {
      resize.disconnect()
      canvas.removeEventListener('wheel', stopScroll)
      engine.dispose()
      sceneRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- сцена создаётся один раз
  }, [])

  // модель кубика
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    const file = modelFileOf(models, shape)
    const json = (file.meshes.find((m) => m.name === die) ?? models.solid.meshes.find((m) => m.name === die)) as unknown as MeshJson | undefined
    if (!json) return
    s.mesh?.dispose()
    const mesh = new Mesh(die, s.scene)
    const vd = new VertexData()
    vd.positions = json.positions
    vd.normals = json.normals
    vd.uvs = json.uvs
    vd.indices = json.indices
    vd.applyToMesh(mesh)
    mesh.material = s.mat
    s.mesh = mesh
    // в генераторе грани идут первыми: у обычной грани столько треугольников, сколько у неё вершин,
    // у полой — сколько записано в раскладке (треугольники медальона)
    rangesRef.current = layoutOf(models, die, shape).faces.map((f) => f.tris ?? f.poly.length)
    s.camera.radius = shape === 'crystal' ? 0.62 : die === 'd20' || die === 'd12' ? 0.5 : 0.45
  }, [models, die, shape])

  // текстура: только кубик на экране, с задержкой при правках
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    let cancelled = false
    const t = setTimeout(async () => {
      const atlas = await renderAtlas(design, models, [die])
      if (cancelled) return
      const url = await canvasUrl(atlas.color)
      s.tex.updateURL(url, null, () => setTimeout(() => URL.revokeObjectURL(url), 1000), '.png')
      if (atlas.normal) {
        const nUrl = await canvasUrl(atlas.normal)
        if (s.bump) s.bump.updateURL(nUrl, null, undefined, '.png')
        else {
          s.bump = new Texture(
            nUrl,
            s.scene,
            false,
            true,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            '.png',
          )
          s.mat.bumpTexture = s.bump
        }
      } else if (s.bump) {
        s.mat.bumpTexture = null
        s.bump.dispose()
        s.bump = null
      }
      const metalUrl = atlas.metal ? await canvasUrl(atlas.metal) : null
      if (cancelled) return
      applyFinish(s.mat as unknown as MatLike, design.finish, s.scene, metalUrl)
      if (metalUrl) setTimeout(() => URL.revokeObjectURL(metalUrl), 2000)
    }, 140)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [design, models, die])

  useEffect(() => {
    const s = sceneRef.current
    if (!s?.camera.autoRotationBehavior) return
    s.camera.autoRotationBehavior.idleRotationSpeed = autoRotate ? 0.35 : 0
  }, [autoRotate])

  // выбранную грань — к зрителю (если не крутится сам)
  useEffect(() => {
    const s = sceneRef.current
    if (!s?.mesh || autoRotate) return
    const ranges = rangesRef.current
    if (face >= ranges.length) return
    const start = ranges.slice(0, face).reduce((a, b) => a + b, 0)
    const idx = s.mesh.getIndices()
    const nrm = s.mesh.getVerticesData('normal')
    if (!idx || !nrm) return
    const v = idx[start * 3]
    const n = new Vector3(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2])
    // камера смотрит из точки radius·(cos α sin β, cos β, sin α sin β)
    s.camera.alpha = Math.atan2(n.z, n.x)
    s.camera.beta = Math.max(0.05, Math.min(Math.PI - 0.05, Math.acos(Math.max(-1, Math.min(1, n.y)))))
  }, [face, autoRotate, die, shape])

  return <canvas ref={canvasRef} className="dw-preview-canvas" aria-label="Кубик в 3D: потяните, чтобы повернуть" />
}
