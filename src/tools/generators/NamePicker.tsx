/**
 * Окно «Генератор имён» для полей, где выбирают имя (создание героя и другие): подходящие
 * генераторы по подсказкам (раса, народ), поиск любого другого, десять вариантов с закреплением,
 * «похожими» и фильтрами. Нажатие на имя — подставить его в поле.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Dices, ExternalLink, Loader2, Search, Sparkles } from 'lucide-react'
import { getNamegenCatalog, searchGenerators, type GeneratorMeta, type NamegenCatalog } from '../../api/namegen'
import { BATCH_SIZE, CopiedNote, GENDERS, HotkeysNote, LatinCheck, NameFilters, NameRows, Seg, ShortNote, useNameRoll, useRollHotkeys } from './kit'
import { useKeybinding } from '../../input/useKeybinding'
import { Button, Checkbox, Modal, Segmented, TextField, buttonClass } from '../../ui/kit'

/** Категории, где генераторы дают имена людей и народов */
const NAME_CATEGORIES = ['races', 'real', 'characters']
const SUGGEST_MAX = 6

export interface NamePickerProps {
  /** подсказки для подбора генераторов: «Высший эльф», «Эльф»… — первые важнее */
  hints?: string[]
  /** заголовок окна */
  title?: string
  onPick: (name: string) => void
  onClose: () => void
}

/** Подходящие генераторы: поиск по каждой подсказке, только имена; если ничего — первые из «Народов» */
function useSuggested(catalog: NamegenCatalog | null, hints: string[]): GeneratorMeta[] | null {
  const [ids, setIds] = useState<string[] | null>(null)
  const key = hints.join('|')
  useEffect(() => {
    if (!catalog) return
    let alive = true
    const byId = new Map(catalog.generators.map((g) => [g.id, g]))
    const fits = (id: string) => NAME_CATEGORIES.includes(byId.get(id)?.category ?? '')
    Promise.all(hints.filter(Boolean).map((h) => searchGenerators(h).catch(() => [] as string[]))).then((lists) => {
      if (!alive) return
      const out: string[] = []
      for (const list of lists) for (const id of list.filter(fits).slice(0, 4)) if (!out.includes(id)) out.push(id)
      if (!out.length) out.push(...catalog.generators.filter((g) => g.category === 'races' && g.gendered).map((g) => g.id))
      setIds(out.slice(0, SUGGEST_MAX))
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, key])
  return useMemo(() => (ids && catalog ? ids.map((id) => catalog.generators.find((g) => g.id === id)).filter((g): g is GeneratorMeta => !!g) : null), [ids, catalog])
}

/** Поиск генератора в окне: с задержкой, последний запрос побеждает */
function useFind(query: string): string[] | null {
  const [ids, setIds] = useState<string[] | null>(null)
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setIds(null)
      return
    }
    const ctl = new AbortController()
    const t = window.setTimeout(() => {
      searchGenerators(q, ctl.signal).then(
        (r) => setIds(r),
        () => undefined,
      )
    }, 220)
    return () => {
      window.clearTimeout(t)
      ctl.abort()
    }
  }, [query])
  return ids
}

