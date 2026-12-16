/** Картинки: загрузить по адресу, узнать размер файла */

interface LoadOptions {
  /** 'anonymous' — чтобы потом читать пиксели с холста (картинка с другого адреса) */
  crossOrigin?: 'anonymous'
  /** текст ошибки, если картинка не загрузилась */
  error?: string
}

/** Загрузить картинку; промис — когда она готова к отрисовке */
export function loadImage(url: string, { crossOrigin, error = 'Картинка не читается' }: LoadOptions = {}): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image()
    if (crossOrigin) img.crossOrigin = crossOrigin
    img.onload = () => ok(img)
    img.onerror = () => fail(new Error(error))
    img.src = url
  })
}

/** Размер картинки из файла (до загрузки на сервер) */
export async function imageFileSize(file: File): Promise<{ w: number; h: number }> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    return { w: img.naturalWidth, h: img.naturalHeight }
  } finally {
    URL.revokeObjectURL(url)
  }
}
