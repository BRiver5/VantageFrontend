/**
 * Выпадающий список в тёмной теме вместо системного <select>: кнопка со значением и меню под ней.
 * Длинный список — с поиском. Стрелки ходят по пунктам, Enter выбирает, Escape закрывает.
 * На телефоне поиск ждёт касания: клавиатура поднимается только по нему, а список встаёт в то, что она оставила.
 * Пункт может нести картинку, вторую строку и что-то справа (цену, метки) — тогда и кнопка
 * показывает картинку и вторую строку выбранного.
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useCallback, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'
import { focusSearch, isTouch } from '../input/touch'
import { useDismiss } from '../input/useDismiss'
import { skinAt } from './kit/skin'
import { TextField } from './kit/Inputs'

export interface DropdownOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  /** картинка слева (предмет, значок школы): крупнее значка, в рамке */
  image?: ReactNode
  /** вторая строка под названием: урон, КД, уровень и школа */
  hint?: string
  /** справа в строке: цена, метки */
  end?: ReactNode
  /** неактивен: виден, но не выбирается; причина — в title */
  disabled?: boolean
  title?: string
  /** заголовок над первым пунктом группы; пункты одной группы идут подряд. Поиск находит и по нему */
  group?: string
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')

export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  label,
  placeholder = '—',
  placeholderHint,
  icon,
  className,
  disabled,
  searchable,
  searchPlaceholder = 'Найти',
  onSearch,
  empty = 'Ничего не нашлось',
}: {
  value: T
  options: readonly DropdownOption<T>[]
  onChange: (v: T) => void
  /** для чтения с экрана и подсказки */
  label: string
  /** текст, когда значение не выбрано */
  placeholder?: string
  /** вторая строка кнопки, когда значение не выбрано (у списков с картинками) */
  placeholderHint?: string
  /** иконка слева от значения */
  icon?: ReactNode
  className?: string
  /** недоступен: кнопка не открывает список */
  disabled?: boolean
  /** поле поиска вверху списка; по умолчанию — когда пунктов больше восьми */
  searchable?: boolean
  searchPlaceholder?: string
  /** свой поиск: список получает запрос и сам отдаёт отобранные options (умный поиск по базе) */
  onSearch?: (q: string) => void
  /** текст пустого списка */
  empty?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState<{ left: number; top: number; minWidth: number; maxHeight: number } | null>(null)
  // список в body: шкурку (styles/ui/skins.css) берёт у кнопки
  const [skin, setSkin] = useState<string>()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  // при своём поиске выбранного может не быть среди отобранных — помним последнее найденное
  const last = useRef<DropdownOption<T> | undefined>(undefined)
  const found = value === '' ? undefined : options.find((o) => o.value === value)
  if (found) last.current = found
  const current = found ?? (value !== '' && last.current?.value === value ? last.current : undefined)
  const rich = useMemo(() => options.some((o) => o.image !== undefined || o.hint), [options])
  const withSearch = searchable ?? options.length > 8
  const shown = useMemo(
    () => (q && !onSearch ? options.filter((o) => [o.label, o.hint, o.group].some((s) => s && norm(s).includes(norm(q)))) : options),
    [options, q, onSearch],
  )

  // в поиск коснулись: дальше экран двигает клавиатура, а не читатель
  const typing = useRef(false)

  const place = useCallback(() => {
    if (!btn.current || !pop.current) return
    const r = btn.current.getBoundingClientRect()
    // видимая часть экрана: без клавиатуры
    const vv = window.visualViewport
    const top = (vv?.offsetTop ?? 0) + 8
    const bottom = (vv ? vv.offsetTop + vv.height : window.innerHeight) - 8
    const room = document.documentElement.clientWidth - 16
    const minWidth = Math.min(room, Math.max(r.width, rich ? 320 : 200))
    const width = Math.min(room, Math.max(pop.current.offsetWidth, minWidth))
    const left = Math.max(8, Math.min(r.left, room + 8 - width))
    // полная высота, даже если сейчас список ужат
    const full = Math.min(pop.current.scrollHeight + 2, 360, window.innerHeight * 0.6)
    const under = bottom - r.bottom - 6
    const over = r.top - 6 - top
    if (full <= under) setPos({ left, top: r.bottom + 6, minWidth, maxHeight: full })
    else if (full <= over) setPos({ left, top: r.top - 6 - full, minWidth, maxHeight: full })
    else {
      // целиком не встаёт ни под кнопкой, ни над ней: прижимаем к краю видимого, кнопку можно закрыть
      const maxHeight = Math.min(full, bottom - top)
      setPos({ left, top: under >= over ? bottom - maxHeight : top, minWidth, maxHeight })
    }
  }, [rich])

  useDismiss(
    [btn, pop],
    (why) => {
      if (why === 'scroll' && typing.current && isTouch()) place()
      else setOpen(false)
    },
    { enabled: open, scroll: 'outside' },
  )

  useLayoutEffect(() => {
    if (open) place()
  }, [open, shown.length, place])

  // клавиатура меняет только видимую часть: resize окна при этом не приходит
  useEffect(() => {
    const vv = window.visualViewport
    if (!open || !vv) return
    vv.addEventListener('resize', place)
    vv.addEventListener('scroll', place)
    return () => {
      vv.removeEventListener('resize', place)
      vv.removeEventListener('scroll', place)
    }
  }, [open, place])

  // поиск получает фокус, когда список встал на место; на телефоне — только по касанию
  const placed = !!pos
  useEffect(() => {
    if (open && placed && focusSearch()) search.current?.focus()
  }, [open, placed])

  const setQuery = (s: string) => {
    setQ(s)
    setActive(0)
    onSearch?.(s)
  }
  const show = () => {
    typing.current = false
    setSkin(skinAt(btn.current))
    if (q) setQuery('')
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    setOpen(true)
  }
  const pick = (o: DropdownOption<T> | undefined) => {
    if (!o || o.disabled) return
    onChange(o.value)
    setOpen(false)
    btn.current?.focus()
  }
  // стрелки перескакивают неактивные пункты
  const step = (from: number, d: 1 | -1) => {
    for (let i = from + d; i >= 0 && i < shown.length; i += d) if (!shown[i].disabled) return i
    return from
  }
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') setActive((a) => step(a, 1))
    else if (e.key === 'ArrowUp') setActive((a) => step(a, -1))
    else if (e.key === 'Enter') pick(shown[active])
    else if (e.key === 'Escape') (setOpen(false), btn.current?.focus())
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  const text = (main: ReactNode, hint: string | undefined) =>
    rich ? (
      <span className="ui-dd-text">
        <span>{main}</span>
        {hint && <small>{hint}</small>}
      </span>
    ) : (
      <span>{main}</span>
    )

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`ui-dd${rich ? ' ui-dd--rich' : ''}${open ? ' is-open' : ''}${current ? '' : ' is-empty'}${className ? ` ${className}` : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            show()
          } else if (open) keys(e)
        }}
      >
        {rich ? <span className="ui-dd-img">{current?.image ?? <b>?</b>}</span> : (current?.icon ?? icon)}
        {text(current?.label ?? placeholder, current ? current.hint : placeholderHint)}
        <ChevronDown className="ui-dd-chev" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            ref={pop}
            className={`ui-dd-pop${rich ? ' ui-dd-pop--rich' : ''}`}
            data-skin={skin}
            // до расчёта места — прозрачный, а не visibility: hidden: скрытое не берёт фокус
            style={pos ?? { opacity: 0, pointerEvents: 'none' }}
            onKeyDown={keys}
          >
            {withSearch && (
              <TextField
                look="plain"
                size="sm"
                className="ui-dd-search"
                icon={<Search aria-hidden="true" />}
                ref={search}
                value={q}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                onFocus={() => (typing.current = true)}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}
            <ul role="listbox" aria-label={label}>
              {shown.map((o, i) => (
                <Fragment key={o.value}>
                  {o.group && o.group !== shown[i - 1]?.group && (
                    <li className="ui-dd-group" role="presentation">
                      {o.group}
                    </li>
                  )}
                  <li>
                    <button
                      type="button"
                      role="option"
                      aria-selected={o.value === value}
                      aria-disabled={o.disabled || undefined}
                      disabled={o.disabled}
                      title={o.title}
                      className={i === active ? 'is-active' : undefined}
                      onMouseEnter={() => !o.disabled && setActive(i)}
                      onClick={() => pick(o)}
                    >
                      {rich ? <span className="ui-dd-img">{o.image}</span> : o.icon}
                      {text(o.label, o.hint)}
                      {o.end !== undefined && <span className="ui-dd-end">{o.end}</span>}
                      {o.value === value && <Check className="ui-dd-check" aria-hidden="true" />}
                    </button>
                  </li>
                </Fragment>
              ))}
              {!shown.length && <li className="ui-dd-none">{empty}</li>}
            </ul>
          </div>,
          document.body,
        )}
    </>
  )
}
