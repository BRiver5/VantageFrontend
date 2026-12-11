/**
 * Официальный набор кубиков на странице справочника (например, «Ярость варвара» на странице варвара).
 * В углу страницы медленно крутится d20 набора. Если набора у игрока нет, нажатие приближает
 * кубик к центру экрана и раскручивает его, а сервер тем временем кладёт копию набора в профиль
 * и делает её активной. Если набор уже есть — нажатие просто делает его активным.
 *
 * Сам кубик живёт в портале в <body>: так он один и тот же (без пересоздания 3D-сцены) и в углу,
 * и в полёте поверх затемнения, и его не режут overflow и слои страницы.
 */
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { userPath } from '../../users/paths'
import { claimPageSet, listPageSets, rememberDesign, type PageSet } from './api'

const DesignSpin = lazy(() => import('./DesignSpin'))

/** размер холста: на нём кубик рисуется всегда, в углу и в центре он только масштабируется */
const BASE = 440
const IDLE_SPEED = 0.35
const FAST_SPEED = 16
const FLY_MS = 760
/** минимум раскрутки, даже если сервер ответил мгновенно */
const SPIN_MS = 1900
const SETTLE_MS = 1000

type Phase = 'idle' | 'fly' | 'spin' | 'done' | 'back'
interface Box {
  x: number
  y: number
  s: number
}

export default function PageDiceSet({ kind, refId }: { kind: string; refId: string }) {
  const { user, refreshMe } = useAuth()
  const [sets, setSets] = useState<PageSet[]>([])
  const userId = user?.id
  useEffect(() => {
    let alive = true
    listPageSets(kind, refId)
      .then((items) => alive && setSets(items))
      .catch(() => alive && setSets([]))
    return () => {
      alive = false
    }
  }, [kind, refId, userId])
  const set = sets[0]
  if (!set) return null
  return (
    <SetDie
      key={set.id}
      set={set}
      activeId={user?.preferences?.dice?.design_id || ''}
      guest={!user}
      nickname={user?.nickname ?? ''}
      onClaimed={(owned) => {
        setSets((list) => list.map((s) => (s.id === set.id ? { ...s, owned_id: owned } : s)))
        void refreshMe()
      }}
    />
  )
}

