/** Ровно та часть Babylon, что нужна превью (см. babylon.js) */
export class Vector3 {
  constructor(x: number, y: number, z: number)
  x: number
  y: number
  z: number
  static Zero(): Vector3
}
export class Color3 {
  set(r: number, g: number, b: number): Color3
}
export class Color4 {
  constructor(r: number, g: number, b: number, a: number)
}
export class Engine {
  constructor(canvas: HTMLCanvasElement, antialias?: boolean, options?: Record<string, unknown>, adaptToDeviceRatio?: boolean)
  runRenderLoop(fn: () => void): void
  resize(): void
  dispose(): void
}
export interface PointerInfo {
  type: number
  pickInfo: { hit: boolean; faceId: number } | null
}
export class Scene {
  constructor(engine: Engine)
  clearColor: Color4
  onPointerObservable: { add(fn: (info: PointerInfo) => void): unknown }
  onBeforeRenderObservable: { add(fn: () => void): unknown }
  render(): void
}
export class ArcRotateCamera {
  constructor(name: string, alpha: number, beta: number, radius: number, target: Vector3, scene: Scene)
  alpha: number
  beta: number
  radius: number
  minZ: number
  fov: number
  lowerRadiusLimit: number | null
  upperRadiusLimit: number | null
  wheelPrecision: number
  panningSensibility: number
  useAutoRotationBehavior: boolean
  autoRotationBehavior: { idleRotationSpeed: number; idleRotationWaitTime: number } | null
  attachControl(canvas: HTMLCanvasElement, noPreventDefault?: boolean): void
  inputs: { removeByType(type: string): void }
}
export class HemisphericLight {
  constructor(name: string, direction: Vector3, scene: Scene)
  intensity: number
}
export class DirectionalLight {
  constructor(name: string, direction: Vector3, scene: Scene)
  intensity: number
  diffuse: Color3
}
export class Texture {
  constructor(url: string | null, scene: Scene, ...rest: unknown[])
  level: number
  coordinatesMode: number
  updateURL(url: string, buffer?: null, onLoad?: () => void, forcedExtension?: string): void
  dispose(): void
}
export class StandardMaterial {
  constructor(name: string, scene: Scene)
  diffuseTexture: Texture | null
  bumpTexture: Texture | null
  reflectionTexture: Texture | null
  specularTexture: Texture | null
}
/** Свой код во фрагментный шейдер материала (перед туманом) */
export class EnamelPlugin {
  constructor(material: StandardMaterial, code: string)
}
export class Mesh {
  constructor(name: string, scene: Scene)
  material: StandardMaterial | null
  getIndices(): ArrayLike<number> | null
  getVerticesData(kind: string): ArrayLike<number> | null
  dispose(): void
}
export class VertexData {
  positions: number[] | null
  normals: number[] | null
  uvs: number[] | null
  indices: number[] | null
  applyToMesh(mesh: Mesh): void
}
