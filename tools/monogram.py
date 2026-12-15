"""The founder's monogram, drawn as letterforms of our own: no font is used.

Each letter is a centre line swept by a pen whose width follows the stroke's direction, so downstrokes are heavy and
crossing strokes are hairlines, the way an engraver cuts them. Outputs SVG path data in a 200 by 200 box.
"""
from __future__ import annotations

import math


def _bez(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n
        a, b, c, d = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out


def _sweep(pts, wmin, wmax, power=1.6):
    left, right = [], []
    for i, (x, y) in enumerate(pts):
        ax, ay = pts[max(i - 1, 0)]
        bx, by = pts[min(i + 1, len(pts) - 1)]
        tx, ty = bx - ax, by - ay
        ln = math.hypot(tx, ty) or 1.0
        tx, ty = tx / ln, ty / ln
        w = (wmin + (wmax - wmin) * abs(ty) ** power) / 2
        nx, ny = -ty, tx
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    return left + right[::-1]


def _d(poly, s, ox, oy):
    return "M" + "L".join(f"{ox + x * s:.2f} {oy + y * s:.2f}" for x, y in poly) + "Z"


S_CURVE = [((35, 10), (32, 3.5), (25.5, 1), (19.5, 1)),
           ((19.5, 1), (10.5, 1), (4.5, 6), (4.5, 14)),
           ((4.5, 14), (4.5, 24), (13, 27), (20, 30)),
           ((20, 30), (28, 33), (35.5, 37), (35.5, 46)),
           ((35.5, 46), (35.5, 55), (28.5, 59), (19.5, 59)),
           ((19.5, 59), (11.5, 59), (5.5, 55.5), (3, 49.5))]


def letters(cx=100.0, base=131.0, height=62.0):
    """Path data for S, the red lozenge and V, centred on cx with the baseline at `base`."""
    s = height / 60.0
    pts = []
    for seg in S_CURVE:
        pts += _bez(*seg, 40)[(1 if pts else 0):]
    s_poly = _sweep(pts, 0.9, 7.2)
    s_w, v_w, gap, loz = 39.5, 47.0, 9.0, 7.0
    total = (s_w + gap + loz + gap + v_w + 3.0 + loz) * s
    x0, top = cx - total / 2, base - height
    S = _d(s_poly, s, x0, top)
    # ball terminals at the two ends of the S
    balls = "".join(f'M{x0 + bx * s + r * s:.2f} {top + by * s:.2f}a{r * s:.2f} {r * s:.2f} 0 1 0 {-2 * r * s:.2f} 0'
                    f'a{r * s:.2f} {r * s:.2f} 0 1 0 {2 * r * s:.2f} 0Z' for bx, by, r in ((34.4, 10.0, 2.4), (3.7, 49.8, 2.4)))
    lx = x0 + (s_w + gap) * s
    L = (f"M{lx + loz * s / 2:.2f} {base - 7 * s:.2f}l{loz * s / 2:.2f} {3.5 * s:.2f}"
         f"l{-loz * s / 2:.2f} {3.5 * s:.2f}l{-loz * s / 2:.2f} {-3.5 * s:.2f}Z")
    vx = lx + (loz + gap) * s + 4.5 * s
    v_thick = [(-1, 0), (6.6, 0), (21.2, 60), (18.4, 60)]
    v_thin = [(36.6, 0), (38.3, 0), (21.2, 60), (20.2, 60)]
    serifs = [[(-5.2, 0), (10.6, 0), (10.6, 1.1), (-5.2, 1.1)], [(32.6, 0), (42.4, 0), (42.4, 1.1), (32.6, 1.1)]]
    V = "".join(_d(p, s, vx, top) for p in [v_thick, v_thin] + serifs)
    l2 = vx + 42.4 * s + 3.0 * s
    L += (f"M{l2 + loz * s / 2:.2f} {base - 7 * s:.2f}l{loz * s / 2:.2f} {3.5 * s:.2f}"
          f"l{-loz * s / 2:.2f} {3.5 * s:.2f}l{-loz * s / 2:.2f} {-3.5 * s:.2f}Z")
    return S + balls, L, V


if __name__ == "__main__":
    S, L, V = letters()
    print(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="800" height="800">'
          f'<rect width="200" height="200" fill="#fbfaf6"/><circle cx="100" cy="100" r="71" fill="none" stroke="#141a1f" stroke-width=".5"/>'
          f'<path d="{S}" fill="#141a1f"/><path d="{V}" fill="#141a1f"/><path d="{L}" fill="#a3201b"/></svg>')


def band(cx=100.0, cy=100.0, r_in=81.0, r_out=95.0, waves=22, copies=5, steps=960):
    """A fine engraved ribbon: `copies` sine rings of even height, each shifted by a fixed phase, so they cross in
    a regular lattice. The phases are fixed, so the band is the same every time it is drawn."""
    mid, amp = (r_in + r_out) / 2, (r_out - r_in) / 2
    out = []
    for c in range(copies):
        ph = 2 * math.pi * c / copies
        pts = []
        for i in range(steps):
            t = 2 * math.pi * i / steps
            r = mid + amp * math.sin(waves * t + ph)
            pts.append(f"{cx + r * math.cos(t):.2f} {cy + r * math.sin(t):.2f}")
        out.append("M" + "L".join(pts) + "Z")
    return out


def edge(width=1200, height=10, waves=60, copies=3):
    """A thin straight strip of the same engraving, for the top of a sheet."""
    mid, amp, out = height / 2, height / 2 - 1, []
    for c in range(copies):
        ph = 2 * math.pi * c / copies
        pts = [f"{x:.1f} {mid + amp * math.sin(2 * math.pi * waves * x / width + ph):.2f}" for x in range(0, width + 1, 2)]
        out.append("M" + "L".join(pts))
    return out
