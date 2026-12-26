/** Черты и выражения. Лицо собирается из обычных частей — брови, глаза, нос, рот, овал, — и каждая лишь немного
 *  отходит от нормального лица: людей различают мелочи, а крупные отклонения дают карикатуру. Народ, возраст
 *  и полнота добавляются в people.mjs. Ползунки `v-…` — свои, плавные; значения −1..1, как у морфов MakeHuman. */
const S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2))
/** Высота складки верхнего века над точкой x, исходные места */
export const lidFold = x => 7.386 - ((x - .345) / .19) ** 2 * .072
/** Край века по длине глаза: каждый участок двигается сам, поэтому самое широкое место глаза может быть где угодно.
 *  Веко скользит по шару: чем дальше от середины, тем глубже. up — верхнее (1) или нижнее (−1), + открывает глаз */
const lidAt = (up, c, w) => (x, y, z, v) => {
  const k = bell(x, c, w) * S(.12, .185, x) * S(.54, .45, x) * S(.95, 1.15, z) * (up > 0 ? S(7.268, 7.296, y) * S(7.44, 7.345, y) : S(7.288, 7.262, y) * S(7.12, 7.232, y)); if (!k) return NIL
  const dy = up * .036 * v * k, h = y - 7.288, q = t => Math.sqrt(Math.max(.004, .0300 - t * t)); return [0, dy, q(h + dy) - q(h)]
}
/** Край губы на расстоянии c от середины: + полнее */
const lipAt = (up, c, w) => (x, y, z, v) => { const k = bell(x, c, w) * S(.36, .27, x) * S(1.15, 1.35, z) * (up > 0 ? S(6.612, 6.675, y) * S(6.80, 6.72, y) : S(6.600, 6.535, y) * S(6.38, 6.47, y)); return [0, up * .034 * v * k, .006 * v * k] }
const NIL = [0, 0, 0]
/** Где кожа едет за бровью: веко внизу стоит на месте, лоб вверху растягивается */
const lift = y => S(7.375, 7.47, y) * S(7.92, 7.56, y)
/** Каждый: (исходное место, значение) → сдвиг [x, y, z]. x — модуль, сторона вернётся потом */
/** Линия рта у сомкнутых губ исходной сетки */
const seam = x => 6.607 + .0025 * S(0, .04, x) + .002 * S(.12, .16, x)
const OWN = {
  'v-jaw': (x, y, z, v) => [x * .20 * v * S(7.15, 6.62, y) * S(5.75, 6.15, y) * S(-.55, .1, z), 0, 0],
  'v-face': (x, y, z, v) => [x * .13 * v * bell(y, 7.0, .55) * S(-.8, .1, z), 0, 0],
  'v-chin': (x, y, z, v) => { const k = S(6.52, 6.2, y) * S(5.75, 6.05, y) * S(.3, .9, z); return [0, -.13 * v * k, .10 * v * k] },
  'v-mid': (x, y, z, v) => [0, -.11 * v * S(7.2, 6.8, y) * S(5.5, 6.1, y) * S(.1, .7, z), 0],
  'v-ridge': (x, y, z, v) => { const k = bell(y, 7.50, .13) * S(.72, .35, x) * S(.7, 1.1, z); return [0, -.035 * v * k, .085 * v * k] },
  'v-bone': (x, y, z, v) => { const k = bell(x, .56, .20) * bell(y, 7.0, .17) * S(.2, .7, z); return [.085 * v * k, 0, .05 * v * k] },
  'v-hollow': (x, y, z, v) => { const k = bell(x, .54, .20) * bell(y, 6.70, .22) * S(.2, .7, z); return [-.07 * v * k, 0, -.05 * v * k] },
  'v-nose': (x, y, z, v) => { const k = S(.30, .10, x) * S(6.76, 6.90, y) * S(7.42, 7.12, y) * S(1.2, 1.4, z); return [x * .30 * v * k, -.03 * v * k, (v > 0 ? .10 : .035) * v * k] },
  'v-bridge': (x, y, z, v) => { const k = S(.20, .04, x) * bell(y, 7.18, .13) * S(1.1, 1.3, z); return [0, 0, .085 * v * k] },
  'v-tip': (x, y, z, v) => { const k = S(.22, .06, x) * bell(y, 6.98, .10) * S(1.35, 1.5, z); return [0, .075 * v * k, .01 * v * k] },
  // нос по частям. Крыло — отдельная подушечка: сама выпуклая, над ней и между ней и кончиком ложбинка; без них нос выходит клином
  'v-ala': (x, y, z, v) => {
    const f = S(1.38, 1.46, z), b = bell(x, .172, .040) * bell(y, 6.905, .042) * f, up = bell(x, .150, .045) * bell(y, 6.998, .032) * f, mid = bell(x, .118, .024) * bell(y, 6.935, .040) * S(1.48, 1.54, z)
    return [v * (.022 * b - .016 * up - .004 * mid), v * (-.004 * b), v * (.014 * b - .018 * up - .020 * mid)]
  },
  'v-alae': (x, y, z, v) => [0, .042 * v * bell(x, .165, .055) * bell(y, 6.90, .07) * S(1.36, 1.46, z), 0], // крылья выше или ниже кончика
  'v-ball': (x, y, z, v) => { const k = S(.125, .035, Math.hypot(x, (y - 6.935) * 1.05)) * S(1.50, 1.60, z); return [x * .30 * v * k, (y - 6.935) * .22 * v * k, .030 * v * k] },
  'v-dorsum': (x, y, z, v) => { const k = S(.02, .07, x) * S(.24, .13, x) * S(6.97, 7.06, y) * S(7.36, 7.24, y) * S(1.25, 1.38, z); return [x * .34 * v * k, 0, .012 * v * k] }, // спинка: широкая или узкая
  'v-hump': (x, y, z, v) => { const k = S(.13, .02, x) * bell(y, 7.175, .075) * S(1.35, 1.46, z); return [0, 0, .075 * v * k] },
  'v-column': (x, y, z, v) => [0, -.034 * v * S(.07, .02, x) * bell(y, 6.855, .035) * S(1.50, 1.58, z), 0], // перегородка видна из-под крыльев
  'v-hole': (x, y, z, v) => { const k = bell(x, .098, .036) * bell(y, 6.862, .022) * S(1.44, 1.50, z); return [0, .024 * v * k, 0] }, // край ноздри приподнят
  // основание носа. + кончик опускается, перегородка уходит под него: спереди ноздрей почти не видно, только тень под кончиком
  'v-base': (x, y, z, v) => { const k = S(.26, .17, x) * S(7.12, 6.94, y) * S(6.74, 6.82, y) * S(1.40, 1.48, z), a = z - 1.50, b = y - 6.90; return [0, v * k * (-.42 * Math.max(-.03, a) + .010), v * k * .30 * b] },
  'v-shut': (x, y, z, v) => { const k = S(.185, .15, x) * S(.035, .07, x) * S(1.44, 1.49, z) * bell(y, 6.868, .030); return [0, -.030 * v * k, .006 * v * k] }, // край ноздри опущен и прикрывает её
  // передняя стенка верхней челюсти: площадка от нижнего края глазницы до крыла носа и клыка
  'v-max': (x, y, z, v) => { const k = bell(x, .275, .115) * bell(y, 7.01, .135) * S(.15, .25, x) * S(1.1, 1.3, z); return [0, 0, .060 * v * k] },
  'v-crook': (x, y, z, v, s) => [s * .055 * v * S(.24, .08, x) * bell(y, 7.10, .10) * S(1.2, 1.42, z), 0, 0], // спинка ушла в сторону
  'v-askew': (x, y, z, v, s) => [s * .060 * v * S(.26, .10, x) * S(7.22, 6.95, y) * S(6.74, 6.86, y) * S(1.3, 1.45, z), 0, 0], // кончик ушёл в сторону
  // глаз целиком, вместе с веками: растёт объёмно из своего центра, поэтому шар не вылезает из век
  'v-eyes': (x, y, z, v) => { const k = .20 * v * S(.36, .17, Math.hypot(x - .315, (y - 7.285) * 1.15)) * S(.5, .9, z) * S(.09, .20, x); return [(x - .315) * k, (y - 7.285) * k * 1.12, (z - 1.245) * k] },
  // живое нижнее веко: щека поджимает его вверх, под ресницами собирается мягкий валик, ниже — лёгкая ложбинка
  'v-lid': (x, y, z, v) => {
    const side = S(.13, .22, x) * S(.56, .42, x), f = S(1.27, 1.33, z), up = S(7.30, 7.255, y) * S(7.10, 7.22, y)
    return [0, .026 * v * up * side * f, v * side * f * (.004 * up + .012 * bell(y, 7.200, .030) - .004 * bell(y, 7.125, .030))]
  },
  'v-lips': (x, y, z, v) => { const k = S(.34, .16, x) * bell(y, 6.585, .085) * S(1.1, 1.35, z); return [0, (y - 6.585) * .42 * v * k, .018 * v * k] },
  'v-mouth': (x, y, z, v) => { const k = S(.55, .32, x) * bell(y, 6.59, .16) * S(.8, 1.2, z); return [x * .24 * v * k, 0, 0] },
  // улыбка: рот натягивается вширь почти по прямой, губы тоньше и прижаты к зубам, щёки приподняты; уголки вверх едва заметно
  'v-smile': (x, y, z, v) => {
    const g = S(.54, .33, x) * bell(y, 6.59, .17) * S(.75, 1.15, z), c = S(.12, .31, x) * S(.56, .35, x) * bell(y, 6.59, .15) * S(.75, 1.1, z), lip = S(.38, .22, x) * bell(y, 6.585, .12) * S(1.0, 1.3, z)
    const cheek = bell(x, .47, .17) * bell(y, 6.93, .16) * S(.45, .9, z)
    return [v * (x * .27 * g + .025 * cheek), v * (.034 * c - (y - 6.585) * .30 * lip + .045 * cheek), v * (-.030 * g - .034 * c + .075 * cheek)]
  },
  // смех поверх улыбки: уголки шире и выше, верхняя губа поднята и подобрана, щёки яблоками, крылья носа чуть шире
  'v-laugh': (x, y, z, v) => {
    const g = S(.56, .30, x) * bell(y, 6.59, .19) * S(.75, 1.15, z), c = S(.10, .30, x) * S(.58, .33, x) * bell(y, 6.60, .16) * S(.75, 1.1, z), up = S(6.592, 6.612, y) * S(6.80, 6.70, y) * S(.34, .12, x) * S(1.1, 1.35, z), cheek = bell(x, .44, .20) * bell(y, 6.96, .19) * S(.45, .9, z), al = S(.07, .15, x) * S(.26, .19, x) * bell(y, 6.88, .09) * S(1.2, 1.4, z)
    return [v * (x * .21 * g + .020 * cheek + .016 * al), v * (.050 * c + up * (.066 - .34 * (y - 6.60)) + .030 * cheek + .012 * al), v * (-.045 * g + .025 * cheek)]
  },
  // рот целиком выше или ниже: ровно по всей ширине, поэтому губа не вытягивается клювом
  // Щека едет следом и гаснет только у скулы: если остановить её сразу над уголком рта, кожа собирается в складку и человек «свистит»
  'v-raise': (x, y, z, v) => [0, .075 * v * S(.74, .26, x) * S(6.12, 6.46, y) * S(6.86 + .30 * S(.13, .30, x), 6.72, y) * S(.60, 1.15, z), 0],
  'v-corner': (x, y, z, v) => [0, .055 * v * S(.06, .31, x) * S(.52, .33, x) * bell(y, 6.59, .15) * S(.75, 1.1, z), 0],
  'v-brow': (x, y, z, v) => [0, .075 * v * bell(y, 7.50, .11) * S(.75, .5, x) * S(.6, 1., z), 0],
  // масса под бровью: складка кожи наплывает на веко, к внешнему краю сильнее; само веко уходит глубже
  'v-hood': (x, y, z, v) => {
    const t = y - lidFold(x), side = S(.10, .22, x) * S(.565, .43, x) * S(.85, 1.1, z), k = S(-.016, .018, t) * S(.080, .024, t) * side * (.8 + .35 * S(.30, .48, x)), lid = S(-.05, -.03, t) * S(.004, -.014, t) * side
    return [0, -.080 * v * k, .075 * v * k + .05 * v * S(-.01, .05, t) * S(.30, .10, t) * side - .018 * v * lid]
  },
  // корень брови: мышца и жир между началом брови и внутренним уголком. Кожа оттуда плавно переходит в бок переносицы, а не проваливается в глазницу
  'v-root': (x, y, z, v) => { const k = Math.exp(-(((x - .185) / .072) ** 2) - ((y - 7.405) / .062) ** 2) * S(7.295, 7.345, y) * S(1.30, 1.38, z), n = bell(x, .135, .05) * bell(y, 7.40, .09) * S(1.36, 1.42, z), p = bell(x, .160, .056) * bell(y, 7.355, .050) * S(7.292, 7.330, y) * S(1.26, 1.34, z); return [0, -.020 * v * k * S(7.425, 7.385, y), v * (.066 * k + .016 * n + .050 * p)] },
  // подгонка пропорций: бока лица без глаз, длина носа, каждая губа отдельно
  'v-side': (x, y, z, v) => [.15 * v * S(.14, .84, x) * (1 - .75 * S(7.30, 7.75, y)) * S(5.9, 6.7, y) + .14 * v * x * S(7.5, 7.95, y) * S(.64, .40, x), 0, 0],
  'v-long': (x, y, z, v) => { const k = S(.42, .18, x) * S(1.0, 1.3, z); return [0, -.085 * v * k * S(7.30, 6.96, y) * S(6.66, 6.80, y), 0] },
  'v-upper': (x, y, z, v) => { const k = S(.33, .12, x) * S(1.2, 1.4, z); return [0, .055 * v * k * S(6.605, 6.685, y) * S(6.79, 6.70, y), .012 * v * k * bell(y, 6.65, .05)] },
  'v-lower': (x, y, z, v) => { const k = S(.33, .12, x) * S(1.2, 1.4, z); return [0, -.055 * v * k * S(6.60, 6.51, y) * S(6.36, 6.46, y), .012 * v * k * bell(y, 6.54, .05)] },
  // разрез глаза по участкам: 1 у носа, 2 середина, 3 у виска; уголки отдельно; складка выше или ниже
  'v-lid1': lidAt(1, .235, .058), 'v-lid2': lidAt(1, .312, .055), 'v-lid3': lidAt(1, .390, .058),
  'v-low1': lidAt(-1, .235, .058), 'v-low2': lidAt(-1, .312, .055), 'v-low3': lidAt(-1, .390, .058),
  'v-duct': (x, y, z, v) => { const k = bell(x, .185, .040) * bell(y, 7.270, .035) * S(1.1, 1.3, z); return [-.030 * v * k, -.014 * v * k, 0] },
  'v-duct:up': (x, y, z, v) => { const k = bell(x, .185, .050) * bell(y, 7.275, .045) * S(1.1, 1.3, z); return [0, .034 * v * k, 0] },
  'v-wing': (x, y, z, v) => { const k = bell(x, .445, .045) * bell(y, 7.290, .045) * S(.9, 1.2, z); return [.036 * v * k, 0, -.018 * v * k] },
  'v-wing:up': (x, y, z, v) => { const k = bell(x, .445, .055) * bell(y, 7.290, .055) * S(.9, 1.2, z); return [0, .040 * v * k, 0] },
  'v-crease': (x, y, z, v) => { const k = bell(y, 7.388, .032) * S(.12, .20, x) * S(.56, .46, x) * S(1.0, 1.2, z); return [0, .034 * v * k, 0] },
  // губы: выемка и бугорки верхней, полнота к уголкам, изгиб линии рта
  'v-dip': lipAt(1, 0, .055), 'v-peak': lipAt(1, .088, .062), 'v-up2': lipAt(1, .185, .070), 'v-full': lipAt(-1, 0, .16), 'v-low': lipAt(-1, .17, .075),
  'v-bow': (x, y, z, v) => { const k = bell(x, .085, .055) * bell(y, 6.70, .05) * S(1.2, 1.4, z); return [.030 * v * k, 0, 0] },
  'v-seam': (x, y, z, v) => { const k = (bell(x, 0, .07) - .8 * bell(x, .15, .06)) * bell(y, 6.605, .045) * S(1.1, 1.3, z); return [0, -.022 * v * k, 0] },
  'v-pout': (x, y, z, v) => { const k = S(.30, .10, x) * bell(y, 6.60, .11) * S(1.15, 1.4, z); return [0, 0, .07 * v * k] },
  // мышцы бровей. Лобная тянет вверх: b-in — внутренний край, b-mid — излом, b-out — хвост. b-corr сводит брови и собирает кожу у переносицы,
  // b-proc опускает середину лба к носу, b-orb прижимает всю бровь к глазу, хвост сильнее. Каждую можно включить с одной стороны: `b-mid:l`, `b-mid:r`
  'b-in': (x, y, z, v) => { const k = bell(x, .15, .115) * lift(y) * S(.8, 1.1, z); return [0, .085 * v * k, .010 * v * k] },
  'b-mid': (x, y, z, v) => { const k = bell(x, .36, .150) * lift(y) * S(.7, 1.0, z); return [0, .080 * v * k, .008 * v * k] },
  'b-out': (x, y, z, v) => { const k = bell(x, .53, .100) * lift(y) * S(.5, .8, z); return [0, .075 * v * k, 0] },
  'b-corr': (x, y, z, v) => { const k = bell(x, .17, .100) * lift(y) * S(.8, 1.1, z), m = bell(x, .11, .06) * bell(y, 7.47, .07) * S(1., 1.2, z); return [-.050 * v * k * S(.02, .12, x), -.045 * v * k, .030 * v * m] },
  'b-proc': (x, y, z, v) => { const k = bell(x, 0, .13) * bell(y, 7.46, .11) * S(1.0, 1.25, z); return [0, -.050 * v * k, .012 * v * k] },
  'b-orb': (x, y, z, v) => { const k = lift(y) * S(.08, .18, x) * S(.72, .52, x) * S(.6, .95, z); return [-.012 * v * k, -.050 * v * k * (.7 + .5 * S(.25, .5, x)), .012 * v * k] },
  // овал по участкам: подбородок — ширина нижней площадки и острота её углов, угол челюсти — наружу и выше/ниже, линия между ними — выпуклая или впалая
  'v-chinw': (x, y, z, v) => { const k = S(6.52, 6.28, y) * S(5.80, 6.02, y) * S(.35, .85, z); return [.095 * v * k * S(.03, .20, x) * S(.52, .28, x), -.020 * v * k * bell(x, .22, .09), 0] },
  'v-chinc': (x, y, z, v) => { const k = S(5.80, 6.0, y) * S(.4, .9, z), a = Math.exp(-(((x - .27) / .10) ** 2) - ((y - 6.20) / .11) ** 2); return [.050 * v * k * a, -.050 * v * k * a, 0] },
  'v-gon': (x, y, z, v) => { const k = Math.exp(-(((y - 6.62) / .17) ** 2)) * S(.30, .62, x) * S(-.55, 0, z); return [.085 * v * k, 0, 0] },
  'v-gon:up': (x, y, z, v) => { const k = Math.exp(-(((y - 6.55) / .20) ** 2)) * S(.38, .62, x) * S(-.55, 0, z); return [0, .110 * v * k, 0] },
  'v-line': (x, y, z, v) => { const k = Math.exp(-(((x - .46) / .13) ** 2) - ((y - 6.36) / .15) ** 2) * S(-.1, .4, z) * S(5.8, 6.0, y); return [.055 * v * k, -.055 * v * k, 0] },
  // ширина головы спереди на трёх высотах: скулы, виски, верх лба
  'v-wide1': (x, y, z, v) => [.085 * v * S(.40, .74, x) * bell(y, 7.05, .17) * S(-.5, .1, z), 0, 0],
  'v-wide2': (x, y, z, v) => [.085 * v * S(.38, .70, x) * bell(y, 7.50, .17) * S(-.6, 0, z), 0, 0],
  'v-wide3': (x, y, z, v) => [x * .16 * v * bell(y, 7.92, .18) * S(-.7, -.1, z), 0, 0],
  // насколько губы разомкнуты: внутренние края расходятся от линии рта, внешний контур и уголки на месте
  'v-part': (x, y, z, v) => { const e = seam(x), k = S(.27, .17, x) * S(1.0, 1.25, z); return [0, .050 * v * k * (y > e ? S(6.70, 6.62, y) : -1.2 * S(6.50, 6.60, y)), 0] },
  'v-part:up': (x, y, z, v) => [0, y > seam(x) ? .050 * v * S(.27, .17, x) * S(1.0, 1.25, z) * S(6.70, 6.62, y) : 0, 0],
  // глаз целиком: наружу и вверх (для одной стороны — :l, :r)
  'v-eyex': (x, y, z, v) => [.06 * v * S(.34, .19, Math.hypot(x - .335, (y - 7.285) * 1.15)) * S(.5, .9, z), 0, 0],
  'v-eyey': (x, y, z, v) => [0, .06 * v * S(.34, .19, Math.hypot(x - .335, (y - 7.285) * 1.15)) * S(.5, .9, z), 0],
  'v-neck': (x, y, z, v) => [x * .30 * v * S(6.35, 6.05, y) * S(5.45, 5.75, y), 0, 0], // шея столбом
  // череп: лоб положе или отвеснее, бугор лба, высота и место темени, плоское темя или конус, затылок назад, внизу и вверху, ширина черепа и лба
  'k-slope': (x, y, z, v) => [0, 0, .135 * v * S(7.50, 8.38, y) * S(-.10, 1.05, z)],
  'k-boss': (x, y, z, v) => [0, 0, .060 * v * bell(y, 7.90, .25) * S(.5, 1.2, z) * S(.74, .20, x)],
  'k-top': (x, y, z, v) => [0, .15 * v * S(7.62, 8.50, y), 0],
  'k-fore': (x, y, z, v) => [0, .075 * v * S(7.80, 8.45, y) * Math.tanh((z - .45) / .55), 0],
  'k-flat': (x, y, z, v) => [0, -.085 * v * S(8.05, 8.50, y) * bell(z, .50, .48) * bell(x, 0, .46), 0],
  'k-back': (x, y, z, v) => [0, 0, -.19 * v * S(.60, -.36, z) * S(6.70, 7.32, y)],
  'k-bun': (x, y, z, v) => [0, 0, -.085 * v * bell(y, 7.32, .24) * S(.22, -.30, z)],
  'k-high': (x, y, z, v) => [0, 0, -.095 * v * bell(y, 7.95, .26) * S(.50, -.22, z)],
  'k-wide': (x, y, z, v) => [x * .11 * v * S(7.20, 7.66, y) * S(1.25, .55, z), 0, 0],
  'k-front': (x, y, z, v) => [x * .11 * v * bell(y, 7.86, .27) * S(.40, .95, z), 0, 0],
  'v-crown': (x, y, z, v) => [0, .16 * v * S(7.6, 8.5, y), 0],
}
export const OWN_SLIDERS = Object.keys(OWN)
/** Сдвинуть вершины своими ползунками; R — исходные места */
export function warp(P, R, m = {}) {
  const on = [...OWN_SLIDERS.filter(k => m[k]).map(k => [OWN[k], m[k], 0]), ...Object.keys(m).filter(k => m[k] && /^[bkv]-\w+:[lr]$/.test(k)).map(k => [OWN[k.slice(0, -2)], m[k], k.endsWith('l') ? 1 : -1])]; if (!on.length) return P
  for (let i = 0; i < P.length; i += 3) {
    const X = R[i], y = R[i + 1], z = R[i + 2]; if (y < 5.5) continue
    const x = Math.abs(X), s = X < 0 ? -1 : 1
    for (const [f, v, side] of on) { if (side && side !== s) continue; const d = f(x, y, z, v, s); P[i] += d[0] * s; P[i + 1] += d[1]; P[i + 2] += d[2] }
  }
  return P
}

