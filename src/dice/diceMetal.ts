/**
 * Серебряные полые кубики (тема `silver`, модель из scripts/dice/build-hollow-dice.mjs).
 *
 * Цифр в файлах темы нет: в модели лежит раскладка атласа (`vantageAtlas`), а
 * текстуру по ней рисует canvas. Так шрифт меняется без пересборки модели.
 *
 * «Металл» — это настройки того же материала библиотеки: сильный узкий блик и
 * отражение окружения. Окружение — нарисованная «студия» (тёмный зал со
 * светлыми софтбоксами) в развёртке equirectangular: металл выглядит металлом,
 * только когда в нём что-то отражается.
 */

export const METAL_THEME = 'silver'
const MESH_URL = `/assets/themes/${METAL_THEME}/hollow.json`
/**
 * Цифры: жирная антиква с цифрами одной высоты. У Cormorant они «старостильные»
 * и тонкие, у Cinzel единица неотличима от «I».
 */
const FONT_FAMILY = '"Merriweather", Georgia, serif'
const FONT_WEIGHT = 900
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Merriweather:wght@900&display=swap'
const NUMBER_COLOR = '#1d1e22'
/** EQUIRECTANGULAR_MODE у Babylon Texture */
const EQUIRECTANGULAR = 7

interface Medallion {
  die: string
  cell: number
  x: number
  y: number
  r: number
  label: string
}
interface D4Face {
  die: 'd4'
  cell: number
  corners: { x: number; y: number; angle: number; size: number; label: string }[]
}
interface AtlasData {
  size: number
  faces: (Medallion | D4Face)[]
}

interface Color3 {
  copyFromFloats(r: number, g: number, b: number): unknown
}
interface Tex {
  url?: string | null
  level: number
  coordinatesMode: number
  updateURL(url: string): void
}
type TexCtor = new (url: string, scene: unknown, noMipmap?: boolean, invertY?: boolean) => Tex
interface Mat {
  diffuseTexture?: Tex | null
  reflectionTexture?: Tex | null
  diffuseColor: Color3
  specularColor: Color3
  specularPower: number
  /** есть у CustomMaterial, которым библиотека делает материалы с перекраской корпуса */
  Fragment_Before_FragColor?: (code: string) => unknown
}
interface Scene {
  getMaterialByName(name: string): Mat | null
}

let atlasJob: Promise<string> | null = null
let envUrl: string | null = null
const patched = new WeakSet<Mat>()

async function loadAtlas(): Promise<AtlasData> {
  const res = await fetch(MESH_URL)
  const json = (await res.json()) as { vantageAtlas?: AtlasData }
  if (!json.vantageAtlas) throw new Error('в модели нет раскладки атласа')
  return json.vantageAtlas
}

/** Подогнать размер шрифта, чтобы надпись влезла в ширину */
function fit(g: CanvasRenderingContext2D, text: string, size: number, maxWidth: number): number {
  g.font = `${FONT_WEIGHT} ${size}px ${FONT_FAMILY}`
  const w = g.measureText(text).width
  return w > maxWidth ? (size * maxWidth) / w : size
}

/** 6 и 9 подчёркиваются, иначе их не различить */
const needsMark = (label: string) => label === '6' || label === '9'

