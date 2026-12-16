/** Скачивание файлов из браузера через временную ссылку <a download>. */

/** Скачать по адресу (файл на сервере или blob:). */
export function downloadUrl(href: string, name: string): void {
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** Скачать blob файлом. Адрес освобождаем не сразу: браузеру нужно время начать загрузку. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  downloadUrl(url, name)
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