/** Под глазом: от ресниц до щеки кожа идёт ровным скатом. Мешок и валик у наружного угла сетка даёт любому мужчине, а у молодого их нет */
function under(P, R, near, k0, line, skin) {
  const low = x => 7.243 + ((x - .33) / .17) ** 2 * .036, y1 = 7.045, out = []
  for (const s of [1, -1]) {
    const T = line(s, low, .010, 1.2), C = line(s, () => y1, .030, 1.0), get = (L, x) => { const t = Math.max(0, Math.min(L.length - 1.001, (x - .12) / .02)), i = t | 0; return L[i][1] + (L[i + 1][1] - L[i][1]) * (t - i) }
    for (const j of near) {
      const x = Math.abs(R[j]), y = R[j + 1], t = (low(x) - y) / (low(x) - y1); if (R[j] * s < 0 || t <= 0 || t >= 1) continue
      const a = get(T, x), b = get(C, x), q = a + (b - a) * t + .010 * Math.sin(Math.PI * Math.min(1, t * 2.4)) * (t < .417 ? 1 : 0) - .010 * Math.sin(Math.PI * t) * S(.42, .22, x), w = k0 * S(.17, .24, x) * S(.60, .47, x) * S(0, .12, t) * S(1, .80, t); out.push([j + 2, (q - P[j + 2]) * w])
    }
  }
  for (let j = 0; j < SKIN * 3; j += 3) if (!skin[j / 3] && R[j + 1] > 7.02 && R[j + 1] < 7.235 && R[j + 2] > 1.05 && Math.abs(R[j]) > .17 && Math.abs(R[j]) < .56) P[j + 2] -= .045 * k0 // изнанка века уходит глубже, иначе проткнёт кожу
  for (const [i, v] of out) P[i] += v
}
const seats = new WeakMap()
const SKIN = 5235 // дальше в сетке идут глазные шары и рот
/** Масса брови. Между бровью и глазом не впадина, а мягкая подушка: кожа идёт от брови ровно и ложится на веко. Сдвигом брови этого не получить,
 *  поэтому складка кладётся заново — от того места, где бровь и край века оказались после остальных ползунков.
 *  c — [у носа, посередине, у виска]: сколько века закрыто (0 — всё видно, 1 — кожа лежит на ресницах); full — полнота подушки */
