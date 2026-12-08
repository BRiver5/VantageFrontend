/** Аватар пользователя в шестиугольной рамке, как в своём профиле: с кадром, если он задан */
import { useState } from 'react'
import { FaceImage } from '../characters/FacePortrait'
import { parsePortrait } from '../characters/portrait'
import { Img } from '../media'

export function UserAvatar({ url, name }: { url: string | null | undefined; name: string }) {
  const [broken, setBroken] = useState<string | null>(null)
  const pic = parsePortrait(url ?? null)
  const src = pic.src && broken !== pic.src ? pic.src : null
  return (
    <span className="pf-portrait is-static" aria-hidden="true">
      {src && pic.face ? (
        <span className="pf-portrait-face">
          <FaceImage src={src} crop={pic.face} />
        </span>
      ) : src ? (
        <Img src={src} alt="" sizeHint={180} onError={() => setBroken(src)} />
      ) : (
        <b>{name.charAt(0).toUpperCase()}</b>
      )}
    </span>
  )
}
