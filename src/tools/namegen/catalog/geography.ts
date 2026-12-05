import type { GeneratorDef } from '../engine'
import { GEO_REALMS } from './geography-realms'
import { GEO_NATURE } from './geography-nature'

const list: GeneratorDef[] = [...GEO_REALMS, ...GEO_NATURE]

export default list
