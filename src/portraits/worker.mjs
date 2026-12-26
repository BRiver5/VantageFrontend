/** Портреты в отдельном потоке: лепка головы занимает доли секунды, страница в это время не замирает.
 *  Сюда: {id, look, seed, theme} — новый портрет, {id, turn} — повернуть, {…, shot: 'face' | 'full'} — книжная иллюстрация файлом: лицо или портрет целиком.
 *  Отсюда: {id, image} | {id, blob} | {id, none} | {id, error} | {lost} */
import { drawable, fromTags, sceneOf } from './people.mjs'
import { Plate } from './plate.mjs'
import { Studio } from './portrait.mjs'

const SIZE = 640
/** out — сторона картинки, size — в каком размере пишется, crop — доли кадра (маленькая — только голова), unit — толщина мазка и линий */
const SHOTS = {
  face: { out: 224, size: 640, crop: { x: 0.08, y: 0.04, size: 0.84 }, unit: 1.5 },
  full: { out: 640, size: 1024, crop: { x: 0, y: 0, size: 1 }, unit: 1.6 },
}
const plates = {}
let studio = null
let shown = null // {id, parts, d, seed, scene}
let want = 0

const draw = ({ id, parts, d, seed, scene }, turn = 0) => {
  studio.gl.draw(parts, { ...parts.frame, ...d.cam, yaw: d.cam.yaw + turn, bg: d.bg, scene, seed })
  const image = studio.gl.canvas.transferToImageBitmap()
  postMessage({ id, image }, [image])
}

const open = async () => {
  const s = await Studio.open(SIZE)
  s.gl.canvas.addEventListener('webglcontextlost', () => postMessage({ lost: true }))
  return s
}

const ready = async () => {
  await (studio ||= open()).then?.((s) => (studio = s))
  return studio
}

const make = async ({ id, look, seed, theme }) => {
  if (id !== want) return
  if (!drawable(look)) return postMessage({ id, none: true })
  await ready()
  if (id !== want) return
  const d = fromTags(look, seed)
  const parts = await studio.build(d)
  if (id !== want) return studio.gl.free(parts)
  if (shown) studio.gl.free(shown.parts)
  shown = { id, parts, d, seed, scene: sceneOf(theme, seed) }
  draw(shown)
}

/** Снимок рисуется между портретами и того, что на экране, не трогает */
const shoot = async ({ id, look, seed, theme, shot }) => {
  if (!drawable(look)) return postMessage({ id, none: true })
  await ready()
  const d = fromTags(look, seed)
  const parts = await studio.build(d)
  const { gl } = studio
  const scene = sceneOf(theme, seed)
  gl.draw(parts, { ...parts.frame, ...d.cam, bg: d.bg, scene, seed })
  const { out: side, size, crop, unit } = SHOTS[shot]
  if (plates[shot]?.gl !== gl) plates[shot] = new Plate(gl, size)
  plates[shot].paint(parts, { unit, scene, seed })
  const out = new OffscreenCanvas(side, side)
  const c = out.getContext('2d')
  c.imageSmoothingQuality = 'high'
  // иллюстрация лежит в нижнем левом углу холста
  c.drawImage(gl.raw, crop.x * size, gl.raw.height - size + crop.y * size, crop.size * size, crop.size * size, 0, 0, side, side)
  studio.gl.free(parts)
  postMessage({ id, blob: await out.convertToBlob({ type: 'image/webp', quality: 0.9 }) })
}

// головы лепятся по одной: у них общая видеокарта и общие заготовки
let line = Promise.resolve()

onmessage = ({ data }) => {
  if (data.look) {
    if (!data.shot) want = data.id
    line = line
      .then(() => (data.shot ? shoot : make)(data))
      .catch((e) => {
        if (typeof studio?.then === 'function') studio = null // не загрузилось — в следующий раз заново
        postMessage({ id: data.id, error: String(e) })
      })
  } else if (shown?.id === data.id) draw(shown, data.turn)
}
