/**
 * Только dev: /demo/sound — послушать стартовую библиотеку и атмосферы без сервера и базы.
 * Файлы и манифест отдаёт dev-плагин vite (/dev-sounds/). Движок тот же, что в комнате.
 * Состояние лежит в localStorage: откройте страницу во второй вкладке — слои и гром
 * должны звучать синхронно, как у двух игроков.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Shuffle, Volume2, VolumeX, Waves, X } from 'lucide-react'
import type { AmbientLayer } from '../../types/rooms'
import { AtmosphereEngine } from './atmosphere'

type FsSound = { key: string; id: number; kind: 'ambience' | 'sfx'; ru: string; category: string }
type TtaSound = { key: string; file: string; ru: string }
type MixLayer = { key: string; volume: number; mode?: 'loop' | 'random'; every?: [number, number] }
type Manifest = { freesound: FsSound[]; tabletop_audio: TtaSound[]; mixes: { title: string; layers: MixLayer[] }[] }
type Sound = { key: string; name: string; url: string; kind: 'ambience' | 'sfx'; source: string; group: string }
type DemoState = { layers: AmbientLayer[]; seed: number; mix: string | null }

const STORE = 'vantage.demo.sound.v1'
const read = (): DemoState => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? '') as DemoState
    if (Array.isArray(s.layers)) return s
  } catch {
    /* нет состояния */
  }
  return { layers: [], seed: Math.floor(Math.random() * 2 ** 31) + 1, mix: null }
}

