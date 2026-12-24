"""Сборка данных портретов из ассетов MakeHuman (CC0).
Запуск: python build.py <папка с makehuman/ и packs/> <папка data>. Нужны numpy и pillow."""
import glob, json, os, re, struct, subprocess, sys, zlib
from multiprocessing import get_context
from collections import OrderedDict
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
MH = f"{SRC}/makehuman/makehuman/data"
SYS = f"{SRC}/packs/makehuman_system_assets"
os.makedirs(OUT, exist_ok=True)
CROP_Y, CROP_X = 4.0, 2.7  # бюст: ниже и дальше по рукам не нужно


# ---------- базовая сетка ----------
def read_obj(path):
    v, t, f, g = [], [], [], ""
    for line in open(path, errors="ignore"):
        p = line.split()
        if not p:
            continue
        if p[0] == "v":
            v.append([float(x) for x in p[1:4]])
        elif p[0] == "vt":
            t.append([float(x) for x in p[1:3]])
        elif p[0] == "g":
            g = p[1] if len(p) > 1 else ""
        elif p[0] == "f":
            f.append((g, [(int(q.split("/")[0]) - 1, int((q.split("/") + ["1"])[1] or 1) - 1) for q in p[1:]]))
    return np.array(v), np.array(t or [[0, 0]]), f


BV, BT, BF = read_obj(f"{MH}/3dobjs/base.obj")
body = [f for g, f in BF if g == "body" and all(BV[a][1] > CROP_Y and abs(BV[a][0]) < CROP_X for a, _ in f)]
groups = {}
for g, f in BF:
    groups.setdefault(g, set()).update(a for a, _ in f)
eyes = {s: sorted(groups[f"helper-{s}-eye"]) for s in "lr"}

# раскладка текстуры: голова, плечи, рот, глазницы → один компактный лист
AW, AH = 1200, 1500


def tile(px, py):
    if px >= 1300 and py < 1752:
        return px - 1300, py - 260
    if px >= 1300:
        return 760 + (px - 1500) * 0.5, 560 + (py - 1740) * 0.5
    if px < 330 and 700 < py < 960:
        return 760 + px * 0.5, 720 + (py - 700) * 0.5
    return 758 + (px - 340) * 0.5, 10 + (py - 0) * 0.5


def atlas(im):
    o = Image.new("RGB", (AW, AH))
    o.paste(im.crop((340, 0, 1220, 570)).resize((440, 285), Image.LANCZOS), (758, 10))
    o.paste(im.crop((1500, 1740, 1900, 2000)).resize((200, 130), Image.LANCZOS), (760, 560))
    o.paste(im.crop((0, 700, 330, 960)).resize((165, 130), Image.LANCZOS), (760, 720))
    o.paste(im.crop((1300, 260, 2048, 1760)), (0, 0))
    return o


def tri(poly):
    return [(poly[0], poly[i], poly[i + 1]) for i in range(1, len(poly) - 1)]


