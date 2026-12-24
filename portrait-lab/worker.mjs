/** Поток рендера: собирает голову один раз, дальше только поворачивает */
import { bust } from './bust.mjs'
import { render } from './gfx.mjs'
const heads = new Map()
onmessage = ({ data: { id, desc, yaw, size, q, job, drop } }) => {
  if (drop) return void heads.clear()
  if (desc) heads.set(id, bust(desc))
  const head = heads.get(id)
  if (!head) return
  const px = render(head, { size, q, yaw })
  postMessage({ id, job, size, px }, [px.buffer])
}
