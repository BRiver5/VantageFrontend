/** Лицо НИП книжной иллюстрацией: в списке, в досье, на карте, крупно — в карточке. Картинку рисует сервер; пока её нет и у народа без портрета — первая буква имени. */
import { cx } from '../ui/kit/cx'
import { usePortrait, type Look } from './portrait'

export interface NpcFaceProps {
  name: string
  look?: Look
  face?: number | null
  theme?: string | null
  /** plate — портрет целиком во всю ширину */
  size?: 'sm' | 'md' | 'lg' | 'plate'
  className?: string
}

const initial = (name: string) => name.replace(/[«»"]/g, '').slice(0, 1)

export function NpcFace({ name, look, face, theme = null, size = 'md', className }: NpcFaceProps) {
  const src = usePortrait(look, face, theme, size === 'plate' ? 'full' : 'face')
  return (
    <span className={cx('npc-face', `npc-face--${size}`, src === undefined && 'is-wait', className)} aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : initial(name)}
    </span>
  )
}
