/** Генераторы: названия и имена — десять строк; вид, вариант и остальные настройки — на панели справа. */
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Copy, Link2 } from 'lucide-react'

import type { GeneratorMeta, NamegenCatalog } from '../../api/namegen'
import { useCopy } from '../../hooks/useCopy'
import { Button } from '../../ui/kit'
import { cx } from '../../ui/kit/cx'
import { DEFAULT_OPTS, NameRows, useNameRoll, useRollKey } from './kit'
import { NameSettings, Panel } from './Panel'
import { useStepKeys } from './SetTool'
import type { Fav } from './state'
import type { Place } from './tools'
import { Banner, Failed, Pending } from './ui'
import { optsFromLink, shareLink } from './viewLink'

interface NamesToolProps {
  catalog: NamegenCatalog
  place: Place
  def: GeneratorMeta
  fav: Fav
}

/** короткие имена встают в две колонки, фразы (слухи, приметы) — в одну */
const SHORT = 26

export function NamesTool({ catalog, place, def, fav }: NamesToolProps) {
  const [params, setParams] = useSearchParams()
  const roll = useNameRoll(def.id)
  const { copied, copy } = useCopy()
  const [hit, setHit] = useState('')
  const opened = useRef(false)

  // ссылка «Поделиться» задаёт настройки и зерно; смена вида или варианта настройки не трогает
  useEffect(() => {
    const first = !opened.current
    opened.current = true
    const link = optsFromLink(params)
    const fromLink = link.seed != null || !!link.names
    if (link.names) roll.show(link.names.map((text) => ({ text })))
    else roll.reset(fromLink ? link.opts : first ? { ...DEFAULT_OPTS, latin: roll.opts.latin } : { ...roll.opts, like: '' }, link.seed)
    // адрес снова чистый: дальше списки уже свои
    if (fromLink) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id])

  const more = () => !roll.busy && roll.run()
  useRollKey(more)
  useStepKeys(roll.back, roll.forward)
  const put = (text: string, name: string) => {
    setHit(name)
    copy(text)
  }
  const o = roll.opts
  const some = roll.items.length > 0
  const changed =
    Number(o.gender !== 'any') + Number(o.length !== 'any') + Number(!!o.starts) + Number(!!def.family_label && !o.family) + Number(!!def.latin && o.latin)
  const said = (what: string, label: string) => (copied && hit === what ? copied : label)

  return (
    <>
      <div className="gen-stage">
        <Banner catalog={catalog} place={place} id={def.id} fav={fav} />
        <div className={cx('gen-namesheet', roll.items.every((n) => n.text.length <= SHORT) && 'is-cols')}>
          {roll.batch ? (
            <>
              <NameRows
                roll={roll}
                source={{ id: def.id, title: def.title }}
                mainTitle="Скопировать"
                onMain={(n) => put(n.text, n.text)}
                copied={copied && hit}
              />
              <div className="gen-card-acts">
                <Button variant="bare" disabled={!some} onClick={() => put(roll.items.map((n) => n.text).join('\n'), '#all')}>
                  <Copy aria-hidden="true" /> {said('#all', 'Копировать все')}
                </Button>
                <Button variant="bare" disabled={!some} onClick={() => put(shareLink(def.id, roll), '#link')}>
                  <Link2 aria-hidden="true" /> {said('#link', 'Ссылка')}
                </Button>
                <span className="gen-said" role="status">
                  {roll.failed ? 'Нет связи с сервером' : ''}
                </span>
              </div>
            </>
          ) : roll.failed ? (
            <Failed retry={() => roll.run()} />
          ) : (
            <Pending />
          )}
        </div>
      </div>
      <Panel
        roll={more}
        busy={roll.busy}
        back={roll.back}
        forward={roll.forward}
        changed={changed}
        onReset={() => roll.change({ ...DEFAULT_OPTS, latin: false })}
      >
        <NameSettings place={place} roll={roll} />
      </Panel>
    </>
  )
}
