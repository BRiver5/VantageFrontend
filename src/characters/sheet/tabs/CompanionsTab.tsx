/**
 * Страница «Спутники»: фамильяр, зверь, ездовое, призванные. Карточка — мини-статблок
 * с хитами; добавить можно из бестиария (и своих монстров) или пустого.
 * Без onChange — только просмотр (чужой лист).
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Heart, Loader2, PawPrint, PencilLine, Plus, Shield, Trash2, X } from 'lucide-react'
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
            <button type="button" className="it-btn is-main" onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" /> Добавить спутника
            </button>
          ) : (
            <div className="cmp-add-box">
              <div className="cmp-add-head">
                <div className="cmp-kinds" role="group" aria-label="Кто это">
                  {COMPANION_KINDS.map((k) => (
                    <button key={k.key} type="button" className={kind === k.key ? 'is-on' : ''} aria-pressed={kind === k.key} onClick={() => setKind(k.key)}>
                      {k.label}
                    </button>
                  ))}
                </div>
                {busy && <Loader2 className="it-spin" aria-label="Добавляем…" />}
                <button type="button" className="it-btn" onClick={() => setAdding(false)} aria-label="Закрыть">
                  <X aria-hidden="true" />
                </button>
              </div>
              <CreaturePicker
                onPick={(cr, count) => void pick(cr, count)}
                status={
                  <button
                    type="button"
                    className="it-btn"
                    onClick={() => {
                      onChange([...list, blankCompanion(kind)])
                      setAdding(false)
                    }}
                  >
                    <PencilLine aria-hidden="true" /> Пустой — заполню сам
                  </button>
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
          {editing ? <input type="number" min={0} max={60} value={c.ac} aria-label="КД" onChange={(e) => set({ ac: Number(e.target.value) })} /> : c.ac}
        </span>
      </header>

      <div className="cmp-hp">
        <div className="cmp-hp-line">
          <Heart aria-hidden="true" />
          <strong>{c.hp}</strong>
          <span>/</span>
          {editing ? (
            <input type="number" min={1} max={5000} value={c.hp_max} aria-label="Максимум хитов" onChange={(e) => set({ hp_max: Number(e.target.value) })} />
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
            <input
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
            <button type="button" className="it-btn is-danger" disabled={!ok} onClick={() => hit((x) => companionHp(x, -n))}>
              Урон
            </button>
            <button type="button" className="it-btn" disabled={!ok} onClick={() => hit((x) => companionHp(x, n))}>
              Лечение
            </button>
            <button type="button" className="it-btn" disabled={!ok} onClick={() => hit((x) => companionTemp(x, n))} title="Временные хиты">
              Врем.
            </button>
            <button type="button" className="it-btn" disabled={c.hp === c.hp_max && c.temp_hp === 0} onClick={() => onChange((x) => ({ ...x, hp: x.hp_max, temp_hp: 0 }))} title="Полные хиты">
              Полные
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="cmp-edit">
          <label className="it-field">
            <span>Скорость</span>
            <input value={c.speed} maxLength={160} onChange={(e) => set({ speed: e.target.value })} />
          </label>
          <label className="it-field">
            <span>Чувства</span>
            <input value={c.senses} maxLength={240} onChange={(e) => set({ senses: e.target.value })} />
          </label>
          <label className="it-field">
            <span>Вид</span>
            <select value={c.kind} onChange={(e) => set({ kind: e.target.value as CompanionKind })}>
              {COMPANION_KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.label}
                </option>
              ))}
            </select>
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
        <label className="it-field cmp-notes">
          <span>Заметки</span>
          <textarea rows={3} maxLength={4000} value={c.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
      ) : (
        c.notes && <p className="cmp-notes-text">{c.notes}</p>
      )}

      <footer className="cmp-foot">
        {c.source_ref && (
          <Link to={statblockHref(c.source_ref)} className="it-btn" target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" /> Статблок
          </Link>
        )}
        {onChange && (
          <button type="button" className={`it-btn${editing ? ' is-main' : ''}`} onClick={() => setEditing((v) => !v)}>
            <PencilLine aria-hidden="true" /> {editing ? 'Готово' : 'Править'}
          </button>
        )}
        {onRemove && (
          <button type="button" className="it-btn is-danger" onClick={onRemove} aria-label={`Убрать ${c.name}`}>
            <Trash2 aria-hidden="true" />
          </button>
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
    <input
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
