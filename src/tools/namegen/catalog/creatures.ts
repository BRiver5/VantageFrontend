import type { GeneratorDef } from '../engine'
import { inCategory } from './creatures-kit'
import dragons from './creatures-dragons'
import beasts from './creatures-beasts'
import fey from './creatures-fey'
import fiends from './creatures-fiends'
import undead from './creatures-undead'
import elements from './creatures-elements'

const list: GeneratorDef[] = [...dragons, ...beasts, ...fey, ...fiends, ...undead, ...elements].map(inCategory('creatures'))

export default list
