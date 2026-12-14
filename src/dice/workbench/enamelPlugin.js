/**
 * Плагин материала для 3D-превью: вставляет свой код в шейдер StandardMaterial
 * перед туманом. Так превью маскирует отражение хрома тем же кодом
 * (design/theme.ts → ENAMEL_SHADER), что и CustomMaterial у брошенных кубиков.
 */
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'

export class EnamelPlugin extends MaterialPluginBase {
  constructor(material, code, vertex) {
    super(material, 'VantageEnamel', 200, undefined, true, true)
    this.code = code
    this.vertex = vertex
  }

  getClassName() {
    return 'VantageEnamelPlugin'
  }

  getCustomCode(shaderType) {
    if (shaderType === 'fragment') return { CUSTOM_FRAGMENT_BEFORE_FOG: this.code }
    // картинка внутри хрусталя, повёрнутая к камере (design/theme.ts → CORE_VERTEX).
    // Ключ — всегда: точки вставки Babylon собирает ещё в конструкторе базового класса,
    // когда this.vertex не задан; без ключа точка не попадёт в список и код не вставится
    return { CUSTOM_VERTEX_UPDATE_WORLDPOS: this.vertex ?? '' }
  }
}
