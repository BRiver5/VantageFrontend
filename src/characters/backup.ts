import { characterPayload, type Character, type CharacterCopyInput } from '../types/character'

/**
 * Файл-резервная копия героя: выбор игрока и способности с ответами на выборы (abilities[].choices).
 * Остальное состояние движка сервер пересчитает сам. Старые файлы без способностей тоже читаются —
 * тогда выборы спросятся заново.
 */
const FORMAT = 'vantage-character'
const VERSION = 1

/** Поля сервера и привязки: в копию не идут, при восстановлении не нужны */
const DROP = ['id', 'player_id', 'campaign_id', 'created_at', 'updated_at'] as const

export function characterBackup(c: Character, now = new Date()): string {
  const character = characterPayload(c, { keepGrants: true })
  for (const k of DROP) delete character[k]
  return JSON.stringify({ format: FORMAT, version: VERSION, exported_at: now.toISOString(), character }, null, 2)
}

/** Имя файла: имя героя без запрещённых в путях знаков */
export function backupFileName(c: Pick<Character, 'character_name'>): string {
  const base = (c.character_name || 'персонаж').replace(/[\\/:*?"<>|\p{Cc}\s]+/gu, ' ').trim().slice(0, 60) || 'персонаж'
  return `${base}.vantage.json`
}

/** Разбирает файл копии; бросает понятную ошибку, если это не он */
export function parseCharacterBackup(text: string): CharacterCopyInput {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('файл не читается как JSON')
  }
  const doc = raw as { format?: unknown; version?: unknown; character?: unknown }
  if (!doc || typeof doc !== 'object' || doc.format !== FORMAT) throw new Error('это не копия персонажа Vantage')
  if (typeof doc.version !== 'number' || doc.version > VERSION) throw new Error('копия из более новой версии сайта')
  if (!doc.character || typeof doc.character !== 'object' || Array.isArray(doc.character)) throw new Error('в файле нет персонажа')
  const character = characterPayload(doc.character as CharacterCopyInput, { keepGrants: true })
  for (const k of DROP) delete character[k]
  return { ...(character as CharacterCopyInput), visibility: 'private' }
}

/** Скачать копию в браузере */
export function downloadCharacterBackup(c: Character): void {
  const url = URL.createObjectURL(new Blob([characterBackup(c)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = backupFileName(c)
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