# ---------- вещи: волосы, брови, одежда ----------
def read_clo(path):
    scale, rows, on = {}, [], False
    for line in open(path, errors="ignore"):
        p = line.split()
        if not p or p[0].startswith("#"):
            continue
        if p[0] in ("x_scale", "y_scale", "z_scale"):
            scale[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == "obj_file":
            obj = p[1]
        elif p[0] == "verts":
            on = True
        elif on and re.match(r"^-?\d+$", p[0]) and len(p) in (1, 9):
            rows.append([int(p[0])] * 3 + [1, 0, 0, 0, 0, 0] if len(p) == 1 else [int(x) for x in p[:3]] + [float(x) for x in p[3:]])
        elif p[0] in ("delete_verts", "weights"):
            on = False
    return scale, np.array(rows, float), obj


H, T = f"{SYS}/hair", f"{SRC}/packs/hair01/hair"
C = f"{SRC}/packs"
ITEMS = OrderedDict()


def item(kind, name, folder, tex=None, clo=None, size=1024):
    ITEMS[name] = dict(kind=kind, dir=folder, tex=tex, clo=clo, size=size)


for n in ("afro01", "bob01", "bob02", "braid01", "long01", "ponytail01", "short01", "short02", "short03", "short04"):
    item("hair", n, f"{H}/{n}")
for n in ("blunt_bob", "blunt_bob_with_bangs", "curled_under_bob", "curled_under_bob_with_bangs", "inverted_bob", "inverted_bob_with_bangs"):
    item("hair", n, f"{T}/toigo_{n}", tex="strands")
item("hair", "tousled", f"{T}/faydaen_hair_1")
for i in range(1, 13):
    item("brow", f"brow{i:02}", f"{SYS}/eyebrows/eyebrow{i:03}", size=512)
for i in range(1, 5):
    item("lash", f"lash{i}", f"{SYS}/eyelashes/eyelashes{i:02}", size=512)
item("teeth", "teeth", f"{SYS}/teeth/teeth_base", size=512)
item("teeth", "teeth_gap", f"{SYS}/teeth/teeth_shape04", size=512)
for n, d, z in (("hood", "suits02/clothes/donitz_monk_robe_hood", 512), ("hood_down", "suits02/clothes/donitz_monk_robe_hood_down", 512)):
    item("wear", n, f"{C}/{d}", size=z)

credits, bad = {}, []
for name, it in ITEMS.items():
    for f in glob.glob(it["dir"] + "/*.mhclo") + glob.glob(it["dir"] + "/*.mhmat"):
        head = open(f, errors="ignore").read(2500)
        lic = re.search(r"^#?\s*licen[sc]e:?\s+(.*)$", head, re.I | re.M)
        if lic and "cc0" not in lic.group(1).lower().replace(" ", "").replace("-", ""):
            bad.append((name, lic.group(1)[:40]))
    pack = it["dir"].split("/packs/")[1].split("/")[0]
    js = json.load(open(glob.glob(f"{C}/{pack}/packs/*.json")[0]))
    m = js.get(os.path.basename(it["dir"]), {})
    credits[name] = dict(asset=os.path.basename(it["dir"]), pack=pack, author=m.get("author", "MakeHuman"), license=m.get("license", "CC0"), source=m.get("source", "https://static.makehumancommunity.org/"))
assert not bad, bad

used = {a for f in body for a, _ in f} | set(eyes["l"]) | set(eyes["r"])
for it in ITEMS.values():
    path = it["clo"] or sorted(glob.glob(it["dir"] + "/*.mhclo"))[0]
    it["scale"], it["rows"], obj = read_clo(path)
    it["v"], it["t"], faces = read_obj(f"{it['dir']}/{obj}")
    assert len(it["rows"]) == len(it["v"]), (path, len(it["rows"]), len(it["v"]))
    R = it["rows"]
    ix = R[:, :3].astype(int)
    pos = sum(BV[ix[:, k]] * R[:, 3 + k : 4 + k] for k in range(3))
    off = R[:, 6:9].copy()
    for a, ax in enumerate("xyz"):
        if ax in it["scale"]:
            i, j, s = it["scale"][ax]
            off[:, a] *= abs(BV[i][a] - BV[j][a]) / s
    it["rest"] = pos + off
    it["f"] = [f for _, f in faces if it["kind"] != "wear" or all(it["rest"][a][1] > CROP_Y and abs(it["rest"][a][0]) < CROP_X for a, _ in f)]
    keep = {a for f in it["f"] for a, _ in f}
    used |= {int(x) for a in keep for x in ix[a]}
    used |= {q for i, j, _ in it["scale"].values() for q in (i, j)}

order = sorted(used)
new = {a: i for i, a in enumerate(order)}
P0 = BV[order]
print("вершин основы", len(order), "граней", len(body))


class Pack:
    """Один файл: длина заголовка, JSON, массивы подряд."""

    def __init__(self):
        self.meta, self.data = {}, bytearray()

    def add(self, name, arr):
        while len(self.data) % 4:
            self.data.append(0)
        self.meta[name] = [arr.dtype.name, len(self.data), int(arr.size)]
        self.data += arr.tobytes()

    def save(self, path, **extra):
        head = json.dumps(dict(arrays=self.meta, **extra), ensure_ascii=False, separators=(",", ":")).encode()
        head += b" " * (-(len(head) + 4) % 4)
        open(path, "wb").write(struct.pack("<I", len(head)) + head + bytes(self.data))
        print(os.path.basename(path), os.path.getsize(path) // 1024, "КБ")


def corners(faces, uvs, remap):
    seen, vi, uv, idx = {}, [], [], []
    for f in faces:
        for t in tri(f):
            for a, b in t:
                k = (a, b)
                if k not in seen:
                    seen[k] = len(vi)
                    vi.append(remap[a])
                    uv.append(uvs[b])
                idx.append(seen[k])
    return np.array(vi, "uint16"), np.array(uv, "float32"), np.array(idx, "uint16")


buv = np.array([[c / d for c, d in zip(tile(u * 2048, (1 - v) * 2048), (AW, AH))] for u, v in BT])
base = Pack()
vi, uv, idx = corners(body, buv, new)
base.add("pos", P0.astype("float32"))
base.add("vi", vi)
base.add("uv", uv.astype("float32"))
base.add("idx", idx)
for s in "lr":
    base.add(f"eye_{s}", np.array([new[a] for a in eyes[s]], "uint16"))

# ---------- морфы ----------
TG = f"{MH}/targets"
morphs = OrderedDict()


def load(path):
    d = np.zeros((len(order), 3))
    head = open(path, errors="ignore").read()
    assert not re.search(r"licen[sc]e\s+(AGPL|CC.?BY)", head, re.I), path
    for line in head.splitlines():
        if line and line[0] != "#":
            p = line.split()
            if len(p) == 4 and int(p[0]) in new:
                d[new[int(p[0])]] = [float(x) for x in p[1:]]
    return d


for race in ("caucasian", "african", "asian"):
    for sex in ("female", "male"):
        for age in ("child", "young", "old"):
            morphs[f"{race}-{sex}-{age}"] = load(f"{TG}/macrodetails/{race}-{sex}-{age}.target")
for sex in ("female", "male"):
    for age in ("young", "old"):
        for mus in ("min", "average", "max"):
            for wei in ("min", "average", "max"):
                morphs[f"{sex}-{age}-{mus}m-{wei}w"] = load(f"{TG}/macrodetails/universal-{sex}-{age}-{mus}muscle-{wei}weight.target")
for part in ("head", "forehead", "eyebrows", "eyes", "nose", "mouth", "ears", "chin", "cheek", "neck"):
    for f in sorted(glob.glob(f"{TG}/{part}/*.target")):
        n = os.path.basename(f)[:-7]
        if n.startswith("r-"):
            continue
        d = load(f)
        if n.startswith("l-"):  # левое и правое — один ползунок
            d = d + load(f.replace("/l-", "/r-"))
            n = n[2:]
        morphs[n] = d
for f in sorted(glob.glob(f"{TG}/expression/units/caucasian/*.target")):
    morphs["x-" + os.path.basename(f)[:-7]] = load(f)
for f in glob.glob(f"{TG}/asym/*.target"):
    n = os.path.basename(f)[:-7]
    if n.endswith("-l") or "-l-" in n or "left" in n:
        morphs["a-" + n] = load(f)
extra = [f"{C}/animal01/targets/animal/{n}.target" for n in ("elvs_piggy_nose1", "culturalibre_faun_face")] + [f"{C}/nose01/targets/nose/{n}.target" for n in ("elvs_bulbous_nose_1", "mindfront_nose_alar_crease")] + [f"{C}/cheek01/targets/cheek/{n}.target" for n in ("elvs_jowls_1", "elvs_sunken_cheeks_1", "elvs_chipmunk_cheeks_low_1")]
for f in extra:
    try:
        morphs["m-" + os.path.basename(f)[:-7]] = load(f)
    except (AssertionError, FileNotFoundError) as e:
        print("пропуск", e)

# ---------- уши ----------
# ухо отделяем от черепа: гладкая поверхность виска, всё что над ней и связано с кончиком — ухо
FB = np.array([[a for a, _ in t] for f in body for t in tri(f)])
FN = np.vectorize(new.get)(FB)
earw = np.zeros(len(P0))
holes = []


def quad(y, z):
    y, z = y - 7.15, z - 0.55
    return np.c_[np.ones(len(y)), y, z, y * y, y * z, z * z, y**3, y * y * z, y * z * z, z**3]


on = np.zeros(len(P0), bool)
on[np.unique(FN)] = True
for s in (1, -1):
    X = P0 * [s, 1, 1]
    q = np.where(on & (X[:, 0] > 0.35) & (X[:, 1] > 6.5) & (X[:, 1] < 7.9) & (X[:, 2] > -0.05) & (X[:, 2] < 1.05))[0]
    p = X[q]
    far = ((p[:, 1] - 7.18) / 0.52) ** 2 + ((p[:, 2] - 0.55) / 0.40) ** 2 > 1
    fit = far
    for _ in range(6):
        w = np.linalg.lstsq(quad(p[fit, 1], p[fit, 2]), p[fit, 0], rcond=None)[0]
        r = p[:, 0] - quad(p[:, 1], p[:, 2]) @ w
        fit = far & (np.abs(r) < 0.05)
    up = np.zeros(len(P0))
    up[q] = r
    T = FN[(X[FN][:, :, 0] > 0.35).all(1)]
    near = {}
    for t in T:
        for a in t:
            near.setdefault(a, set()).update(t)
    tip = q[np.argmax(p[:, 0])]
    ear, todo = {tip}, [tip]
    while todo:
        for b in near[todo.pop()]:
            if b not in ear and (up[b] > 0.045 or ((X[b, 1] - 7.2) / 0.33) ** 2 + ((X[b, 2] - 0.55) / 0.20) ** 2 < 1):
                ear.add(b)
                todo.append(b)
    ear = np.array(sorted(ear))
    earw[ear] = np.clip(up[ear] / 0.07, 0.12, 1)
    # край дырки по порядку
    m = np.zeros(len(P0), bool)
    m[ear] = True
    edges = {}
    for t in T[m[T].any(1)]:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if (b, a) in edges:
                del edges[(b, a)]
            else:
                edges[(a, b)] = 1
    nxt = dict(edges.keys())
    loop = [next(iter(nxt))]
    while nxt[loop[-1]] != loop[0]:
        loop.append(nxt[loop[-1]])
    assert len(loop) == len(nxt), "край уха не замкнут"
    holes.append((m, loop))


def clip_ears(loop):
    """Многоугольник → треугольники (отрезание ушек), плоскость виска z–y."""
    L, out = list(loop), []
    c = lambda a, b, d: (P0[b, 2] - P0[a, 2]) * (P0[d, 1] - P0[a, 1]) - (P0[b, 1] - P0[a, 1]) * (P0[d, 2] - P0[a, 2])
    sg = np.sign(sum(P0[a, 2] * P0[b, 1] - P0[b, 2] * P0[a, 1] for a, b in zip(L, L[1:] + L[:1])))
    while len(L) > 3:
        best = None
        for i in range(len(L)):
            a, b, d = L[i - 1], L[i], L[(i + 1) % len(L)]
            if c(a, b, d) * sg <= 0 or any(min(c(a, b, x) * sg, c(b, d, x) * sg, c(d, a, x) * sg) > 0 for x in L if x not in (a, b, d)):
                continue
            e = np.linalg.norm(P0[a] - P0[d])
            if best is None or e < best[0]:
                best = (e, i)
        i = best[1]
        out.append((L[i - 1], L[i], L[(i + 1) % len(L)]))
        L.pop(i)
    return out + [tuple(L)]


gone = holes[0][0] | holes[1][0]
F3 = idx.reshape(-1, 3)
bare = F3[~gone[vi[F3]].any(1)]
corner = {int(vi[k]): int(k) for k in np.unique(bare)}
patch = [[corner[a] for a in t] for _, loop in holes for t in clip_ears(loop)]
base.add("idx_noear", np.vstack([bare, np.array(patch)]).astype("uint16").ravel())
base.add("ear", np.round(earw * 255).astype("uint8"))
print("ухо:", int(gone.sum()), "вершин, край", [len(l) for _, l in holes])

# формы уха: двигается только само ухо, череп на месте
for name in ("ear-elf", "ear-goblin"):
    d = np.zeros_like(P0)
    for s in (1, -1):
        q = np.where((earw > 0) & (P0[:, 0] * s > 0))[0]
        p, k = P0[q] * [s, 1, 1], earw[q]
        if name == "ear-elf":  # верх уха сходится в остриё
            r = np.clip((p[:, 1] - 7.02) / (7.55 - 7.02), 0, 1)
            o = p + np.c_[0.44 * r**1.4, 0.52 * r**1.7, -0.42 * r**1.7]
            o[:, 2] += (0.50 - p[:, 2]) * 0.75 * r**1.3
        else:  # длинное ухо: тянется назад и вверх от козелка, сужается, оттопырено
            a, u = np.array([0.66, 7.16, 0.74]), np.array([0.0, 0.42, -0.91])
            v = np.array([0.0, 0.91, 0.42])
            b = p - a
            t, h = b @ u, b @ v
            r = np.clip(t / 0.42, 0, 1)
            b = b + u * (1.25 * r**1.5)[:, None] + v * (h * (0.55 * r * (1 - r) * 2 - 0.80 * r**2) - 0.10 * r**2)[:, None]
            th = 0.95
            c, z = np.cos(th), np.sin(th)
            b = np.c_[b[:, 0] * c - b[:, 2] * z, b[:, 1], b[:, 0] * z + b[:, 2] * c]
            o = a + b
        d[q] = (o - p) * np.minimum(1, k * 1.0)[:, None] * [s, 1, 1]
    morphs[name] = d

index = {}
for n, d in morphs.items():
    q = np.where(np.abs(d).max(1) > 4e-4)[0]
    if not len(q):
        continue
    s = float(np.abs(d[q]).max()) / 32767
    base.add("mi:" + n, q.astype("uint16"))
    base.add("md:" + n, np.round(d[q] / s).astype("int16"))
    index[n] = s

# затенение запечено под конкретный набор вершин: сменился набор — считаем заново
AO, key = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ao.json"), zlib.crc32(np.array(order, "int32").tobytes())
ao = json.load(open(AO)) if os.path.exists(AO) else {}
if ao.get("key") != key:
    base.save(f"{OUT}/base.bin", morphs=index)
    values = json.loads(subprocess.run(["node", os.path.join(os.path.dirname(AO), "ao.mjs"), OUT], check=True, capture_output=True, text=True).stdout)
    json.dump(dict(key=key, ao=values), open(AO, "w"))
    ao = dict(ao=values)
base.add("ao", np.array(ao["ao"], "uint8"))
base.save(f"{OUT}/base.bin", morphs=index)

# ---------- вещи: привязка ----------
listing = {}
for name, it in ITEMS.items():
    keep = sorted({a for f in it["f"] for a, _ in f})
    nm = {a: i for i, a in enumerate(keep)}
    R = it["rows"][keep]
    pk = Pack()
    a, b, c = corners(it["f"], np.column_stack([it["t"][:, 0], 1 - it["t"][:, 1]]), nm)
    pk.add("vi", a)
    pk.add("uv", b)
    pk.add("idx", c)
    pk.add("bind", np.vectorize(new.get)(R[:, :3].astype(int)).astype("uint16"))
    pk.add("w", R[:, 3:6].astype("float32"))
    pk.add("off", R[:, 6:9].astype("float32"))
    sc = {k: [new[i], new[j], s] for k, (i, j, s) in it["scale"].items()}
    pk.save(f"{OUT}/{name}.bin", kind=it["kind"], scale=sc)
    # текстура
    mats = open(sorted(glob.glob(it["dir"] + "/*.mhmat"))[0], errors="ignore").read()
    m = re.search(r"^diffuseTexture\s+(.+)$", mats, re.M)
    t = it["tex"] or name
    listing[name] = dict(kind=it["kind"], tex=t if m else None)
    if not m or os.path.exists(f"{OUT}/{t}.webp"):
        continue
    im = Image.open(os.path.join(it["dir"], m.group(1).strip()))
    if name == "blunt_bob":  # общая прядь каре: серый блик вместо крашеной
        g = Image.open(it["dir"] + "/BakedHair_spec.png").convert("L")
        im = Image.merge("RGBA", (g, g, g, im.convert("RGBA").getchannel("A")))
    im = im.convert("RGBA")
    k = it["size"] / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    px = np.asarray(im).astype(float)
    if it["kind"] in ("hair", "brow", "lash"):  # цвет задаём сами, из текстуры — только светотень
        lum = np.log(px[..., :3] @ [0.3, 0.55, 0.15] + 6)
        on = px[..., 3] > 128
        md, sd = np.median(lum[on]), max(lum[on].std(), 0.05)
        g = np.clip(0.45 * np.exp(np.clip((lum - md) / sd, -2.6, 2.6) * 0.34), 0, 1)
        g = np.where(px[..., 3] > 4, g, 0.4) * 255
        im = Image.fromarray(np.dstack([g, g, g, px[..., 3]]).astype("uint8"), "RGBA")
    im.save(f"{OUT}/{t}.webp", quality=86, method=6, alpha_quality=92)

# ---------- кожа ----------
SK = f"{SYS}/skins"
files = {}
for race, tail in (("light", ""), ("asian", "asian"), ("dark", "")):
    for sex in ("female", "male"):
        for age in ("young", "middleage", "old"):
            people = {"light": "caucasian", "asian": "asian", "dark": "african"}[race]
            files[f"{race}-{sex}-{age}"] = glob.glob(f"{SK}/{age}_{people}_{sex}/*.png")[0]


def small(im, r):
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r))).astype(float)


