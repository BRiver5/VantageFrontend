/** Оформление своего профиля: поля над лентой (аватар, имя, обложка, цвет, звание, роли, «о себе», кости) и булавка закрепления */
import { useRef, useState, type CSSProperties } from 'react'
import { Camera, Check, Loader2, Pin, PinOff, Trash2 } from 'lucide-react'
import { uploadMedia, type ProfileAccent, type ProfileRole } from '../api'
import { AvatarEditor } from './OwnProfile'
import { ACCENTS, ROLE_LABEL, SHOW_DICE, type Draft } from './profileLook'
import { Button, Checkbox, IconButton, Slider, TextArea, TextField } from '../ui/kit'

export function PinToggle({ on, full, onClick }: { on: boolean; full: boolean; onClick: () => void }) {
  return (
    <IconButton className="pv-pin" on={on} onClick={onClick} disabled={!on && full} label={on ? 'Открепить' : 'Закрепить в профиле'}>
      {on ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
    </IconButton>
  )
}

function ImagePick({ value, onChange }: { value: string | null; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const upload = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    setErr(null)
    try {
      onChange((await uploadMedia(f)).url)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Не удалось загрузить')
    } finally {
      setBusy(false)
    }
  }
  return (
    <span className="pv-pick">
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void upload(e.target.files?.[0])} />
      <Button size="sm" onClick={() => file.current?.click()} disabled={busy}>
        {busy ? <Loader2 className="it-spin" aria-hidden="true" /> : <Camera aria-hidden="true" />} {value ? 'Заменить' : 'Загрузить'}
      </Button>
      {value && (
        <Button variant="quiet" size="sm" onClick={() => onChange(null)}>
          <Trash2 aria-hidden="true" /> Убрать
        </Button>
      )}
      {err && <span className="pv-err">{err}</span>}
    </span>
  )
}

export function Studio({
  draft,
  setDraft,
  onCancel,
  onSave,
  onDice,
}: {
  draft: Draft
  setDraft: (fn: (d: Draft | null) => Draft | null) => void
  onCancel: () => void
  onSave: () => Promise<void>
  /** перейти на вкладку «Кости» */
  onDice: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d))
  const save = async () => {
    setBusy(true)
    setErr(null)
    try {
      await onSave()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Не удалось сохранить')
      setBusy(false)
    }
  }
  return (
    <section className="pv-studio" aria-label="Оформление профиля">
      <div className="pv-field">
        <span>Аватар</span>
        <span className="pv-studio-ava">
          <AvatarEditor name={draft.display_name.trim() || '?'} />
        </span>
      </div>
      <TextField
        look="plain"
        className="pv-field"
        label="Имя"
        value={draft.display_name}
        maxLength={80}
        onChange={(e) => patch({ display_name: e.target.value })}
      />
      <div className="pv-field">
        <span>Обложка</span>
        <span className="pv-studio-row">
          <ImagePick value={draft.cover_url} onChange={(url) => patch({ cover_url: url, cover_y: 50 })} />
          {draft.cover_url && (
            <Slider className="pv-cover-y" min={0} max={100} value={draft.cover_y} onChange={(v) => patch({ cover_y: v })} label="Кадр обложки" format={null} />
          )}
        </span>
      </div>
      <div className="pv-field">
        <span>Цвет</span>
        <span className="pv-swatches" role="radiogroup" aria-label="Цвет профиля">
          {(Object.keys(ACCENTS) as ProfileAccent[]).map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={draft.accent === a}
              className={`pv-swatch${draft.accent === a ? ' is-on' : ''}`}
              style={{ '--sw': ACCENTS[a].hex } as CSSProperties}
              onClick={() => patch({ accent: a })}
              title={ACCENTS[a].name}
            >
              {draft.accent === a && <Check aria-hidden="true" />}
            </button>
          ))}
        </span>
      </div>
      <TextField look="plain" className="pv-field" label="Звание" value={draft.title} maxLength={48} onChange={(e) => patch({ title: e.target.value })} />
      <div className="pv-field">
        <span>Кто вы</span>
        <span className="pv-studio-row">
          {(Object.keys(ROLE_LABEL) as ProfileRole[]).map((r) => (
            <Checkbox
              key={r}
              className="pv-check"
              checked={draft.roles.includes(r)}
              onChange={(v) => patch({ roles: v ? [...draft.roles, r] : draft.roles.filter((x) => x !== r) })}
            >
              {ROLE_LABEL[r]}
            </Checkbox>
          ))}
        </span>
      </div>
      <label className="pv-field">
        <span>Коротко о себе</span>
        <TextArea rows={2} maxLength={300} value={draft.bio} onChange={(e) => patch({ bio: e.target.value })} />
      </label>
      <label className="pv-field">
        <span>Обо мне</span>
        <TextArea rows={5} maxLength={4000} value={draft.about} onChange={(e) => patch({ about: e.target.value })} />
      </label>
      <div className="pv-field">
        <span>Картинка к «Обо мне»</span>
        <ImagePick value={draft.about_image} onChange={(url) => patch({ about_image: url })} />
      </div>
      <div className="pv-field">
        <span>Кости</span>
        <span className="pv-studio-row">
          <Checkbox className="pv-check" checked={!!draft.dice} onChange={(v) => patch({ dice: v ? SHOW_DICE : null })}>
            Показывать мой набор
          </Checkbox>
          <Button variant="link" onClick={onDice}>
            Настроить кости
          </Button>
        </span>
      </div>
      {err && (
        <p className="pv-err" role="alert">
          {err}
        </p>
      )}
      <footer>
        <Button onClick={onCancel} disabled={busy}>
          Отмена
        </Button>
        <Button variant="primary" onClick={() => void save()} disabled={busy}>
          {busy && <Loader2 className="it-spin" aria-hidden="true" />} Готово
        </Button>
      </footer>
    </section>
  )
}
