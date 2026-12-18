/** Воркер высот: считает высоты вне главного потока, чтобы кисть не замирала после мазка. Держит основу рельефа. */
import { HeightModel, type HeightInput } from './height'

export type HeightMsg = { t: 'base'; base: Float32Array | null; dbase: Float32Array | null } | ({ t: 'job'; id: number; seed: number } & HeightInput)

const model = new HeightModel()

self.onmessage = (e: MessageEvent<HeightMsg>) => {
  const m = e.data
  if (m.t === 'base') {
    model.setBase(m.base, m.dbase)
    return
  }
  const { z, dbase } = model.compute(m, m.seed)
  const transfer: Transferable[] = [z.buffer]
  if (dbase) transfer.push(dbase.buffer)
  ;(self as unknown as Worker).postMessage({ id: m.id, z, dbase }, transfer)
}