export function drape(P, R, m = {}, skin) {
  const c0 = m['v-cover'] || 0, ci = c0 + (m['v-cover:in'] || 0), co = c0 + (m['v-cover:out'] || 0), full = m['v-mass'] || 0, flat = m['v-under'] || 0, lid = c0 || ci !== c0 || co !== c0 || full; if (!lid && !flat) return P
  const near = seats.get(R) || []; if (!near.length) for (let j = 0; j < SKIN * 3; j += 3) if (R[j + 1] > 7.00 && R[j + 1] < 7.62 && Math.abs(R[j]) < .66 && R[j + 2] > 1.05) if (skin[j / 3]) near.push(j)
  seats.set(R, near)
  const line = (s, y0, dy, zmin, n = 25) => Array.from({ length: n }, (_, i) => { const x = .12 + i * .02; let w = 0, a = 0, b = 0, d = 0; for (const j of near) { if (R[j] * s < 0 || R[j + 2] < zmin) continue; const k = Math.exp(-(((Math.abs(R[j]) - x) / .026) ** 2) - ((R[j + 1] - y0(x)) / dy) ** 2); w += k; a += k * (P[j + 1] - R[j + 1]); b += k * (P[j + 2] - R[j + 2]); d += k * R[j + 2] } return [y0(x) + a / w, (d + b) / w] })
  if (flat) under(P, R, near, flat, line, skin); if (!lid) return P
  const rim = x => 7.336 - ((x - .33) / .17) ** 2 * .046, top = 7.485, out = []
  for (const s of [1, -1]) {
    // бровь пошла вверх — складка под ней натянулась и открыла веко; сведённая и опущенная бровь наваливается сильнее
    const on = k => (m[k] || 0) + (m[k + (s > 0 ? ':l' : ':r')] || 0), up = Math.max(0, Math.min(1, (on('b-mid') * .6 + on('b-in') * .25 + on('b-out') * .25 - .22) * 1.3)), dn = Math.max(0, Math.min(1, on('b-orb') * .6 + on('b-corr') * .35))
    const L = line(s, rim, .012, 1.22), B = line(s, () => top, .022, 1.1), get = (T, x) => { const t = Math.max(0, Math.min(T.length - 1.001, (x - .12) / .02)), i = t | 0; return [0, 1].map(k => T[i][k] + (T[i + 1][k] - T[i][k]) * (t - i)) }
    for (const j of near) {
      const x = Math.abs(R[j]), y = R[j + 1], z = R[j + 2]; if (R[j] * s < 0) continue
      const f = lidFold(x), side = S(.12, .20, x) * S(.60, .47, x) * S(1.16, 1.26, z); if (!side || y > top || y < rim(x) + .012) continue
      const [yl, zl] = get(L, x), [yb, zb] = get(B, x), k = (x - .33) / .15, c = Math.max(0, Math.min(1.3, c0 - .55 * up + .22 * dn + (k < 0 ? (ci - c0) * Math.min(1, -k) : (co - c0) * Math.min(1, k)))), on = Math.min(1, Math.max(c, full) * 2.2)
      const hide = Math.max(0, c - .85) / .35 * S(.165, .26, x), lipY = P[j + 1], gap = Math.max(.012, (f - rim(x)) * 1.05), ye = yl + gap * Math.max(0, 1 - c) + .002 - .024 * hide, ze = zl + .016 + .016 * Math.min(1, c) + .014 * hide
      let q
      if (y >= f - .004) { const t = Math.min(1, Math.max(0, (y - f + .004) / (top - f + .004))), h = t * t * (3 - 2 * t), yq = ye + (yb - ye) * t; q = [yq + (Math.max(yq, lipY) - yq) * S(.08, .40, t), ze + (zb - ze) * (h * .45 + t * .55) + (.020 + .034 * full * (1 - .6 * up)) * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - .4 * t)] } // от края складки до брови
      else { const t = Math.max(0, (y - rim(x)) / (f - rim(x))); q = t > .68 ? [ye + .010, zl - .012] : [Math.min(P[j + 1], ye + .010), Math.min(P[j + 2], zl + .002) - .010 * c * t] } // изнанка складки и само веко — под ней
      out.push([j + 1, (q[0] - lipY) * side * on], [j + 2, (q[1] - P[j + 2]) * side * on])
    }
  }
  for (const [i, v] of out) P[i] += v
  return ramp(P, R, near, Math.min(1, Math.max(0, m['v-root'] || 0)))
}
/** Скат от начала брови к боку носа. Надбровье выступает, переносица утоплена, и между ними выходил уступ с ямкой у уголка глаза.
 *  Кожа ложится по прямой от брови вниз; от прежней впадины остаётся треть */
