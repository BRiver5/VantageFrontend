/**
 * Поля с генератором: вместо выдуманного примера в placeholder — имя из подходящего генератора (/api/namegen),
 * рядом 🎲 (подставить: пустое поле получает тот самый пример, дальше — новые) и ссылка на страницу генератора.
 */
import { useState, type InputHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import { Dices, ExternalLink, Loader2 } from 'lucide-react'
import { rollName, useGenExample } from './genNames'
import { genHref } from './tools'
import { IconButton } from '../../ui/kit'

/** 🎲 и ↗ рядом с полем */
export function GenTools({
  gen,
  value,
  example,
  onPick,
  what = 'название',
}: {
  gen: string | null | undefined
  value?: string
  example?: string | null
  onPick: (name: string) => void
  what?: string
}) {
  const [busy, setBusy] = useState(false)
  if (!gen) return null
  const roll = async () => {
    if (!value?.trim() && example) return onPick(example)
    setBusy(true)
    try {
      const name = await rollName(gen)
      if (name) onPick(name)
    } catch {
      /* без подсказки — название можно ввести самому */
    } finally {
      setBusy(false)
    }
  }
  return (
    <span className="gen-tools">
      <IconButton onClick={() => void roll()} disabled={busy} label={`Предложить ${what}`}>
        {busy ? <Loader2 className="it-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
      </IconButton>
      <Link
        className="ui-icon-btn"
        to={genHref(gen)}
        target="_blank"
        rel="noopener"
        title="Открыть генератор в новой вкладке"
        aria-label="Открыть генератор в новой вкладке"
      >
        <ExternalLink aria-hidden="true" />
      </Link>
    </span>
  )
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'placeholder'>

/** Поле ввода с примером из генератора, 🎲 и ссылкой; без gen — обычное поле с hint */
export function GenInput({
  gen,
  sample,
  hint,
  value,
  onValue,
  what,
  wrapClass,
  ...rest
}: InputProps & {
  gen: string | null | undefined
  /** номер примера: у строк списка — разные */
  sample?: number
  /** подсказка, пока пример не пришёл (или если генератора нет) */
  hint?: string
  value: string
  onValue: (v: string) => void
  what?: string
  wrapClass?: string
}) {
  const example = useGenExample(gen, sample)
  return (
    <span className={`gen-input${wrapClass ? ` ${wrapClass}` : ''}`}>
      <input {...rest} value={value} placeholder={example ?? hint} onChange={(e) => onValue(e.target.value)} />
      <GenTools gen={gen} value={value} example={example} onPick={onValue} what={what} />
    </span>
  )
}
