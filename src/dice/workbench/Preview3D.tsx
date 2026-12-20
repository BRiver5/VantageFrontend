/**
 * 3D-превью кубика на редакторе кубиков: Babylon напрямую (не dice-box), та же модель
 * и тот же атлас, что у брошенных кубиков. Вращение мышью, автоповорот, клик по
 * грани выбирает её в редакторе; выбранная грань встаёт к зрителю ровно, числом вверх.
 * Свет привязан к камере: ключевой всегда слева сверху, с какой стороны ни смотри.
 */
import { useEffect, useRef } from 'react'
import { Texture, Vector3, type ArcRotateCamera, type Mesh, type Scene, type StandardMaterial } from './babylon'
import { faceBasis, faceToView, viewDir } from './orient'
import { layoutOf, packDie, renderAtlas, type Models, type Packing } from '../design/render'
import { applyFinish, pngTexture, type MatLike } from '../design/theme'
import { isGlassy, type DiceDesign, type DieKind } from '../design/types'
import { LIGHTS, type Stage } from './stage'
import { addLamps, dieMaterial, dieMeshOf, dieScene, setLamps, type Lamps } from './scene3d'
import { loopWhileVisible } from './visibleLoop'
import { canvasUrl } from '../../lib/canvas'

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
  /** свет и фон; по умолчанию — студия */
  stage?: Stage
}

/** Откуда смотрит камера по умолчанию: спереди и чуть сверху */
const VIEW_ALPHA = -Math.PI / 2
const VIEW_BETA = 1.32

