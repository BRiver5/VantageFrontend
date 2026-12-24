"""Губы рисует шейдер (gl.mjs), поэтому на текстурах кожи их закрашиваем: область рта заполняется плавно от краёв.
unlip.py mesh.json вход выход — mesh.json: uv, vi, pos, idx исходной головы; вход — папка с нетронутыми skin-*.webp"""
import glob
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageFilter

mesh, src, out = sys.argv[1:4]
M = json.load(open(mesh))
uv, vi, pos, idx = (np.array(M[k]) for k in ("uv", "vi", "pos", "idx"))
uv, pos, idx = uv.reshape(-1, 2), pos.reshape(-1, 3), idx.reshape(-1, 3)


def mask(w, h):
    """Область рта в развёртке: 1 внутри, край мягкий"""
    m = np.zeros((h, w))
    for t in idx:
        p = pos[vi[t]]
        if p[:, 2].min() < 0.9 or abs(p[:, 0]).min() > 0.36 or p[:, 1].max() < 6.38 or p[:, 1].min() > 6.80:
            continue
        q = uv[t] * [w, h]
        if q[:, 0].mean() > 0.63 * w and 0.36 * h < q[:, 1].mean() < 0.47 * h:
            continue  # рот изнутри
        x0, y0 = np.floor(q.min(0)).astype(int)
        x1, y1 = np.ceil(q.max(0)).astype(int) + 1
        X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = q
        D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(D) < 1e-9:
            continue
        a = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / D
        b = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / D
        c = 1 - a - b
        k = (a > -0.02) & (b > -0.02) & (c > -0.02)
        px = a * p[0, 0] + b * p[1, 0] + c * p[2, 0]
        py = a * p[0, 1] + b * p[1, 1] + c * p[2, 1]
        up = np.interp(abs(px), [0, 0.09, 0.18, 0.27, 0.32], [6.735, 6.75, 6.72, 6.665, 6.62])
        lo = np.interp(abs(px), [0, 0.09, 0.18, 0.27, 0.32], [6.455, 6.46, 6.50, 6.555, 6.59])
        k &= (py < up) & (py > lo) & (abs(px) < 0.32)
        s = m[y0:y1, x0:x1]
        s[k] = 1
    return m


def clean(f):
    im = Image.open(f).convert("RGB")
    m = mask(*im.size) > 0
    m = np.array(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(21)).filter(ImageFilter.MinFilter(17))) > 0  # щель рта тоже внутрь
    a = np.array(im).astype(float)
    ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = ys.min() - 40, ys.max() + 40, xs.min() - 40, xs.max() + 40
    A, K = a[y0:y1, x0:x1].copy(), m[y0:y1, x0:x1]
    grain = A - np.array(Image.fromarray(A.astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(float)
    B = np.array(Image.fromarray(A.astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(float)
    B[K] = B[~K & np.array(Image.fromarray((K * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))).astype(bool)].mean(0)
    for step in (16, 8, 4, 2, 1):  # крупный шаг разносит цвет, мелкий сглаживает
        for _ in range(260):
            s = (np.roll(B, step, 0) + np.roll(B, -step, 0) + np.roll(B, step, 1) + np.roll(B, -step, 1)) / 4
            B[K] = s[K]
    w = np.array(Image.fromarray((K * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(float)[..., None] / 255
    w = np.clip(w * 1.6, 0, 1)
    patch = np.roll(grain, -(y1 - y0) // 3, 0) * 0.5
    a[y0:y1, x0:x1] = A * (1 - w) + (B + np.clip(patch, -5, 5)) * w
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(out, os.path.basename(f)), quality=88, method=6)


if __name__ == "__main__":
    with ProcessPoolExecutor(6) as ex:
        list(ex.map(clean, sorted(glob.glob(f"{src}/skin-*.webp"))))
