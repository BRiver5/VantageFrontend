/** Свойства звука местности в конструкторе: источник, радиус, громкость, стены, темнота */
import { useState } from 'react'
import { Search, Trash2, Upload } from 'lucide-react'
import { assetTitle, searchAssets, uploadAsset, type Asset } from '../assets'
import type { SoundInput } from '../layers/api'
import type { MapSound } from '../layers/types'
import { useDelayedEffect } from '../../hooks/useDelayedEffect'
import { Button, Checkbox, Slider, TextField, buttonClass } from '../../ui/kit'
import { Num, Pick } from '../../scene-editor/fields'

/** выбор звука: библиотека (фоновые звуки) или свой файл */
function SourcePicker({ onPick }: { onPick: (a: Asset) => void }) {
  const [q, setQ] = useState('')
  const [list, setList] = useState<Asset[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useDelayedEffect(250, [q], () => {
    let alive = true
    searchAssets({ kind: 'ambience', q: q.trim(), limit: 10 }).then(
      (r) => alive && setList(r.items),
      () => alive && setList([]),
    )
    return () => {
      alive = false
    }
  })
  return (
    <div className="ly-source">
      <TextField
        look="plain"
        size="sm"
        icon={<Search aria-hidden="true" />}
        value={q}
        placeholder="Река, костёр, ветер…"
        onChange={(e) => setQ(e.target.value)}
        aria-label="Поиск звука"
      />
      <ul>
        {list.map((a) => (
          <li key={a.id}>
            <button type="button" className="ly-source-row" onClick={() => onPick(a)}>
              {assetTitle(a)}
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="ly-hint">В библиотеке ничего не нашлось — загрузите свой файл</li>}
      </ul>
      <label className={`${buttonClass({ variant: 'quiet' })} ly-upload${busy ? ' is-busy' : ''}`}>
        <Upload aria-hidden="true" /> {busy ? 'загружаем…' : 'Свой файл'}
        <input
          type="file"
          accept="audio/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            setBusy(true)
            setErr(null)
            try {
              onPick(await uploadAsset(f, 'ambience'))
            } catch (x) {
              setErr(x instanceof Error ? x.message : 'Не загрузилось')
            } finally {
              setBusy(false)
            }
          }}
        />
      </label>
      {err && <p className="ly-hint is-err">{err}</p>}
    </div>
  )
}

export function NewSoundProps({ onPick, onCancel }: { onPick: (body: SoundInput) => void; onCancel: () => void }) {
  return (
    <section className="ly-props">
      <h3>Новый звук</h3>
      <p className="ly-hint">Выберите, что будет звучать в этой точке.</p>
      <SourcePicker onPick={(a) => onPick({ asset_id: a.id, name: assetTitle(a) })} />
      <Button variant="quiet" onClick={onCancel}>
        Отмена
      </Button>
    </section>
  )
}

const DARK_PRESETS: { id: string; label: string; v: MapSound['darkness'] }[] = [
  { id: 'always', label: 'всегда', v: null },
  { id: 'day', label: 'только днём', v: { min: 0, max: 0.25 } },
  { id: 'dusk', label: 'в сумерки и ночью', v: { min: 0.5, max: 1 } },
  { id: 'night', label: 'только ночью', v: { min: 0.75, max: 1 } },
]

export function SoundProps({ sound, onChange, onRemove }: { sound: MapSound; onChange: (patch: SoundInput) => void; onRemove: () => void }) {
  const [swap, setSwap] = useState(false)
  const [name, setName] = useState(sound.name)
  const preset = DARK_PRESETS.find((p) => JSON.stringify(p.v) === JSON.stringify(sound.darkness))?.id ?? 'custom'
  return (
    <section className="ly-props">
      <h3>Звук местности</h3>
      <Num label="Название" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} onBlur={() => name !== sound.name && onChange({ name })} />
      <p className="ly-hint">
        Звучит: {sound.name || sound.url.split('/').pop()}{' '}
        <Button variant="link" onClick={() => setSwap((v) => !v)}>
          {swap ? 'оставить' : 'заменить'}
        </Button>
      </p>
      {swap && (
        <SourcePicker
          onPick={(a) => {
            setSwap(false)
            setName(assetTitle(a))
            onChange({ asset_id: a.id, name: assetTitle(a) })
          }}
        />
      )}
      <Num
        label="Радиус, фт"
        type="number"
        min={5}
        max={1000}
        step={5}
        value={sound.radius_ft}
        onChange={(e) => Number(e.target.value) > 0 && onChange({ radius_ft: Number(e.target.value) })}
      />
      <Slider showLabel label="Громкость" min={0} max={1} step={0.05} value={sound.volume} format={null} onChange={(volume) => onChange({ volume })} />
      <Checkbox checked={sound.easing} onChange={(v) => onChange({ easing: v })}>
        тише к краю
      </Checkbox>
      <Checkbox checked={sound.walls} onChange={(v) => onChange({ walls: v })}>
        глушится стенами
      </Checkbox>
      <Pick
        label="Звучит"
        value={preset}
        options={[...DARK_PRESETS.map((p) => ({ value: p.id, label: p.label })), ...(preset === 'custom' ? [{ value: 'custom', label: 'своя темнота' }] : [])]}
        onChange={(v) => onChange({ darkness: DARK_PRESETS.find((p) => p.id === v)?.v ?? null })}
      />
      <Checkbox checked={sound.enabled} onChange={(v) => onChange({ enabled: v })}>
        включён (выключенный игроки не получают)
      </Checkbox>
      <Button variant="quiet" danger onClick={onRemove}>
        <Trash2 aria-hidden="true" /> Убрать звук
      </Button>
    </section>
  )
}
