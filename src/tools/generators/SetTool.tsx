/** Генераторы: готовые наборы — НИП, таверна, лавка, поселение, банда, зацепка, корабль. */
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Bookmark, Copy, Link2, ScrollText } from 'lucide-react'

import type { NamegenCatalog, SetMeta } from '../../api/namegen'
import { useCopy } from '../../hooks/useCopy'
import { NpcFace } from '../../npc/NpcFace'
import { NpcQuests } from '../../npc/NpcQuests'
import { refFrom, setRef } from '../../npc/npcRef'
import { Button, Modal } from '../../ui/kit'
import { buttonClass } from '../../ui/kit/buttonClass'
import { useRollKey } from './kit'
import { NpcPortrait } from './NpcPortrait'
import { Panel, SetSettings } from './Panel'
import { isKept, toggleKept, useAsk, useKept, useSetRolls, type Rolled } from './rolls'
import { RANDOM_THEME, setLink, setToText, setValueText } from './setLinks'
import { SetSheet, StatLink } from './SetSheet'
import { titleOfSet } from './sheet'
import type { Fav } from './state'
import type { Place } from './tools'
import { Banner, Failed, Pending } from './ui'

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  !!t.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="listbox"], [role="tablist"], [role="radiogroup"]')

/** ← и → — прошлый и следующий бросок */
export function useStepKeys(back?: () => void, forward?: () => void) {
  const ref = useRef({ back, forward })
  ref.current = { back, forward }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || isTyping(e.target)) return
      const go = e.key === 'ArrowLeft' ? ref.current.back : e.key === 'ArrowRight' ? ref.current.forward : undefined
      if (!go) return
      e.preventDefault()
      go()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

interface SetToolProps {
  catalog: NamegenCatalog
  place: Place
  meta: SetMeta
  fav: Fav
}

export function SetTool({ catalog, place, meta, fav }: SetToolProps) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const ask = useAsk(meta)
  const rolls = useSetRolls(meta.id)
  const kept = useKept()
  const { copied, copy } = useCopy()
  const [quests, setQuests] = useState(false)
  const { cur, busy } = rolls
  /** отложенный набор, который просят открыть */
  const given = (location.state as { rolled?: Rolled } | null)?.rolled
  const mine = given?.set.kind === meta.id ? given : undefined

  useEffect(() => {
    if (mine) return
    // ссылка «Поделиться» и «Открыть как НИП»: зерно, тема, настройки, известные имя и народ
    const link = refFrom(params)
    if (!link) return rolls.roll(ask.from)
    const t = link.theme && ask.fits(link.theme) ? link.theme : link.fixed ? ask.theme : RANDOM_THEME
    rolls.roll({ ...link, theme: t, options: ask.adopt(link, t) })
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!mine) return
    ask.adopt(mine.from, mine.from.theme ?? RANDOM_THEME)
    rolls.show(mine)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine?.id])

  const more = () => {
    if (!busy) rolls.roll(ask.from)
  }
  useRollKey(more)
  /** прошлый бросок возвращается вместе со своими настройками */
  const visit = (i: number) => {
    const r = rolls.list[i]
    if (!r) return
    ask.adopt(r.from, r.from.theme ?? RANDOM_THEME)
    rolls.go(i)
  }
  const back = rolls.at > 0 ? () => visit(rolls.at - 1) : undefined
  const forward = rolls.at < rolls.list.length - 1 ? () => visit(rolls.at + 1) : undefined
  useStepKeys(back, forward)

  const set = cur?.set
  const title = set ? titleOfSet(set) : ''
  const npc = set?.kind === 'npc' ? setRef(set, cur!.from) : null
  const on = !!cur && isKept(kept, cur)

  const recent = rolls.list.length > 1 && (
    <nav className="gen-shelf" aria-label="Недавние">
      <h2>Недавние</h2>
      {rolls.list
        .map((r, i) => (
          <Button key={r.id} variant="bare" aria-current={i === rolls.at ? 'true' : undefined} onClick={() => visit(i)}>
            {r.set.look?.people && <NpcFace size="sm" name={titleOfSet(r.set)} look={r.set.look} face={r.set.face} theme={r.set.theme} />}
            <span>{titleOfSet(r.set)}</span>
          </Button>
        ))
        .reverse()}
    </nav>
  )

  return (
    <>
      <div className="gen-stage">
        <Banner catalog={catalog} place={place} id={meta.id} fav={fav} />
        {!cur || !set ? (
          rolls.failed ? (
            <Failed retry={more} />
          ) : (
            <Pending />
          )
        ) : (
          <SetSheet
            key={cur.id}
            r={cur}
            rolls={rolls}
            pic={
              set.kind === 'npc' && (
                <>
                  <NpcPortrait set={set} name={title} label={`Портрет: ${setValueText(set.fields.find((f) => f.key === 'appearance')?.value ?? title)}`} />
                  <StatLink slug={set.stat} />
                </>
              )
            }
            acts={
              <>
                <Button variant="bare" on={on} aria-pressed={on} onClick={() => toggleKept(cur)}>
                  <Bookmark aria-hidden="true" /> {on ? 'Отложено' : 'Отложить'}
                </Button>
                <Button variant="bare" onClick={() => copy(setToText(set), 'text')}>
                  <Copy aria-hidden="true" /> {copied === 'text' ? 'Скопировано' : 'Копировать'}
                </Button>
                {set.seed != null && (
                  <Button variant="bare" onClick={() => copy(setLink(meta, set, cur.from), 'link')}>
                    <Link2 aria-hidden="true" /> {copied === 'link' ? 'Скопировано' : 'Ссылка'}
                  </Button>
                )}
                {set.kind === 'npc' && (
                  <Button variant="bare" disabled={!npc} onClick={() => setQuests(true)}>
                    <ScrollText aria-hidden="true" /> Задание
                  </Button>
                )}
                {set.kind === 'hook' && (
                  <Link to="/tools/quests" className={buttonClass({ variant: 'bare' })}>
                    <ScrollText aria-hidden="true" /> Доска заданий
                  </Link>
                )}
                <span className="gen-said" role="status">
                  {rolls.failed ? 'Нет связи с сервером' : copied && copied !== 'text' && copied !== 'link' ? copied : ''}
                </span>
              </>
            }
          />
        )}
      </div>
      <Panel roll={more} busy={busy === 'all'} back={back} forward={forward} changed={ask.changed} onReset={() => rolls.roll(ask.reset())} recent={recent}>
        <SetSettings meta={meta} themes={catalog.themes} ask={ask} onChange={rolls.roll} />
      </Panel>
      {npc && (
        <Modal open={quests} onClose={() => setQuests(false)} size="drawer" title={`Задание: ${title}`}>
          <NpcQuests npc={npc} />
        </Modal>
      )}
    </>
  )
}
