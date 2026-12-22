/**
 * Страница «Спутники»: фамильяр, зверь, ездовое, призванные. Карточка — мини-статблок
 * с хитами; добавить можно из бестиария (и своих монстров) или пустого.
 * Без onChange — только просмотр (чужой лист).
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Heart, Loader2, PawPrint, PencilLine, Plus, Shield, Trash2 } from 'lucide-react'
import type { Companion, CompanionKind } from '../../../types/character'
import { getOne, type Creature } from '../../../api'
import { CreaturePicker } from '../../../tools/CreaturePicker'
import { statblockHref } from '../../../tools/trackerBridge'
import { abilityMod, signed } from '../../../homebrew/model'
import {
  COMPANION_KINDS,
  MAX_COMPANIONS,
  SCORE_KEYS,
  SCORE_LABEL,
  blankCompanion,
  companionFromCreature,
  companionHp,
  companionTemp,
  editCompanion,
  kindLabel,
} from '../../companions'
import { Button, CloseButton, Segmented, Select, TextArea, TextField, buttonClass } from '../../../ui/kit'

export function CompanionsTab({ list, onChange }: { list: Companion[]; onChange?: (list: Companion[]) => void }) {
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState<CompanionKind>('familiar')
  const [busy, setBusy] = useState(false)
  const full = list.length >= MAX_COMPANIONS

  /** Из поиска приходит урезанная запись — полный статблок (особенности, действия) берём отдельно */
  const pick = async (cr: Creature, count: number) => {
    if (busy || !onChange) return
    setBusy(true)
    let whole = cr
    if (!cr.id.startsWith('hb:')) {
      try {
        whole = await getOne<Creature>('creatures', cr.id)
      } catch {
        // без сети — снимок из того, что есть
      }
    }
    // «Призыв животных» — несколько одинаковых: нумеруем
    const n = Math.max(1, Math.min(count, MAX_COMPANIONS - list.length))
    const added = Array.from({ length: n }, () => companionFromCreature(whole, kind)).map((x, i) => (n > 1 ? { ...x, name: `${x.name} ${i + 1}` } : x))
    onChange([...list, ...added])
    setBusy(false)
    setAdding(false)
  }
  const update = (id: string, fn: (c: Companion) => Companion) => onChange?.(list.map((c) => (c.id === id ? fn(c) : c)))
  const remove = (c: Companion) => {
    if (confirm(`Убрать спутника «${c.name}»?`)) onChange?.(list.filter((x) => x.id !== c.id))
  }

  return (
    <div className="cmp-page">
      {list.length === 0 && (
        <p className="cmp-empty">
          <PawPrint aria-hidden="true" />
          {onChange ? 'Фамильяр, зверь следопыта, ездовое животное или призванное существо — их хиты и действия под рукой.' : 'Спутников нет.'}
        </p>
      )}
      <div className="cmp-grid">
        {list.map((c) => (
          <CompanionCard key={c.id} c={c} onChange={onChange ? (fn) => update(c.id, fn) : undefined} onRemove={onChange ? () => remove(c) : undefined} />
        ))}
      </div>

      {onChange && !full && (
        <div className="cmp-add">
          {!adding ? (
            <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" /> Добавить спутника
            </Button>
          ) : (
            <div className="cmp-add-box">
              <div className="cmp-add-head">
                <Segmented
                  className="cmp-kinds"
                  label="Кто это"
                  value={kind}
                  onChange={setKind}
                  options={COMPANION_KINDS.map((k) => ({ value: k.key, label: k.label }))}
                />
                {busy && <Loader2 className="it-spin" aria-label="Добавляем…" />}
                <CloseButton onClick={() => setAdding(false)} />
              </div>
              <CreaturePicker
                onPick={(cr, count) => void pick(cr, count)}
                status={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onChange([...list, blankCompanion(kind)])
                      setAdding(false)
                    }}
                  >
                    <PencilLine aria-hidden="true" /> Пустой — заполню сам
                  </Button>
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function CompanionCard({ c, onChange, onRemove }: { c: Companion; onChange?: (fn: (c: Companion) => Companion) => void; onRemove?: () => void }) {
  const [amount, setAmount] = useState('')
  const [editing, setEditing] = useState(false)
  const n = Math.floor(Number(amount))
  const ok = amount.trim() !== '' && Number.isFinite(n) && n > 0
  const hit = (fn: (c: Companion) => Companion) => {
    onChange?.(fn)
    setAmount('')
  }
  const pct = Math.round((Math.max(0, c.hp) / c.hp_max) * 100)
  const state = c.hp === 0 ? 'is-down' : pct <= 50 ? 'is-hurt' : ''
  const scores = SCORE_KEYS.filter((k) => c.scores[k] != null)
  const set = (patch: Partial<Companion>) => onChange?.((x) => editCompanion(x, patch))

  return (
    <article className={`cmp-card ${state}`}>
      <header className="cmp-head">
        {c.image ? <img className="cmp-pic" src={c.image} alt="" loading="lazy" /> : <span className="cmp-pic is-empty"><PawPrint aria-hidden="true" /></span>}
        <div className="cmp-title">
          {editing ? (
            <NameInput value={c.name} onCommit={(name) => set({ name })} />
          ) : (
            <h3>{c.name}</h3>
          )}
          <p>
            <span className="cmp-kind">{kindLabel(c.kind)}</span>
            {[c.size, c.creature_type].filter(Boolean).join(' ')}
          </p>
        </div>
        <span className="cmp-ac" title="Класс доспеха">
          <Shield aria-hidden="true" />
          {editing ? (
            <TextField look="plain" size="sm" type="number" min={0} max={60} value={c.ac} aria-label="КД" onChange={(e) => set({ ac: Number(e.target.value) })} />
          ) : (
            c.ac
          )}
        </span>
      </header>

      <div className="cmp-hp">
        <div className="cmp-hp-line">
          <Heart aria-hidden="true" />
          <strong>{c.hp}</strong>
          <span>/</span>
          {editing ? (
            <TextField look="plain" size="sm" type="number" min={1} max={5000} value={c.hp_max} aria-label="Максимум хитов" onChange={(e) => set({ hp_max: Number(e.target.value) })} />
          ) : (
            <span>{c.hp_max}</span>
          )}
          {c.temp_hp > 0 && <em title="Временные хиты">+{c.temp_hp}</em>}
          {c.hp === 0 && <b className="cmp-down">без сознания</b>}
        </div>
        <div className="cmp-bar" aria-hidden="true">
          <i style={{ width: `${pct}%` }} />
        </div>
        {onChange && (
          <div className="cmp-hp-ctl">
            <TextField
              look="plain"
              size="sm"
              type="number"
              min={1}
              inputMode="numeric"
              placeholder="хиты"
              value={amount}
              aria-label={`Сколько хитов: ${c.name}`}
              onChange={(e) => setAmount(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && ok) hit((x) => companionHp(x, -n))
              }}
            />
            <Button variant="secondary" size="sm" danger disabled={!ok} onClick={() => hit((x) => companionHp(x, -n))}>
              Урон
            </Button>
            <Button variant="secondary" size="sm" disabled={!ok} onClick={() => hit((x) => companionHp(x, n))}>
              Лечение
            </Button>
            <Button variant="secondary" size="sm" disabled={!ok} onClick={() => hit((x) => companionTemp(x, n))} title="Временные хиты">
              Врем.
            </Button>
            <Button variant="secondary" size="sm" disabled={c.hp === c.hp_max && c.temp_hp === 0} onClick={() => onChange((x) => ({ ...x, hp: x.hp_max, temp_hp: 0 }))} title="Полные хиты">
              Полные
            </Button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="cmp-edit">
          <TextField look="plain" size="sm" label="Скорость" value={c.speed} maxLength={160} onChange={(e) => set({ speed: e.target.value })} />
          <TextField look="plain" size="sm" label="Чувства" value={c.senses} maxLength={240} onChange={(e) => set({ senses: e.target.value })} />
          <label className="ui-field ui-field--plain ui-field--sm">
            <span>Вид</span>
            <Select size="sm" label="Вид" value={c.kind} options={COMPANION_KINDS.map((k) => ({ value: k.key, label: k.label }))} onChange={(kind) => set({ kind })} />
          </label>
        </div>
      ) : (
        (c.speed || c.senses) && (
          <p className="cmp-meta">
            {c.speed && <span>Скорость {c.speed}</span>}
            {c.senses && <span>{c.senses}</span>}
          </p>
        )
      )}

      {scores.length > 0 && (
        <dl className="cmp-scores">
          {scores.map((k) => (
            <div key={k}>
              <dt>{SCORE_LABEL[k]}</dt>
              <dd>
                {c.scores[k]} <small>{signed(abilityMod(c.scores[k] as number))}</small>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {(c.features.length > 0 || c.actions.length > 0) && (
        <details className="cmp-traits">
          <summary>Особенности и действия</summary>
          {c.features.map((t, i) => (
            <p key={`f${i}`}>
              <b>{t.name}.</b> {t.description}
            </p>
          ))}
          {c.actions.length > 0 && <h4>Действия</h4>}
          {c.actions.map((t, i) => (
            <p key={`a${i}`}>
              <b>{t.name}.</b> {t.description}
            </p>
          ))}
        </details>
      )}

      {editing ? (
        <label className="ui-field cmp-notes">
          <span>Заметки</span>
          <TextArea rows={3} maxLength={4000} value={c.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
      ) : (
        c.notes && <p className="cmp-notes-text">{c.notes}</p>
      )}

      <footer className="cmp-foot">
        {c.source_ref && (
          <Link to={statblockHref(c.source_ref)} className={buttonClass({ size: 'sm' })} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" /> Статблок
          </Link>
        )}
        {onChange && (
          <Button variant={editing ? 'primary' : 'secondary'} size="sm" onClick={() => setEditing((v) => !v)}>
            <PencilLine aria-hidden="true" /> {editing ? 'Готово' : 'Править'}
          </Button>
        )}
        {onRemove && (
          <Button variant="secondary" size="sm" danger onClick={onRemove} aria-label={`Убрать ${c.name}`}>
            <Trash2 aria-hidden="true" />
          </Button>
        )}
      </footer>
    </article>
  )
}

/** Имя правится локально и сохраняется при уходе с поля: пустое не отправляем */
function NameInput({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  const commit = () => {
    const v = draft.trim()
    if (v && v !== value) onCommit(v)
    else setDraft(value)
  }
  return (
    <TextField
      look="plain"
      size="sm"
      className="cmp-name-input"
      value={draft}
      maxLength={120}
      aria-label="Имя"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
