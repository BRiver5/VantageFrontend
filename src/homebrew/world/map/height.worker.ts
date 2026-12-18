/** Воркер высот: считает deriveHeights вне главного потока, чтобы кисть не замирала после мазка */
import { deriveHeights, type HeightInput } from './height'

export interface HeightJob extends HeightInput {
  id: number
  seed: number
}

self.onmessage = (e: MessageEvent<HeightJob>) => {
  const { id, seed, ...inp } = e.data
  const z = deriveHeights(inp, seed)
  ;(self as unknown as Worker).postMessage({ id, z }, [z.buffer])
}
