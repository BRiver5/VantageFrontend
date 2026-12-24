/** Какие сюжеты открыли на этом устройстве: по умолчанию задание показано так, как его видят игроки. */
import { useState } from 'react'
import { readJson, writeJson } from '../../lib/storage'

const KEY = 'vantage.quests.opened'
const MAX = 200

const opened = (): string[] => {
  const raw = readJson(KEY)
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
}

export function useSpoiler(id: string): [open: boolean, setOpen: (v: boolean) => void] {
  const [state, setState] = useState({ id, open: opened().includes(id) })
  // тот же экран показал другое задание
  const now = state.id === id ? state : { id, open: opened().includes(id) }
  const setOpen = (open: boolean) => {
    const rest = opened().filter((x) => x !== id)
    writeJson(KEY, open ? [id, ...rest].slice(0, MAX) : rest)
    setState({ id, open })
  }
  return [now.open, setOpen]
}
