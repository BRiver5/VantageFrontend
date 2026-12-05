import type { GeneratorDef } from '../engine'
import magic from './characters-magic'
import martial from './characters-martial'
import social from './characters-social'

const list: GeneratorDef[] = [...social.slice(0, 1), ...magic, ...martial, ...social.slice(1)]

export default list
