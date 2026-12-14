/**
 * Файл набора кубиков .dce — чтобы хранить, пересылать и выкладывать свои кубики.
 *
 * Устройство файла (версия 1):
 *   байты 0–2  «DCE» (0x44 0x43 0x45) — подпись формата;
 *   байт 3     версия формата (1);
 *   дальше     gzip от UTF-8 JSON-конверта:
 *     {
 *       "format": "vantage.dice",
 *       "v": 1,
 *       "name": "Ярость варвара",
 *       "author": { "nickname": "...", "name": "..." },   // необязательно
 *       "exported_at": "2026-12-11T12:00:00.000Z",
 *       "design": { ...DiceDesign, см. types.ts }
 *     }
 *
 * Импорт принимает и голый JSON-конверт (без подписи и сжатия) — такой файл можно
 * написать руками. Содержимое всегда проходит sanitizeDesign: чужой файл не может
 * подсунуть ничего, кроме допустимых слоёв, цветов и чисел.
 */
import { sanitizeDesign } from './sanitize'
import type { DiceDesign } from './types'

export const DCE_EXT = '.dce'
export const DCE_MIME = 'application/x-vantage-dice'
export const DCE_ACCEPT = `${DCE_EXT},${DCE_MIME},application/json`

const MAGIC = [0x44, 0x43, 0x45]
const VERSION = 1
const FORMAT = 'vantage.dice'
/** файл больше этого не читаем: дизайн на сервере ограничен 600 КБ JSON, сжатый он в разы меньше */
const MAX_FILE = 2_000_000
/** распакованный JSON: защита от «zip-бомбы» */
const MAX_JSON = 1_500_000

export interface DceAuthor {
  nickname: string
  name?: string
}

export interface DceFile {
  format: typeof FORMAT
  v: number
  name: string
  author: DceAuthor | null
  exported_at: string | null
  design: DiceDesign
}

export class DceError extends Error {}

async function pump(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array> {
  const reader = stream.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw new DceError('Файл слишком большой')
    }
    parts.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) (out.set(p, at), (at += p.length))
  return out
}

const streamOf = (bytes: Uint8Array) => new Blob([bytes as BlobPart]).stream()

/** Собрать файл .dce */
export async function encodeDce(design: DiceDesign, author?: DceAuthor | null): Promise<Blob> {
  const envelope: DceFile = {
    format: FORMAT,
    v: VERSION,
    name: design.name,
    author: author ?? null,
    exported_at: new Date().toISOString(),
    design,
  }
  const json = new TextEncoder().encode(JSON.stringify(envelope))
  const zipped = await pump(streamOf(json).pipeThrough(new CompressionStream('gzip')), MAX_FILE * 4)
  return new Blob([new Uint8Array([...MAGIC, VERSION]), zipped as BlobPart], { type: DCE_MIME })
}

/** Прочитать файл .dce (или JSON-конверт); бросает DceError с понятным текстом */
export async function decodeDce(file: Blob): Promise<DceFile> {
  if (file.size > MAX_FILE) throw new DceError('Файл слишком большой')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let json: Uint8Array
  if (MAGIC.every((b, i) => bytes[i] === b)) {
    if (bytes[3] > VERSION) throw new DceError('Файл из более новой версии — обновите страницу')
    try {
      json = await pump(streamOf(bytes.subarray(4)).pipeThrough(new DecompressionStream('gzip')), MAX_JSON)
    } catch (e) {
      throw e instanceof DceError ? e : new DceError('Файл повреждён')
    }
  } else if (bytes[0] === 0x7b /* { */ || (bytes[0] === 0xef && bytes[3] === 0x7b) /* BOM */) {
    if (bytes.length > MAX_JSON) throw new DceError('Файл слишком большой')
    json = bytes
  } else throw new DceError('Это не файл набора кубиков (.dce)')

  let raw: unknown
  try {
    raw = JSON.parse(new TextDecoder().decode(json).replace(/^﻿/, ''))
  } catch {
    throw new DceError('Файл повреждён')
  }
  const env = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
  if (!env || env.format !== FORMAT || !env.design) throw new DceError('Это не файл набора кубиков (.dce)')
  const design = sanitizeDesign(env.design)
  const a = env.author && typeof env.author === 'object' ? (env.author as Record<string, unknown>) : null
  return {
    format: FORMAT,
    v: typeof env.v === 'number' ? env.v : VERSION,
    name: design.name,
    author:
      a && typeof a.nickname === 'string' ? { nickname: a.nickname.slice(0, 40), name: typeof a.name === 'string' ? a.name.slice(0, 80) : undefined } : null,
    exported_at: typeof env.exported_at === 'string' ? env.exported_at.slice(0, 40) : null,
    design,
  }
}

/** Имя файла из названия набора: буквы и цифры любого алфавита, остальное — дефисы */
export function dceFileName(name: string): string {
  const base =
    name
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'dice'
  return base + DCE_EXT
}

/** Скачать набор файлом */
export async function downloadDce(design: DiceDesign, author?: DceAuthor | null) {
  const blob = await encodeDce(design, author)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = dceFileName(design.name)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Выбрать файл .dce через системный диалог */
export function pickDceFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = DCE_ACCEPT
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}