function ramp(P, R, near, k0) {
  if (!k0) return P
  const top = 7.495, low = x => 7.165 + .150 * S(.085, .165, x), out = []
  for (const s of [1, -1]) {
    const at = (x, y) => { let w = 0, a = 0, b = 0; for (const j of near) { const X = R[j] * s; if (X < -.05 || R[j + 2] < 1.2) continue; const k = Math.exp(-(((X - x) / .030) ** 2) - ((R[j + 1] - y) / .022) ** 2); w += k; a += k * P[j + 1]; b += k * P[j + 2] } return w > 1e-6 ? [a / w, b / w] : null }
    const C = Array.from({ length: 18 }, (_, i) => { const x = i * .02; return [at(x, low(x)), at(x, top)] })
    for (const j of near) {
      const X = R[j] * s, y = R[j + 1]; if (X < 0 || X === 0 && s < 0 || X > .33 || y <= low(X) || y >= top || R[j + 2] < 1.2) continue
      const t = X / .02, i = Math.min(16, t | 0), u = t - i, get = e => { const a = C[i][e], b = C[i + 1][e]; return a && b ? [0, 1].map(k => a[k] + (b[k] - a[k]) * u) : a || b }, A = get(0), B = get(1); if (!A || !B) continue
      const q = Math.max(0, Math.min(1, (P[j + 1] - A[0]) / (B[0] - A[0]))), z = A[1] + (B[1] - A[1]) * q, d = z - P[j + 2], v = (y - low(X)) / (top - low(X)); if (d > 0) out.push([j + 2, d * .82 * k0 * S(0, .16, v) * S(1, .84, v) * S(.325, .21, X)])
    }
  }
  for (const [i, v] of out) P[i] += v
  return P
}
/** Те же вершины, но складка века не тянет их вниз: по ним садятся брови */
export function browSeat(P, R, m = {}) {
  const v = m['v-hood']; if (!v) return P
  const Q = new Float32Array(P)
  for (let i = 0; i < P.length; i += 3) if (R[i + 1] > 7.3 && R[i + 1] < 7.6 && R[i + 2] > .8) { const h = OWN['v-hood'](Math.abs(R[i]), R[i + 1], R[i + 2], v); Q[i + 1] -= h[1]; Q[i + 2] += .016 * Math.min(1, Math.abs(h[1]) * 40 + h[2] * 20) }
  return Q
}

