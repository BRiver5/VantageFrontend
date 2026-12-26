/** НИП из генератора → страница базы знаний комнаты. Чего хочет и что скрывает — в тайне: игрокам её не видно. */
import type { GeneratedSet } from '../api/namegen'
import type { ScreenNote } from '../types/rooms'

export type NpcPageDraft = Required<Pick<ScreenNote, 'title' | 'body' | 'page_type'>> & { npc: { role: string; portrait: string | null } }

export function npcPage(set: GeneratedSet, portrait: string | null): NpcPageDraft {
  const text = (key: string) => String(set.fields.find((f) => f.key === key)?.value ?? '')
  const line = (label: string, key: string) => (text(key) ? `**${label}.** ${text(key)}` : '')
  const open = [text('appearance'), line('Манера', 'mannerism'), line('Голос и речь', 'voice')]
  const secret = [line('Характер', 'trait'), line('Хочет', 'want'), line('Тайна', 'secret')].filter(Boolean)
  return {
    title: text('name'),
    page_type: 'npc',
    npc: { role: text('occupation').slice(0, 200), portrait },
    body: [...open.filter(Boolean), ...(secret.length ? [`:::secret Для мастера\n${secret.join('\n\n')}\n:::`] : [])].join('\n\n') + '\n',
  }
}
