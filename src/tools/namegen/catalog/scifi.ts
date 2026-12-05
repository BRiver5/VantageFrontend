import type { GeneratorDef } from '../engine'
import { inCategory } from './creatures-kit'
import aliens from './scifi-aliens'
import people from './scifi-people'
import space from './scifi-space'
import ships from './scifi-ships'
import factions from './scifi-factions'
import tech from './scifi-tech'
import wasteland from './scifi-wasteland'

const list: GeneratorDef[] = [...space, ...ships, ...aliens, ...people, ...factions, ...tech, ...wasteland].map(inCategory('scifi'))

export default list
