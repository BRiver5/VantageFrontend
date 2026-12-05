import type { GeneratorDef } from '../engine'
import { SETTLEMENT_PLACES } from './settlements-places'
import { SETTLEMENT_FOLK } from './settlements-folk'
import { SETTLEMENT_URBAN } from './settlements-urban'
import { SETTLEMENT_CULTURE } from './settlements-culture'

const list: GeneratorDef[] = [...SETTLEMENT_PLACES, ...SETTLEMENT_FOLK, ...SETTLEMENT_URBAN, ...SETTLEMENT_CULTURE]

export default list
