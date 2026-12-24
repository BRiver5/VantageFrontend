/** Портреты в отдельном потоке: лепка головы занимает доли секунды, страница в это время не замирает.
 *  Сюда: {id, look, seed, theme} — новый портрет, {id, turn} — повернуть. Отсюда: {id, image} | {id, none} | {id, error} | {lost} */
import { drawable, fromTags, sceneOf } from './people.mjs'
import { Studio } from './portrait.mjs'

const SIZE = 640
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

const make = async ({ id, look, seed, theme }) => {
  if (!drawable(look)) return postMessage({ id, none: true })
  await (studio ||= open()).then?.((s) => (studio = s))
  if (id !== want) return
  const d = fromTags(look, seed)
  const parts = await studio.build(d)
  if (id !== want) return studio.gl.free(parts)
  if (shown) studio.gl.free(shown.parts)
  shown = { id, parts, d, seed, scene: sceneOf(theme, seed) }
  draw(shown)
}

onmessage = ({ data }) => {
  if (data.look) {
    want = data.id
    make(data).catch((e) => {
      if (typeof studio?.then === 'function') studio = null // не загрузилось — в следующий раз заново
      postMessage({ id: data.id, error: String(e) })
    })
  } else if (shown?.id === data.id) draw(shown, data.turn)
}
