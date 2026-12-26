/** Имена на лету для ширмы мастера (LeafScreen): поиск генератора и список, щелчок копирует; НИП целиком — страницей в базу знаний */
import { useEffect, useMemo, useState } from 'react'
import { Check, Dices, Search, UserRoundPlus, X } from 'lucide-react'
import { getNamegenCatalog, searchGenerators, type GeneratorMeta, type NamegenCatalog } from '../../../api/namegen'
import { useNameRoll } from '../../../tools/generators/kit'
import { useDelayedEffect } from '../../../hooks/useDelayedEffect'
import { readString, writeString } from '../../../lib/storage'
import { copyText } from '../../../lib/clipboard'
import { useAsync } from '../../../hooks/useAsync'
import { Button, IconButton, TextField } from '../../../ui/kit'
import { NpcMaker } from '../../../npc/NpcMaker'
import { useKnowledge } from '../../kb/context'
import { NPC_DEFAULT } from '../../kb/pageKinds'

/** НИП с портретом за один бросок: остаётся страницей в «Персонажах» */
export function QuickNpc() {
  const kb = useKnowledge()
  const [open, setOpen] = useState(false)
  if (!kb) return null
  return (
    <>
      <Button variant="flat" onClick={() => setOpen(true)}>
        <UserRoundPlus aria-hidden="true" /> НИП с портретом
      </Button>
      {open && (
        <NpcMaker
          done="В базу знаний"
          onClose={() => setOpen(false)}
          onDone={async ({ npc, ...page }) => {
            const note = await kb.create({ ...page, folder: 'Персонажи', npc: { ...NPC_DEFAULT, ...npc } })
            if (!note) throw new Error('страница не создалась')
            kb.open(note.id)
          }}
        />
      )}
    </>
  )
}

const GEN_KEY = 'vantage-screen-namegen'

function useCatalog(): NamegenCatalog | null {
  const [c, setC] = useState<NamegenCatalog | null>(null)
  useAsync(
    [],
    () => getNamegenCatalog(),
    setC,
    () => undefined,
  )
  return c
}

export function Names() {
  const catalog = useCatalog()
  const [genId, setGenId] = useState<string | null>(() => readString(GEN_KEY))
  const [q, setQ] = useState('')
  const [found, setFound] = useState<string[] | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const byId = useMemo(() => new Map((catalog?.generators ?? []).map((g) => [g.id, g])), [catalog])
  // по умолчанию — первый генератор людей с полом
  const gen: GeneratorMeta | null = (genId && byId.get(genId)) || catalog?.generators.find((g) => g.category === 'races' && g.gendered) || null
  const roll = useNameRoll(gen?.id ?? null)
  const { reset } = roll

  useEffect(() => {
    if (gen) reset()
    // новый генератор — новый список
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gen?.id])

  useEffect(() => {
    if (!q.trim()) setFound(null)
  }, [q])
  useDelayedEffect(220, [q], () => {
    const s = q.trim()
    if (!s) return
    const ctl = new AbortController()
    searchGenerators(s, ctl.signal).then(setFound, () => undefined)
    return () => ctl.abort()
  })

  const pick = (id: string) => {
    setGenId(id)
    writeString(GEN_KEY, id)
    setQ('')
  }
  const copy = (text: string) => {
    void copyText(text)
    setCopied(text)
    window.setTimeout(() => setCopied((c) => (c === text ? null : c)), 1200)
  }
  const options = (found ?? [])
    .map((id) => byId.get(id))
    .filter((g): g is GeneratorMeta => !!g)
    .slice(0, 8)

  return (
    <div className="tp-names">
      <div className="tp-names-head">
        <TextField
          size="sm"
          className="tp-find"
          icon={<Search aria-hidden="true" />}
          value={q}
          placeholder={gen?.title ?? 'Генератор'}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Какие имена"
          end={
            q && (
              <IconButton label="Очистить" title={undefined} onClick={() => setQ('')}>
                <X aria-hidden="true" />
              </IconButton>
            )
          }
        />
        <IconButton onClick={() => roll.run()} disabled={!gen || roll.busy} label="Ещё имена" title="Ещё">
          <Dices aria-hidden="true" />
        </IconButton>
      </div>
      {q.trim() && (
        <ul className="tp-list">
          {options.map((g) => (
            <li key={g.id}>
              <button type="button" className="tp-row" onClick={() => pick(g.id)}>
                {g.title}
              </button>
            </li>
          ))}
          {found && options.length === 0 && <li className="tp-empty">Ничего не нашли</li>}
        </ul>
      )}
      {!q.trim() && (
        <ul className={`tp-names-list${roll.busy ? ' is-busy' : ''}`}>
          {roll.items.map((n, i) => (
            <li key={`${n.text}-${i}`}>
              <button type="button" className="tp-names-item" onClick={() => copy(n.text)} title="Скопировать">
                <span>{n.text}</span>
                {copied === n.text && <Check aria-label="скопировано" />}
              </button>
            </li>
          ))}
          {roll.failed && <li className="tb-err">Имена не пришли</li>}
        </ul>
      )}
    </div>
  )
}
