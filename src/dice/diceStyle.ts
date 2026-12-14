/**
 * Сцена кубиков dice-box: когда библиотека грузит модели и кубики, темам-наборам
 * из редактора кубиков нужен их нарисованный атлас.
 */
import { D as DiceObject } from '@3d-dice/dice-box/dist/Dice.js'
import { applyDesignMaterials } from './design/theme'

/** Сцену отдаёт сама библиотека, когда грузит модели и кубики */
let hooked = false
export function hookDiceScene(): void {
  if (hooked) return
  hooked = true
  const wrap = (name: 'loadModels' | 'loadDie') => {
    const original = (DiceObject as unknown as Record<string, (...a: unknown[]) => unknown>)[name].bind(DiceObject)
    ;(DiceObject as unknown as Record<string, (...a: unknown[]) => unknown>)[name] = (options: unknown, sc: unknown) => {
      // материалы темы к этому моменту уже созданы: наборам из редактора кубиков — их атлас
      if (sc) applyDesignMaterials(sc as Parameters<typeof applyDesignMaterials>[0])
      return original(options, sc)
    }
  }
  wrap('loadModels')
  wrap('loadDie')
}
