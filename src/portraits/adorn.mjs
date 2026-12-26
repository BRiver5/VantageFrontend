/** Татуировки и пирсинг по словам НИП. Слова приходят с сервера (npc/peoples.json, приметы), слева они же буква в букву.
 *  Свой счётчик случайного: остальное лицо от украшений не меняется */
import { rnd } from './grow.mjs'
import { TATTOOS } from './ink.mjs'
import { PIERCINGS } from './pierce.mjs'
/** слова → [виды, краски вместо обычной] */
export const TATTOO = {
  'слеза под глазом': [['tear', 'tears']], 'точки под глазами': [['dots', 'dashes']], 'полоса через глаза': [['bandit']], 'знак сокола': [['falcon']], 'клинок через глаз': [['slit'], ['black', 'blue', 'sepia']], 'печать вокруг глаза': [['eyeSeal'], ['arcane', 'fel', 'star', 'blue']],
  'святой знак на лбу': [['sun', 'star8'], ['gold', 'black', 'sepia']], 'третий глаз': [['thirdEye']], 'полумесяц на лбу': [['moon', 'moons']], 'руны на лбу': [['runeBrow']], 'терновый венец': [['thornBrow']],
  'паутина на щеке': [['web']], 'паук на щеке': [['spider']], 'кинжал на щеке': [['dagger']], 'счёт дней на щеке': [['tally']], 'масти на щеке': [['suits'], ['duo']], 'клеймо на щеке': [['brand'], ['black', 'sepia']], 'созвездие на щеке': [['stars'], ['star', 'blue', 'gold']], 'перо на щеке': [['feather']], 'завиток на щеке': [['spiral', 'spirals']], 'плющ на щеке': [['ivy'], ['herb']],
  'след молнии': [['lightning']], 'тигриные полосы': [['tiger']], 'языки на пол-лица': [['tribal']], 'половина лица залита': [['half'], ['black', 'red']], 'череп на лице': [['skull'], ['black', 'white']], 'стежки у рта': [['stitches']], 'полосы на подбородке': [['chinLines', 'chinWedge', 'lipLine']], 'узор через нос': [['noseBand', 'noseDots']], 'руны на пол-лица': [['runeHalf']],
  'светящиеся знаки': [['runeHalf', 'eyeSeal', 'runeBrow', 'collar'], ['arcane', 'star', 'fel']],
  'змея на шее': [['snake']], 'дракон на шее': [['dragon']], 'роза на шее': [['rose'], ['duo', 'black']], 'ворон на шее': [['raven']], 'мотылёк на шее': [['moth']], 'крылья на горле': [['wings']], 'якорь на шее': [['anchor']], 'руны вокруг шеи': [['collar']], 'плетёнка вокруг шеи': [['knots']], 'чешуя на шее': [['scales']], 'пламя на шее': [['flames'], ['ember', 'black']], 'петля на шее': [['gallows']],
}
export const PIERCING = {
  'кольцо в ноздре': ['noseRing', 'noseRings'], 'камушек в ноздре': ['noseGem', 'noseStud'], 'кольцо в носу': ['septum', 'shoe'], 'тяжёлое кольцо в носу': ['bull'], 'кость в носу': ['noseBone'], 'цепочка от носа к уху': ['noseChain'],
  'кольцо в брови': ['browRing', 'browRings'], 'штанга в брови': ['browBar'], 'шипы над бровью': ['spikes'], 'камень во лбу': ['frontGem'], 'цепочка через лоб': ['diadem'], 'бусины на скуле': ['cheekRow'],
  'кольцо в губе': ['lipRing', 'lipSide'], 'два кольца в губе': ['lipPair'], 'шип под губой': ['spike'], 'цепочка от губы к уху': ['lipChain'],
  'кольца по краю уха': ['row'], 'тоннель в мочке': ['tunnel'], 'клык в ухе': ['tooth'], 'кристалл в ухе': ['crystal'], 'монеты в ухе': ['coins'], 'штанга через ухо': ['industrial'],
}
const EARRING = ['hoop', 'hoop', 'bigHoop', 'stud', 'gemStud', 'drops']
/** Челка прячет лоб, длинные пряди — верх уха. Украшенное место причёска открывает */
const BANGS = /^(wolf|mop|sweepFringe|waveShag|fringeCrop|choppy|splitFringe|afro|curtainLong|wolfCurly|frenchBob)$/, OPEN = /^(backNape|crew|curlCrop|fringeCrop|coilShort|lineup|topBun|slickWet|tieBack|neatPart|sleekPart|wetPart|softCrop|wispyShort|thinBack|plait|pairs|braidCrown|fulani|twists|bun|highTail|wreath|elf(?!Crop|Veil)\w+)$/
const bare = (d, spot, one, { f, dark, long }) => { if (d.hair && (spot === 'front' ? BANGS.test(d.hair) : !OPEN.test(d.hair))) d.hair = one(f ? dark ? ['fulani', 'bun'] : ['bun', 'highTail', 'braidCrown'] : long ? ['tieBack', 'topBun'] : dark ? ['lineup', 'coilShort'] : ['neatPart', 'crew', 'slickWet', 'wetPart']) }
/** Ухо и шею сбоку видно, только когда голова повёрнута */
const turn = d => { const c = d.cam; if (!c || Math.abs(c.yaw) > .38) return; const was = c.yaw; c.yaw = (was > 0 ? 1 : -1) * .40; if (d.gaze) d.gaze = [d.gaze[0] + Math.sin(c.yaw * -.85) - Math.sin(was * -.85), ...d.gaze.slice(1)] }
/** Украсить готовое описание: только людей и тех, у кого лицо человеческое */
export function adorn(d, t, seed, { dark, old, rich, f } = {}) {
  const r = rnd(seed * 911 + 41), one = a => a[Math.floor(r() * a.length)], side = d.cam?.yaw > 0 ? -1 : 1, ink = TATTOO[t.tattoo], hole = PIERCING[t.piercing] || (t.ear === 'серьга' && EARRING), who = { f, dark, long: /длинн/.test(t.hair_style || '') }
  if (ink) {
    const [kinds, paints] = ink, kind = one(kinds), paint0 = paints ? one(paints) : dark ? one(['white', 'ochre', 'gold', 'white']) : one(['black', 'black', 'black', 'black', 'blue', 'sepia', 'black', 'red'])
    // чернила на тёмной коже не видны: там рисуют светлым
    const paint = dark && /^(black|sepia|blue)$/.test(paint0) ? one(['white', 'ochre', 'white']) : paint0
    if (TATTOOS[kind].at === 'brow' || /третий глаз|лбу|венец/.test(t.tattoo)) bare(d, 'front', one, who)
    // под повязкой рисунка у глаза не видно
    d.tattoos = [{ kind, paint, side: d.patch && TATTOOS[kind].at === 'eye' ? -1 : side, age: Math.min(1, .1 + .5 * r() + (old ? .35 : 0)) }]
  }
  if (hole) {
    const kind = one(hole), at = PIERCINGS[kind].at, metal = one(rich ? ['gold', 'gold', 'silver'] : ['silver', 'steel', 'iron', 'copper', 'gold']), stone = one(['ruby', 'emerald', 'sapphire', 'amethyst', 'amber', 'turquoise', 'moon', 'onyx'])
    d.piercings = [{ kind, side, metal, stone }]; if (at === 'ear' && r() < .35) d.piercings.push({ kind: kind === 'industrial' || kind === 'row' ? 'stud' : kind, side: -side, metal, stone })
    if (/row|cuff|industrial/.test(kind)) bare(d, 'ear', one, who), turn(d); if (at === 'front' || kind === 'spikes') bare(d, 'front', one, who)
    if (at === 'ear' || /Chain/.test(kind)) d.earTuck = true // серьгу не прячем под волосами
  }
  return d
}