function drawLabel(g: CanvasRenderingContext2D, label: string, size: number) {
  g.font = `${FONT_WEIGHT} ${size}px ${FONT_FAMILY}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = NUMBER_COLOR
  g.fillText(label, 0, 0)
  if (needsMark(label)) {
    const w = g.measureText(label).width
    g.fillRect(-w * 0.42, size * 0.44, w * 0.84, Math.max(2, size * 0.07))
  }
}

/** Шрифт цифр: подключить стиль Google Fonts и дождаться самого шрифта */
async function loadFont(): Promise<void> {
  try {
    if (!document.querySelector(`link[href="${FONT_CSS}"]`)) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = FONT_CSS
      await new Promise<void>((resolve) => {
        link.onload = link.onerror = () => resolve()
        document.head.append(link)
      })
    }
    await document.fonts.load(`${FONT_WEIGHT} 64px ${FONT_FAMILY}`, '0123456789')
  } catch {
    /* без сети нарисуется запасным шрифтом */
  }
}

async function renderAtlas(): Promise<string> {
  const data = await loadAtlas()
  await loadFont()
  const c = document.createElement('canvas')
  c.width = data.size
  c.height = data.size
  const g = c.getContext('2d')
  if (!g) throw new Error('canvas')
  for (const f of data.faces) {
    if ('corners' in f) {
      for (const k of f.corners) {
        g.save()
        g.translate(k.x, k.y)
        g.rotate(k.angle)
        drawLabel(g, k.label, k.size)
        g.restore()
      }
      continue
    }
    const size = fit(g, f.label, f.label.length > 1 ? f.r * 1.02 : f.r * 1.3, f.r * 1.5)
    g.save()
    g.translate(f.x, f.y)
    drawLabel(g, f.label, size)
    g.restore()
  }
  return c.toDataURL('image/png')
}

/** Студия в развёртке 2:1: сверху светлее, внизу тёмный пол, по кругу софтбоксы */
export function studio(): string {
  if (envUrl) return envUrl
  const W = 1024
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return ''
  // контраст светлого и тёмного — то, по чему глаз узнаёт полированный металл
  const sky = g.createLinearGradient(0, 0, 0, H)
  // камера dice-box смотрит сверху: верхние грани отражают зенит, он светлый
  sky.addColorStop(0, '#d4d7dc')
  sky.addColorStop(0.28, '#8e929a')
  sky.addColorStop(0.47, '#45484e')
  sky.addColorStop(0.5, '#26282c')
  sky.addColorStop(1, '#111214')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  g.filter = 'blur(6px)'
  const box = (x: number, y: number, w: number, h: number, a: number) => {
    g.fillStyle = `rgba(255,255,255,${a})`
    g.fillRect(x * W, y * H, w * W, h * H)
  }
  // софтбоксы по кругу, чтобы блик был на любой грани
  box(0.04, 0.08, 0.14, 0.2, 1)
  box(0.3, 0.12, 0.04, 0.3, 0.95)
  box(0.47, 0.04, 0.12, 0.14, 1)
  box(0.7, 0.14, 0.05, 0.28, 0.9)
  box(0.86, 0.1, 0.1, 0.16, 1)
  box(0, 0.46, 1, 0.02, 0.5) // полоса горизонта
  g.filter = 'none'
  envUrl = c.toDataURL('image/jpeg', 0.9)
  return envUrl
}

let chromeUrl: string | null = null
/**
 * Окружение для хрома: резкий горизонт (светлое небо над чёрным полом), длинные
 * софтбоксы и тёмные «флаги» между ними. Жидкий хром узнают по таким резким
 * переходам белого в чёрное, которые текут по изгибам формы.
 */
export function chromeStudio(): string {
  if (chromeUrl) return chromeUrl
  const W = 1024
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return ''
  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#f4f6fa')
  sky.addColorStop(0.2, '#c9ced8')
  sky.addColorStop(0.4, '#7d8492')
  // светлая кромка горизонта и сразу тёмный пол; полоса не тоньше нескольких процентов высоты,
  // иначе на изгибах трубок она рвётся в пунктир
  sky.addColorStop(0.45, '#dfe3ea')
  sky.addColorStop(0.49, '#e9ecf1')
  sky.addColorStop(0.53, '#101115')
  sky.addColorStop(0.7, '#17191e')
  sky.addColorStop(1, '#050506')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  g.filter = 'blur(4px)'
  // тёмные флаги по кругу — без них зеркало выглядит просто серым
  g.fillStyle = 'rgba(8,9,12,0.92)'
  for (const [x, w] of [
    [0.12, 0.05],
    [0.36, 0.08],
    [0.62, 0.04],
    [0.8, 0.07],
  ])
    g.fillRect(x * W, 0.06 * H, w * W, 0.4 * H)
  // софтбоксы: длинные белые полосы
  g.fillStyle = '#ffffff'
  for (const [x, y, w, h] of [
    [0.02, 0.1, 0.08, 0.3],
    [0.22, 0.04, 0.1, 0.12],
    [0.47, 0.12, 0.03, 0.32],
    [0.68, 0.08, 0.09, 0.1],
    [0.9, 0.14, 0.05, 0.28],
  ])
    g.fillRect(x * W, y * H, w * W, h * H)
  // холодный и тёплый отсвет на полу — «жидкость» переливается
  g.filter = 'blur(18px)'
  g.fillStyle = 'rgba(120,150,200,0.35)'
  g.fillRect(0.05 * W, 0.56 * H, 0.3 * W, 0.08 * H)
  g.fillStyle = 'rgba(210,170,120,0.25)'
  g.fillRect(0.55 * W, 0.58 * H, 0.3 * W, 0.07 * H)
  g.filter = 'none'
  chromeUrl = c.toDataURL('image/jpeg', 0.92)
  return chromeUrl
}

let pearlUrl: string | null = null
/**
 * Окружение для перламутра: светлая студия, по кругу переливается пастельная радуга
 * (розовый → персик → мята → голубой → сирень). Отражается оно по Френелю — к краям граней,
 * поэтому в лоб кубик своего цвета, а по краям переливается, как раковина.
 */
export function pearlStudio(): string {
  if (pearlUrl) return pearlUrl
  const W = 1024
  const H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return ''
  const hue = g.createLinearGradient(0, 0, W, 0)
  const stops = ['#ffc9de', '#ffe0c2', '#d9ffe4', '#c7ecff', '#e2d1ff', '#ffd1ef', '#fff0c9', '#c9fff1', '#d0d9ff', '#ffc9de']
  stops.forEach((col, i) => hue.addColorStop(i / (stops.length - 1), col))
  g.fillStyle = hue
  g.fillRect(0, 0, W, H)
  // к низу темнее: блик сверху, а не со всех сторон
  const shade = g.createLinearGradient(0, 0, 0, H)
  shade.addColorStop(0, 'rgba(255,255,255,0.35)')
  shade.addColorStop(0.45, 'rgba(255,255,255,0)')
  shade.addColorStop(0.55, 'rgba(40,36,48,0.25)')
  shade.addColorStop(1, 'rgba(20,18,26,0.7)')
  g.fillStyle = shade
  g.fillRect(0, 0, W, H)
  // мягкие софтбоксы: на перламутре блики размытые
  g.filter = 'blur(14px)'
  g.fillStyle = 'rgba(255,255,255,0.85)'
  for (const [x, y, w, h] of [
    [0.06, 0.1, 0.1, 0.18],
    [0.42, 0.06, 0.12, 0.14],
    [0.78, 0.12, 0.08, 0.2],
  ])
    g.fillRect(x * W, y * H, w * W, h * H)
  g.filter = 'none'
  pearlUrl = c.toDataURL('image/jpeg', 0.9)
  return pearlUrl
}

/** Превратить материалы темы в полированное серебро; повторный вызов ничего не делает */
export function applyMetal(scene: Scene): void {
  for (const variant of ['light', 'dark'] as const) {
    const mat = scene.getMaterialByName(`${METAL_THEME}_${variant}`)
    if (!mat || patched.has(mat) || !mat.diffuseTexture) continue
    patched.add(mat)
    const Texture = mat.diffuseTexture.constructor as TexCtor
    // без мипмапов: на шве развёртки (±π) иначе бежит пунктир
    const env = new Texture(studio(), scene, true, false)
    env.coordinatesMode = EQUIRECTANGULAR
    env.level = 1
    mat.reflectionTexture = env
    // корпус почти не рассеивает свет: цвет металла дают отражение и блик
    mat.diffuseColor.copyFromFloats(0.3, 0.3, 0.31)
    mat.specularColor.copyFromFloats(1, 1, 1)
    mat.specularPower = 220
    // цифры — чёрная эмаль: отражение и блик их почти не осветляют, иначе на светлой грани их не видно
    mat.Fragment_Before_FragColor?.('color.rgb = mix(color.rgb, vec3(0.045, 0.047, 0.055) + color.rgb * 0.08, baseColor.a);')
    const diffuse = mat.diffuseTexture
    atlasJob ??= renderAtlas()
    void atlasJob.then((url) => diffuse.updateURL(url)).catch(() => undefined)
  }
}
