import { useState } from 'react'
import { copyText } from '../lib/clipboard'
import { useDelayedEffect } from './useDelayedEffect'

/** Копирование с коротким «Скопировано» (или «Не удалось скопировать») на 1,5 секунды. */
export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  useDelayedEffect(1500, [copied], () => {
    if (copied) setCopied(null)
  })
  const copy = (text: string, label = 'Скопировано') => {
    void copyText(text).then((ok) => setCopied(ok ? label : 'Не удалось скопировать'))
  }
  /** Показать своё сообщение в той же строке */
  const say = (text: string) => setCopied(text)
  return { copied, copy, say }
}
