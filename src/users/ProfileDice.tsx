/**
 * Кость в профиле сообщества. Одна и та же кость (свой набор — в 3D, обычная — картинкой) стоит
 * в левой колонке под датой регистрации, а на вкладке «Кости» перелетает на своё место там.
 * Это один элемент поверх раскладки: он летит между двумя местами-«гнёздами» (data-die-slot),
 * поэтому 3D-сцена не создаётся заново и кубик продолжает крутиться в полёте.
 */
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { ProfileDice } from '../api'
import type { UserMe } from '../types/auth'
import { Die, presetName, userDiceColors } from '../dice/DieGlyph'
import { getDiceMaterial, isMaterial, materialInfo } from '../dice/diceMaterial'
import { fetchDesign, listPublicDesigns, type DesignRecord } from '../dice/design/api'
import { downloadDce } from '../dice/design/dce'
import DesignThumb from '../dice/design/DesignThumb'
import MyDiceSets from '../dice/design/MyDiceSets'

// Babylon тяжёлый: грузится, только когда у человека есть свой набор
const DesignSpin = lazy(() => import('../dice/design/DesignSpin'))

export type DieSlot = 'side' | 'tab'

export interface ProfileDiceState {
  /** набор, которым бросает (null — обычные кубики или ещё грузится) */
  design: DesignRecord | null
  /** id набора есть, а сам набор ещё не пришёл */
  waiting: boolean
  /** обычная кость: у владельца — из его настроек, у гостя — снимок из профиля */
  plain: ProfileDice | null
  /** наборы, вынесенные в профиль */
  sets: DesignRecord[]
}

export function useProfileDice(nickname: string, me: UserMe | null, isMe: boolean, shown: ProfileDice | null): ProfileDiceState {
  const [pub, setPub] = useState<{ items: DesignRecord[]; activeId: string | null } | null>(null)
  // набор вместе с id, которым его спрашивали: null в rec — набора нет (удалён), кость будет обычной
  const [got, setGot] = useState<{ id: string; rec: DesignRecord | null } | null>(null)

  useEffect(() => {
    let alive = true
    listPublicDesigns(nickname)
      .then((d) => alive && setPub(d))
      .catch(() => alive && setPub({ items: [], activeId: null }))
    return () => {
      alive = false
    }
  }, [nickname])

  // свой — из /auth/me: сменил набор во вкладке — кость меняется сразу
  const activeId = (isMe ? me?.preferences?.dice?.design_id : pub?.activeId) || ''
  useEffect(() => {
    let alive = true
    if (activeId)
      fetchDesign(activeId)
        .then((rec) => alive && setGot({ id: activeId, rec }))
        .catch(() => alive && setGot({ id: activeId, rec: null }))
    return () => {
      alive = false
    }
  }, [activeId])

  const design = activeId && got?.id === activeId ? got.rec : null
  const waiting = !!activeId && got?.id !== activeId
  const plain = isMe ? { ...userDiceColors(me?.preferences?.dice), material: getDiceMaterial() } : shown
  return { design, waiting, plain, sets: pub?.items ?? [] }
}

export const hasDie = (d: ProfileDiceState) => !!(d.design || d.waiting || d.plain)

function plainLabel(dice: ProfileDice) {
  const mat = isMaterial(dice.material) ? materialInfo(dice.material) : undefined
  return mat && mat.paint === 'none' ? mat.label : (presetName(dice) ?? 'Свои цвета')
}

/** Подпись кости: имя набора или обычные кости */
function dieName(d: ProfileDiceState) {
  if (d.design) return d.design.name
  if (d.waiting) return '…'
  return d.plain ? plainLabel(d.plain) : ''
}

/* ---------- гнездо в левой колонке ---------- */

export function SideDie({ dice, away, onOpen }: { dice: ProfileDiceState; away: boolean; onOpen: () => void }) {
  if (!hasDie(dice)) return null
  return (
    <div className={`pv-die${away ? ' is-away' : ''}`}>
      <div className="pv-die-slot" data-die-slot="side" />
      <button type="button" className="pv-die-name" onClick={onOpen} tabIndex={away ? -1 : 0}>
        <b>{dieName(dice)}</b>
        <small>{dice.design ? 'свой набор' : 'обычные кости'}</small>
      </button>
    </div>
  )
}

/* ---------- летающая кость ---------- */

