/** Рисунок или карта из книги: подгружается у края экрана, по щелчку открывается целиком — показать игрокам. */
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { BookArt } from '../../api/quests'
import { useAuth } from '../../auth/AuthContext'
import { Lightbox } from '../../ui/Lightbox'
import { Button, buttonClass } from '../../ui/kit'
import { bookArtUrl } from './bookArt'

export function BookFigure({ book, art }: { book?: string; art: BookArt }) {
  const { user, ready } = useAuth()
  const { pathname, search } = useLocation()
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!book || !user || !box.current) return
    let gone = false
    const near = new IntersectionObserver(
      ([x]) => {
        if (!x.isIntersecting) return
        near.disconnect()
        bookArtUrl(book, art).then(
          (u) => !gone && setUrl(u),
          () => !gone && setFailed(true),
        )
      },
      { rootMargin: '900px' },
    )
    near.observe(box.current)
    return () => {
      gone = true
      near.disconnect()
    }
  }, [book, user, art, tries])

  const retry = () => {
    setFailed(false)
    setTries(tries + 1)
  }

  if (!book) return null
  const [, , w, h] = art.cut ?? [0, 0, art.w, art.h]
  const kind = art.map ? 'is-map' : w > h * 1.15 ? 'is-wide' : 'is-tall'
  return (
    <figure className={`qb-art ${kind}`} ref={box}>
      <div className="qb-art-box" style={{ aspectRatio: `${w} / ${h}`, maxWidth: w }}>
        {url && (
          <img
            src={url}
            alt={art.title}
            width={w}
            height={h}
            role="button"
            tabIndex={0}
            onClick={() => setOpen(true)}
            onKeyDown={(e) => e.key === 'Enter' && setOpen(true)}
          />
        )}
        {failed && (
          <p className="it-note" role="status">
            Картинка не загрузилась.{' '}
            <Button variant="link" onClick={retry}>
              Повторить
            </Button>
          </p>
        )}
        {ready && !user && (
          <Link className={buttonClass({ variant: 'link' })} to={`/login?next=${encodeURIComponent(pathname + search)}`}>
            Войти, чтобы видеть картинки
          </Link>
        )}
      </div>
      <figcaption>{art.title}</figcaption>
      {open && <Lightbox images={[url]} index={0} title={art.title} onIndex={() => {}} onClose={() => setOpen(false)} />}
    </figure>
  )
}
