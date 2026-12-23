/**
 * Музыка сайта: кнопка в боковой панели и в шапке читалок, окно с темами-баннерами (siteThemes.ts).
 * Играет, пока ходишь по страницам и читаешь.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { AudioLines, LoaderCircle, Music2, Pause, Play, SkipForward, Volume2 } from 'lucide-react'
import { request } from '../api'
import { useDismiss } from '../input/useDismiss'
import { setDeviceSettings, useDeviceSettings } from '../settings/settings'
import type { MusicPackSummary } from '../types/music'
import { CloseButton, IconButton, MenuItem, Slider } from '../ui/kit'
import { siteThemes } from './siteThemes'
import { pauseSiteMusic, playSiteMusic, skipSiteMusic, useSiteMusic } from './siteMusic'

type Theme = ReturnType<typeof siteThemes>[number]
let cache: Theme[] | null = null

function useThemes() {
  const [themes, setThemes] = useState(cache)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (cache) return
    let live = true
    request<{ items: MusicPackSummary[] }>('/music-packs', { auth: 'optional' }).then(
      (r) => {
        cache = siteThemes(r.items)
        if (live) setThemes(cache)
      },
      () => live && setFailed(true),
    )
    return () => void (live = false)
  }, [])
  return { themes, failed }
}

/** reader — кнопка в шапке читалки: окно живёт внутри неё, иначе его не видно во весь экран */
export function SiteMusicButton({ reader = false }: { reader?: boolean }) {
  const [open, setOpen] = useState(false)
  const { playing } = useSiteMusic()
  const button = useRef<HTMLButtonElement>(null)
  return (
    <>
      <IconButton
        ref={button}
        shape={reader ? undefined : 'hex'}
        on={open || playing}
        className={reader ? 'reader-btn' : 'sidebar-rail-btn'}
        label="Музыка"
        aria-pressed={undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tour={reader ? undefined : 'sidebar-music'}
        onClick={() => setOpen((v) => !v)}
      >
        {playing ? <AudioLines aria-hidden="true" /> : <Music2 aria-hidden="true" />}
      </IconButton>
      {open &&
        createPortal(
          <SiteMusicPanel
            anchor={button.current}
            onClose={() => {
              setOpen(false)
              // щёлкнули по странице EPUB — фокус остаётся в книге, чтобы работали её клавиши
              if (document.activeElement?.tagName !== 'IFRAME') button.current?.focus()
            }}
          />,
          button.current?.closest('.reader') ?? document.body,
        )}
    </>
  )
}

/** пробел и стрелки в окне — для его кнопок и громкости, а не для листания книги; Escape идёт дальше и закрывает окно */
const keepKeys = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') e.stopPropagation()
}

export function SiteMusicPanel({ onClose, anchor }: { onClose: () => void; anchor?: HTMLElement | null }) {
  const music = useSiteMusic()
  const { themes, failed } = useThemes()
  const { musicVolume } = useDeviceSettings()
  const root = useRef<HTMLDivElement>(null)
  const current = themes?.find((p) => p.id === music.packId)
  useDismiss((t) => !!root.current?.contains(t) || !!anchor?.contains(t), onClose)
  useEffect(() => root.current?.focus(), [])
  // страница EPUB — iframe: щелчок по ней до документа не доходит, видно только уход фокуса
  const close = useRef(onClose)
  useEffect(() => void (close.current = onClose))
  useEffect(() => {
    const onBlur = () => document.activeElement?.tagName === 'IFRAME' && close.current()
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [])
  const toggle = () => (music.playing ? pauseSiteMusic() : current && void playSiteMusic(current.id))
  return (
    <div className="ui-menu site-music" role="dialog" aria-label="Музыка" tabIndex={-1} ref={root} onKeyDown={keepKeys}>
      <header className="site-music-head">
        <IconButton label={music.playing ? 'Пауза' : 'Играть'} disabled={!current} onClick={toggle}>
          {music.loading ? <LoaderCircle className="spin" aria-hidden="true" /> : music.playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </IconButton>
        <IconButton label="Другая мелодия" disabled={!music.playing || music.loading} onClick={skipSiteMusic}>
          <SkipForward aria-hidden="true" />
        </IconButton>
        <b>{current?.title ?? 'Музыка'}</b>
        <CloseButton size="sm" onClick={onClose} />
      </header>
      <div className="site-music-volume">
        <Volume2 aria-hidden="true" />
        <Slider label="Громкость" min={0} max={1} step={0.05} value={musicVolume} format={null} onChange={(v) => setDeviceSettings({ musicVolume: v })} />
      </div>
      {(failed || music.failed) && (
        <p className="site-music-err" role="alert">
          Музыка не загрузилась
        </p>
      )}
      <div className="site-music-list">
        {themes?.map((t) => {
          const on = t.id === music.packId && music.playing
          return (
            <MenuItem
              key={t.id}
              className="site-music-banner"
              checked={on}
              role={undefined}
              aria-checked={undefined}
              aria-pressed={on}
              onClick={() => (on ? pauseSiteMusic() : void playSiteMusic(t.id))}
            >
              <img src={`/assets/music/${t.art}.webp`} alt="" width={900} height={200} />
              <span>{t.title}</span>
              {on && <AudioLines aria-hidden="true" />}
            </MenuItem>
          )
        })}
      </div>
    </div>
  )
}
