/**
 * Вкладка «Кости» в профиле. Сверху — кубик в 3D (летающая кость, ProfileDice) и что с ним можно
 * сделать; под ним витрина — до 5 избранных наборов — и вся коллекция. В витрине и коллекции
 * не сцены, а снимки наборов (portrait.ts): нажали на снимок — набор встаёт сверху в 3D.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EyeOff } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import {
  ACCESS_NOT_SAVED,
  accessApplied,
  createDesign,
  listDesigns,
  setDesignAccess,
  setDesignPortrait,
  type DesignRecord,
  type DesignVisibility,
} from '../dice/design/api'
import { DceError, decodeDce, downloadDce, pickDceFile } from '../dice/design/dce'
import { needsPortrait } from '../dice/design/portraitUrl'
import SetPortrait from '../dice/design/SetPortrait'
import { hasDie, type ProfileDiceState } from './ProfileDice'

export const SHOWCASE_MAX = 5

const SEEN: [DesignVisibility, string][] = [
  ['private', 'Только я'],
  ['unlisted', 'По ссылке'],
  ['public', 'Все'],
]
const COPY: [boolean, string][] = [
  [false, 'Нельзя'],
  [true, 'Можно'],
]

/** Строка выбора из нескольких слов: выбранное золотом, без рамок и выпадашек */
function Choice<T>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick?: (v: T) => void }) {
  return (
    <>
      <dt>{label}</dt>
      <dd role="radiogroup" aria-label={label}>
        {options
          .filter(([v]) => onPick || v === value)
          .map(([v, text]) =>
            onPick ? (
              <button key={text} type="button" role="radio" aria-checked={v === value} onClick={() => v !== value && onPick(v)}>
                {text}
              </button>
            ) : (
              <span key={text}>{text}</span>
            ),
          )}
      </dd>
    </>
  )
}

interface Props {
  dice: ProfileDiceState
  isMe: boolean
  nickname: string
  name?: string
}

/** Витрина: собранная владельцем (только видимые в профиле), иначе первые наборы — активный впереди */
function showcaseOf(sets: DesignRecord[], ids: string[], activeId: string | null): DesignRecord[] {
  const visible = sets.filter((r) => r.visibility === 'public')
  if (ids.length) return ids.map((id) => visible.find((r) => r.id === id)).filter((r): r is DesignRecord => !!r)
  const active = visible.find((r) => r.id === activeId)
  return (active ? [active, ...visible.filter((r) => r !== active)] : visible).slice(0, SHOWCASE_MAX)
}