export function NamePicker({ hints = [], title = 'Генератор имён', onPick, onClose }: NamePickerProps) {
  const box = useRef<HTMLDivElement>(null)
  const [catalog, setCatalog] = useState<NamegenCatalog | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    getNamegenCatalog().then(setCatalog, () => setFailed(true))
  }, [])

  const suggested = useSuggested(catalog, hints)
  const [genId, setGenId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const found = useFind(query)
  const def = catalog && genId ? catalog.generators.find((g) => g.id === genId) : undefined
  const roll = useNameRoll(genId)

  // первый подходящий генератор — сразу
  useEffect(() => {
    if (!genId && suggested?.length) setGenId(suggested[0].id)
  }, [genId, suggested])
  useEffect(() => {
    if (genId) roll.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genId])

  // Escape закрывает окно (Modal); дальше окна, под которым открыт генератор, он не идёт
  useKeybinding('dialog.close', (e) => e.stopPropagation())

  const pick = (name: string) => {
    onPick(name)
    onClose()
  }
  useRollHotkeys({ roll: () => !roll.busy && roll.run(), row: (i) => roll.items[i] && pick(roll.items[i].text) }, true, box)

  const choose = (id: string) => {
    setGenId(id)
    setQuery('')
  }
  const byId = (id: string) => catalog?.generators.find((g) => g.id === id)
  const foundDefs = (found ?? []).map(byId).filter((g): g is GeneratorMeta => !!g).slice(0, 8)
  const chips = suggested ?? []
  const extra = def && !chips.some((g) => g.id === def.id) ? [def] : []

  return (
    <Modal open onClose={onClose} level="over" size="wide" icon={<Sparkles aria-hidden="true" />} title={title} bodyClassName="it-page gen-page">
      <div ref={box} className="gen-picker">
        {failed ? (
          <p className="it-note is-error">Не удалось загрузить генераторы — проверьте связь и откройте окно ещё раз.</p>
        ) : !catalog || !suggested ? (
          <p className="it-note gen-picker-wait">
            <Loader2 className="gen-spin" aria-hidden="true" /> Подбираем генераторы…
          </p>
        ) : (
          <>
            <div className="gen-picker-gens">
              <Segmented
                label="Генератор"
                value={genId ?? ''}
                options={[...chips, ...extra].map((g) => ({ value: g.id, label: <span title={g.description}>{g.title}</span> }))}
                onChange={choose}
              />
              <div className="gen-picker-find">
                <TextField
                  className="gen-search"
                  icon={<Search aria-hidden="true" />}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Другой генератор: дворф, японские, пираты…"
                  aria-label="Найти другой генератор"
                  type="search"
                />
                {query.trim() && (
                  <ul className="gen-picker-found" role="listbox" aria-label="Найденные генераторы">
                    {found === null ? (
                      <li className="gen-picker-none">Ищем…</li>
                    ) : foundDefs.length ? (
                      foundDefs.map((g) => (
                        <li key={g.id}>
                          <button type="button" onClick={() => choose(g.id)}>
                            {g.title}
                            <small>{catalog.categories.find((c) => c.id === g.category)?.label}</small>
                          </button>
                        </li>
                      ))
                    ) : (
                      <li className="gen-picker-none">Ничего не нашлось</li>
                    )}
                  </ul>
                )}
              </div>
            </div>

            {def && (
              <div className="gen-opts-row">
                {def.gendered && <Seg value={roll.opts.gender} options={GENDERS} label="Пол" onChange={(gender) => roll.change({ gender })} />}
                <NameFilters roll={roll} />
                {def.family_label && (
                  <Checkbox className="gen-check" checked={roll.opts.family} onChange={(family) => roll.change({ family })}>
                    {def.family_label}
                  </Checkbox>
                )}
                {def.latin && <LatinCheck roll={roll} />}
              </div>
            )}

            {roll.failed && !roll.batch ? (
              <p className="it-note is-error">Не удалось связаться с сервером.</p>
            ) : !roll.batch ? (
              <p className="it-note gen-picker-wait">
                <Loader2 className="gen-spin" aria-hidden="true" /> Придумываем…
              </p>
            ) : (
              def && <NameRows roll={roll} source={{ id: def.id, title: def.title }} mainTitle="Выбрать это имя" onMain={(n) => pick(n.text)} />
            )}

            <div className="gen-actions">
              <Button variant="frame" onClick={() => roll.run()} disabled={roll.busy || !genId || roll.pinned.length >= BATCH_SIZE} data-autofocus>
                {roll.busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
                {roll.pinned.length > 0 && <small className="gen-pinned-count">закреплено {roll.pinned.length}</small>}
              </Button>
              {def && (
                <a
                  className={buttonClass({ variant: 'quiet' })}
                  href={`/tools/generators/${def.id}`}
                  target="_blank"
                  rel="noreferrer"
                  title="Открыть этот генератор на отдельной вкладке"
                >
                  <ExternalLink aria-hidden="true" /> Все генераторы
                </a>
              )}
              <HotkeysNote row="выбрать строку" />
            </div>
            <CopiedNote text={roll.failed && roll.batch ? 'Не удалось связаться с сервером — попробуйте ещё раз' : null} />
            <ShortNote roll={roll} />
          </>
        )}
      </div>
    </Modal>
  )
}

/** Кнопка «генератор» рядом с полем имени: открывает окно и подставляет выбранное */
export function NamePickerButton({ hints, onPick, className, label = 'генератор', title }: { hints?: string[]; onPick: (name: string) => void; className?: string; label?: string; title?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="quiet" className={className} onClick={() => setOpen(true)} title="Подобрать имя в генераторе" aria-haspopup="dialog">
        <Sparkles aria-hidden="true" /> {label}
      </Button>
      {open && <NamePicker hints={hints} title={title} onPick={onPick} onClose={() => setOpen(false)} />}
    </>
  )
}
