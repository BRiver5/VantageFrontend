/**
 * Вкладка «Кости» в профиле. Сверху — кубик в 3D (летающая кость, ProfileDice) и что с ним можно
 * сделать; под ним витрина — до 5 избранных наборов — и вся коллекция. В витрине и коллекции
 * не сцены, а снимки наборов (portrait.ts): нажали на снимок — набор встаёт сверху в 3D.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Dices, Download, EyeOff, Link2, Pencil, Star, StarOff } from 'lucide-react'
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
import AccessRows from '../dice/design/AccessRows'
import { hasDie, type ProfileDiceState } from './ProfileDice'
import { copyText } from '../lib/clipboard'
import { Button, buttonClass } from '../ui/kit'

export const SHOWCASE_MAX = 5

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

  // «Скопировать ссылку» на миг сменяется на «Скопировано» прямо на кнопке — сообщение внизу вкладки не видно
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const copyLink = (id: string) => {
    const url = `${location.origin}/dice?design=${id}`
    void copyText(url).then((ok) => {
      if (!ok) return say(url)
      setCopiedId(id)
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 2000)
    })
  }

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
              <span className="dk-acts dk-acts--btns">
                {isMe && !isActive && (
                  <Button variant="primary" size="sm" onClick={() => void updateMe({ preferences: { dice: { design_id: cur.id } } })}>
                    <Dices aria-hidden="true" /> Бросать этим
                  </Button>
                )}
                {isMe && !cur.origin && (
                  <Link to={`/dice?design=${cur.id}`} className={buttonClass({ variant: isActive ? 'primary' : 'secondary', size: 'sm' })}>
                    <Pencil aria-hidden="true" /> Править
                  </Link>
                )}
                {!isMe && cur.copyable && (
                  <Link to={`/dice?design=${cur.id}`} className={buttonClass({ variant: 'primary', size: 'sm' })}>
                    <Pencil aria-hidden="true" /> Открыть копию в редакторе
                  </Link>
                )}
                {/* набор с сайта по ссылке не открывается и файлом не уносится — его выдают на странице класса */}
                {!cur.origin && (
                  <Button
                    size="sm"
                    tone={copiedId === cur.id ? 'success' : undefined}
                    disabled={cur.visibility === 'private'}
                    title={cur.visibility === 'private' ? 'Набор видите только вы — откройте доступ «По ссылке» или «Все»' : undefined}
                    onClick={() => copyLink(cur.id)}
                  >
                    {copiedId === cur.id ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
                    {copiedId === cur.id ? 'Скопировано' : 'Скопировать ссылку'}
                  </Button>
                )}
                {(isMe ? !cur.origin : cur.copyable) && (
                  <Button size="sm" onClick={() => void downloadDce(cur.data, author)}>
                    <Download aria-hidden="true" /> Скачать .dce
                  </Button>
                )}
                {isMe && cur.visibility === 'public' && (onShowcase || showcase.length < SHOWCASE_MAX) && (
                  <Button size="sm" onClick={() => setShowcase(onShowcase ? showcase.filter((r) => r !== cur) : [...showcase, cur])}>
                    {onShowcase ? <StarOff aria-hidden="true" /> : <Star aria-hidden="true" />}
                    {onShowcase ? 'Убрать с витрины' : 'На витрину'}
                  </Button>
                )}
              </span>
            )}
            {isMe && cur && <AccessRows rec={cur} onChange={(a) => void changeAccess(cur, a)} />}
          </div>
        </div>
      )}

      {showcase.length > 0 && (
        <section className="dk-case" aria-label="Витрина">
          <h3 className="pf-materials-title">Витрина</h3>
          <ol>
            {showcase.map((r) => (
              <li key={r.id}>
                <button type="button" className={`dk-set-tile${r.id === cur?.id ? ' is-on' : ''}`} onClick={() => pick(r)} aria-pressed={r.id === cur?.id}>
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
                <button type="button" className={`dk-set-tile${r.id === cur?.id ? ' is-on' : ''}`} onClick={() => pick(r)} aria-pressed={r.id === cur?.id}>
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
          <Link to="/dice" className={buttonClass({ variant: 'link' })}>
            Редактор кубиков
          </Link>
          <Button variant="link" onClick={() => void importFile()}>
            Открыть .dce
          </Button>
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
