/**
 * Картинки нужного размера. У каждой картинки нашего хранилища (`/media/…`) есть
 * три копии: исходник, `.medium.webp` (600 px) и `.low.webp` (200 px). `<Img>`
 * меряет, сколько места картинка реально занимает на экране (с учётом плотности
 * пикселей), и до первой отрисовки ставит самую лёгкую подходящую копию: иконка
 * в 30 px не тянет исходник 1000×1000.
 *
 * Выросла картинка (окно растянули, карточку раскрыли) — подменяется копией
 * побольше; уменьшилась — остаётся прежняя, второй раз качать незачем. Не
 * загрузилась уменьшенная копия — берётся исходник. Чужие ссылки, data:/blob: и
 * файлы из бандла не трогаются.
 *
 * Внутри `<ProgressiveImages>` (длинные списки каталога) картинка сперва
 * показывается копией 200 px, а нужная копия качается потом, в общей очереди
 * по несколько штук, и подменяет её, когда уже готова: весь лист сразу
 * заполняется превью, а не ждёт сотни крупных файлов.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ImgHTMLAttributes, type ReactNode, type Ref } from 'react'
import { splitFrame } from './api/media'

export type Quality = 'low' | 'medium' | 'high'

const RANK: Record<Quality, number> = { low: 0, medium: 1, high: 2 }
/** Ширина копий в пикселях; запас 10 %, чтобы не брать соседнюю копию из-за пары пикселей */
const LOW_PX = 220
const MEDIUM_PX = 660

