import type { GeneratorDef } from '../engine'
import humans from './races-humans'
import elves from './races-elves'
import dwarves from './races-dwarves'
import monstrous from './races-monstrous'
import planar from './races-planar'
import beastfolk from './races-beastfolk'

const list: GeneratorDef[] = [...humans, ...elves, ...dwarves, ...monstrous, ...planar, ...beastfolk]

export default list
