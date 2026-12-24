/** Породы звериных народов: у каждой своё строение черепа. s — ползунки (form.mjs), own — детали, if — каким тегам подходит, q — как часто встречается */
export const BREEDS = {
  goblin: [
    { n: 'крючконос', s: { noseL: .25, noseD: -.10, chin: .3 } },
    { n: 'нетопырь', s: { noseL: -.62, noseD: .55, noseW: .35, eye: .16, lid: .20, wide: .05, len: -.05, chin: -.4, mouthW: .1, smile: .3 }, own: { ear: { t: [1.70, 8.28, -.10], w: .44, d: .15 }, body: { k: .92 } } },
    { n: 'жаба', s: { wide: .24, crown: -.16, muz: .26, mouthW: .42, noseL: -.42, noseW: .45, eyeOut: .09, eye: .10, cheek: .35, jawd: .15, chin: -.5, nk: .30, eyeUp: .03 }, own: { ear: { t: [1.55, 7.20, -.10], w: .23 }, body: { k: 1.10, w: 1.05, slope: 1.2, lift: 1.25 } } },
    { n: 'крыса', s: { len: .46, muz: -.22, wide: -.10, noseL: -.15, noseD: .10, crown: -.08, chin: -.3, mouthW: -.10, eye: -.10, jawd: -.3, eyeOut: .01 }, own: { ear: { t: [1.35, 8.10, -.05], w: .36 }, body: { k: .92, w: .94 }, fangK: 1.3 } },
    { n: 'картошка', s: { noseL: .05, noseW: 1.05, noseD: .12, wide: .08, cheek: .3, smile: .6, eye: -.08, chin: -.2, brow: .3 }, own: { ear: { t: [1.52, 7.22, -.18], w: .32 }, body: { k: 1.06 } } },
    { n: 'серп', s: { noseL: .55, noseD: -.42, chin: 1.5, chinUp: .26, wide: -.10, muz: -.08, cheek: .25, jawd: -.1, mouthW: -.08, eye: -.05 }, own: { ear: { t: [1.66, 7.92, -.34], w: .24 } } },
    { n: 'мертвец', s: { wide: -.08, crown: .12, cheek: -.35, muz: -.12, eye: .10, eyeZ: -.05, lid: -.12, brow: .8, noseL: -.20, noseW: -.25, jawd: -.35, nk: -.12, mouthW: .06 }, own: { fangK: 1.5, body: { k: .93, w: .94 } } },
    { n: 'зубастый', s: { jawd: .9, jawp: .10, muz: .20, mouthW: .24, smile: -.7, noseL: -.30, noseW: .2, brow: 1.0, eye: -.12, chin: .1, wide: .06, nk: .2 }, own: { tusks: .85, tuskAt: .5, fangK: 1.7, body: { k: 1.12, w: 1.06, slope: .7 } } },
  ],
  orc: [
    { n: 'рубака', s: {} },
    { n: 'кабан', s: { snout: 1, noseW: .15, len: .06, eye: -.10, eyeOut: .02, cheek: .2, mouthW: .06, brow: .2, smile: -.3 }, own: { tuskK: 1.35, tuskAt: .78, ear: { t: [1.12, 7.66, -.02], w: .25 } } },
    { n: 'горилла', s: { crown: .0, brow: .30, muz: .24, len: .22, noseW: .45, noseL: -.7, noseD: .15, mouthY: -.04, mouthW: .28, jawd: .3, eye: -.10, eyeZ: .02, nk: .12 }, own: { tuskK: .8, body: { k: 1.05, w: 1.06 } } },
    { n: 'полукровка', s: { wide: -.10, brow: -.45, cheek: -.05, jawd: -.35, muz: -.12, noseW: -.30, noseL: .25, eye: .08, lid: .22, nk: -.16, crown: .05, mouthW: -.08, lips: .1 }, own: { tuskK: .7, body: { k: .93, w: .95 } }, q: 1.3 },
    { n: 'бульдог', s: { jawd: .85, jawp: .13, muz: .22, cheek: .4, noseL: -.55, noseW: .25, noseD: .22, wide: .08, smile: -.8, mouthW: .15, eye: -.05, nk: .15 }, own: { tuskK: 1.3, tuskAt: .72 } },
    { n: 'скала', s: { chin: 1.6, jawd: .45, brow: .9, crown: .10, wide: -.02, noseL: .35, noseW: .05, cheek: .1, eye: -.10, mouthW: .02, nk: .1 }, own: { tuskK: .9, body: { k: 1.06, w: 1.05 } } },
    { n: 'ястреб', s: { noseL: 1.0, noseD: -.55, noseW: -.22, wide: -.10, cheek: .25, muz: -.14, brow: .5, jawd: -.15, tilt: .12, crown: .06, nk: -.08 }, own: { ear: { t: [1.24, 7.56, -.26], w: .19 }, body: { k: .96, w: .96 } } },
    { n: 'медведь', s: { wide: .17, muz: .20, crown: -.06, cheek: .45, noseW: .5, noseL: -.1, noseD: .1, eye: -.08, eyeOut: .03, jawd: .35, smile: .5, brow: .1, nk: .25 }, own: { tuskK: 1.0, ear: { t: [1.06, 7.30, -.12], w: .23 }, body: { k: 1.08, w: 1.04, slope: 1 } } },
  ],
  dragon: [
    { n: 'обычный', s: {} },
    { n: 'бык', s: { len: -.24, muz: .24, depth: .20, jawd: .35, cheek: .22, brow: .5, nk: .12, eye: -.08, nose: .05 }, own: { noseHorns: [[2.02, .52], [1.62, .26]], hornK: 1.2 } },
    { n: 'гадюка', s: { len: .24, muz: -.26, depth: -.18, crown: -.16, jawd: -.22, wide: -.04, brow: .3, tilt: .12, eye: .05 }, own: { frill: .62, spikeK: .5, fang: 1.25 } },
    { n: 'череп', s: { len: -.04, muz: -.16, depth: -.10, crown: .08, arch: -.08, cheek: -.28, brow: 1.1, jawp: .10, jawd: -.05, eye: .06, lid: .12 }, own: { horns: 'forward', fang: 1.35 } },
    { n: 'клюв', s: { len: -.34, muz: -.16, depth: .28, arch: .12, droop: -.13, crown: .04, jawd: -.05, brow: -.2 }, own: { crest: 'high', horns: null, spikeK: .6, fang: .7 } },
    { n: 'мудрец', s: { len: .16, arch: -.07, nose: .10, tip: .08, muz: -.04, brow: .4, crown: .05 }, own: { barbels: 1, chin: .24, frill: .40, horns: 'up' } },
    { n: 'латник', s: { len: -.10, wide: .13, muz: .26, depth: -.16, crown: -.16, tip: .10, brow: .7, cheek: .15, jawd: .12, nk: .1 }, own: { chin: .30, spikeK: 1.5, horns: 'curled', horn2: 'short' } },
  ],
  kobold: [
    { n: 'обычный', s: {} },
    { n: 'геккон', s: { len: -.46, muz: .42, eye: .26, eyeOut: .03, crown: .05, depth: .15, jawd: .1, brow: -.6 }, own: { spikeK: .4, fang: .5, horns: 'cut' } },
    { n: 'крысомордый', s: { len: .34, muz: -.18, depth: -.08, eye: -.16, crown: -.08, nose: .05, jawd: -.15 }, own: { spikeK: .7, fang: 1.1 } },
    { n: 'псовый', s: { len: .02, muz: .35, depth: .42, arch: -.10, nose: .08, jawd: .45, cheek: .15, eye: -.10 }, own: { hornK: .8 } },
    { n: 'рогач', s: { len: -.20, wide: .12, muz: .2, depth: .25, brow: .8, eye: -.06, droop: -.05 }, own: { noseHorns: [[1.82, .30]], frill: .55, horns: 'up', hornK: .75 } },
    { n: 'бульдог', s: { len: -.32, muz: .62, jawd: .75, jawp: .15, cheek: .30, depth: .22, crown: -.06, nk: .15 }, own: { under: .22, fang: .5 } },
  ],
  lizard: [
    { n: 'крокодил', s: {} },
    { n: 'гавиал', s: { len: .24, muz: -.36, tip: .30, depth: -.12, nose: .07, jawd: -.15, crown: .04 }, own: { fang: .8 } },
    { n: 'игуана', s: { len: -.46, depth: .42, muz: .02, arch: .06, droop: -.03, crown: .10, jawd: .30, dewlap: 1, cheek: .2, open: -.04, eye: .04 }, own: { crest: 'spiky', noTeeth: 1, spikeK: .3 } },
    { n: 'рогатая ящерица', s: { len: -.56, wide: .16, muz: .30, depth: .12, crown: -.08, brow: 1, open: -.04, jawd: .1 }, own: { noTeeth: 1, crown: .46, chin: .14, spikeK: 1.6, crest: null } },
    { n: 'хамелеон', s: { len: -.44, muz: -.05, depth: .30, casque: 1, eye: .42, eyeOut: .04, lid: -.42, open: -.045, droop: .05, jawd: .15, brow: .2 }, own: { noTeeth: 1, crest: null, spikeK: 0, scale: 1.3 } },
    { n: 'варан', s: { len: -.06, muz: -.20, tip: -.12, depth: .05, crown: -.04, jawd: -.12, brow: -.4, open: -.03, nk: .12 }, own: { noTeeth: 1, crest: null, spikeK: 0, scale: 1.45 } },
    { n: 'плащеносный', s: { len: -.40, muz: .02, depth: .12, open: .04, eye: .08, crown: -.02 }, own: { ruff: .95, crest: null, spikeK: 0, fang: .7 } },
    { n: 'геккон', s: { len: -.56, muz: .42, wide: .02, eye: .52, eyeUp: .04, lid: .25, depth: .15, crown: -.06, open: -.045, brow: -.8 }, own: { noTeeth: 1, crest: null, spikeK: 0, scale: 1.6 } },
  ],
  turtle: [
    { n: 'болотная', s: {} },
    { n: 'каймановая', s: { len: .34, wide: .30, muz: .46, jawd: .70, crown: -.06, depth: .08, hook: .9, cheek: .4, brow: 1.4, eye: -.16, nk: .25, wrinkle: .8, open: .02 }, own: { chin: .09, scale: 1.3, shell: { h: .85, keel: .34 } } },
    { n: 'морская', s: { len: -.20, wide: .08, crown: .16, depth: .34, arch: .05, eye: .46, lid: .30, hook: .5, wrinkle: -.6, nk: .15, brow: .2 }, own: { shell: { h: .7, sx: 1.05 } } },
    { n: 'мягкотелая', s: { len: .22, muz: -.22, depth: -.12, crown: -.12, snork: 1, eye: .04, wrinkle: -.5, brow: -.6, hook: -.3 }, own: { shell: { h: .5 } } },
    { n: 'сухопутная', s: { len: -.48, wide: .14, muz: .40, crown: .20, depth: .34, jawd: .30, nk: -.12, brow: .5, eye: .05, wrinkle: .6, hook: .2 }, own: { shell: { h: 1.25 } } },
    { n: 'матамата', s: { len: .10, wide: .36, muz: .16, crown: -.34, depth: -.32, snork: .8, eye: -.22, eyeUp: .03, cheek: .3, wrinkle: 1.2, hook: -.4, nk: .2 }, own: { shell: { h: .8, keel: .24 }, chin: .10 } },
  ],
  frog: [
    { n: 'прудовая', s: {} },
    { n: 'квакша', s: { wide: -.14, muz: -.06, eye: .30, eyeOut: .15, eyeUp: .08, lid: .15, crown: -.12, jawd: -.10, len: -.05 }, own: { smooth: 1 } },
    { n: 'жаба', s: { len: -.24, muz: .10, crown: .16, depth: .2, eye: -.16, eyeUp: -.02, lid: -.22, jawd: .15, warts: 1, gland: 1, brow: 1 }, q: 1.4 },
    { n: 'рогатая', s: { wide: .10, len: -.28, muz: .16, jawd: .22, crown: .12, eyehorn: 1, eye: -.12, warts: .6, open: .01 } },
    { n: 'древолаз', s: { wide: -.24, muz: -.14, len: .12, depth: .16, crown: .10, eye: -.12, eyeUp: -.05, jawd: -.22, brow: .3 }, own: { vivid: 3 } },
    { n: 'бык', s: { wide: .14, muz: .18, jawd: .50, crown: -.06, cheek: .2, eye: -.08, len: -.06 } },
    { n: 'остромордая', s: { len: .52, muz: -.16, depth: -.05, wide: -.08, crown: -.04, eye: .04, brow: .8 } },
  ],
  cat: [
    { n: 'домашний', s: {}, q: 1.2 },
    { n: 'лев', if: /рыж|белая/, s: { len: .50, muz: .30, depth: .10, jawd: .70, wide: .04, crown: -.12, eye: -.24, eyeUp: .02, eyeOut: .015, cheek: -.05, brow: 1.0, nose: .06, nk: .2, leather: .35 }, own: { tone: '#b98848', male: { mane: 1 }, round: 1, plain: 1, ear: { t: [.90, 8.32, .30], w: .30, e: 3.4, g: .5 } } },
    { n: 'тигр', if: /полосат/, s: { len: .38, muz: .34, jawd: .55, wide: .08, cheek: .20, crown: -.08, eye: -.22, eyeOut: .015, brow: .7, nose: .04, nk: .2, leather: .3 }, own: { tone: '#b8622a', round: 1, fluff: 1.5, ear: { t: [.84, 8.34, .32], w: .30, e: 3.4, g: .5 } } },
    { n: 'леопард', if: /пятнист|чёрн/, s: { len: .34, muz: .24, jawd: .42, crown: -.10, wide: .03, eye: -.18, brow: .6, nk: .15, leather: .22 }, own: { spot: 3.3, round: 1, fluff: .7, ear: { t: [.82, 8.28, .32], w: .28, e: 3.4, g: .5 } } },
    { n: 'гепард', if: /пятнист/, s: { len: .10, wide: -.12, crown: -.06, muz: -.06, eye: -.10, eyeUp: .03, jawd: .05, cheek: -.15 }, own: { round: 1, fluff: .6, tears: 1, ear: { b: [.46, 7.80, .36], t: [.80, 8.22, .30], w: .28, e: 3.2, g: .55 } } },
    { n: 'рысь', if: /сер|рыж|пятнист|белая/, s: { len: .12, jawd: .15, cheek: .30, wide: .04, eye: -.08 }, own: { fluff: 2.3, tuft: .55, ear: { t: [.84, 8.92, .36], w: .36 } } },
    { n: 'сервал', if: /пятнист|рыж/, s: { len: .12, wide: -.16, crown: -.08, muz: -.06, cheek: -.12, eye: -.08 }, own: { fluff: .6, ear: { b: [.40, 7.86, .40], t: [.72, 9.20, .36], w: .46, e: 2.8, g: .6 } } },
    { n: 'персидский', if: /бел|сер|рыж|чёрн/, s: { len: -.62, muz: .22, wide: .10, cheek: .32, eye: .20, eyeOut: .03, lid: .30, tilt: -.14, crown: .03, jawd: .05, arch: .03 }, own: { fluff: 2.0, plain: 1, ear: { b: [.52, 7.82, .42], t: [.86, 8.36, .42], w: .28 } } },
    { n: 'сиамский', if: /бел|сер|чёрн/, s: { len: .36, muz: -.22, wide: -.15, cheek: -.22, eye: -.02, tilt: .14, crown: -.05, jawd: -.05, nk: -.15 }, own: { fluff: .45, plain: 1, ear: { b: [.50, 7.76, .42], t: [1.12, 8.74, .42], w: .46 } } },
    { n: 'манул', if: /сер|полосат/, s: { len: -.28, wide: .16, crown: -.16, cheek: .40, eye: .02, lid: -.14, tilt: -.16, muz: .06 }, own: { round: 1, fluff: 2.2, ear: { b: [.64, 7.62, .36], t: [1.10, 7.98, .30], w: .27, e: 3, g: .55 } } },
    { n: 'саблезубый', if: /рыж|полосат|бур/, s: { len: .52, muz: .20, depth: .10, jawd: .10, crown: -.08, eye: -.20, brow: .9, nk: .25, leather: .25 }, own: { round: 1, sabre: .52, ear: { t: [.84, 8.34, .32], w: .29, e: 3, g: .55 } } },
  ],
  fox: [
    { n: 'лесной', s: {}, q: 1.3 },
    { n: 'фенек', if: /бел|рыж/, s: { len: -.34, muz: -.05, eye: .30, eyeOut: .02, wide: .04, crown: .02, jawd: -.1 }, own: { fluff: .9, ear: { b: [.38, 7.68, .30], t: [.98, 9.18, .24], w: .54, d: .22 } } },
    { n: 'песец', if: /бел|сереб|сер/, s: { len: -.34, muz: .20, wide: .14, cheek: .35, depth: .10, eye: .02 }, own: { fluff: 2.1, ear: { b: [.46, 7.70, .28], t: [.68, 8.22, .24], w: .27, e: 3, g: .55 } } },
    { n: 'гривистый', if: /рыж|бур/, s: { len: .24, muz: -.05, wide: -.10, crown: -.05, eye: -.08, nk: .1 }, own: { fluff: .8, nape: 1, ear: { t: [.72, 9.04, .24], w: .42, e: 2.6, g: .65 } } },
    { n: 'волчий', if: /сереб|чёрн|сер|бур/, s: { len: .10, muz: .42, depth: .22, wide: .10, cheek: .10, jawd: .45, eye: .04, eyeOut: .045, eyeZ: .04, lid: .25, nk: .2, tilt: .04 }, own: { fluff: 1.6, fang: 1.7, ear: { b: [.42, 7.74, .28], t: [.62, 8.42, .22], w: .28 } } },
    { n: 'корсак', if: /рыж|сер/, s: { len: -.16, muz: .10, wide: .10, crown: -.08, cheek: .25, tilt: .10, lid: -.14 }, own: { fluff: 1.3, ear: { b: [.46, 7.66, .28], t: [.94, 8.36, .20], w: .32 } } },
  ],
  mushroom: [
    { n: 'мухомор', s: {}, own: { cap: 'dome' } },
    { n: 'колокольчик', s: { wide: -.18, eye: .15, eyeOut: -.10, mouthW: -.35, mouthY: .06, smile: .4 }, own: { cap: 'bell' } },
    { n: 'боровик', s: { wide: .10, belly: .28, top: -.05, eye: -.10, brow: .9, mouthW: .15, lips: .3, mouthY: -.03 }, own: { cap: 'bun', capK: .9 } },
    { n: 'лисичка', s: { wide: -.06, top: .16, belly: -.10, eyeOut: .25, mouthW: .10, smile: 1.1, ribs: .012 }, own: { cap: 'funnel' } },
    { n: 'зонтик', s: { wide: -.14, top: -.12, belly: .06, skirt: 1, eye: .06, mouthW: -.25, browUp: .10 }, own: { cap: 'flat' } },
    { n: 'сморчок', s: { wide: .02, belly: .10, brow: 1.4, browUp: -.09, eye: -.12, mouthW: .1, smile: -.7 }, own: { cap: 'morel', pits: 1 } },
    { n: 'опята', s: { wide: -.05, eyeOut: .10, eye: .08, smile: .8, mouthW: -.05 }, own: { cap: 'dome', capK: .82, cluster: 1 } },
    { n: 'дождевик', s: { wide: .20, top: .15, belly: .10, eyeOut: .30, eye: .22, eyeUp: -.10, mouthW: -.4, mouthY: -.02, brow: -.4 }, own: { cap: 'puff', capK: 1.18 } },
  ],
}
/** Насколько ползунки гуляют внутри породы */
const LOOSE = { noseL: .22, noseW: .20, noseD: .14, chin: .30, wave: .5,  len: .12, wide: .07, muz: .13, tip: .06, depth: .13, arch: .035, nose: .025, droop: .035, crown: .06, back: .10, jawd: .16, jawp: .035, open: .012, cheek: .16, brow: .40, eye: .09, eyeUp: .025, eyeOut: .015, look: .10, lid: .13, tilt: .09, nk: .06, belly: .10, top: .06, mouthW: .20, mouthY: .03, smile: .45, browUp: .04, lips: .2, casque: .25, ruff: .2, dewlap: .3, eyehorn: .3 }
const SMALL = { goblin: { jawp: .4, arch: 0, nose: 0, droop: .3, open: .8 }, orc: { jawp: .4, arch: 0, nose: 0, droop: .3, len: .6, open: .6 }, frog: { eye: .6, crown: .7, open: .4, depth: .7 }, turtle: { len: .7, jawp: .3, open: .6 }, cat: { open: 0, jawp: 0, len: .8, back: .5, arch: .6 }, fox: { jawp: 0, open: 1 }, mushroom: { wide: 1.2, eyeUp: 2, eyeOut: 8 } }
export function breed(beast, tag, f, r, want) {
  const L = BREEDS[beast], ok = L.filter(b => !b.if || b.if.test(tag)); let k = r() * ok.reduce((a, b) => a + (b.q || 1), 0), b = ok.at(-1); for (const o of ok) { k -= o.q || 1; if (k < 0) { b = o; break } } if (want != null) b = L[want % L.length]
  const s = { ...b.s }, K = SMALL[beast] || {}; for (const q in LOOSE) { const g = (r() + r() + r() - 1.5) / 1.5 * LOOSE[q] * 1.35 * (K[q] ?? 1); if (['casque', 'dewlap', 'eyehorn'].includes(q)) { if (s[q]) s[q] *= 1 + g } else s[q] = (s[q] || 0) + g }
  const own = { ...b.own, ...(f ? {} : b.own?.male) }; delete own.male; if (f && /goblin|orc/.test(beast)) { s.brow -= .35; s.jawd -= .18; s.nk -= .14; s.lips += .18; s.lid += .06 } return { n: b.n, s, own }
}
