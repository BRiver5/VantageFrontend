import type { GeneratorDef } from '../engine'
import { BUILDINGS_SHOPS } from './buildings-shops'
import { BUILDINGS_LEISURE } from './buildings-leisure'
import { BUILDINGS_CIVIC } from './buildings-civic'

const list: GeneratorDef[] = [...BUILDINGS_SHOPS, ...BUILDINGS_LEISURE, ...BUILDINGS_CIVIC]

export default list
