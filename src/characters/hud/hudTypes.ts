/** Экран героя на телефоне (GameHud): разделы панели и что отдают экрану страница героя и комната. */
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { BookOpen, Backpack, ShieldCheck, Sparkles, Swords, UserRound } from 'lucide-react'

export const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']

/** Сколько ресурсов помещается на дуге вокруг героя; остальные — в окне «Бой» */
export const ARC_LIMIT = 5

export type HudTab = 'actions' | 'skills' | 'bag' | 'magic' | 'features' | 'hero'

export const RAIL: { id: HudTab; label: string; icon: LucideIcon }[] = [
  { id: 'actions', label: 'Бой', icon: Swords },
  { id: 'skills', label: 'Навыки', icon: ShieldCheck },
  { id: 'bag', label: 'Сумка', icon: Backpack },
  { id: 'magic', label: 'Магия', icon: Sparkles },
  { id: 'features', label: 'Умения', icon: BookOpen },
  { id: 'hero', label: 'Герой', icon: UserRound },
]

/** Что страница героя отдаёт экрану: уведомления, выборы, меню и отдых */
/** Что добавляет комната к экрану героя: свои окна в панели, пункты меню и журнал */
export interface HudExtra {
  /** body — окно на экране героя; onOpen — кнопка просто уводит с экрана */
  windows: { id: string; label: string; icon: LucideIcon; badge?: number; body?: ReactNode; onOpen?: () => void }[]
  menu?: ReactNode
  /** вместо истории своих бросков — общий журнал комнаты */
  rollLog?: ReactNode
  rollCount?: number
}

export interface HudControls {
  /** арт мира за героем */
  background: string | null
  notices: ReactNode[]
  /** меняется при новом уведомлении: окно уведомлений открывается само */
  noticeKey: string
  decisions: ReactNode
  decisionCount: number
  onJournal?: () => void
  onLongRest?: () => void
  /** что вернёт продолжительный отдых: в 2024 — все кости хитов, в 2014 — половину */
  longRestHint?: string
  /** «Сохранено», «Просмотр»: строка в меню */
  status?: ReactNode
  /** пункты меню за шевроном: новый уровень, правка, видимость */
  menu?: ReactNode
  /** куда ведёт первый пункт меню; по умолчанию — к списку персонажей */
  backTo?: { to: string; label: string }
  /** окна и пункты комнаты */
  extra?: HudExtra
}

export type Pop = 'notices' | 'decisions' | 'rolls' | 'rest' | null
