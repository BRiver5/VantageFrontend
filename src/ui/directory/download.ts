/** «Экспорт JSON»: скачать данные записи файлом */
import { downloadBlob } from '../../lib/download'
export function downloadJson(name: string, data: unknown): void {
  const safe = name.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'export'
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${safe}.json`)
}
