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
import { IconButton, Segmented, Slider, TextField } from '../../ui/kit'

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
        <IconButton shape="hex" className="sd-play" label={deck.paused ? 'Играть' : 'Пауза'} title={undefined} onClick={deck.togglePlay}>
          {deck.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </IconButton>
        <b>{title}</b>
        {deck.hasVocals && (
          <IconButton on={deck.vocals} label="Вокал" onClick={() => deck.setVocals(!deck.vocals)}>
            {deck.vocals ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
          </IconButton>
        )}
        {deck.mapName && (
          <IconButton on={deck.bound} label={`Включать на карте «${deck.mapName}»`} onClick={deck.bind}>
            <Link2 aria-hidden="true" />
          </IconButton>
        )}
      </div>
      <Segmented
        label="Режим"
        value={deck.pillar}
        options={PILLARS.map(([k, label]) => ({ value: k, label, disabled: !deck.canPillar(k) }))}
        onChange={deck.setPillar}
      />
      <span className="sd-intensity" style={{ ['--v' as string]: `${pct}%` }}>
        {deck.zones.map((z) => (
          <i key={z} style={{ left: `${z}%` }} aria-hidden="true" />
        ))}
        <Slider
          label="Накал"
          min={0}
          max={100}
          step={1}
          value={deck.intensity}
          format={null}
          onPointerDown={deck.intensityDown}
          onChange={deck.intensityMove}
          onRelease={deck.intensityUp}
          onBlur={deck.intensityUp}
        />
      </span>
      <span className="sd-volume">
        <Volume2 aria-hidden="true" />
        <Slider label="Громкость для всех" min={0} max={1} step={0.05} value={deck.volume} format={null} onChange={deck.volumeMove} onRelease={deck.volumeUp} />
      </span>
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
      <Slider
        label={`Громкость: ${l.name}`}
        min={0}
        max={1}
        step={0.05}
        value={v ?? l.volume}
        format={null}
        onChange={(n) => {
          setV(n)
          deck.layerVolume(l, n, false)
        }}
        onRelease={() => v !== null && (deck.layerVolume(l, v, true), setV(null))}
      />
      <IconButton danger onClick={() => deck.removeLayer(l)} label={`Убрать: ${l.name}`} title={undefined}>
        <X aria-hidden="true" />
      </IconButton>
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
                  <button type="button" className="sd-sound-tile" onClick={() => deck.playPad(p.id)}>
                    <Icon aria-hidden="true" />
                    <span>{p.label}</span>
                  </button>
                </span>
              )
            })}
          </div>
        </section>
      )}

      <TextField
        size="sm"
        icon={<Search aria-hidden="true" />}
        value={q}
        placeholder="Найти звук"
        onChange={(e) => setQ(e.target.value)}
        aria-label="Поиск звука"
        end={
          q && (
            <IconButton label="Очистить" title={undefined} onClick={() => setQ('')}>
              <X aria-hidden="true" />
            </IconButton>
          )
        }
      />
      {extraMixes.length > 0 && (
        <section className="sd-sounds">
          <h5>Наборы</h5>
          <div>
            {extraMixes.map((m) => (
              <span key={m.id} className="sd-sound">
                <button type="button" className="sd-sound-tile" onClick={() => deck.addMix(m)}>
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
                  <button type="button" className="sd-sound-tile" aria-pressed={g.kind === 'ambience' ? on : undefined} onClick={() => deck.toggle(g)}>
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
