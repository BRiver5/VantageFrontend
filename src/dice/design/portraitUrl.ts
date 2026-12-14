/** Адреса портретов наборов. Лёгкий модуль: сама съёмка (portrait.ts) тянет Babylon */
import type { DesignRecord } from './api'

/** Портрет официального набора лежит статикой (scripts/dice/portraits.mjs); копия набора класса берёт его по origin */
export const officialPortrait = (origin: string) => `/assets/dice/portraits/${origin}.webp`

/** Чем показать набор: свой снимок, снимок официального набора или ничего (тогда рисуется грань в 2D) */
export const portraitOf = (rec: Pick<DesignRecord, 'portrait' | 'origin'>): string | null => rec.portrait || (rec.origin ? officialPortrait(rec.origin) : null)

/** Нужно ли снять набор: своего снимка нет, и это не копия официального */
export const needsPortrait = (rec: Pick<DesignRecord, 'portrait' | 'origin'>) => !rec.portrait && !rec.origin
