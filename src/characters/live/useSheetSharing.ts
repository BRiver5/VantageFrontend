/**
 * Копия и ссылка на лист. Копия — новый персонаж текущего игрока (сервер копирует способности
 * с выборами, решения и инвентарь): чужой лист — «Скопировать себе», свой — «Сделать копию»;
 * после — сразу на новый лист. Ссылка открывается и без входа, пока лист не «Только вы».
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { copyCharacter } from '../../api'
import type { UserMe } from '../../types/auth'
import type { Character } from '../../types/character'
import { copyText } from '../../lib/clipboard'

export function useSheetSharing(user: UserMe | null) {
  const [copying, setCopying] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [linkCopied, setLinkCopied] = useState(false)
  const navigate = useNavigate()

  const copyToMe = async (character: Character) => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/characters/${character.id}`)}`)
      return
    }
    setCopying(true)
    setCopyError(null)
    try {
      const created = await copyCharacter(character.id)
      if (!created.id) throw new Error('Сервер не вернул копию')
      navigate(`/characters/${created.id}`)
    } catch (err) {
      setCopyError(err instanceof Error ? err.message : 'Не удалось скопировать персонажа')
    } finally {
      setCopying(false)
    }
  }

  const copyLink = async (character: Character) => {
    const url = `${location.origin}/characters/${character.id}`
    if (!(await copyText(url))) prompt('Ссылка на лист', url)
    setLinkCopied(true)
    setTimeout(() => setLinkCopied(false), 1800)
  }

  return { copying, copyError, linkCopied, copyToMe, copyLink }
}
