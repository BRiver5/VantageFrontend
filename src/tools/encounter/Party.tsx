/** Сложность боя: колонка партии — группы героев, герои из листов, счётчики. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Loader2, Minus, Plus, RefreshCw, UserRound, UsersRound, X } from 'lucide-react'

import { getSheet, imageVariant, listMyCharacters, type Character } from '../../api'
import type { EngineWeaponAttack } from '../../types/character'
import { useAuth } from '../../auth/AuthContext'
import { parsePortrait } from '../../characters/portrait'
import { mergeWeaponAttacks } from '../../characters/sheetView'
import { Img } from '../../media'
import { heroSnapshot } from '../combatSim'
import { useAsync } from '../../hooks/useAsync'
import { heroesWord, memberKey, newId, type Member, type PartyRow } from './model'

/* ---------- партия ---------- */

export type SetMembers = (fn: (list: Member[]) => Member[]) => void

/** Партия: герои из листов и безымянные герои одним списком; новые — в конец, прямо над кнопками */
export function PartyColumn({ members, setMembers, total }: { members: Member[]; setMembers: SetMembers; total: number }) {
  const [picking, setPicking] = useState(false)
  const patch = (id: string, p: Partial<PartyRow>) => setMembers((list) => list.map((m) => (m.kind === 'group' && m.id === id ? { ...m, ...p } : m)))
  const remove = (key: string) => setMembers((list) => list.filter((m) => memberKey(m) !== key))
  const lastLevel = () => {
    const last = members[members.length - 1]
    return last ? (last.kind === 'hero' ? last.hero.level : last.level) : 3
  }
  const lockLast = members.length === 1
  return (
    <section className="en-col" aria-label="Партия">
      <h2 className="en-col-title">
        <UsersRound aria-hidden="true" /> Партия
        <small>{total}</small>
      </h2>

      <ul className="en-rows">
        {members.map((m) => {
          const key = memberKey(m)
          if (m.kind === 'hero') {
            const h = m.hero
            return (
              <li key={key} className="en-row">
                <span className="it-avatar is-hero" aria-hidden="true">
                  {h.image ? <Img src={imageVariant(h.image, 'low')} alt="" loading="lazy" /> : <UserRound />}
                </span>
                <span className="en-row-who">
                  <b>{h.name}</b>
                  <span className="it-meta">
                    <span>{h.level} ур.</span>
                    <span>КД {h.ac}</span>
                    <span>{h.hp} хитов</span>
                    {!h.classes && <span className="en-stale">обновите из листа</span>}
                  </span>
                </span>
                <button
                  type="button"
                  className="en-row-x"
                  onClick={() => remove(key)}
                  disabled={lockLast}
                  title="Убрать из партии"
                  aria-label={`Убрать ${h.name}`}
                >
                  <X aria-hidden="true" />
                </button>
              </li>
            )
          }
          return (
            <li key={key} className="en-row is-group">
              <span className="it-avatar" aria-hidden="true">
                <UserRound />
              </span>
              <span className="en-row-who en-group">
                <Stepper value={m.count} min={1} max={20} label="Число героев" onChange={(count) => patch(m.id, { count })} />
                <span>{heroesWord(m.count)}</span>
                <Stepper value={m.level} min={1} max={20} label="Уровень" onChange={(level) => patch(m.id, { level })} />
                <span>уровня</span>
              </span>
              <button type="button" className="en-row-x" onClick={() => remove(key)} disabled={lockLast} title="Убрать" aria-label="Убрать героев">
                <X aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>

      <div className="en-col-add">
        <button type="button" className="it-btn" onClick={() => setMembers((list) => [...list, { kind: 'group', id: newId(), count: 1, level: lastLevel() }])}>
          <Plus aria-hidden="true" /> Герой
        </button>
        <button type="button" className={`it-btn${picking ? ' is-main' : ''}`} onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
          <UserRound aria-hidden="true" /> Мои герои <ChevronDown aria-hidden="true" className={picking ? 'is-flipped' : ''} />
        </button>
      </div>
      {picking && <SheetHeroPicker members={members} setMembers={setMembers} />}
    </section>
  )
}

/** Свои персонажи: щелчок — в партию, повторный — обновить числа из листа */
export function SheetHeroPicker({ members, setMembers }: { members: Member[]; setMembers: SetMembers }) {
  const { user, ready } = useAuth()
  const [chars, setChars] = useState<Character[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useAsync(
    [user],
    () => {
      if (!user) return
      return listMyCharacters()
    },
    setChars,
    () => setError('Не удалось загрузить персонажей'),
  )

  const add = async (ch: Character) => {
    setBusy(ch.id)
    setError(null)
    try {
      const sheet = await getSheet(ch.id)
      const snap = heroSnapshot({
        characterId: ch.id,
        name: ch.character_name,
        image: parsePortrait(ch.avatar_url).src,
        level: ch.classes.reduce((n, cl) => n + (cl.level ?? 0), 0),
        values: sheet.values,
        attacks: mergeWeaponAttacks(ch.attacks ?? [], sheet.values['char.attacks.weapons'] as EngineWeaponAttack[] | undefined),
        slots: sheet.slots,
      })
      // уже в партии — обновить на месте, новый — в конец списка
      setMembers((list) =>
        list.some((m) => m.kind === 'hero' && m.hero.characterId === ch.id)
          ? list.map((m) => (m.kind === 'hero' && m.hero.characterId === ch.id ? { kind: 'hero', hero: snap } : m))
          : [...list, { kind: 'hero', hero: snap }],
      )
    } catch {
      setError('Не удалось прочитать лист персонажа')
    } finally {
      setBusy(null)
    }
  }

  if (!ready) return null
  if (!user)
    return (
      <p className="it-note">
        <Link to="/login">Войдите</Link>, чтобы взять своих персонажей: уровень, хиты, КД и атаки подтянутся из листа.
      </p>
    )
  if (error) return <p className="it-note is-error">{error}</p>
  if (!chars) return <p className="it-note">Загружаем…</p>
  if (!chars.length)
    return (
      <p className="it-note">
        Персонажей пока нет — <Link to="/characters/new">создать героя</Link>.
      </p>
    )
  const inParty = new Set(members.flatMap((m) => (m.kind === 'hero' ? [m.hero.characterId] : [])))
  return (
    <ul className="it-results en-hero-pick">
      {chars.map((ch) => {
        const img = parsePortrait(ch.avatar_url).src
        const here = inParty.has(ch.id)
        const level = ch.classes.reduce((n, cl) => n + (cl.level ?? 0), 0)
        return (
          <li key={ch.id}>
            <button
              type="button"
              className={`it-result${here ? ' is-here' : ''}`}
              onClick={() => void add(ch)}
              disabled={busy === ch.id}
              title={here ? 'Обновить из листа' : 'В партию'}
            >
              <span className="it-avatar is-hero" aria-hidden="true">
                {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : <UserRound />}
              </span>
              <span className="it-result-text">
                <b>{ch.character_name || 'Без имени'}</b>
                <small>{here ? 'в партии — обновить из листа' : level ? `${level} уровень` : 'герой'}</small>
              </span>
              {busy === ch.id ? (
                <Loader2 className="it-spin" aria-hidden="true" />
              ) : here ? (
                <RefreshCw className="it-result-add" aria-hidden="true" />
              ) : (
                <Plus className="it-result-add" aria-hidden="true" />
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function Stepper({ value, min, max, label, onChange }: { value: number; min: number; max: number; label: string; onChange: (n: number) => void }) {
  return (
    <span className="it-stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Меньше">
        <Minus aria-hidden="true" />
      </button>
      <b aria-live="polite">{value}</b>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Больше">
        <Plus aria-hidden="true" />
      </button>
    </span>
  )
}
