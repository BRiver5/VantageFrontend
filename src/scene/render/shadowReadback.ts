/**
 * Чтение запечённых теней с видеокарты в 2D-холст. Обычное чтение (`readNow`) останавливает страницу,
 * пока видеокарта не дорисует; отложенное (`readLater`) ставит копирование в очередь (WebGL2: буфер PBO
 * и fence) и отдаёт холст через кадр-другой — им пользуется перетаскивание объектов в редакторе сцены.
 * Пиксели у обоих одинаковые. Отложенное чтение всегда одно: очередь на слабой видеокарте копилась бы,
 * и тень отставала бы всё сильнее.
 */
import type { Renderer, RenderTexture, WebGLRenderer } from 'pixi.js'

type Job = {
  gl: WebGL2RenderingContext
  buffer: WebGLBuffer
  fence: WebGLSync
  w: number
  h: number
  done: (canvas: HTMLCanvasElement) => void
}

export class ShadowReadback {
  private job: Job | null = null
  private raf = 0

  /** отложенное чтение ещё идёт */
  get busy(): boolean {
    return this.job !== null
  }

  readNow(renderer: Renderer, texture: RenderTexture): HTMLCanvasElement {
    this.cancel()
    return renderer.extract.canvas({ target: texture }) as HTMLCanvasElement
  }

  /** Начать чтение; false — нельзя (не WebGL2, нет памяти), надо читать сразу. Текстуру потом можно удалять. */
  readLater(renderer: Renderer, texture: RenderTexture, done: Job['done']): boolean {
    this.cancel()
    const r = renderer as WebGLRenderer
    if (r.context?.webGLVersion !== 2 || r.gl.isContextLost()) return false
    const gl = r.gl as WebGL2RenderingContext
    const buffer = gl.createBuffer()
    if (!buffer) return false
    const w = Math.max(1, Math.round(texture.width * texture.source.resolution))
    const h = Math.max(1, Math.round(texture.height * texture.source.resolution))
    const target = r.renderTarget.getGpuRenderTarget(r.renderTarget.getRenderTarget(texture))
    r.renderTarget.adaptor.bindFramebuffer(target.resolveTargetFramebuffer)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
    gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ)
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) {
      gl.deleteBuffer(buffer)
      return false
    }
    gl.flush()
    this.job = { gl, buffer, fence, w, h, done }
    this.raf = requestAnimationFrame(this.poll)
    return true
  }

  /** Бросить начатое чтение: тени посчитаны заново или больше не нужны. */
  cancel() {
    cancelAnimationFrame(this.raf)
    if (!this.job) return
    const { gl, buffer, fence } = this.job
    gl.deleteBuffer(buffer)
    gl.deleteSync(fence)
    this.job = null
  }

  private poll = () => {
    const job = this.job
    if (!job) return
    if (job.gl.isContextLost()) return this.cancel()
    if (job.gl.getSyncParameter(job.fence, job.gl.SYNC_STATUS) !== job.gl.SIGNALED) {
      this.raf = requestAnimationFrame(this.poll)
      return
    }
    const canvas = collect(job)
    this.cancel()
    job.done(canvas)
  }
}

function collect({ gl, buffer, w, h }: Job): HTMLCanvasElement {
  const image = new ImageData(w, h)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, image.data)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')?.putImageData(image, 0, 0)
  return canvas
}
