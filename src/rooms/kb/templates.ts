/**
 * База знаний: шаблоны новых страниц (локация, НИП, квест, лавка, таблица, доска расследования) — папка, текст и тип.
 */
import { Dices, FileText, MapPin, Pin, ScrollText, Store, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { PageType } from '../../types/rooms'

/* ---------- шаблоны: только заголовки разделов, без заглушек ---------- */

/** type — у страницы будут поля квеста, НИП или лавки */
export const TEMPLATES: { name: string; icon: LucideIcon; folder: string; body: string; type?: PageType }[] = [
  { name: 'Пустая страница', icon: FileText, folder: '', body: '' },
  { name: 'Локация', icon: MapPin, folder: 'Локации', body: '## Впечатление\n\n## Кто здесь\n\n## Что можно найти\n' },
  { name: 'НИП', icon: UserRound, folder: 'Персонажи', type: 'npc', body: '## Чего хочет\n\n## Что знает\n' },
  { name: 'Квест', icon: ScrollText, folder: 'Квесты', type: 'quest', body: '## Зацепка\n\n## Награда\n' },
  { name: 'Лавка', icon: Store, folder: 'Лавки', type: 'shop', body: '' },
  {
    name: 'Таблица случайностей',
    icon: Dices,
    folder: 'Таблицы',
    body: '```random\nСлухи в таверне\n- Мельник видел огни на болотах\n- Кузнец задолжал гильдии воров\n- В колодце что-то шепчет по ночам\n- Караван из столицы не пришёл\n```\n',
  },
  { name: 'Доска расследования', icon: Pin, folder: 'Доски', body: '```board\n{"h":560,"items":[]}\n```\n' },
]
