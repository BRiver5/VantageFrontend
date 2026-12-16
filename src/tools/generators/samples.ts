/** Генераторы: примеры для карточки — из описания или с сервера. */
import { useEffect, useRef, useState } from 'react'

import { generateNames } from '../../api/namegen'
import { useLatest } from './kit'

export const SAMPLE_COUNT = 3

/** «Травы: «Забудь-трава», «Ведьмин корень».» → короткая подсказка и примеры из описания */
export function splitDescription(d: string): { hint: string; examples: string[] } {
  // примеры — только в кавычках после двоеточия: «…с дворянским «фон»» — не пример имени, а пояснение
  const colon = d.indexOf(':')
  const examples = colon > 0 ? [...d.slice(colon).matchAll(/«([^«»]+)»/g)].map((m) => m[1].trim()).filter(Boolean) : []
  const hint = examples.length && colon > 0 ? d.slice(0, colon) : d.replace(/[.;]\s*$/, '')
  return { hint, examples: examples.slice(0, SAMPLE_COUNT) }
}

/** Примеры карточки: из описания — сразу; если их там нет — с сервера, как только карточка показалась на экране */
export function useSamples(id: string, own: string[], rollTick: number, enabled: boolean) {
  const [names, setNames] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [batch, setBatch] = useState(0)
  const latest = useLatest()
  const ref = useRef<HTMLElement>(null)
  const roll = () => {
    const isLatest = latest()
    setBusy(true)
    setFailed(false)
    generateNames(id, { count: SAMPLE_COUNT, gender: 'any', family: true }).then(
      (r) => {
        if (!isLatest()) return
        setNames(r.items.map((n) => n.text))
        setBatch((b) => b + 1)
        setBusy(false)
      },
      () => {
        if (!isLatest()) return
        setBusy(false)
        setFailed(true)
      },
    )
  }
  useEffect(() => {
    if (!enabled || own.length || names) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return void roll()
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return
        io.disconnect()
        roll()
      },
      { rootMargin: '120px' },
    )
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  // «Бросить все» в шапке категории
  useEffect(() => {
    if (enabled && rollTick) roll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollTick])
  return { ref, list: names ?? (own.length ? own : null), live: !!names, busy, failed, batch, roll }
}
