/**
 * Своё в профиле сообщества: редактор аватара для «Оформить профиль». Отдельной страницы /me
 * больше нет: она ведёт в профиль сообщества (кости — во вкладке «Кости», см. ProfileDice).
 *
 * Аватар сохраняется сразу. Свою картинку можно кадрировать: кадр едет в ссылке аватара
 * (как у портрета героя). Если у героя своей картинки нет, берётся картинка его расы.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Camera, Check, Crop, Link2, Trash2, UserRound, X } from 'lucide-react'
import { listMyCharacters, originImage, uploadAvatar, type Character, type Race, type Subrace } from '../api'
import { useAuth } from '../auth/AuthContext'
import { FaceCropper, FaceImage } from '../characters/FacePortrait'
import { formatPortrait, parsePortrait, type FaceCrop } from '../characters/portrait'
import { useBothEditions } from '../characters/useNames'
import { Img } from '../media'
import { useKeybinding } from '../input/useKeybinding'
import { userPath } from './paths'

const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)

/** /me — старый адрес профиля: ведёт в профиль сообщества (с теми же ?параметрами) */
export function MeRedirect() {
  const { user } = useAuth()
  const { search } = useLocation()
  return user ? <Navigate to={userPath(user.nickname) + search} replace /> : null
}

/* ---------- аватар и герои ---------- */

export function AvatarEditor({ name }: { name: string }) {
  const { user, updateMe, refreshMe } = useAuth()
  const [characters, setCharacters] = useState<Character[]>([])
  const races = useBothEditions<Race>('races')
  const subraces = useBothEditions<Subrace>('subraces')
  const [linkOpen, setLinkOpen] = useState(false)
  const [cropping, setCropping] = useState(false)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [broken, setBroken] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    listMyCharacters()
      .then((list) => alive && setCharacters(list))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => setBroken(false), [user?.avatar_url])

  const raceById = useMemo(() => new Map(races.map((r) => [r.id, r])), [races])
  const subraceById = useMemo(() => new Map(subraces.map((s) => [s.id, s])), [subraces])
  const heroes = characters.map((c) => {
    const own = parsePortrait(c.avatar_url).src
    const race = c.race_id ? raceById.get(c.race_id) : null
    const subrace = c.subrace_id ? subraceById.get(c.subrace_id) : null
    return { c, own, art: own ?? originImage(race, subrace) }
  })

  if (!user) return null
  const pic = parsePortrait(user.avatar_url)
  // кадрировать можно только свою картинку: портрет героя живёт своей жизнью
  const canCrop = !!pic.src && !user.avatar_character_id

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(errText(e, 'Не удалось сменить аватар'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="pf-face">
        <button
          type="button"
          className={`pf-portrait${busy ? ' is-busy' : ''}`}
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          aria-label="Загрузить картинку"
        >
          {pic.src && !broken ? (
            pic.face ? (
              <span className="pf-portrait-face">
                <FaceImage src={pic.src} crop={pic.face} />
              </span>
            ) : (
              <Img src={pic.src} alt="" sizeHint={180} onError={() => setBroken(true)} />
            )
          ) : (
            <b>{name.charAt(0).toUpperCase()}</b>
          )}
          <span className="pf-portrait-cam">
            <Camera aria-hidden="true" />
          </span>
        </button>
        <span className="pf-face-tools">
          <button
            type="button"
            className={`pf-icon${linkOpen ? ' is-on' : ''}`}
            onClick={() => setLinkOpen((v) => !v)}
            aria-label="Картинка по ссылке"
            title="Картинка по ссылке"
          >
            <Link2 aria-hidden="true" />
          </button>
          {canCrop && (
            <button type="button" className="pf-icon" onClick={() => setCropping(true)} aria-label="Кадр" title="Кадр">
              <Crop aria-hidden="true" />
            </button>
          )}
          {user.avatar_url && (
            <button
              type="button"
              className="pf-icon is-danger"
              disabled={busy}
              onClick={() => void run(() => updateMe({ avatar_url: null }))}
              aria-label="Убрать аватар"
              title="Убрать аватар"
            >
              <Trash2 aria-hidden="true" />
            </button>
          )}
        </span>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void run(async () => (await uploadAvatar(file), await refreshMe()))
          }}
        />
      </div>
      {linkOpen && (
        <form
          className="pf-url"
          onSubmit={(e) => {
            e.preventDefault()
            if (/^https?:\/\//.test(url.trim())) void run(async () => (await updateMe({ avatar_url: url.trim() }), setUrl(''), setLinkOpen(false)))
          }}
        >
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" aria-label="Ссылка на картинку" autoFocus />
          <button type="submit" className="pf-icon" disabled={busy || !/^https?:\/\//.test(url.trim())} aria-label="Поставить">
            <Check aria-hidden="true" />
          </button>
          <button type="button" className="pf-icon" onClick={() => setLinkOpen(false)} aria-label="Отмена">
            <X aria-hidden="true" />
          </button>
        </form>
      )}

      {cropping && pic.src && (
        <CropDialog
          src={pic.src}
          crop={pic.face}
          onClose={() => setCropping(false)}
          onSave={(face) =>
            void run(async () => {
              await updateMe({ avatar_url: formatPortrait({ src: pic.src, face: { ...face, shape: 'hex' }, background: null, inspiration: null }) })
              setCropping(false)
            })
          }
        />
      )}

      {heroes.length > 0 && (
        <ul className="pf-heroes" aria-label="Портрет героя">
          {heroes.map(({ c, own, art }) => {
            const on = user.avatar_character_id === c.id || (!own && !!art && user.avatar_url === art)
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className={on ? 'is-on' : ''}
                  aria-pressed={on}
                  disabled={busy || !art}
                  title={c.character_name || 'Без имени'}
                  onClick={() =>
                    void run(() =>
                      // свой портрет обновляется вместе с героем; картинку расы ставим как ссылку
                      own ? updateMe({ avatar_character_id: on ? null : c.id }) : updateMe({ avatar_url: on ? null : art }),
                    )
                  }
                >
                  <span className="pf-hero-art">{art ? <Img src={art} alt="" loading="lazy" sizeHint={60} /> : <UserRound aria-hidden="true" />}</span>
                  <b>{c.character_name || 'Без имени'}</b>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {error && <p className="auth-error">{error}</p>}
    </>
  )
}

/** Кадр аватара: водите рамкой по картинке, колесом или ползунком — размер */
function CropDialog({ src, crop, onSave, onClose }: { src: string; crop: FaceCrop | null; onSave: (c: FaceCrop) => void; onClose: () => void }) {
  const [face, setFace] = useState<FaceCrop>(crop ?? { cx: 0.5, cy: 0.35, r: 0.6, shape: 'hex' })
  useKeybinding('dialog.close', () => onClose())
  return (
    <div className="pf-crop-layer" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pf-crop" role="dialog" aria-label="Кадр аватара">
        <FaceCropper src={src} crop={{ ...face, shape: 'hex' }} onChange={(c) => setFace({ ...c, shape: 'hex' })} />
        <footer>
          <span className="pf-crop-preview">
            <span className="pf-portrait-face">
              <FaceImage src={src} crop={{ ...face, shape: 'hex' }} />
            </span>
          </span>
          <button type="button" className="pf-icon" onClick={onClose} aria-label="Отмена">
            <X aria-hidden="true" />
          </button>
          <button type="button" className="cs-btn" onClick={() => onSave(face)}>
            Готово
          </button>
        </footer>
      </div>
    </div>
  )
}
