/** Ровно та часть Babylon, что нужна превью (см. babylon.js) */
export class Vector3 {
  constructor(x: number, y: number, z: number)
  x: number
  y: number
  z: number
  set(x: number, y: number, z: number): Vector3
  static Zero(): Vector3
}
export class Matrix {
  static FromValues(...m: number[]): Matrix
}
export class Quaternion {
  static FromRotationMatrix(m: Matrix): Quaternion
}
export class Color3 {
  constructor(r?: number, g?: number, b?: number)
  set(r: number, g: number, b: number): Color3
}
export class Color4 {
  constructor(r: number, g: number, b: number, a: number)
}
export class Engine {
  constructor(canvas: HTMLCanvasElement, antialias?: boolean, options?: Record<string, unknown>, adaptToDeviceRatio?: boolean)
  runRenderLoop(fn: () => void): void
  stopRenderLoop(fn?: () => void): void
  getRenderWidth(): number
  getRenderHeight(): number
  resize(): void
  dispose(): void
}
export interface PointerInfo {
  type: number
  pickInfo: { hit: boolean; faceId: number; pickedMesh: Mesh | null } | null
}
export class Scene {
  constructor(engine: Engine)
  clearColor: Color4
  onPointerObservable: { add(fn: (info: PointerInfo) => void): unknown }
  onBeforeRenderObservable: { add(fn: () => void): unknown }
  executeWhenReady(fn: () => void): void
  render(): void
}
export class ArcRotateCamera {
  constructor(name: string, alpha: number, beta: number, radius: number, target: Vector3, scene: Scene)
  alpha: number
  beta: number
  radius: number
  target: Vector3
  minZ: number
  fov: number
  lowerRadiusLimit: number | null
  upperRadiusLimit: number | null
  wheelPrecision: number
  panningSensibility: number
  useAutoRotationBehavior: boolean
  autoRotationBehavior: { idleRotationSpeed: number; idleRotationWaitTime: number } | null
  attachControl(canvas: HTMLCanvasElement, noPreventDefault?: boolean): void
  /** направление в мире для оси в системе камеры (x — вправо, y — вверх, z — вперёд) */
  getDirection(local: Vector3): Vector3
  inputs: { removeByType(type: string): void }
}
export class HemisphericLight {
  constructor(name: string, direction: Vector3, scene: Scene)
  intensity: number
  direction: Vector3
  diffuse: Color3
  groundColor: Color3
}
export class DirectionalLight {
  constructor(name: string, direction: Vector3, scene: Scene)
  intensity: number
  diffuse: Color3
  specular: Color3
  direction: Vector3
}
export class Texture {
  constructor(url: string | null, scene: Scene, ...rest: unknown[])
  level: number
  coordinatesMode: number
  hasAlpha: boolean
  anisotropicFilteringLevel: number
  updateURL(url: string, buffer?: null, onLoad?: () => void, forcedExtension?: string): void
  dispose(): void
}
export class StandardMaterial {
  constructor(name: string, scene: Scene)
  diffuseColor: Color3
  specularColor: Color3
  emissiveColor: Color3
  specularPower: number
  alpha: number
  useAlphaFromDiffuseTexture: boolean
  disableLighting: boolean
  dispose(): void
  diffuseTexture: Texture | null
  bumpTexture: Texture | null
  reflectionTexture: Texture | null
  specularTexture: Texture | null
  emissiveTexture: Texture | null
}
/** Свой код во фрагментный шейдер материала (перед туманом) */
export class EnamelPlugin {
  constructor(material: StandardMaterial, code: string, vertex?: string)
}
export class TransformNode {
  constructor(name: string, scene: Scene)
  position: Vector3
  rotation: Vector3
  scaling: Vector3
  dispose(): void
}
export class Mesh {
  constructor(name: string, scene: Scene)
  material: StandardMaterial | null
  rotationQuaternion: Quaternion | null
  position: Vector3
  rotation: Vector3
  scaling: Vector3
  parent: TransformNode | Mesh | null
  isPickable: boolean
  metadata: unknown
  visibility: number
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
export function CreateBox(name: string, options: { width?: number; height?: number; depth?: number; faceUV?: unknown[] }, scene: Scene): Mesh
export function CreatePlane(name: string, options: { width?: number; height?: number; size?: number }, scene: Scene): Mesh