const OWN = /\/media\/[^?#]+\.(png|jpe?g|gif|webp)$/i
const VARIANT = /\.(medium|low)\.webp$/i

/** Есть ли у ссылки уменьшенные копии */
export const hasVariants = (url: string | null | undefined): url is string => !!url && OWN.test(noHash(url)) && !VARIANT.test(noHash(url))

/** Часть после «#» (кадр картинки) скачиванию не нужна */
const noHash = (url: string) => {
  const at = url.indexOf('#')
  return at < 0 ? url : url.slice(0, at)
}

/** Ссылка на копию нужного качества; без копий — ссылка как есть */
export function mediaUrl(url: string, quality: Quality): string {
  return quality === 'high' || !hasVariants(url) ? url : `${noHash(url)}.${quality}.webp`
}

/** Какая копия нужна под столько CSS-пикселей */
export function qualityFor(cssPx: number): Quality {
  const px = cssPx * (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1)
  return px <= LOW_PX ? 'low' : px <= MEDIUM_PX ? 'medium' : 'high'
}

/**
 * Для фоновых картинок (`background-image`), где измерить нечего: примерная
 * ширина в CSS-пикселях. По умолчанию — во всю ширину окна.
 */
export function bgUrl(url: string | null | undefined, cssPx?: number): string | null {
  if (!url) return null
  const width = cssPx ?? (typeof window === 'undefined' ? 1200 : window.innerWidth)
  return mediaUrl(url, qualityFor(width))
}

/* ---------- Прогрессивная загрузка ---------- */

const Progressive = createContext(false)

/** Картинки внутри сначала грузятся копией 200 px, потом по очереди подменяются нужной */
export function ProgressiveImages({ enabled = true, children }: { enabled?: boolean; children: ReactNode }) {
  return <Progressive.Provider value={enabled}>{children}</Progressive.Provider>
}

/** Сколько крупных копий качается одновременно: остальные ждут, не отнимая канал у превью */
const UPGRADE_CONCURRENCY = 3

type UpgradeJob = { url: string; done: (ok: boolean) => void; cancelled: boolean }
const upgradeQueue: UpgradeJob[] = []
let upgradesActive = 0

function pumpUpgrades() {
  while (upgradesActive < UPGRADE_CONCURRENCY && upgradeQueue.length) {
    const job = upgradeQueue.shift()!
    if (job.cancelled) continue
    upgradesActive++
    const img = new Image()
    const finish = (ok: boolean) => {
      upgradesActive--
      if (!job.cancelled) job.done(ok)
      pumpUpgrades()
    }
    // decode — подмена не мигнёт: картинка уже разобрана, когда её поставят в src
    img.onload = () => void (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => finish(true))
    img.onerror = () => finish(false)
    img.src = job.url
  }
}

/** Скачать картинку в общей очереди; возвращает отмену (картинку убрали с экрана) */
export function queueUpgrade(url: string, done: (ok: boolean) => void): () => void {
  const job: UpgradeJob = { url, done, cancelled: false }
  upgradeQueue.push(job)
  pumpUpgrades()
  return () => {
    job.cancelled = true
  }
}

type ImgProps = ImgHTMLAttributes<HTMLImageElement> & {
  ref?: Ref<HTMLImageElement>
  /** если размер заранее известен (CSS-пиксели по большей стороне), измерять не нужно */
  sizeHint?: number
  /**
   * Всегда исходник, без уменьшенных копий: главная картинка страницы подробного
   * обзора (обложка книги, арт черты), где важна чёткость, а не вес.
   */
  full?: boolean
}

/**
 * Замена `<img>`: сама выбирает копию по размеру на экране. Кадр из ссылки
 * (`#x=…&y=…`, `#fit=whole`, см. `splitFrame`) становится `object-position` /
 * `object-fit: contain` и атрибутом `data-whole`. Пропорции загруженной картинки
 * кладёт в `--ar`: по ним CSS подгоняет рамку под картинку, а не наоборот.
 */
export function Img({ src: raw, sizeHint, full = false, onError, onLoad, ref, style, alt, ...rest }: ImgProps) {
  const { src, frame } = splitFrame(raw)
  const framed: CSSProperties | undefined = frame
    ? { ...style, objectPosition: `${frame.x}% ${frame.y}%`, ...(frame.whole ? { objectFit: 'contain' } : null) }
    : style
  // full: копии не нужны — ставим исходник сразу, как чужую ссылку
  const own = !full && typeof src === 'string' && hasVariants(src)
  const progressive = useContext(Progressive)
  const el = useRef<HTMLImageElement | null>(null)
  // нужная копия по размеру на экране
  const [quality, setQuality] = useState<Quality | null>(() => (own && sizeHint ? qualityFor(sizeHint) : null))
  const [failed, setFailed] = useState(false)
  // прогрессивно: какая копия уже скачана и показана поверх превью (null — пока превью)
  const [upgraded, setUpgraded] = useState<Quality | null>(null)
  const [previewLoaded, setPreviewLoaded] = useState(false)

  useLayoutEffect(() => {
    const node = el.current
    if (!own || !node || failed) return
    const pick = () => {
      // размер по раскладке, без трансформаций: карточка, вылетающая с масштаба 0.3,
      // иначе получила бы крошечную копию и так с ней и осталась
      const side = Math.max(node.offsetWidth, node.offsetHeight)
      // размер задаёт сама картинка (нет CSS-размеров) — средняя копия как разумная середина
      const next = side > 2 ? qualityFor(side) : 'medium'
      setQuality((cur) => (cur && RANK[cur] >= RANK[next] ? cur : next))
    }
    pick()
    const ro = new ResizeObserver(pick)
    ro.observe(node)
    return () => ro.disconnect()
  }, [own, src, failed])

  // новая картинка — заново решаем, какую копию брать
  const [seen, setSeen] = useState(src)
  if (seen !== src) {
    setSeen(src)
    setFailed(false)
    setQuality(own && sizeHint ? qualityFor(sizeHint) : null)
    setUpgraded(null)
    setPreviewLoaded(false)
  }

  // какая копия стоит в src: без прогрессивной загрузки — сразу нужная
  const displayed: Quality | null = quality && progressive ? (upgraded ?? 'low') : quality

  // превью на экране — встаём в очередь за нужной копией
  const want = progressive && own && !failed && previewLoaded && quality && displayed && RANK[displayed] < RANK[quality]
    ? mediaUrl(src as string, quality)
    : null
  useEffect(() => {
    if (!want || !quality) return
    const target = quality
    // не скачалась — остаёмся на превью: лучше мелкая картинка, чем пустое место
    return queueUpgrade(want, (ok) => ok && setUpgraded(target))
  }, [want, quality])

  const setRef = (node: HTMLImageElement | null) => {
    el.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) (ref as { current: HTMLImageElement | null }).current = node
  }

  // пока не измерили, src не ставим: иначе браузер успеет начать качать исходник
  const shown = !own || failed ? src : displayed ? mediaUrl(src as string, displayed) : undefined

  return (
    <img
      {...rest}
      // Пока копия не выбрана (src нет), alt не ставим: картинка без CSS-размеров (портрет карточки
      // каталога) иначе рисуется рамкой alt-текста, её 100 px выбирали превью, превью в свои 200 px
      // снова выбирало себя — и портрет навсегда оставался маленьким (быстрый вход в запись и назад).
      // Без alt такая картинка нулевая, и pick берёт среднюю копию.
      alt={shown === undefined ? '' : alt}
      ref={setRef}
      src={shown}
      style={framed}
      data-whole={frame?.whole ? '' : undefined}
      onLoad={(e) => {
        const img = e.currentTarget
        if (img.naturalWidth && img.naturalHeight) img.style.setProperty('--ar', String(+(img.naturalWidth / img.naturalHeight).toFixed(4)))
        if (progressive && own && !failed) setPreviewLoaded(true)
        onLoad?.(e)
      }}
      onError={(e) => {
        if (own && !failed && displayed !== 'high') {
          setFailed(true)
          return
        }
        onError?.(e)
      }}
    />
  )
}
