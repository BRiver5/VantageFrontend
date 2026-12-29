/**
 * Окно «Генератор имён» для полей, где выбирают имя (создание героя и другие): чьё имя (подходящие по
 * подсказкам — первыми), те же настройки, что на странице генераторов, и десять вариантов.
 * Нажатие на имя — подставить его в поле.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Dices, Loader2, Sparkles } from 'lucide-react'
import { getNamegenCatalog, searchGenerators, type GeneratorMeta, type NamegenCatalog } from '../../api/namegen'
import { useKeybinding } from '../../input/useKeybinding'
import { Button, Modal } from '../../ui/kit'
import { NameOptions, NameRows, useNameRoll, useRollKey } from './kit'
import { Opt } from './options'
import { useSearch } from './state'
import { placeOf, toolsOf } from './tools'
import { Failed, Pending } from './ui'

/** Инструменты, которые дают имена людей и народов */
const NAME_TOOLS = ['names', 'roles']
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
  return useMemo(
    () => (ids && catalog ? ids.map((id) => catalog.generators.find((g) => g.id === id)).filter((g): g is GeneratorMeta => !!g) : null),
    [ids, catalog],
  )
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
  const { ids, busy } = useSearch(query)
  const place = catalog && genId ? placeOf(catalog, genId) : null
  const def = place?.gen
  const roll = useNameRoll(genId)

  // первый подходящий генератор — сразу
  useEffect(() => {
    if (!genId && suggested?.length) setGenId(suggested[0].id)
  }, [genId, suggested])
  useEffect(() => {
    if (genId) roll.reset({ ...roll.opts, like: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genId])

  // Escape закрывает окно (Modal); дальше окна, под которым открыт генератор, он не идёт
  useKeybinding('dialog.close', (e) => e.stopPropagation())
  useRollKey(() => !roll.busy && roll.run(), box)

  /** народы и занятия; первыми — подходящие герою. По запросу — то, что нашёл сервер, до ветви и края */
  const options = useMemo(() => {
    if (!catalog) return []
    const name = (id: string) => ({ value: id, label: placeOf(catalog, id)?.gen?.title ?? id })
    if (query.trim()) return (ids ?? []).filter((id) => NAME_TOOLS.includes(placeOf(catalog, id)?.tool.id ?? '')).map(name)
    const all = toolsOf(catalog).filter((t) => NAME_TOOLS.includes(t.id))
    return [
      ...(suggested ?? []).map((g) => ({ ...name(g.id), group: 'Подходящие' })),
      ...all.flatMap((t) => t.kinds.map((k) => ({ value: `kind:${k.id}`, label: k.label, group: k.group }))),
    ]
  }, [catalog, query, ids, suggested])
  const choose = (v: string) => {
    const kind =
      catalog &&
      toolsOf(catalog)
        .flatMap((t) => (NAME_TOOLS.includes(t.id) ? t.kinds : []))
        .find((k) => `kind:${k.id}` === v)
    setQuery('')
    setGenId(kind ? kind.variants[0].id : v)
  }

  return (
    <Modal open onClose={onClose} level="over" size="wide" title={title} bodyClassName="gen-page">
      <div ref={box} className="gen-picker">
        {failed ? (
          <p className="gen-wait">Не удалось загрузить генераторы — проверьте связь и откройте окно ещё раз.</p>
        ) : !def || !place?.kind ? (
          <Pending />
        ) : (
          <>
            <div className="gen-opts" role="group" aria-label="Настройки">
              <Opt
                label="Чьё имя"
                value={options.some((o) => o.value === def.id) ? def.id : `kind:${place.kind.id}`}
                options={options}
                onSearch={setQuery}
                empty={busy ? 'Ищем…' : undefined}
                onChange={choose}
              />
              {place.kind.variants.length > 1 && (
                <Opt
                  label={place.kind.variantLabel}
                  value={def.id}
                  options={place.kind.variants.map((v) => ({ value: v.id, label: v.label, group: v.group }))}
                  onChange={setGenId}
                />
              )}
              <NameOptions def={def} roll={roll} />
              <Button variant="frame" className="gen-roll" onClick={() => roll.run()} disabled={roll.busy} data-autofocus title="Пробел">
                {roll.busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
              </Button>
            </div>
            {roll.batch ? (
              <NameRows
                roll={roll}
                source={{ id: def.id, title: def.title }}
                mainTitle="Выбрать это имя"
                onMain={(n) => {
                  onPick(n.text)
                  onClose()
                }}
              />
            ) : (
              !roll.failed && <Pending />
            )}
            {roll.failed && <Failed retry={() => roll.run()} />}
          </>
        )}
      </div>
    </Modal>
  )
}

/** Кнопка «генератор» рядом с полем имени: открывает окно и подставляет выбранное */
export function NamePickerButton({
  hints,
  onPick,
  className,
  label = 'генератор',
  title,
}: {
  hints?: string[]
  onPick: (name: string) => void
  className?: string
  label?: string
  title?: string
}) {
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
