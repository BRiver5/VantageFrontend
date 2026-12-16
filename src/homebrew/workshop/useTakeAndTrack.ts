/** Сообщество: «взять себе» и отслеживание чужих записей с отменой. */
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../../auth/AuthContext'
import { copyHomebrew, getHomebrew } from '../../api'
import { addToTracker } from '../../tools/trackerBridge'
import type { CardActions } from '../browse'
import { toCreature } from '../model'
import { errorText, type Toast } from './model'

export function useTakeAndTrack(onToast: (t: Toast) => void): CardActions {
  const navigate = useNavigate()
  const { user } = useAuth()
  return {
    onTake: user
      ? async (h) => {
          try {
            const mine = await copyHomebrew(h.id)
            onToast({ text: `«${h.name}» теперь и в вашей Мастерской` })
            navigate(`/homebrew/${mine.id}`)
          } catch (e) {
            onToast({ text: errorText(e) })
          }
        }
      : undefined,
    onTracker: async (h) => {
      try {
        const full = await getHomebrew(h.id)
        if (full.kind === 'creature') addToTracker([toCreature(full.id, full.data)])
        onToast({ text: `«${h.name}» в трекере инициативы` })
      } catch (e) {
        onToast({ text: errorText(e) })
      }
    },
  }
}
