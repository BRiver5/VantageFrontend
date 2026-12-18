import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HomebrewSettingData } from '../../../api/homebrewTypes'
import { WIZARD_STEPS, genreLabel, hubOrder, isSkipped, loadProgress, markReturn, saveProgress, stepIndex, takeReturn } from './wizardModel'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(k: string) {
    return this.data.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.data.set(k, v)
  }
  removeItem(k: string) {
    this.data.delete(k)
  }
}

const world = (patch: Partial<HomebrewSettingData> = {}): HomebrewSettingData => ({ name: 'Аэрум', pages: [], ...patch })

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage())
  vi.stubGlobal('sessionStorage', new MemoryStorage())
})
afterEach(() => vi.unstubAllGlobals())

describe('шаги мастера мира', () => {
  it('начинается с названия и кончается итогом, развилка перед итогом', () => {
    expect(WIZARD_STEPS[0].id).toBe('name')
    expect(WIZARD_STEPS.at(-1)?.id).toBe('summary')
    expect(stepIndex('hub')).toBe(WIZARD_STEPS.length - 2)
  })

  it('пропущенным считается пустой необязательный шаг', () => {
    const empty = world()
    expect(['genre', 'purpose', 'about', 'era'].every((s) => isSkipped(s as never, empty))).toBe(true)
    expect(isSkipped('name', empty)).toBe(false)
    const full = world({ genre: 'dark', purpose: ['book'], description: 'Мир пепла', current_year: 0 })
    expect(['genre', 'purpose', 'about', 'era'].some((s) => isSkipped(s as never, full))).toBe(false)
    // баннер без текста — шаг «О мире» тоже не пропущен; год 0 — это год, а не «пусто»
    expect(isSkipped('about', world({ image: '/media/a.webp' }))).toBe(false)
    expect(isSkipped('era', world({ current_year: 0 }))).toBe(false)
  })

  it('порядок путей зависит от первого назначения, пути не теряются', () => {
    expect(hubOrder(['campaign'])[0]).toBe('map')
    expect(hubOrder(['book', 'campaign'])[0]).toBe('character')
    expect(hubOrder(['lore'])[0]).toBe('timeline')
    const all = new Set(hubOrder(undefined))
    for (const p of ['campaign', 'oneshot', 'book', 'lore'] as const) expect(new Set(hubOrder([p]))).toEqual(all)
  })

  it('жанр: известный — подписью, свой — как ввели', () => {
    expect(genreLabel('sea')).toBe('Морской мир')
    expect(genreLabel('Космоопера')).toBe('Космоопера')
    expect(genreLabel(null)).toBeNull()
  })
})

describe('прогресс мастера', () => {
  it('хранится по id мира', () => {
    expect(loadProgress('w1')).toBeNull()
    saveProgress('w1', { step: 'era', max: 4, open: true })
    saveProgress('w2', { step: 'summary', max: 6, open: false })
    expect(loadProgress('w1')).toEqual({ step: 'era', max: 4, open: true })
    expect(loadProgress('w2')?.open).toBe(false)
  })

  it('испорченная запись не ломает мастер', () => {
    localStorage.setItem('vantage.world.wizard.v1', '{bad json')
    expect(loadProgress('w1')).toBeNull()
    localStorage.setItem('vantage.world.wizard.v1', JSON.stringify({ w1: { step: 'nope', max: 3 }, w2: { step: 'hub', max: 99, open: 1 } }))
    expect(loadProgress('w1')).toBeNull()
    expect(loadProgress('w2')).toEqual({ step: 'hub', max: WIZARD_STEPS.length - 1, open: true })
  })

  it('возврат с карты срабатывает один раз и только для своего мира', () => {
    markReturn('w1')
    expect(takeReturn('w2')).toBe(false)
    expect(takeReturn('w1')).toBe(true)
    expect(takeReturn('w1')).toBe(false)
  })
})
