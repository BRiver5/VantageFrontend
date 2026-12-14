/**
 * Шрифты для чисел на кубиках: Google Fonts (подключаются по требованию) и
 * письменности D&D из раздела языков (Pixel Sagas, лежат у нас в public/fonts).
 */
import { FONTS as SCRIPT_FONTS, cssFamily, loadFont as loadScriptFont, type FontId as ScriptFontId } from '../../languages/fonts'

export interface DiceFont {
  id: string
  title: string
  /** CSS-семейство для canvas */
  family: string
  weight: number
  /** группа в списке */
  group: 'Антиква' | 'Гротеск' | 'Средневековье' | 'Острые' | 'Рукописные' | 'Письмена'
  google?: string
  script?: ScriptFontId
  /** множитель кегля: у некоторых шрифтов знаки мельче */
  scale?: number
}

const g = (id: string, title: string, family: string, weight: number, group: DiceFont['group'], scale?: number): DiceFont => ({
  id,
  title,
  family,
  weight,
  group,
  google: `${family.replace(/ /g, '+')}:wght@${weight}`,
  scale,
})

export const DICE_FONTS: DiceFont[] = [
  g('merriweather', 'Merriweather', 'Merriweather', 900, 'Антиква'),
  g('spectral', 'Spectral', 'Spectral', 800, 'Антиква'),
  g('playfair', 'Playfair Display', 'Playfair Display', 900, 'Антиква'),
  g('cinzel', 'Cinzel', 'Cinzel', 900, 'Антиква'),
  g('cormorant', 'Cormorant', 'Cormorant', 700, 'Антиква', 1.1),
  g('roboto-slab', 'Roboto Slab', 'Roboto Slab', 800, 'Гротеск'),
  g('inter', 'Inter', 'Inter', 800, 'Гротеск'),
  g('oswald', 'Oswald', 'Oswald', 700, 'Гротеск'),
  g('orbitron', 'Orbitron', 'Orbitron', 800, 'Гротеск', 0.9),
  g('press-start', 'Press Start 2P', 'Press Start 2P', 400, 'Гротеск', 0.7),
  g('uncial', 'Uncial Antiqua', 'Uncial Antiqua', 400, 'Средневековье'),
  g('medieval', 'MedievalSharp', 'MedievalSharp', 400, 'Средневековье'),
  g('pirata', 'Pirata One', 'Pirata One', 400, 'Средневековье', 1.1),
  g('unifraktur', 'UnifrakturCook', 'UnifrakturCook', 700, 'Средневековье'),
  g('almendra', 'Almendra', 'Almendra', 700, 'Средневековье'),
  g('metamorphous', 'Metamorphous', 'Metamorphous', 400, 'Средневековье'),
  g('germania', 'Germania One', 'Germania One', 400, 'Средневековье', 1.1),
  g('im-fell', 'IM Fell English SC', 'IM Fell English SC', 400, 'Средневековье'),
  g('metal-mania', 'Metal Mania', 'Metal Mania', 400, 'Острые', 1.1),
  g('new-rocker', 'New Rocker', 'New Rocker', 400, 'Острые', 1.1),
  g('nosifer', 'Nosifer', 'Nosifer', 400, 'Острые', 0.8),
  g('caveat', 'Caveat', 'Caveat', 700, 'Рукописные', 1.2),
  g('macondo', 'Macondo', 'Macondo', 400, 'Рукописные'),
  g('runic', 'Noto Sans Runic', 'Noto Sans Runic', 400, 'Письмена', 1.1),
  g('symbols', 'Noto Sans Symbols 2', 'Noto Sans Symbols 2', 400, 'Письмена'),
  ...(Object.values(SCRIPT_FONTS).map((f) => ({
    id: `script-${f.id}`,
    title: f.title,
    family: cssFamily(f),
    weight: 400,
    group: 'Письмена' as const,
    script: f.id,
    scale: (f.scale ?? 1) * 1.05,
  })) satisfies DiceFont[]),
]

const byId = new Map(DICE_FONTS.map((f) => [f.id, f]))
export const diceFont = (id: string): DiceFont => byId.get(id) ?? DICE_FONTS[0]
export const fontCss = (f: DiceFont, px: number) => `${f.weight} ${px}px "${f.family}", Georgia, serif`

const loading = new Map<string, Promise<void>>()

/** Подгрузить шрифт; ошибки глушим — нарисуется запасным */
export function loadDiceFont(f: DiceFont): Promise<void> {
  let p = loading.get(f.id)
  if (p) return p
  p = (async () => {
    if (f.script) {
      await loadScriptFont(SCRIPT_FONTS[f.script])
      return
    }
    if (!f.google) return
    const href = `https://fonts.googleapis.com/css2?family=${f.google}&display=block`
    if (!document.querySelector(`link[data-dice-font="${f.id}"]`)) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      link.dataset.diceFont = f.id
      await new Promise<void>((resolve) => {
        link.onload = link.onerror = () => resolve()
        document.head.append(link)
      })
    }
    await document.fonts.load(fontCss(f, 64), '0123456789IVXᚠ').catch(() => undefined)
  })().catch(() => undefined)
  loading.set(f.id, p)
  return p
}
