/**
 * Темы музыки сайта: только основные места (все пакеты — у мастера в комнате). Картины — общественное достояние,
 * открытая коллекция Художественного музея Кливленда (CC0), кадры 900×200 в public/assets/music:
 * таверна и деревня — Тенирс, город — Валансьен, лес — Бертен, горы — Курбе, бухта — Лейн, пустыня — Жером,
 * подземелье — Гюбер Робер.
 */
import type { MusicPackSummary } from '../types/music'
import { presetOf } from '../rooms/sound/presets'

export type SiteTheme = { title: string; slug: string; art: string }

export const SITE_THEMES: SiteTheme[] = [
  { title: 'Таверна', slug: 'fe_t_tavern', art: 'tavern' },
  { title: 'Город', slug: 'fe_a_city', art: 'city' },
  { title: 'Деревня', slug: 'fe_a_village', art: 'village' },
  { title: 'Лес', slug: 'fe_b_forest', art: 'forest' },
  { title: 'Горы', slug: 'fe_m_mountains', art: 'mountains' },
  { title: 'Бухта', slug: 'seafaring_a_shipwreckcove', art: 'sea' },
  { title: 'Пустыня', slug: 'desert_a_desert', art: 'desert' },
  { title: 'Подземелье', slug: 'fe_c_dungeoncorridors', art: 'dungeon' },
]

/** темы, для которых на сервере есть пакет, в порядке SITE_THEMES */
export function siteThemes(packs: readonly MusicPackSummary[]): (SiteTheme & { id: string })[] {
  return SITE_THEMES.flatMap((t) => {
    const p = packs.find((x) => x.slug === t.slug) ?? packs.find((x) => presetOf(x).title === t.title)
    return p ? [{ ...t, id: p.id }] : []
  })
}
