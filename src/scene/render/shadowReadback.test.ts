import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Renderer, RenderTexture } from 'pixi.js'
import { ShadowReadback } from './shadowReadback'

describe('ShadowReadback', () => {
  let frames: (() => void)[] = []
  const signaled = new Set<object>()
  const fences: object[] = []
  const deleted = { buffers: 0, syncs: 0 }
  const gl = {
    SYNC_STATUS: 1,
    SIGNALED: 2,
    isContextLost: () => false,
    createBuffer: () => ({}),
    bindBuffer: () => {},
    bufferData: () => {},
    readPixels: () => {},
    flush: () => {},
    getBufferSubData: () => {},
    fenceSync: () => {
      const f = {}
      fences.push(f)
      return f
    },
    getSyncParameter: (f: object) => (signaled.has(f) ? 2 : 0),
    deleteBuffer: () => deleted.buffers++,
    deleteSync: () => deleted.syncs++,
  }
  const renderer = {
    context: { webGLVersion: 2 },
    gl,
    renderTarget: { getRenderTarget: () => ({}), getGpuRenderTarget: () => ({}), adaptor: { bindFramebuffer: () => {} } },
    extract: { canvas: () => 'сразу' },
  } as unknown as Renderer
  const texture = { width: 4, height: 2, source: { resolution: 1 } } as unknown as RenderTexture
  const tick = () => frames.splice(0).forEach((f) => f())

  beforeEach(() => {
    frames = []
    fences.length = 0
    signaled.clear()
    deleted.buffers = deleted.syncs = 0
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f))
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
    vi.stubGlobal(
      'ImageData',
      class {
        data = new Uint8ClampedArray(32)
      },
    )
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ putImageData: () => {} }) }) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('отдаёт холст, когда видеокарта закончила, и освобождает буфер', () => {
    const rb = new ShadowReadback()
    const done = vi.fn(() => expect(rb.busy).toBe(false))
    expect(rb.readLater(renderer, texture, done)).toBe(true)
    tick()
    expect(done).not.toHaveBeenCalled()
    expect(rb.busy).toBe(true)
    signaled.add(fences[0])
    tick()
    expect(done).toHaveBeenCalledTimes(1)
    expect(frames).toHaveLength(0)
    expect(deleted).toEqual({ buffers: 1, syncs: 1 })
  })

  it('из done можно начать следующее чтение', () => {
    const rb = new ShadowReadback()
    const second = vi.fn()
    rb.readLater(renderer, texture, () => rb.readLater(renderer, texture, second))
    signaled.add(fences[0])
    tick()
    expect(rb.busy).toBe(true)
    signaled.add(fences[1])
    tick()
    expect(second).toHaveBeenCalledTimes(1)
    expect(rb.busy).toBe(false)
  })

  it('чтение сразу отменяет начатое', () => {
    const rb = new ShadowReadback()
    const done = vi.fn()
    rb.readLater(renderer, texture, done)
    expect(rb.readNow(renderer, texture)).toBe('сразу')
    signaled.add(fences[0])
    tick()
    expect(done).not.toHaveBeenCalled()
    expect(deleted).toEqual({ buffers: 1, syncs: 1 })
  })

  it('без WebGL2 отказывается', () => {
    const old = { ...renderer, context: { webGLVersion: 1 } } as unknown as Renderer
    expect(new ShadowReadback().readLater(old, texture, () => {})).toBe(false)
  })
})
