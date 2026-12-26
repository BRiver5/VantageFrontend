/** Лицо НИП книжной иллюстрацией: в списке, в досье, на карте, крупно — в карточке. Рисуется в фоне и запоминается; народ без портрета — первой буквой имени. */
import { useEffect, useState } from 'react'

import { faceShot, type Look } from '../portraits/client'
import { cx } from '../ui/kit/cx'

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
  const key = look?.people && face != null ? JSON.stringify([face, look, theme, size === 'plate']) : null
  // undefined — рисуется, null — рисовать нечего
  const [shot, setShot] = useState<{ key: string; url: string | null } | null>(null)
  useEffect(() => {
    if (!key || !look || face == null) return
    let live = true
    const { url, release } = faceShot(look, face, theme, size === 'plate' ? 'full' : 'face')
    void url.then((found) => live && setShot({ key, url: found }))
    return () => {
      live = false
      release()
    }
    // look — новый объект при каждом ответе сервера, а лицо задаёт key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const ready = key ? (shot?.key === key ? shot.url : undefined) : null
  return (
    <span className={cx('npc-face', `npc-face--${size}`, ready === undefined && 'is-wait', className)} aria-hidden="true">
      {ready ? <img src={ready} alt="" draggable={false} /> : ready === null && initial(name)}
    </span>
  )
}