function SetDie({
  set,
  activeId,
  guest,
  nickname,
  onClaimed,
}: {
  set: PageSet
  activeId: string
  guest: boolean
  nickname: string
  onClaimed: (ownedId: string) => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const slotRef = useRef<HTMLSpanElement>(null)
  const flyerRef = useRef<HTMLDivElement>(null)
  const spinRef = useRef(IDLE_SPEED)
  const [phase, setPhase] = useState<Phase>('idle')
  const phaseRef = useRef<Phase>('idle')
  phaseRef.current = phase
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const owned = !!set.owned_id
  const active = owned && activeId === set.owned_id

  /* ---- кубик держится своего гнезда, пока лежит в углу ---- */
  const place = useCallback((b: Box, fixed: boolean, ms = 0) => {
    const el = flyerRef.current
    if (!el) return
    el.style.position = fixed ? 'fixed' : 'absolute'
    el.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.65, 0, 0.35, 1)` : 'none'
    el.style.transform = `translate(${b.x}px, ${b.y}px) scale(${b.s})`
  }, [])

  const slotBox = (fixed: boolean): Box | null => {
    const slot = slotRef.current
    if (!slot) return null
    const r = slot.getBoundingClientRect()
    if (!r.width) return null
    return { x: r.left + (fixed ? 0 : window.scrollX), y: r.top + (fixed ? 0 : window.scrollY), s: r.width / BASE }
  }

  useLayoutEffect(() => {
    let raf = 0
    let last = ''
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (phaseRef.current !== 'idle') return
      const el = flyerRef.current
      const slot = slotRef.current
      if (!el || !slot) return
      // страница ещё грузится или прячется при переходе — кубик тоже прячем
      const hidden = !!slot.closest('.page-routes.is-pending')
      const b = slotBox(false)
      const key = hidden || !b ? 'hidden' : `${b.x}|${b.y}|${b.s}`
      if (key === last) return
      last = key
      el.style.visibility = key === 'hidden' ? 'hidden' : 'visible'
      if (b) place(b, false)
    }
    tick()
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- гнездо и кубик постоянны
  }, [place])

  /* ---- раскрутка: скорость меняется плавно, кадр за кадром ---- */
  const rampRef = useRef(0)
  const ramp = (to: number, ms: number) =>
    new Promise<void>((done) => {
      cancelAnimationFrame(rampRef.current)
      const from = spinRef.current
      const t0 = performance.now()
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / ms)
        spinRef.current = from + (to - from) * (to > from ? p * p : 1 - (1 - p) * (1 - p))
        if (p < 1) rampRef.current = requestAnimationFrame(step)
        else done()
      }
      rampRef.current = requestAnimationFrame(step)
    })
  useEffect(() => () => cancelAnimationFrame(rampRef.current), [])

  const flyBack = useCallback(() => {
    if (phaseRef.current !== 'done') return
    setPhase('back')
    const to = slotBox(true)
    if (to) place(to, true, FLY_MS)
    void ramp(IDLE_SPEED, FLY_MS)
    window.setTimeout(() => {
      const b = slotBox(false)
      if (b) place(b, false)
      setPhase('idle')
    }, FLY_MS + 30)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- slotBox/ramp читают только ref
  }, [place])

  useEffect(() => {
    if (phase !== 'done') return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && flyBack()
    window.addEventListener('keydown', onKey)
    const t = window.setTimeout(flyBack, 3200)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearTimeout(t)
    }
  }, [phase, flyBack])

  const claim = async () => {
    if (guest) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    if (phase !== 'idle' || busy) return
    setError('')
    // набор уже есть: без представления, просто делаем активным
    if (owned) {
      if (active) return
      setBusy(true)
      try {
        const r = await claimPageSet(set.id)
        rememberDesign(r.design)
        onClaimed(r.design.id)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Не получилось')
      } finally {
        setBusy(false)
      }
      return
    }
    const from = slotBox(true)
    if (!from) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setPhase('fly')
    place(from, true)
    const size = Math.min(window.innerWidth * 0.8, window.innerHeight * 0.62, 560)
    const s = size / BASE
    const to: Box = { x: window.innerWidth / 2 - (BASE * s) / 2, y: window.innerHeight * 0.44 - (BASE * s) / 2, s }
    requestAnimationFrame(() => requestAnimationFrame(() => place(to, true, reduce ? 0 : FLY_MS)))
    const request = claimPageSet(set.id).then(
      (r) => {
        rememberDesign(r.design)
        return r.design.id
      },
      (e: unknown) => {
        throw e instanceof Error ? e : new Error('Не получилось')
      },
    )
    if (!reduce) {
      await ramp(IDLE_SPEED + 1, FLY_MS * 0.6)
      setPhase('spin')
      await Promise.all([ramp(FAST_SPEED, SPIN_MS), request.catch(() => '')])
    }
    try {
      const id = await request
      await ramp(IDLE_SPEED * 1.6, reduce ? 0 : SETTLE_MS)
      onClaimed(id)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
      await ramp(IDLE_SPEED, reduce ? 0 : SETTLE_MS)
    }
    setPhase('done')
  }

  const show = phase !== 'idle'
  const label = guest ? 'Войти и забрать набор' : active ? 'Активный набор' : owned ? (busy ? 'Минутку…' : 'Сделать активным') : 'Забрать набор'
  return (
    <>
      <button
        type="button"
        className={`pds${active ? ' is-active' : ''}${show ? ' is-away' : ''}`}
        onClick={() => void claim()}
        disabled={active}
        aria-label={`${set.name}: ${label}`}
      >
        <span ref={slotRef} className="pds-slot" aria-hidden="true" />
        <span className="pds-cap">
          <span className="pds-name">{set.name}</span>
          <span className="pds-act">{label}</span>
          {error && phase === 'idle' && <span className="pds-err">{error}</span>}
        </span>
      </button>
      {createPortal(
        <>
          <div className={`pds-veil${show && phase !== 'back' ? ' is-on' : ''}`} onClick={flyBack} aria-hidden="true" />
          <div ref={flyerRef} className={`pds-flyer${show ? ' is-up' : ''}`} style={{ width: BASE, height: BASE }} aria-hidden="true">
            <Suspense fallback={<span className="dice-spin is-wait" />}>
              <DesignSpin design={set.data} spinRef={spinRef} />
            </Suspense>
          </div>
          {phase === 'done' && (
            <div className="pds-done" role="status" onClick={flyBack}>
              <b>{set.name}</b>
              {error ? (
                <span>{error}</span>
              ) : (
                <span>
                  теперь ваш набор · <Link to={`${userPath(nickname)}?tab=dice`}>в профиль</Link>
                </span>
              )}
            </div>
          )}
        </>,
        // внутри #root: там же сцена брошенных кубиков (z 140), иначе кость висит над ними
        document.getElementById('root') ?? document.body,
      )}
    </>
  )
}
