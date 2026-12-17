/**
 * Каталог снаряжения с индексом по slug: один запрос на всё приложение.
 */
import { useState } from 'react'
import { getEquipmentIndex } from './api'
import type { EquipmentIndex } from './api'
import { useAsync } from './hooks/useAsync'

/**
 * Каталог снаряжения с индексом по slug. Гранты ссылаются на предметы только по
 * slug, а деталь открывается по uuid — без индекса не построить ни имя, ни
 * ссылку. Запрос синглтонный, так что второй и последующие вызовы бесплатны.
 */
export function useEquipmentIndex(): EquipmentIndex | null {
  const [index, setIndex] = useState<EquipmentIndex | null>(null)
  useAsync(
    [],
    () => getEquipmentIndex(),
    (i) => {
      setIndex(i)
    },
    () => {},
  )
  return index
}
