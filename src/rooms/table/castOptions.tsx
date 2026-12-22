/** Варианты сегментов броска в бою: преимущество и кто бросает (заклинание и действие) */
import { Dices, Hand } from 'lucide-react'

export const ADVANTAGE = [
  { value: 'none', label: 'Обычно' },
  { value: 'adv', label: 'Преимущество' },
  { value: 'dis', label: 'Помеха' },
] as const
export const MODES = [
  { value: 'auto', label: 'бросает сервер', icon: <Dices aria-hidden="true" /> },
  { value: 'manual', label: 'ввожу сам', icon: <Hand aria-hidden="true" /> },
] as const
