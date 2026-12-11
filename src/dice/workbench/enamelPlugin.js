/**
 * Плагин материала для 3D-превью: вставляет свой код в шейдер StandardMaterial
 * перед туманом. Так превью маскирует отражение хрома тем же кодом
 * (design/theme.ts → ENAMEL_SHADER), что и CustomMaterial у брошенных кубиков.
 */
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'

export class EnamelPlugin extends MaterialPluginBase {
  constructor(material, code) {
    super(material, 'VantageEnamel', 200, undefined, true, true)
    this.code = code
  }

  getClassName() {
    return 'VantageEnamelPlugin'
  }

  getCustomCode(shaderType) {
    return shaderType === 'fragment' ? { CUSTOM_FRAGMENT_BEFORE_FOG: this.code } : null
  }
}
