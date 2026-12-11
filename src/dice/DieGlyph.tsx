/** Плоский d20 в цветах набора: корпус, цифры и текстура материала. Профиль и витрина профиля. */
import { useId } from 'react'
import type { MaterialInfo } from './diceMaterial'

export interface DiceColors {
  body: string
  number: string
}

/** «Обычные» — исходная тема кубиков; совпадает с STANDARD_DICE в dice/diceStyle.ts */
export const STANDARD: DiceColors = { body: '#34302a', number: '#e3c46e' }
/** так сервер записывает нового пользователя: это тоже «обычные» */
export const SERVER_DEFAULT = { body: '#1a1a2e', accent: '#e94560', number: '#ffffff' }

/** Готовые наборы цветов */
export const DICE_PRESETS: ({ name: string } & DiceColors)[] = [
  { name: 'Обычные', ...STANDARD },
  { name: 'Полночь', body: '#1a1a2e', number: '#f2f2f2' },
  { name: 'Кость', body: '#e9e0cc', number: '#2c1b0b' },
  { name: 'Изумруд', body: '#0f3b2c', number: '#eafff0' },
  { name: 'Кровь', body: '#4a0e10', number: '#ffe7da' },
  { name: 'Лёд', body: '#173a5c', number: '#ffffff' },
  { name: 'Аметист', body: '#2d1846', number: '#f3e9ff' },
]

/** Название готового набора с этими цветами */
export const presetName = (c: DiceColors) =>
  DICE_PRESETS.find((p) => p.body.toLowerCase() === c.body.toLowerCase() && p.number.toLowerCase() === c.number.toLowerCase())?.name ?? null

/** Цвета кубиков из настроек пользователя */
export function userDiceColors(d: { body_color: string; accent_color: string; number_color: string } | null | undefined): DiceColors {
  if (!d) return STANDARD
  const serverDefault = d.body_color === SERVER_DEFAULT.body && d.accent_color === SERVER_DEFAULT.accent && d.number_color === SERVER_DEFAULT.number
  return serverDefault ? STANDARD : { body: d.body_color, number: d.number_color }
}

/** d20 в выбранных цветах: корпус и цифры; рёбра — светлее и темнее корпуса */
export function Die({ c, size, spin, mat }: { c: DiceColors; size?: number; spin?: boolean; mat?: MaterialInfo }) {
  const clip = useId()
  const tex = mat?.swatch ? mat : null
  const body = mat?.paint === 'none' ? (mat.color ?? '#3a342c') : c.body
  const number = mat && mat.paint !== 'all' ? (mat.numbers ?? '#ffffff') : c.number
  return (
    <svg className={`pf-die${spin ? ' is-spin' : ''}`} viewBox="0 0 120 130" width={size} aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <polygon points="60,4 114,35 114,95 60,126 6,95 6,35" />
        </clipPath>
      </defs>
      <polygon points="60,4 114,35 114,95 60,126 6,95 6,35" fill={body} />
      {tex && (
        <g clipPath={`url(#${clip})`}>
          <image
            href={tex.swatch}
            x={-5}
            y={0}
            width={130}
            height={130}
            preserveAspectRatio="xMidYMid slice"
            style={tex.color ? { mixBlendMode: 'multiply' } : undefined}
          />
        </g>
      )}
      <polygon points="60,4 114,35 60,40 6,35" fill="rgba(255,255,255,0.14)" />
      <polygon points="6,35 60,40 22,90 6,95" fill="rgba(0,0,0,0.12)" />
      <polygon points="114,35 60,40 98,90 114,95" fill="rgba(0,0,0,0.2)" />
      <polygon points="22,90 98,90 60,126" fill="rgba(0,0,0,0.26)" />
      <polygon points="60,40 98,90 22,90" fill="rgba(255,255,255,0.04)" />
      <g fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.6" strokeLinejoin="round">
        <polygon points="60,4 114,35 114,95 60,126 6,95 6,35" />
        <polygon points="60,40 98,90 22,90" />
        <path d="M60 4V40M6 35L60 40M114 35L60 40M6 35L22 90M114 35L98 90M6 95L22 90M114 95L98 90M22 90L60 126M98 90L60 126" />
      </g>
      <text
        x="60"
        y="80"
        textAnchor="middle"
        fill={number}
        fontSize="27"
        fontWeight="700"
        fontFamily="Cormorant Unicase, serif"
        style={{ paintOrder: 'stroke', stroke: tex ? 'rgba(0,0,0,0.45)' : 'none', strokeWidth: 2 }}
      >
        20
      </text>
    </svg>
  )
}