export function DiceTab({ dice, isMe, nickname, name }: Props) {
  const { user, updateMe } = useAuth()
  const [mine, setMine] = useState<DesignRecord[] | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const refresh = useCallback(() => {
    if (!isMe) return
    listDesigns()
      .then(setMine)
      .catch(() => setMine([]))
  }, [isMe])
  useEffect(refresh, [refresh])

  // у старых своих наборов снимка нет: снимаем по одному, пока владелец смотрит вкладку
  const missing = (mine ?? [])
    .filter(needsPortrait)
    .map((r) => r.id)
    .join('|')
  useEffect(() => {
    if (!missing) return
    let alive = true
    void (async () => {
      const { snapshotDesign } = await import('../dice/design/portrait')
      for (const id of missing.split('|')) {
        const rec = mine?.find((r) => r.id === id)
        if (!alive || !rec) return
        const shot = await snapshotDesign(rec.data).catch(() => null)
        const next = shot && alive ? await setDesignPortrait(id, shot).catch(() => null) : null
        if (next && alive) setMine((list) => list?.map((r) => (r.id === id ? next : r)) ?? null)
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- снимаем по составу «без снимка», а не по каждому обновлению списка
  }, [missing])

  const say = (text: string) => {
    setNote(text)
    setTimeout(() => setNote((n) => (n === text ? null : n)), 4000)
  }

  const sets = isMe ? (mine ?? []) : dice.sets
  const activeId = dice.activeId
  const ids = isMe ? (user?.preferences?.dice?.showcase ?? []) : dice.showcase
  const showcase = useMemo(() => showcaseOf(sets, ids, activeId), [sets, ids, activeId])
  const pickedId = dice.picked?.id ?? null
  const cur = sets.find((r) => r.id === (pickedId ?? activeId)) ?? null
  const onShowcase = !!cur && showcase.includes(cur)

  const pick = (r: DesignRecord) => {
    dice.pick(r)
    document.querySelector('.pf-dw-now')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  const setShowcase = (next: DesignRecord[]) =>
    void updateMe({ preferences: { dice: { showcase: next.map((r) => r.id) } } })
      .then(dice.reload)
      .catch(() => say('Не удалось изменить витрину'))

  const changeAccess = async (r: DesignRecord, access: { visibility?: DesignVisibility; copyable?: boolean }) => {
    const next = await setDesignAccess(r.id, access).catch(() => null)
    if (!next) return say('Не удалось изменить')
    setMine((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null)
    if (!accessApplied(next, access)) say(ACCESS_NOT_SAVED)
    dice.reload()
  }

  const importFile = async () => {
    const file = await pickDceFile()
    if (!file) return
    try {
      const dce = await decodeDce(file)
      await createDesign(dce.design)
      refresh()
      dice.reload()
      say(`Набор «${dce.name}» добавлен`)
    } catch (e) {
      say(e instanceof DceError ? e.message : 'Не удалось добавить набор')
    }
  }

  const author = isMe && user ? { nickname: user.nickname, name: user.display_name || undefined } : { nickname, name }
  const isActive = !cur || cur.id === activeId

  return (
    <div className="pf-dw">
      {hasDie(dice) && (
        <div className="pf-dw-now">
          <div className="pf-dw-stage" data-die-slot="tab" />
          <div className="pf-dw-info">
            {isActive && <span className="pf-materials-title">{isMe ? 'Сейчас бросаю' : 'Сейчас бросает'}</span>}
            <b className="pf-dw-name">{cur?.name ?? dice.shown?.name ?? '…'}</b>
            {cur && (
              <span className="dk-acts">
                {isMe && !isActive && (
                  <button type="button" onClick={() => void updateMe({ preferences: { dice: { design_id: cur.id } } })}>
                    Бросать этим
                  </button>
                )}
                {isMe && <Link to={`/dice?design=${cur.id}`}>Править</Link>}
                {!isMe && cur.copyable && <Link to={`/dice?design=${cur.id}`}>Открыть копию в редакторе</Link>}
                {/* набор с сайта файлом не уносится — его выдают на странице класса */}
                {(isMe ? !cur.origin : cur.copyable) && (
                  <button type="button" onClick={() => void downloadDce(cur.data, author)}>
                    Скачать .dce
                  </button>
                )}
                {isMe && cur.visibility === 'public' && (onShowcase || showcase.length < SHOWCASE_MAX) && (
                  <button type="button" onClick={() => setShowcase(onShowcase ? showcase.filter((r) => r !== cur) : [...showcase, cur])}>
                    {onShowcase ? 'Убрать с витрины' : 'На витрину'}
                  </button>
                )}
              </span>
            )}
            {isMe && cur && (
              <dl className="dk-props">
                {/* наборы классов всегда видны всем, а копию выдают только на странице класса */}
                <Choice
                  label="Видят"
                  value={cur.visibility}
                  options={SEEN}
                  onPick={cur.origin ? undefined : (v) => void changeAccess(cur, { visibility: v })}
                />
                <Choice
                  label="Копии"
                  value={!cur.origin && cur.copyable}
                  options={COPY}
                  onPick={cur.origin ? undefined : (v) => void changeAccess(cur, { copyable: v })}
                />
              </dl>
            )}
          </div>
        </div>
      )}

      {showcase.length > 0 && (
        <section className="dk-case" aria-label="Витрина">
          <h3 className="pf-materials-title">Витрина</h3>
          <ol>
            {showcase.map((r) => (
              <li key={r.id}>
                <button type="button" className={r.id === cur?.id ? 'is-on' : undefined} onClick={() => pick(r)} aria-pressed={r.id === cur?.id}>
                  <SetPortrait rec={r} size={132} />
                  <span>{r.name}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {sets.length > 0 && (
        <section className="dk-all" aria-label="Коллекция">
          <h3 className="pf-materials-title">
            Коллекция <small>{sets.length}</small>
          </h3>
          <ul>
            {sets.map((r) => (
              <li key={r.id}>
                <button type="button" className={r.id === cur?.id ? 'is-on' : undefined} onClick={() => pick(r)} aria-pressed={r.id === cur?.id}>
                  <SetPortrait rec={r} size={84} />
                  <span>
                    {isMe && r.visibility !== 'public' && <EyeOff aria-label="Не в профиле" />}
                    {r.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isMe && (
        <p className="dk-acts">
          <Link to="/dice">Редактор кубиков</Link>
          <button type="button" onClick={() => void importFile()}>
            Открыть .dce
          </button>
        </p>
      )}
      {note && (
        <p className="dk-note" role="status">
          {note}
        </p>
      )}
    </div>
  )
}
