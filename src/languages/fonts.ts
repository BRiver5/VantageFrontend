/**
 * Шрифты письменностей D&D. Почти все — Нил Дэвидсон (Pixel Sagas), SIL Open Font License 1.1:
 * файлы собирает scripts/fonts/build_script_fonts.py (TTF + OFL.txt + zip в public/fonts/scripts/<id>/).
 * Инфернальный — Space-G (space-g.itch.io/infernal-script-font, бесплатно, лицензия не указана): раздаём
 * с указанием автора — решение владельца сайта; архив собран вручную (TTF + README с авторством).
 *
 * Письменность (поле script у языка) → её шрифты; первый — основной (каноничный для 5e),
 * остальные — варианты других редакций (2e «Olde …», 4e Davek/Rellanic, драконий High Drowic).
 */
import { useEffect, useState } from 'react'
import chars from './fontChars.json'

export type ScriptId = 'thorass' | 'dethek' | 'espruar' | 'iokharic' | 'barazhad' | 'celestial' | 'infernal'
export type FontId = keyof typeof chars

export interface ScriptFont {
  id: FontId
  /** семейство в файлах */
  family: string
  /** русское название и откуда начертание */
  title: string
  origin: string
  /** файл в папке шрифта, если не «<Family>.ttf» */
  file?: string
  /** скачивание у автора (лицензия не позволяет раздавать самим) */
  external?: { href: string; label: string }
  /** автор и лицензия — подпись под шрифтом */
  credit?: string
  /** страница автора */
  creditHref?: string
  /** знаки мельче обычного: множитель кегля и разрядка (em) */
  scale?: number
  tracking?: number
}

const PIXEL_SAGAS = 'Нил Дэвидсон, Pixel Sagas · SIL OFL 1.1'

export const FONTS: Record<FontId, ScriptFont> = {
  thorass: { id: 'thorass', family: 'Thorass', title: 'Торасс', origin: 'Общее письмо Забытых Королевств, 3e–5e' },
  'olde-thorass': { id: 'olde-thorass', family: 'Olde Thorass', title: 'Старый Торасс', origin: 'Забытые Королевства, 2-я редакция' },
  dethek: { id: 'dethek', family: 'Dethek', title: 'Дэтек', origin: 'Дварфийские руны Забытых Королевств, 3e–5e' },
  'olde-dethek': { id: 'olde-dethek', family: 'Olde Dethek', title: 'Старый Дэтек', origin: 'Забытые Королевства, 2-я редакция' },
  davek: { id: 'davek', family: 'Davek', title: 'Давек', origin: 'Дварфийские руны D&D 4-й редакции' },
  espruar: { id: 'espruar', family: 'Espruar', title: 'Эспруар', origin: 'Эльфийское письмо Забытых Королевств, 3e–5e' },
  'olde-espruar': { id: 'olde-espruar', family: 'Olde Espruar', title: 'Старый Эспруар', origin: 'Забытые Королевства, 2-я редакция' },
  rellanic: { id: 'rellanic', family: 'Rellanic', title: 'Релланик', origin: 'Эльфийское письмо D&D 4-й редакции' },
  'high-drowic': { id: 'high-drowic', family: 'High Drowic', title: 'Высокий дроуский', origin: 'Письмо дроу Забытых Королевств' },
  iokharic: { id: 'iokharic', family: 'Iokharic', title: 'Иокарик', origin: 'Драконье письмо, «Chromatic Dragons»' },
  barazhad: { id: 'barazhad', family: 'Barazhad', title: 'Барацад', origin: 'Демоническое письмо, D&D 4-й редакции и Забытые Королевства' },
  celestial: { id: 'celestial', family: 'Celestial', title: 'Небесное письмо', origin: 'Ангельское письмо D&D и Забытых Королевств' },
  infernal: {
    id: 'infernal',
    family: 'Infernal Script',
    title: 'Инфернальное письмо',
    origin: 'Письмо дьяволов Девяти Преисподних, 5e',
    file: 'InfernalScript.ttf',
    credit: 'Space-G · space-g.itch.io',
    creditHref: 'https://space-g.itch.io/infernal-script-font',
    scale: 1.35,
    tracking: 0.04,
  },
}

export const SCRIPT_FONTS: Record<ScriptId, FontId[]> = {
  thorass: ['thorass', 'olde-thorass'],
  dethek: ['dethek', 'olde-dethek', 'davek'],
  espruar: ['espruar', 'olde-espruar', 'rellanic', 'high-drowic'],
  iokharic: ['iokharic'],
  // по PHB язык Бездны пишется инфернальным письмом, в Забытых Королевствах — барацадом
  barazhad: ['barazhad', 'infernal'],
  celestial: ['celestial'],
  infernal: ['infernal'],
}

export const isScript = (id: string | null | undefined): id is ScriptId => !!id && id in SCRIPT_FONTS
export const mainFont = (script: ScriptId): ScriptFont => FONTS[SCRIPT_FONTS[script][0]]

const dir = (f: ScriptFont) => `/fonts/scripts/${f.id}`
export const fontFile = (f: ScriptFont) => `${dir(f)}/${encodeURIComponent(f.file ?? `${f.family}.ttf`)}`
export const fontCredit = (f: ScriptFont) => f.credit ?? PIXEL_SAGAS
export const fontCreditHref = (f: ScriptFont) => f.creditHref ?? 'https://www.pixelsagas.com'
/** куда вести «Скачать»: наш zip с лицензией или страница автора */
export const fontDownload = (f: ScriptFont) => (f.external ? { href: f.external.href, external: true } : { href: fontZip(f), external: false })
export const fontZip = (f: ScriptFont) => `${dir(f)}/${f.family.replace(/ /g, '-')}-TTF.zip`
/** имя для CSS: своё, чтобы не спутать с установленным у пользователя шрифтом */
export const cssFamily = (f: ScriptFont) => `VantageScript-${f.id}`

/** Символы, у которых в шрифте есть знак (остальные Pixel Sagas рисует квадратом) */
export const fontChars = (f: ScriptFont): string => (chars as Record<string, string>)[f.id] ?? ''

const loading = new Map<FontId, Promise<boolean>>()
const loaded = new Set<FontId>()
/** Подгрузить шрифт в document.fonts; true — готов */
export function loadFont(f: ScriptFont): Promise<boolean> {
  let p = loading.get(f.id)
  if (!p) {
    p = (async () => {
      if (typeof FontFace === 'undefined') return false
      const face = new FontFace(cssFamily(f), `url("${fontFile(f)}") format("truetype")`)
      await face.load()
      document.fonts.add(face)
      loaded.add(f.id)
      return true
    })().catch(() => (loading.delete(f.id), false))
    loading.set(f.id, p)
  }
  return p
}

/** Шрифт загружен и готов к показу (до этого текст скрыт, чтобы не мелькала латиница) */
export function useFontReady(id: FontId | null): boolean {
  // уже загруженный шрифт — сразу, без проявления при каждом монтировании
  const [ready, setReady] = useState(() => !!id && loaded.has(id))
  useEffect(() => {
    if (!id) return
    let on = true
    void loadFont(FONTS[id]).then((ok) => on && setReady(ok))
    return () => {
      on = false
    }
  }, [id])
  return ready
}