interface Box {
  x: number
  y: number
  w: number
  h: number
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const FLIGHT = 720
/** кость всегда этого размера и только масштабируется: canvas не пересоздаёт буфер в полёте (иначе мигает) */
const BASE = 260

/** Кость поверх раскладки (своего родителя): стоит в гнезде at, при смене гнезда перелетает дугой */
export function FlyingDie({ at, dice }: { at: DieSlot; dice: ProfileDiceState }) {
  const ref = useRef<HTMLDivElement>(null)
  const box = useRef<Box | null>(null)
  const flying = useRef(false)
  const designId = dice.design?.id
  const hasPlain = !!dice.plain

  useLayoutEffect(() => {
    const el = ref.current
    // родитель, а не ref снаружи: ref родителя привязывается позже эффектов детей
    const root = el?.parentElement
    if (!el || !root) return
    const target = (): Box | null => {
      const slot = root.querySelector(`[data-die-slot="${at}"]`)
      if (!slot) return null
      const a = slot.getBoundingClientRect()
      const b = root.getBoundingClientRect()
      return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
    }
    const put = (r: Box | null) => {
      el.style.visibility = r && r.w > 0 ? 'visible' : 'hidden'
      if (!r) return
      el.style.transform = `translate(${r.x}px, ${r.y}px) scale(${r.w / BASE}, ${r.h / BASE})`
      box.current = r
    }
    let raf = 0
    const from = box.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!from || reduced) put(target())
    else {
      // цель читается каждый кадр: гнездо в колонке сворачивается, и раскладка под ним едет
      flying.current = true
      const start = performance.now()
      const step = (now: number) => {
        const to = target()
        if (!to) return put(null)
        const p = Math.min(1, (now - start) / FLIGHT)
        const e = ease(p)
        const lift = Math.sin(Math.PI * p) * Math.min(60, Math.hypot(to.x - from.x, to.y - from.y) * 0.12)
        put({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e - lift, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e })
        if (p < 1) raf = requestAnimationFrame(step)
        else flying.current = false
      }
      raf = requestAnimationFrame(step)
    }
    // после полёта — держаться гнезда, если раскладка поменялась
    const follow = () => {
      if (!flying.current) put(target())
    }
    const ro = new ResizeObserver(follow)
    ro.observe(root)
    window.addEventListener('resize', follow)
    return () => {
      cancelAnimationFrame(raf)
      flying.current = false
      ro.disconnect()
      window.removeEventListener('resize', follow)
    }
  }, [at, designId, dice.waiting, hasPlain])

  if (!hasDie(dice)) return null
  const mat = dice.plain && isMaterial(dice.plain.material) ? materialInfo(dice.plain.material) : undefined
  const glow = dice.design ? 'var(--gold-3)' : mat?.paint === 'all' || !mat ? dice.plain?.number : (mat.numbers ?? dice.plain?.number)
  return (
    <div ref={ref} className={`pv-flyer is-${at}`} style={{ '--glow': glow ?? 'var(--gold-3)' } as CSSProperties}>
      {dice.design ? (
        <Suspense fallback={<span className="dice-spin is-wait" aria-hidden="true" />}>
          <DesignSpin design={dice.design.data} />
        </Suspense>
      ) : dice.waiting || !dice.plain ? (
        <span className="dice-spin is-wait" aria-hidden="true" />
      ) : (
        <Die c={dice.plain} spin mat={mat} />
      )}
    </div>
  )
}

/* ---------- вкладка «Кости» ---------- */

export function DiceTab({ dice, isMe, nickname, name }: { dice: ProfileDiceState; isMe: boolean; nickname: string; name?: string }) {
  const d = dice.design
  return (
    <div className="pf-dw">
      {hasDie(dice) && (
        <div className="pf-dw-now">
          <div className="pf-dw-stage" data-die-slot="tab" />
          <div className="pf-dw-info">
            <span className="pf-materials-title">{isMe ? 'Сейчас бросаю' : 'Сейчас бросает'}</span>
            <b className="pf-dw-name">{dieName(dice)}</b>
            <small>{d ? 'свой набор из редактора кубиков' : 'обычные кости'}</small>
            {d && isMe && <Link to={`/dice?design=${d.id}`}>Править в редакторе кубиков</Link>}
            {d && !isMe && <Link to={`/dice?design=${d.id}`}>Открыть копию в редакторе кубиков</Link>}
            {!d && isMe && <Link to="/dice">Нарисовать свои в редакторе кубиков</Link>}
          </div>
        </div>
      )}
      {isMe ? <MyDiceSets /> : <PublicSets sets={dice.sets} activeId={d?.id ?? null} nickname={nickname} name={name} />}
    </div>
  )
}

function PublicSets({ sets, activeId, nickname, name }: { sets: DesignRecord[]; activeId: string | null; nickname: string; name?: string }) {
  if (!sets.length) return null
  return (
    <div className="pf-sets">
      <span className="pf-materials-title">Наборы</span>
      <ul>
        {sets.map((r) => (
          <li key={r.id} className={r.id === activeId ? 'is-on' : undefined}>
            <DesignThumb design={r.data} size={40} />
            <Link to={`/dice?design=${r.id}`} className="pf-set-name" title="Открыть копию в редакторе кубиков">
              {r.name}
            </Link>
            {r.id === activeId && <span className="pf-set-active">бросает этим</span>}
            <Link to={`/dice?design=${r.id}`}>на стол</Link>
            <button type="button" onClick={() => void downloadDce(r.data, { nickname, name })} title="Скачать файлом .dce">
              .dce
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