/** Части лица. название → ползунки */
export const PARTS = {
  // посадка бровей
  brow: {
    'ровные': {}, 'низкие': { 'v-brow': -.4, 'v-ridge': .2 }, 'высокие': { 'v-brow': .45 }, 'дугой': { 'eyebrows-angle:up': .25, 'v-brow': .2 },
    'прямые': { 'eyebrows-angle:up': -.15, 'v-brow': -.15 }, 'домиком': { 'eyebrows-angle:up': .4 },
  },
  eyes: {
    'миндальные': { 'eye-corner2:up': .2 }, 'круглые': { 'eye-height1': .2, 'eye-height3': .2, 'v-eyes': .15 }, 'узкие': { 'eye-height2': -.35 }, 'лисьи': { 'eye-corner2:up': .45, 'eye-corner1:up': -.15 },
    'опущенные': { 'eye-corner2:up': -.35 }, 'тяжёлые веки': { 'v-hood': .3, 'eye-eyefold': .2 }, 'открытые веки': { 'v-hood': -.35 }, 'глубокие': { 'eye-push1:out': -.35, 'v-ridge': .2 }, 'широко посаженные': { 'eye-trans:out': .3 }, 'близко посаженные': { 'eye-trans:out': -.3 },
  },
  nose: {
    'прямой': { 'nose-greek': .2 }, 'длинный': { 'nose-scale-vert': .45 }, 'короткий': { 'nose-scale-vert': -.35, 'v-tip': .15 }, 'с горбинкой': { 'nose-hump': .4, 'v-bridge': .2 }, 'курносый': { 'v-tip': .4, 'nose-scale-vert': -.15 },
    'широкий': { 'nose-width1': .3, 'nose-width2': .3, 'v-nose': .15 }, 'узкий': { 'nose-scale-horiz': -.4 }, 'мясистый': { 'nose-point-width': .4, 'nose-volume': .3 }, 'с опущенным кончиком': { 'v-tip': -.25, 'nose-scale-vert': .2 },
  },
  mouth: {
    'обычный': {}, 'широкий': { 'mouth-scale-horiz': .4 }, 'маленький': { 'mouth-scale-horiz': -.3, 'v-lips': .1 }, 'полный': { 'v-lips': .5 }, 'тонкий': { 'v-lips': -.35 }, 'с полной нижней губой': { 'mouth-lowerlip-volume': .45 }, 'с изгибом': { 'mouth-cupidsbow': .5 },
  },
  oval: {
    'овальный': { 'head-oval': .35 }, 'круглый': { 'head-round': .35, 'cheek-volume': .15 }, 'с крепкой челюстью': { 'v-jaw': .35, 'chin-bones': .2 }, 'вытянутый': { 'v-mid': .3, 'v-face': -.2 }, 'скуластый': { 'v-bone': .4, 'v-hollow': .25 },
    'сердечком': { 'v-jaw': -.3, 'chin-triangle': .25 }, 'худой': { 'v-hollow': .4, 'v-face': -.15 }, 'с ямкой на подбородке': { 'chin-cleft': .5, 'v-jaw': .15 }, 'с мягким подбородком': { 'v-chin': -.35 },
  },
}
/** Случайное лицо: по одной части каждого вида */
export function faceOf(pick) {
  const name = {}, m = {}
  for (const k in PARTS) { name[k] = pick(Object.keys(PARTS[k])); const p = PARTS[k][name[k]]; for (const x in p) m[x] = (m[x] || 0) + p[x] }
  return { name, m }
}

