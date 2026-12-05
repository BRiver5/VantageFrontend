import type { GeneratorDef } from '../engine'
import { MISC_FOOD } from './misc-food'
import { MISC_ARTS } from './misc-arts'
import { MISC_TIME } from './misc-time'
import { MISC_WORDS } from './misc-words'
import { MISC_NAMES } from './misc-names'

const list: GeneratorDef[] = [...MISC_FOOD, ...MISC_ARTS, ...MISC_TIME, ...MISC_WORDS, ...MISC_NAMES]

export default list
