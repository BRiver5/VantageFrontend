/** Мифы и фольклор народов мира: боги, духи, герои, места и сокровища — по мифологиям. */
import type { GeneratorDef } from '../engine'
import { inCategory } from './creatures-kit'
import slavic from './folklore-slavic'
import norse from './folklore-norse'
import greek from './folklore-greek'
import celtic from './folklore-celtic'
import egypt from './folklore-egypt'
import east from './folklore-east'
import india from './folklore-india'
import china from './folklore-china'
import japan from './folklore-japan'
import mesoamerica from './folklore-mesoamerica'
import africa from './folklore-africa'
import misc from './folklore-misc'

const list: GeneratorDef[] = [
  ...slavic,
  ...norse,
  ...greek,
  ...celtic,
  ...egypt,
  ...east,
  ...india,
  ...china,
  ...japan,
  ...mesoamerica,
  ...africa,
  ...misc,
].map(inCategory('folklore'))

export default list
