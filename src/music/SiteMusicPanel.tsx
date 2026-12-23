/**
 * Музыка сайта: кнопка в боковой панели и окно с пресетами. Играет, пока ходишь по страницам;
 * сами пресеты те же, что у мастера в комнате.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AudioLines, LoaderCircle, Music2, Pause, Play, SkipForward, Volume2 } from 'lucide-react'
import { request } from '../api'
import { useDismiss } from '../input/useDismiss'
import { presetOf } from '../rooms/sound/presets'
import { setDeviceSettings, useDeviceSettings } from '../settings/settings'
import type { MusicPackSummary } from '../types/music'
import { CloseButton, IconButton, MenuItem, Slider } from '../ui/kit'
import { pauseSiteMusic, playSiteMusic, skipSiteMusic, useSiteMusic } from './siteMusic'

let cache: MusicPackSummary[] | null = null

function usePacks() {
  const [packs, setPacks] = useState(cache)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (cache) return
    let live = true
    request<{ items: MusicPackSummary[] }>('/music-packs', { auth: 'optional' }).then(
      (r) => {
        cache = r.items.filter((p) => p.explore_playlists > 0).sort((a, b) => presetOf(a).order - presetOf(b).order)
        if (live) setPacks(cache)
      },
      () => live && setFailed(true),
    )
    return () => void (live = false)
  }, [])
  return { packs, failed }
}

export function SiteMusicButton() {
  const [open, setOpen] = useState(false)
  const { playing } = useSiteMusic()
  const button = useRef<HTMLButtonElement>(null)
  return (
    <>
      <IconButton
        ref={button}
        shape="hex"
        on={open || playing}
        className="sidebar-rail-btn"
        label="Музыка"
        aria-pressed={undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tour="sidebar-music"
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
              button.current?.focus()
            }}
          />,
          document.body,
        )}
    </>
  )
}

export function SiteMusicPanel({ onClose, anchor }: { onClose: () => void; anchor?: HTMLElement | null }) {
  const music = useSiteMusic()
  const { packs, failed } = usePacks()
  const { musicVolume } = useDeviceSettings()
  const root = useRef<HTMLDivElement>(null)
  const current = packs?.find((p) => p.id === music.packId)
  useDismiss((t) => !!root.current?.contains(t) || !!anchor?.contains(t), onClose)
  useEffect(() => root.current?.focus(), [])
  const toggle = () => (music.playing ? pauseSiteMusic() : music.packId && void playSiteMusic(music.packId))
  return (
    <div className="ui-menu site-music" role="dialog" aria-label="Музыка" tabIndex={-1} ref={root}>
      <header className="site-music-head">
        <IconButton label={music.playing ? 'Пауза' : 'Играть'} disabled={!music.packId} onClick={toggle}>
          {music.loading ? <LoaderCircle className="spin" aria-hidden="true" /> : music.playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </IconButton>
        <IconButton label="Другая мелодия" disabled={!music.playing || music.loading} onClick={skipSiteMusic}>
          <SkipForward aria-hidden="true" />
        </IconButton>
        <b>{current ? presetOf(current).title : 'Музыка'}</b>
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
        {packs?.map((p) => {
          const { title, icon: Icon } = presetOf(p)
          const on = p.id === music.packId && music.playing
          return (
            <MenuItem
              key={p.id}
              icon={<Icon aria-hidden="true" />}
              checked={on}
              role={undefined}
              aria-checked={undefined}
              aria-pressed={on}
              onClick={() => (on ? pauseSiteMusic() : void playSiteMusic(p.id))}
            >
              {title}
            </MenuItem>
          )
        })}
      </div>
    </div>
  )
}
