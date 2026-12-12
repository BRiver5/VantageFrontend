/**
 * Babylon для 3D-превью редактора кубиков. Подключается через этот JS-файл, а типы
 * описаны вручную в babylon.d.ts: в типах Babylon 5 есть глобальное
 * HTMLCanvasElement.requestPointerLock(): void, которое ломает свежий lib.dom.
 * Версия та же, что внутри dice-box (5.57.1).
 */
export { Engine } from '@babylonjs/core/Engines/engine'
export { Scene } from '@babylonjs/core/scene'
export { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
export { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
export { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
export { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector'
export { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
export { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
export { Texture } from '@babylonjs/core/Materials/Textures/texture'
export { Mesh } from '@babylonjs/core/Meshes/mesh'
export { TransformNode } from '@babylonjs/core/Meshes/transformNode'
export { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
export { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
export { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
export { EnamelPlugin } from './enamelPlugin'
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Behaviors/Cameras/autoRotationBehavior'
