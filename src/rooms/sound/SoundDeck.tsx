/**
 * Раздел «Звуки» колонки мастера. Сверху то, что звучит: пуск/пауза, режим,
 * накал, громкость, вокал. Ниже пресеты (музыка + атмосфера к ней), звуки
 * фоном, закреплённые и вся библиотека звуков с поиском.
 */
import { useState } from 'react'
import { AudioWaveform, Link2, Mic, MicOff, Pause, Pin, Play, Search, Volume2, X } from 'lucide-react'
import type { Pillar } from '../../types/music'
import { presetMixes, presetOf } from './presets'
import { shortCategory, soundIcon } from './soundIcons'
import { useSoundDeck, type SoundDeck, type SoundGroup } from './useSoundDeck'

const PILLARS: [Pillar, string][] = [
  ['explore', 'Исследование'],
  ['combat', 'Бой'],
  ['victory', 'Победа'],
]

/* ---------- что звучит ---------- */

function NowPlaying({ deck }: { deck: SoundDeck }) {
  const pct = Math.round(deck.intensity)
  const title = deck.current ? presetOf(deck.current).title : (deck.view?.title ?? '')
  return (
    <section className="sd-now" aria-label="Сейчас звучит">
      <div className="sd-now-head">
        <button type="button" className="sd-play" aria-label={deck.paused ? 'Играть' : 'Пауза'} onClick={deck.togglePlay}>
          {deck.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
        <b>{title}</b>
        {deck.hasVocals && (
          <button
            type="button"
            className={`sd-icon${deck.vocals ? ' is-on' : ''}`}
            aria-pressed={deck.vocals}
            aria-label="Вокал"
            title="Вокал"
            onClick={() => deck.setVocals(!deck.vocals)}
          >
            {deck.vocals ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
          </button>
        )}
        {deck.mapName && (
          <button
            type="button"
            className={`sd-icon${deck.bound ? ' is-on' : ''}`}
            aria-pressed={deck.bound}
            aria-label={`Включать на карте «${deck.mapName}»`}
            title={`Включать на карте «${deck.mapName}»`}
            onClick={deck.bind}
          >
            <Link2 aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="sd-pillars" role="group" aria-label="Режим">
        {PILLARS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={deck.pillar === k ? 'is-on' : ''}
            aria-pressed={deck.pillar === k}
            disabled={!deck.canPillar(k)}
            onClick={() => deck.setPillar(k)}
          >
            {label}
          </button>
        ))}
      </div>
      <span className="sd-intensity" style={{ ['--v' as string]: `${pct}%` }}>
        {deck.zones.map((z) => (
          <i key={z} style={{ left: `${z}%` }} aria-hidden="true" />
        ))}
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={deck.intensity}
          aria-label="Накал"
          onPointerDown={deck.intensityDown}
          onChange={(e) => deck.intensityMove(Number(e.target.value))}
          onPointerUp={deck.intensityUp}
          onKeyUp={deck.intensityUp}
          onBlur={deck.intensityUp}
        />
      </span>
      <label className="sd-volume" style={{ ['--v' as string]: `${Math.round(deck.volume * 100)}%` }}>
        <Volume2 aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={deck.volume}
          aria-label="Громкость для всех"
          onChange={(e) => deck.volumeMove(Number(e.target.value))}
          onPointerUp={deck.volumeUp}
          onKeyUp={deck.volumeUp}
        />
      </label>
    </section>
  )
}

/* ---------- фоном ---------- */

function LayerRow({ deck, l }: { deck: SoundDeck; l: SoundDeck['layers'][number] }) {
  const [v, setV] = useState<number | null>(null)
  const Icon = soundIcon(deck.sounds.find((g) => g.title === l.name)?.icon)
  return (
    <li>
      <Icon aria-hidden="true" />
      <span>{l.name}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={v ?? l.volume}
        aria-label={`Громкость: ${l.name}`}
        onChange={(e) => {
          setV(Number(e.target.value))
          deck.layerVolume(l, Number(e.target.value), false)
        }}
        onPointerUp={() => v !== null && (deck.layerVolume(l, v, true), setV(null))}
        onKeyUp={() => v !== null && (deck.layerVolume(l, v, true), setV(null))}
      />
      <button type="button" onClick={() => deck.removeLayer(l)} aria-label={`Убрать: ${l.name}`}>
        <X aria-hidden="true" />
      </button>
    </li>
  )
}

/* ---------- раздел ---------- */

export function SoundPanel() {
  const deck = useSoundDeck()
  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  const groups = new Map<string, SoundGroup[]>()
  for (const g of deck.sounds) {
    if (query && !g.title.toLowerCase().includes(query)) continue
    const c = shortCategory(g.category)
    groups.set(c, [...(groups.get(c) ?? []), g])
  }
  // атмосферы из одного звука уже есть среди звуков, а атмосферы пресетов — в пресетах
  const inPresets = presetMixes(deck.packs)
  const extraMixes = deck.mixes.filter((m) => m.layers.length > 1 && !inPresets.has(m.title) && (!query || m.title.toLowerCase().includes(query)))

  return (
    <div className="sd-panel">
      {deck.error && <p className="tb-err">{deck.error}</p>}
      {deck.on && <NowPlaying deck={deck} />}

      <div className="sd-presets">
        {deck.packs.map((p) => {
          const pr = presetOf(p)
          const Icon = pr.icon
          const active = deck.on && deck.current?.id === p.id
          return (
            <button key={p.id} type="button" className={`sd-preset${active ? ' is-on' : ''}`} aria-pressed={active} onClick={() => deck.choose(p)}>
              <Icon aria-hidden="true" />
              <span>{pr.title}</span>
            </button>
          )
        })}
      </div>

      {deck.layers.length > 0 && (
        <section className="sd-sounds">
          <h5>Фоном</h5>
          <ul className="sd-layers">
            {deck.layers.map((l) => (
              <LayerRow key={l.id} deck={deck} l={l} />
            ))}
          </ul>
        </section>
      )}

      {deck.pads.length > 0 && (
        <section className="sd-sounds">
          <h5>Под рукой</h5>
          <div>
            {deck.pads.map((p) => {
              const Icon = soundIcon(p.icon)
              return (
                <span key={p.id} className="sd-sound">
                  <button type="button" onClick={() => deck.playPad(p.id)}>
                    <Icon aria-hidden="true" />
                    <span>{p.label}</span>
                  </button>
                </span>
              )
            })}
          </div>
        </section>
      )}

      <label className="sd-search">
        <Search aria-hidden="true" />
        <input value={q} placeholder="Найти звук" onChange={(e) => setQ(e.target.value)} aria-label="Поиск звука" />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label="Очистить">
            <X aria-hidden="true" />
          </button>
        )}
      </label>
      {extraMixes.length > 0 && (
        <section className="sd-sounds">
          <h5>Наборы</h5>
          <div>
            {extraMixes.map((m) => (
              <span key={m.id} className="sd-sound">
                <button type="button" onClick={() => deck.addMix(m)}>
                  <AudioWaveform aria-hidden="true" />
                  <span>{m.title}</span>
                </button>
              </span>
            ))}
          </div>
        </section>
      )}
      {[...groups].map(([cat, list]) => (
        <section key={cat} className="sd-sounds">
          <h5>{cat}</h5>
          <div>
            {list.map((g) => {
              const Icon = soundIcon(g.icon)
              const on = deck.isOn(g)
              const pinned = deck.pinned(g)
              return (
                <span key={g.key} className={`sd-sound${on ? ' is-on' : ''}${g.kind === 'ambience' ? ' is-loop' : ''}`}>
                  <button type="button" aria-pressed={g.kind === 'ambience' ? on : undefined} onClick={() => deck.toggle(g)}>
                    <Icon aria-hidden="true" />
                    <span>{g.title}</span>
                  </button>
                  {g.kind === 'sfx' && (
                    <button
                      type="button"
                      className={`sd-pin${pinned ? ' is-on' : ''}`}
                      aria-pressed={pinned}
                      aria-label={`Под рукой: ${g.title}`}
                      title="Под рукой"
                      onClick={() => deck.pin(g)}
                    >
                      <Pin aria-hidden="true" />
                    </button>
                  )}
                </span>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