export default function DemoSoundPage() {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [state, setState] = useState<DemoState>(read)
  const [bus, setBus] = useState(0.8)
  const [blocked, setBlocked] = useState(false)
  const engine = useRef<AtmosphereEngine | null>(null)

  useEffect(() => {
    fetch('/dev-sounds/starter.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('нет манифеста'))))
      .then(setManifest, (e) => setErr(String(e)))
    const e = new AtmosphereEngine(() => Date.now())
    e.onBlocked = setBlocked
    engine.current = e
    // другая вкладка изменила атмосферу — как событие от сервера
    const onStorage = (ev: StorageEvent) => ev.key === STORE && setState(read())
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      e.dispose()
    }
  }, [])

  useEffect(() => engine.current?.sync(state.layers, state.seed, 3), [state])
  useEffect(() => engine.current?.setBus(bus), [bus])

  const sounds = useMemo(() => {
    const m = new Map<string, Sound>()
    if (!manifest) return m
    for (const s of manifest.freesound)
      m.set(s.key, { key: s.key, name: s.ru, url: `/dev-sounds/fs_${s.id}.mp3`, kind: s.kind, source: `https://freesound.org/s/${s.id}/`, group: s.category })
    for (const t of manifest.tabletop_audio)
      m.set(t.key, { key: t.key, name: t.ru, url: `/dev-sounds/tta_${t.file}.mp3`, kind: 'ambience', source: 'https://tabletopaudio.com/', group: 'Атмосфера / Tabletop Audio' })
    return m
  }, [manifest])

  const save = (next: DemoState) => {
    localStorage.setItem(STORE, JSON.stringify(next))
    setState(next)
  }
  /** как merge_layers на сервере: тот же файл продолжает звучать с прежнего места */
  const putLayers = (layers: Omit<AmbientLayer, 'started_at'>[], mix: string | null) => {
    const now = new Date().toISOString()
    const prev = new Map(state.layers.map((l) => [l.url, l]))
    save({
      ...state,
      mix,
      layers: layers.map((l) => {
        const p = prev.get(l.url)
        return p && p.mode === l.mode ? { ...l, id: p.id, started_at: p.started_at } : { ...l, started_at: now }
      }),
    })
  }
  const layerOf = (s: Sound, x: Partial<AmbientLayer> = {}): Omit<AmbientLayer, 'started_at'> => ({
    id: s.key,
    name: s.name,
    url: s.url,
    mode: s.kind === 'sfx' ? 'random' : 'loop',
    volume: 0.7,
    every_min: 20,
    every_max: 60,
    muted: false,
    ...x,
  })
  const applyMix = (title: string) => {
    const mix = manifest?.mixes.find((m) => m.title === title)
    if (!mix) return
    putLayers(
      mix.layers.flatMap((l) => {
        const s = sounds.get(l.key)
        return s ? [layerOf(s, { volume: l.volume, mode: l.mode ?? 'loop', every_min: l.every?.[0] ?? 20, every_max: l.every?.[1] ?? 60 })] : []
      }),
      title,
    )
  }
  const patch = (id: string, x: Partial<AmbientLayer>) => save({ ...state, layers: state.layers.map((l) => (l.id === id ? { ...l, ...x } : l)) })

  if (err) return <p className="status-line">Нет манифеста: {err}. Сначала запустите в vantageserver «python -m scripts.assets.sound_library».</p>
  if (!manifest) return <p className="status-line">Загружаем манифест…</p>

  const groups = new Map<string, Sound[]>()
  for (const s of sounds.values()) groups.set(s.group, [...(groups.get(s.group) ?? []), s])

  return (
    // --t задаёт размер кнопок пульта: в комнате её ставит стол, здесь — сами
    <div className="ra-board" style={{ maxWidth: 760, margin: '24px auto', overflow: 'visible', ['--t' as string]: '1px' }}>
      <h2>Звуки: проба без сервера</h2>
      <p className="tb-hint">
        Тот же движок, что в комнате. Откройте страницу во второй вкладке: атмосфера и гром должны совпадать. Состояние хранится в localStorage.
      </p>
      {blocked && (
        <button type="button" className="ra-unlock" style={{ alignSelf: 'start' }} onClick={() => engine.current?.resume()}>
          <Volume2 aria-hidden="true" /> Включить звук
        </button>
      )}

      <h4 className="ra-h">
        Атмосферы
        <input type="range" min={0} max={1} step={0.05} value={bus} onChange={(e) => setBus(Number(e.target.value))} aria-label="Громкость" title="Громкость" />
        <button type="button" className="tb-linkbtn" onClick={() => save({ ...state, layers: [], mix: null })}>
          тишина
        </button>
      </h4>
      <div className="ra-mixes">
        {manifest.mixes.map((m) => (
          <span key={m.title} className="ra-mix">
            <button type="button" className={state.mix === m.title ? 'is-on' : ''} onClick={() => applyMix(m.title)}>
              {m.title}
            </button>
          </span>
        ))}
      </div>

      <ul className="ra-layers">
        {state.layers.map((l) => (
          <li key={l.id} className={`ra-layer${l.muted ? ' is-muted' : ''}`}>
            <span className="ra-layer-kind">{l.mode === 'loop' ? <Waves aria-hidden="true" /> : <Shuffle aria-hidden="true" />}</span>
            <span className="ra-layer-name">{l.name}</span>
            {l.mode === 'random' && (
              <span className="ra-every">
                {l.every_min}–{l.every_max}с
              </span>
            )}
            <input type="range" min={0} max={1} step={0.05} value={l.volume} aria-label={`Громкость: ${l.name}`} onChange={(e) => {
                const v = Number(e.target.value)
                engine.current?.live(l.id, v)
                patch(l.id, { volume: v })
              }} />
            <button type="button" className="sc-iconbtn" aria-label="Заглушить" onClick={() => patch(l.id, { muted: !l.muted })}>
              {l.muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
            </button>
            <button type="button" className="sc-iconbtn" aria-label="Убрать" onClick={() => putLayers(state.layers.filter((x) => x.id !== l.id), state.mix)}>
              <X aria-hidden="true" />
            </button>
          </li>
        ))}
        {state.layers.length === 0 && <li className="tb-hint">Тишина. Выберите атмосферу или добавьте слой из библиотеки ниже.</li>}
      </ul>

      <h4 className="ra-h">Библиотека</h4>
      {[...groups].map(([g, list]) => (
        <div key={g} className="ra-find">
          <b style={{ fontSize: 12, opacity: 0.7 }}>{g}</b>
          <ul>
            {list.map((s) => (
              <li key={s.key}>
                <span>
                  {s.name}{' '}
                  <a href={s.source} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: '#f5d06a', opacity: 0.7 }}>
                    источник
                  </a>
                </span>
                <button type="button" className="sc-iconbtn" title="Прослушать один раз" aria-label={`Прослушать ${s.name}`} onClick={() => void new Audio(s.url).play()}>
                  <Play aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="sc-iconbtn"
                  title={s.kind === 'sfx' ? 'В атмосферу: время от времени' : 'В атмосферу: непрерывно'}
                  aria-label={`Добавить слой ${s.name}`}
                  disabled={state.layers.some((l) => l.url === s.url)}
                  onClick={() => putLayers([...state.layers, layerOf(s)], state.mix)}
                >
                  {s.kind === 'sfx' ? <Shuffle aria-hidden="true" /> : <Waves aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
