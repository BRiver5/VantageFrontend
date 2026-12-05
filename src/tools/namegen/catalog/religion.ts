import type { GeneratorDef } from '../engine'
import gods from './religion-gods'
import faiths from './religion-faiths'
import clergy from './religion-clergy'
import holy from './religion-holy'

const list: GeneratorDef[] = [...gods, ...faiths, ...clergy, ...holy]

export default list
