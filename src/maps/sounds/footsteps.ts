/**
 * Шаги жетона: короткие записи отдельных шагов (public/assets/sounds/steps) в такт анимации walk.
 * Громкость — «Фон карты» из настроек, тише к краю экрана.
 */
import { ambienceVolume } from './prefs'
import { falloff } from './volume'
import { stepMs, surfaceAt, surfaceOf, type Surface } from './surface'
import { assetTitle, getAsset } from '../assets'
import type { BattleMap, Pt } from '../types'

const TAKES = 4
const LOUD: Record<Surface, number> = { grass: 0.55, earth: 0.8, stone: 0.5, wood: 0.6, water: 0.7 }
/** чаще — уже дробь, а не шаги */
const MIN_GAP_MS = 260

let ctx: AudioContext | null = null
const takes = new Map<string, Promise<AudioBuffer | null>>()
const titles = new Map<string, string | null>()

function take(c: AudioContext, s: Surface, n: number): Promise<AudioBuffer | null> {
  const key = `${s}-${n}`
  let p = takes.get(key)
  if (!p) {
    p = fetch(`/assets/sounds/steps/${key}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => c.decodeAudioData(b))
      .catch(() => (takes.delete(key), null))
    takes.set(key, p)
  }
  return p
}

/** название текстуры по id: первый шаг звучит по биому, следующие — уже как надо */
function titleOf(ref: string): string | null {
  if (surfaceOf(ref) || titles.has(ref)) return titles.get(ref) ?? null
  titles.set(ref, null)
  if (/^[0-9a-f-]{32,36}$/i.test(ref))
    getAsset(ref).then(
      (a) => titles.set(ref, assetTitle(a)),
      () => undefined,
    )
  return null
}

/** путь по центрам клеток; ear — где слушают (середина экрана) и докуда слышно */
export function playSteps(map: BattleMap, path: Pt[], level: string | null, ear: { at: Pt; reach: number }) {
  const vol = ambienceVolume()
  if (vol <= 0 || path.length < 2 || document.hidden) return
  try {
    ctx ??= new AudioContext()
  } catch {
    return
  }
  const c = ctx
  if (c.state === 'suspended') void c.resume().catch(() => undefined)
  const per = stepMs(path.length - 1)
  const every = Math.max(1, Math.ceil(MIN_GAP_MS / per))
  const start = c.currentTime
  for (let i = every > path.length - 1 ? path.length - 1 : every; i < path.length; i += every) {
    const p = path[i]
    const s = surfaceAt(map.scene, p, level, titleOf)
    const loud = vol * LOUD[s] * falloff(Math.hypot(p.x - ear.at.x, p.y - ear.at.y), ear.reach, true)
    if (loud < 0.01) continue
    void take(c, s, 1 + Math.floor(Math.random() * TAKES)).then((buf) => {
      const at = start + (i * per) / 1000
      // звук ещё грузился, а жетон уже дошёл — пропускаем
      if (!buf || c.state !== 'running' || at < c.currentTime - 0.12) return
      const src = c.createBufferSource()
      const gain = c.createGain()
      src.buffer = buf
      src.playbackRate.value = 0.93 + Math.random() * 0.14
      gain.gain.value = loud
      src.connect(gain).connect(c.destination)
      src.start(Math.max(c.currentTime, at))
    })
  }
}