const eyes = v => ({ 'x-eye-left-slit': v, 'x-eye-right-slit': v }), open = v => ({ 'x-eye-left-opened-up': v, 'x-eye-right-opened-up': v })
/** Выражения: ползунки мимики, folds — какие складки рисовать на коже (smile, stern) */
const KIND = { 'b-corr': -.45, 'b-proc': -.3, 'b-in': .30, 'b-mid': .14, 'b-out': .04 }
export const MOODS = {
  calm: { 'v-smile': .2, 'v-corner': .22 },
  smile: { 'b-orb': .12, 'v-smile': .85, 'v-corner': .15, 'v-lid': .6, ...eyes(.05) },
  // широкая улыбка добрая, пока брови отпущены: сведённые или косые брови над зубами читаются как издёвка
  grin: { 'v-smile': .95, 'v-laugh': .25, 'v-corner': .6, 'x-mouth-parling': .9, 'x-mouth-open': .11, 'mouth-scale-horiz': .3, 'v-lid': .9, ...eyes(.05), ...KIND },
  laugh: { 'v-smile': .75, 'v-laugh': .6, 'v-corner': .3, 'v-lower': -.35, 'x-mouth-parling': .95, 'x-mouth-elevation': .25, 'x-mouth-open': .20, 'v-lid': .8, ...eyes(.10), ...KIND },
  smirk: { 'v-smile': .55, 'a-asym-mouth-1-l': .2, 'b-mid:l': .55, 'b-out:l': .4, 'b-orb:r': .2, ...eyes(.10) },
  stern: { 'b-corr': .45, 'b-orb': .35, 'x-mouth-compression': .12 },
  scowl: { 'b-corr': .85, 'b-proc': .5, 'b-orb': .45, 'b-out': .2, 'x-mouth-depression': .2, ...eyes(.08) },
  tired: { ...eyes(.22), 'b-in': .2, 'b-out': -.25, 'eye-bag': .35, 'mouth-angles:up': -.12 },
  sad: { 'b-in': .75, 'b-corr': .35, 'b-out': -.25, 'x-mouth-depression': .15, ...eyes(.06) },
  squint: { ...eyes(.22), 'b-orb': .45, 'b-corr': .25, 'v-smile': .25 },
  sneer: { 'v-smile': .4, 'x-nose-left-elevation': .5, 'b-mid:l': .45, 'b-corr': .3, 'b-orb:r': .3, ...eyes(.14) },
  haughty: { 'b-mid': .4, 'b-out': .3, 'mouth-angles:up': -.10, ...eyes(.18) },
  wide: { ...open(.25), 'b-in': .6, 'b-mid': .65, 'b-out': .35, 'x-mouth-parling': .12 },
}
export const FOLDS = { smile: 'smile', grin: 'smile', laugh: 'smile', smirk: 'smile', stern: 'stern', scowl: 'stern', sneer: 'stern', squint: 'stern' }
export const moodOf = (t, pick) => MOODS[t.mood] ? t.mood : pick(['calm', 'calm', 'calm', 'calm', 'smile', 'smile', 'smile', 'smile', 'grin', 'grin', 'laugh', 'smirk', 'stern', 'scowl', 'tired', 'sad', 'squint', 'haughty'])
