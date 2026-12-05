import type { GeneratorDef } from '../engine'
import { inCategory } from './creatures-kit'
import dragons from './creatures-dragons'

const list: GeneratorDef[] = [...dragons].map(inCategory('creatures'))

export default list
