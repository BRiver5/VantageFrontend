"""Сжать сетки портретов для сайта: *.bin → *.pack (байты чисел по разрядам + gzip), исходные .bin убираются.
Запуск после build.py: python scripts/portraits/squeeze.py public/portraits"""
import glob, gzip, json, os, struct, sys

WIDTH = {"float32": 4, "uint16": 2, "int16": 2, "uint8": 1}
for path in glob.glob(f"{sys.argv[1]}/*.bin"):
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[:4])[0]
    body, out, end = b[4 + n:], bytearray(b[:4 + n]), 0
    for t, at, size in sorted(json.loads(b[4:4 + n])["arrays"].values(), key=lambda a: a[1]):
        w = WIDTH[t]
        part = body[at:at + size * w]
        out += b"\0" * (at - end) + b"".join(part[i::w] for i in range(w))
        end = at + size * w
    open(path[:-4] + ".pack", "wb").write(gzip.compress(bytes(out), 9, mtime=0))
    os.remove(path)