# где впечатана щетина на черепе: берём с тёмной кожи, там она чёрная
dark = atlas(Image.open(files["dark-male-middleage"]).convert("RGB"))
L = small(dark, 5) @ [0.3, 0.55, 0.15]
yy, xx = np.mgrid[0:AH, 0:AW]
ref = np.median(L[600:900, 200:330])
scalp = np.clip((ref * 0.86 - L) / (ref * 0.30), 0, 1)
scalp[:, 330:] *= np.clip((np.abs(yy[:, 330:] - 742) - 190) / 40, 0, 1)  # не трогаем глаза, нос и рот
scalp[:, 748:] = 0
scalp = np.maximum(scalp, scalp[::-1][np.clip(np.arange(AH) - 13, 0, AH - 1)] * 0)
sm = Image.fromarray((scalp * 255).astype("uint8")).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(9))
wide = np.asarray(sm.filter(ImageFilter.MaxFilter(39)).filter(ImageFilter.GaussianBlur(9))) / 255.0
scalp_in = np.asarray(sm) / 255.0
sm.save(f"{OUT}/scalp.webp", quality=80)
rng = np.random.default_rng(1)


def skin(job):
    n, f = job
    im = atlas(Image.open(f).convert("RGB"))
    px = np.asarray(im).astype(float)
    m = np.clip(wide * 1.3, 0, 1)
    ok = np.zeros((AH, AW))
    ok[:, :748] = 1 - np.clip(wide[:, :748] * 3, 0, 1)
    # чистая кожа растекается под волосы: размытие с весом
    acc, wsum = np.zeros_like(px), np.zeros((AH, AW))
    face = np.median(px[620:870, 210:320].reshape(-1, 3), 0)
    for r in (20, 60, 160):
        w = np.asarray(Image.fromarray((ok * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(r))) / 255.0
        for c in range(3):
            q = np.asarray(Image.fromarray((px[..., c] * ok).astype("uint8")).filter(ImageFilter.GaussianBlur(r))).astype(float)
            acc[..., c] += q / r
        wsum += w / r
    fill = (acc + face * 0.004) / (wsum + 0.004)[..., None]
    fill = fill * 0.45 + face * 0.55
    nz = np.asarray(Image.fromarray(rng.integers(0, 255, (AH, AW), "uint8")).filter(ImageFilter.GaussianBlur(1.2))).astype(float)
    nb = np.asarray(Image.fromarray(rng.integers(0, 255, (AH // 24, AW // 24), "uint8")).resize((AW, AH), Image.BICUBIC)).astype(float)
    fill *= (1 + (nz - 127) / 127 * 0.10 + (nb - 127) / 127 * 0.035)[..., None]
    px = px * (1 - m[..., None]) + fill * m[..., None]
    Image.fromarray(np.clip(px, 0, 255).astype("uint8")).save(f"{OUT}/skin-{n}.webp", quality=84, method=6)
    return n, [round(float(x) / 255, 4) for x in face]


# кожа печётся долго и не зависит от сеток: есть готовая — берём её (удалить skin-*.webp, чтобы перепечь)
if all(os.path.exists(f"{OUT}/skin-{n}.webp") for n in files) and os.path.exists(f"{OUT}/index.json"):
    stats = json.load(open(f"{OUT}/index.json"))["skins"]
else:
    with get_context("fork").Pool(6) as pool:
        stats = dict(pool.map(skin, files.items()))

json.dump(dict(skins=stats, items=listing, morphs=list(index)), open(f"{OUT}/index.json", "w"), ensure_ascii=False)
json.dump(credits, open(f"{OUT}/credits.json", "w"), ensure_ascii=False, indent=1)