export default function Preview3D({ models, design, die, face, autoRotate, onPickFace, showcase, spinRef, stage = 'studio' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<{
    scene: Scene
    camera: ArcRotateCamera
    mat: StandardMaterial
    mesh: Mesh | null
    tex: Texture
    bump: Texture | null
    lamps: Lamps
  } | null>(null)
  const pickRef = useRef(onPickFace)
  pickRef.current = onPickFace
  const rangesRef = useRef<number[]>([])
  // сколько треугольников перед гранями (пластинка внутри хрусталя)
  const offsetRef = useRef(0)
  // клетки кубика плотно на маленьком холсте: атлас целиком рисовать незачем
  const packRef = useRef<Packing | null>(null)
  const shape = design.dice[die].shape
  // форма модели зависит и от скругления рёбер, и от пластинки внутри хрусталя
  const coreKey = `${isGlassy(design.finish) && design.core ? `core${design.core.size}${design.core.facing ?? ''}` : ''}|bevel${design.bevel ?? 1}`

  // сцена — один раз
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { engine, scene, camera } = dieScene(canvas, {
      engine: { preserveDrawingBuffer: false, stencil: false, alpha: true },
      adaptToDeviceRatio: true,
      alpha: VIEW_ALPHA,
      beta: VIEW_BETA,
      radius: 0.55,
      fov: 0.6,
    })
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
    // свет в системе камеры (x — вправо, y — вверх, z — от зрителя): поворачивается вместе со взглядом,
    // поэтому кубик освещён слева сверху с любой стороны, а не тёмен наполовину; свеча — справа снизу
    const lamps = addLamps(scene, LIGHTS[stage])
    const { hemi, sun, candle } = lamps
    scene.onBeforeRenderObservable.add(() => {
      hemi.direction = camera.getDirection(new Vector3(-0.35, 1, -0.45))
      sun.direction = camera.getDirection(new Vector3(0.55, -0.7, 0.55))
      candle.direction = camera.getDirection(new Vector3(-0.9, 0.25, 0.5))
    })
    const mat = dieMaterial(scene)
    const tex = new Texture('/assets/themes/blank.png', scene, false, true)
    mat.diffuseTexture = tex
    sceneRef.current = { scene, camera, mat, mesh: null, tex, bump: null, lamps }
    scene.onPointerObservable.add((info) => {
      // 2 = POINTERTAP: щелчок без перетаскивания
      if (info.type !== 2 || !info.pickInfo?.hit) return
      const tri = info.pickInfo.faceId
      const ranges = rangesRef.current
      let start = offsetRef.current
      if (tri < start) return
      for (let i = 0; i < ranges.length; i++) {
        if (tri < start + ranges[i]) return pickRef.current(i)
        start += ranges[i]
      }
    })
    if (spinRef)
      scene.onBeforeRenderObservable.add(() => {
        if (camera.autoRotationBehavior) camera.autoRotationBehavior.idleRotationSpeed = spinRef.current
      })
    const loop = loopWhileVisible(engine, canvas, () => scene.render())
    const resize = new ResizeObserver(() => engine.resize())
    resize.observe(canvas)
    return () => {
      loop.stop()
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
    const pack = packDie(models, design, die)
    const built = dieMeshOf(s.scene, models, design, die, pack)
    if (!built) return
    s.mesh?.dispose()
    const { mesh, coreTris } = built
    offsetRef.current = coreTris
    packRef.current = pack
    mesh.material = s.mat
    s.mesh = mesh
    // в генераторе грани идут первыми: у обычной грани столько треугольников, сколько у неё вершин,
    // у полой — сколько записано в раскладке (треугольники медальона)
    rangesRef.current = layoutOf(models, die, shape).faces.map((f) => f.tris ?? f.poly.length)
    s.camera.radius = shape === 'crystal' ? 0.62 : die === 'd20' || die === 'd12' ? 0.5 : 0.45
    // eslint-disable-next-line react-hooks/exhaustive-deps -- от дизайна модели нужны только скругление и пластинка (coreKey), слои меняют лишь текстуру
  }, [models, die, shape, coreKey])

  // текстура: только кубик на экране, с задержкой при правках
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    let cancelled = false
    const t = setTimeout(async () => {
      const atlas = await renderAtlas(design, models, [die], 1, packRef.current ?? undefined)
      if (cancelled) return
      const url = await canvasUrl(atlas.color)
      s.tex.updateURL(url, null, () => setTimeout(() => URL.revokeObjectURL(url), 1000), '.png')
      if (atlas.normal) {
        const nUrl = await canvasUrl(atlas.normal)
        if (s.bump) s.bump.updateURL(nUrl, null, undefined, '.png')
        else {
          s.bump = pngTexture(Texture, nUrl, s.scene)
          s.mat.bumpTexture = s.bump
        }
      } else if (s.bump) {
        s.mat.bumpTexture = null
        s.bump.dispose()
        s.bump = null
      }
      const metalUrl = atlas.metal ? await canvasUrl(atlas.metal) : null
      const glowUrl = atlas.glow ? await canvasUrl(atlas.glow) : null
      if (cancelled) return
      applyFinish(s.mat as unknown as MatLike, design.finish, s.scene, { metal: metalUrl, glow: glowUrl, tint: design.tint })
      for (const u of [metalUrl, glowUrl]) if (u) setTimeout(() => URL.revokeObjectURL(u), 2000)
    }, 140)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [design, models, die])

  // свет сцены
  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    setLamps(s.lamps, LIGHTS[stage])
  }, [stage])

  useEffect(() => {
    const s = sceneRef.current
    if (!s?.camera.autoRotationBehavior) return
    s.camera.autoRotationBehavior.idleRotationSpeed = autoRotate ? 0.35 : 0
  }, [autoRotate])

  // выбранная грань — к зрителю, ровно: число стоит вертикально (кубик поворачиваем, камеру возвращаем)
  useEffect(() => {
    const s = sceneRef.current
    if (!s?.mesh) return
    const basis = faceBasis(s.mesh, layoutOf(models, die, shape).faces, rangesRef.current, face, offsetRef.current)
    if (!basis) return
    const [n, up] = basis
    s.mesh.rotationQuaternion = faceToView(n, up, viewDir(VIEW_ALPHA, VIEW_BETA))
    s.camera.alpha = VIEW_ALPHA
    s.camera.beta = VIEW_BETA
  }, [models, face, die, shape, coreKey])

  return <canvas ref={canvasRef} className={`dw-preview-canvas is-${stage}`} aria-label="Кубик в 3D: потяните, чтобы повернуть" />
}
