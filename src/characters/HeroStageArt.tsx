/**
 * Картинки сцены героя: портрет на вращающейся печати (рамка по выбору игрока, арт расы
 * целиком) и щит КД, как у существ в бестиарии. Точка входа — `HeroStage.tsx`.
 */
import { useState } from 'react'
import { Camera } from 'lucide-react'
import { IconButton } from '../ui/kit'
import { FaceAvatar } from './FacePortrait'
import { DEFAULT_FACE, type FaceCrop } from './portrait'
import { Img } from '../media'

/** Портрет на печати: рамка по выбору игрока; арт расы — целиком, как в бестиарии */
export function HeroArt({ src, crop, onEdit }: { src: string | null; crop: FaceCrop; onEdit?: () => void }) {
  const [broken, setBroken] = useState(false)
  const full = crop.shape === 'full'
  return (
    <div className={`cw-art cw-art--${crop.shape}`}>
      <span className="beast-art-aura" aria-hidden="true" />
      <svg className="beast-art-sigil cw-art-sigil" viewBox="0 0 200 200" aria-hidden="true">
        <polygon points="100,6 181,53 181,147 100,194 19,147 19,53" />
        <polygon points="100,22 167,61 167,139 100,178 33,139 33,61" />
        <polygon points="100,6 167,139 33,139" />
        <polygon points="100,194 33,61 167,61" />
      </svg>
      {full ? (
        <>
          <span className="beast-art-floor" aria-hidden="true" />
          {src && !broken ? (
            <Img className="cw-art-full" src={src} alt="" onError={() => setBroken(true)} />
          ) : (
            <FaceAvatar src={null} crop={DEFAULT_FACE} className="cw-art-face" />
          )}
        </>
      ) : (
        <FaceAvatar src={src} crop={crop} className="cw-art-face" />
      )}
      {onEdit && (
        <IconButton className="cw-art-edit" onClick={onEdit} label="Сменить портрет и рамку">
          <Camera aria-hidden="true" />
        </IconButton>
      )}
    </div>
  )
}

/** Щит КД — тот же, что у существ в бестиарии; блик бежит мягкой полосой по форме щита */
export function ArmorShield({ ac }: { ac: number }) {
  return (
    <span className="beast-shield cw-orb-shield">
      <svg viewBox="0 0 100 116" aria-hidden="true">
        <defs>
          <linearGradient id="cw-shield-edge" x1="0" y1="0" x2="100" y2="116" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7c828b" />
            <stop offset="45%" stopColor="#cdd3db" />
            <stop offset="55%" stopColor="#f1f4f8" />
            <stop offset="100%" stopColor="#8b919a" />
          </linearGradient>
          <linearGradient id="cw-shield-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#262a32" />
            <stop offset="100%" stopColor="#0d0e11" />
          </linearGradient>
        </defs>
        <path d="M50 4 L92 18 V54 C92 84 72 102 50 112 C28 102 8 84 8 54 V18 Z" fill="url(#cw-shield-body)" stroke="url(#cw-shield-edge)" strokeWidth="2.4" />
        <path d="M50 13 L83 24 V54 C83 78 67 93 50 102 C33 93 17 78 17 54 V24 Z" fill="none" stroke="url(#cw-shield-edge)" strokeWidth="0.8" opacity="0.55" />
      </svg>
      <span className="beast-shield-value">
        <b>{ac}</b>
        <i>КД</i>
      </span>
    </span>
  )
}
