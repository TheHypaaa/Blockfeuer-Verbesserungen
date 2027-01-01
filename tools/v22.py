#!/usr/bin/env python3
"""V-22 Osprey im Stil von Blockfeuer: Low-Poly, flächige Farben, kantige Formen. Trägt das Modell 'bf:V22' in assets/ ein.

   python3 tools/v22.py                      # models.bin/models.json aktualisieren (ersetzt eine ältere Fassung)
   python3 tools/v22.py --glb osprey.glb     # nur als GLB ausgeben, mit drehbaren Gondeln, Rotoren, Landeklappen

Die Maße (Rumpflinien, Tragfläche, Gondeln, Leitwerk) stammen vom Osprey aus dem Projekt LevelFlight (v22shape.py), stark vereinfacht
und an dünnen Stellen (Blätter, Räder, Flossen) kräftiger. Gebaut wird in dessen Maßen: x nach hinten ab Bugspitze, y nach links,
z nach oben (Boden bei -1.98), in Metern. Im Spiel: Bug nach +z, links = +x, y = 0 am Boden.
Haltung: gelandet, Gondeln senkrecht, Laderampe offen, Laderaum hohl und begehbar hoch (2,06 m).
In models.json stehen unter 'teile' die Bereiche der beweglichen Teile und unter 'dreh' ihre Drehpunkte und Achsen."""
import argparse, json, math, os, struct

GROUND, CG = -1.98, 6.90
TOP, SIDE, BELLY, NOSE = (104, 113, 121), (128, 136, 142), (152, 159, 163), (112, 120, 127)
PANEL, DARK, BLACK, TYRE = (92, 99, 106), (62, 66, 72), (36, 37, 41), (42, 41, 41)
GLASS, GLASS2, LIGHT, METAL = (43, 60, 76), (66, 92, 112), (192, 191, 188), (147, 149, 150)
ORANGE, YELLOW, RED, GREEN, WHITE = (226, 84, 24), (240, 190, 50), (196, 44, 36), (52, 168, 84), (232, 232, 228)
INNER, FLOORC, SEAT, LAMP = (116, 122, 116), (74, 76, 78), (150, 52, 40), (250, 205, 120)

parts, cur = {}, None
def part(name):
    global cur
    cur = parts.setdefault(name, [])

sub = lambda a, b: tuple(p - q for p, q in zip(a, b))
add = lambda a, b, k=1.: tuple(p + q * k for p, q in zip(a, b))
dot = lambda a, b: sum(p * q for p, q in zip(a, b))
cross = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def unit(a):
    l = math.sqrt(dot(a, a)) or 1; return tuple(v / l for v in a)
mid = lambda P: tuple(sum(p[k] for p in P) / len(P) for k in range(3))
G = lambda p: (p[1], p[2] - GROUND, CG - p[0])                  # Flugzeug -> Spiel
def line(*K):
    """Linear zwischen Stützpunkten (x, Wert)."""
    def f(x):
        if x <= K[0][0]: return K[0][1]
        for (a, u), (b, v) in zip(K, K[1:]):
            if x <= b: return u + (v - u) * (x - a) / (b - a)
        return K[-1][1]
    return f

# ------------------------------------------------------------ Grundformen (Punkte in Flugzeugmaßen)
def face(P, out, col):
    """Ebene Fläche aus 3 oder mehr Punkten, eine gemeinsame Normale; out = ungefähre Außenrichtung."""
    g = [G(p) for p in P]; n = (0, 0, 0)
    for i in range(len(g)): n = add(n, cross(g[i], g[(i + 1) % len(g)]))
    if dot(n, n) < 1e-10: return
    if dot(n, (out[1], out[2], -out[0])) < 0: g.reverse(); n = tuple(-v for v in n)
    n = unit(n)
    for i in range(1, len(g) - 1):
        if g[0] != g[i] != g[i + 1] != g[0]: cur.append((g[0], g[i], g[i + 1], n, col))
def loft(R, col, caps=(1, 1)):
    """Geschlossene Ringe verbinden. col: Farbe oder f(Ring, Seite)."""
    n = len(R[0]); c = col if callable(col) else lambda i, j: col
    for i, (A, B) in enumerate(zip(R, R[1:])):
        m = mid(A + B)
        for j in range(n):
            k = (j + 1) % n; q = [A[j], A[k], B[k], B[j]]; face(q, sub(mid(q), m), c(i, j))
    for on, a, b in ((caps[0], 0, 1), (caps[1], -1, -2)):
        if on: face(R[a], sub(mid(R[a]), mid(R[b])), c(0 if a == 0 else len(R) - 2, -1))
def box(c, s, col):
    x, y, z = (v / 2 for v in s)
    loft([[(c[0] + u, c[1] + a * y, c[2] + b * z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for u in (-x, x)], col)
def tube(a, b, r0, r1, col, n=6):
    d = unit(sub(b, a)); u = unit(cross(d, (0, 0, 1) if abs(d[2]) < .8 else (1, 0, 0))); v = cross(d, u)
    loft([[add(add(p, u, r * math.cos(t)), v, r * math.sin(t)) for t in ((i + .5) * math.tau / n for i in range(n))] for p, r in ((a, r0), (b, r1))], col)
def slab(P, y0, y1, col, bev=0):
    """Seitenprofil [(x, z)] zwischen y0 und y1, Kanten um bev nach innen gezogen."""
    cx, cz = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    def sh(q, d):
        l = math.hypot(q[0] - cx, q[1] - cz); return (q[0] - (q[0] - cx) * d / l, q[1] - (q[1] - cz) * d / l)
    e = .35 * (y1 - y0) if bev else 0
    Y = [(y0, bev), (y0 + e, 0), (y1 - e, 0), (y1, bev)] if bev else [(y0, 0), (y1, 0)]
    loft([[(sh(p, d)[0], y, sh(p, d)[1]) for p in P] for y, d in Y], col)
def pane(Q, out, rim, depth=.035, frame=DARK):
    """Scheibe: Rahmen, dahinter etwas tiefer das Glas in zwei Tönen."""
    m = mid(Q); I = [add(p, sub(m, p), min(.42, rim / math.dist(p, m))) for p in Q]; n = unit(cross(sub(Q[2], Q[0]), sub(Q[3], Q[1])))
    if dot(n, out) < 0: n = tuple(-v for v in n)
    D = [add(p, n, -depth) for p in I]
    for i in range(4):
        k = (i + 1) % 4; face([Q[i], Q[k], I[k], I[i]], out, frame); face([I[i], I[k], D[k], D[i]], sub(m, mid([I[i], I[k]])), BLACK)
    face([D[0], D[1], D[2]], out, GLASS); face([D[0], D[2], D[3]], out, GLASS2)
def wheel(c, r, w):
    N = 12; R = lambda y, q: [(c[0] + q * math.cos(i * math.tau / N), c[1] + y, c[2] + q * math.sin(i * math.tau / N)) for i in range(N)]
    loft([R(-w / 2, r * .84), R(-w / 2 + w * .22, r), R(w / 2 - w * .22, r), R(w / 2, r * .84)], TYRE)
    loft([R(-w / 2 - .015, r * .5), R(w / 2 + .015, r * .5)], LIGHT)
def mirror(src, dst):
    parts[dst] = parts.get(dst, []) + [(*((-p[0], p[1], p[2]) for p in (a, c, b)), (-n[0], n[1], n[2]), RED if col == GREEN else GREEN if col == RED else col) for a, b, c, n, col in parts[src]]

# ------------------------------------------------------------ Rumpf: halbe Querschnitte von Rückenmitte bis Kielkante, (y, z)
HULL = [
 (.24, [(0, -.75), (.06, -.75), (.17, -.78), (.26, -.84), (.28, -.90), (.28, -.98), (.27, -1.03), (.25, -1.07), (.12, -1.12)]),
 (.45, [(0, -.58), (.10, -.58), (.34, -.63), (.47, -.74), (.49, -.83), (.50, -.97), (.49, -1.06), (.47, -1.15), (.18, -1.29)]),
 (.80, [(0, -.33), (.34, -.34), (.57, -.40), (.71, -.55), (.74, -.69), (.75, -.91), (.75, -1.02), (.74, -1.19), (.26, -1.39)]),
 (1.25, [(0, -.07), (.66, -.08), (.81, -.12), (.90, -.27), (.94, -.56), (.95, -.83), (.95, -1.07), (.95, -1.24), (.44, -1.44)]),
 (1.86, [(0, .62), (.68, .61), (.87, .54), (.99, .34), (1.07, -.23), (1.08, -.57), (1.08, -.91), (1.08, -1.21), (.63, -1.49)]),
 (1.97, [(0, .70), (.60, .69), (.85, .61), (1.0, .37), (1.08, -.20), (1.09, -.54), (1.09, -.88), (1.10, -1.21), (.66, -1.49)]),
 (2.90, [(0, .87), (.42, .87), (.84, .78), (1.10, .52), (1.18, -.11), (1.19, -.47), (1.19, -.84), (1.19, -1.20), (.80, -1.51)]),
 (3.05, [(0, .88), (.44, .87), (.85, .78), (1.11, .52), (1.19, -.11), (1.20, -.48), (1.20, -.85), (1.21, -1.21), (.82, -1.51)]),
 (4.40, [(0, .98), (.50, .97), (.92, .88), (1.18, .60), (1.23, -.11), (1.23, -.47), (1.23, -.85), (1.23, -1.21), (.88, -1.51)]),
 (5.00, [(0, 1.34), (.58, 1.34), (1.0, 1.22), (1.23, .85), (1.24, -.11), (1.41, -.53), (1.49, -.91), (1.50, -1.23), (1.09, -1.51)]),
 (5.90, [(0, 1.75), (.65, 1.74), (1.02, 1.59), (1.23, 1.14), (1.24, -.10), (1.70, -.63), (1.92, -1.0), (1.93, -1.28), (1.46, -1.51)]),
 (7.00, [(0, 1.86), (.68, 1.86), (1.03, 1.71), (1.23, 1.28), (1.24, -.10), (1.90, -.66), (2.16, -1.02), (2.18, -1.29), (1.70, -1.51)]),
 (8.30, [(0, 1.62), (.69, 1.61), (1.04, 1.48), (1.23, 1.07), (1.24, -.08), (1.97, -.66), (2.24, -1.01), (2.26, -1.28), (1.77, -1.51)]),
 (9.50, [(0, 1.29), (.70, 1.28), (1.04, 1.19), (1.23, .90), (1.24, .17), (1.92, -.39), (2.19, -.83), (2.20, -1.20), (1.74, -1.51)]),
 (10.72, [(0, 1.09), (.71, 1.08), (1.04, 1.01), (1.22, .80), (1.23, .31), (1.70, -.22), (1.92, -.68), (1.94, -1.14), (1.55, -1.49)]),
 (11.80, [(0, .97), (.70, .97), (1.03, .90), (1.20, .72), (1.21, .32), (1.46, -.14), (1.58, -.51), (1.59, -.83), (1.26, -1.10)]),
 (12.98, [(0, .91), (.69, .90), (1.01, .85), (1.18, .69), (1.19, .37), (1.19, .0), (1.19, -.23), (1.19, -.40), (.93, -.54)]),
 (14.90, [(0, 1.11), (.78, 1.10), (.98, 1.08), (1.09, 1.01), (1.10, .89), (1.16, .64), (1.19, .54), (1.19, .49), (1.02, .45)]),
 (15.40, [(0, 1.17), (.80, 1.16), (.98, 1.14), (1.07, 1.08), (1.08, .98), (1.15, .77), (1.19, .68), (1.19, .64), (1.04, .61)]),
 (16.50, [(0, 1.05), (.83, 1.03), (.96, 1.02), (1.04, .99), (1.04, .93), (1.14, .82), (1.19, .77), (1.19, .74), (1.11, .73)]),
 (17.65, [(0, .87), (.87, .87), (.95, .865), (1.0, .86), (1.01, .855), (1.13, .845), (1.19, .84), (1.19, .83), (1.10, .82)])]
RAMP0, RAMP1, RW, FLOOR, CEIL = 10.72, 14.90, .86, -1.34, .72
def rings():
    for x, P in HULL: yield x, [(x, *p) for p in P] + [(x, min(RW, P[-1][0] * .8), P[-1][1]), (x, 0, P[-1][1])]
def hull():
    """Linke Hälfte; die rechte wird gespiegelt."""
    R = list(rings()); tip, r0 = (.15, 0, -.97), R[0][1]
    for p, q in zip(r0, r0[1:]): face([tip, p, q], add(mid([p, q]), (-1, 0, .97)), NOSE)
    for (xa, A), (xb, B) in zip(R, R[1:]):
        m = (0, 0, (A[0][2] + A[-1][2] + B[0][2] + B[-1][2]) / 4)
        for j in range(len(A) - 1):
            Q = [A[j], A[j + 1], B[j + 1], B[j]]; c = mid(Q); out = (0, c[1], c[2] - m[2]) if xa > .5 else (-.5, c[1], c[2] - m[2])
            if j == 9:
                out = (0, 0, -1)
                if RAMP0 <= xa < RAMP1: continue                  # Öffnung der Laderampe
            if j == 0: out = (-.5, 0, 1)
            if xa == 1.25 and j in (0, 1, 3, 4): pane(Q, out, (.07, .05, .09, 0, .15)[j])
            elif xa == 1.25 and j == 2 or xa == 1.86 and j < 4: face(Q, out, DARK)
            elif xa == 1.97 and j in (1, 3): pane(Q, out, .11)
            else: face(Q, out, NOSE if xb <= .80 else TOP if j < 3 else SIDE if j < 6 else BELLY)
    e = R[-1][1]; face(e, (1, 0, 0), DARK)
def hold():
    """Laderaum (linke Hälfte): Boden, Wand, Decke, Schotten, Sitzbank, Lampen."""
    low = lambda x: FLOOR if x <= RAMP0 else line(*[(x_, P[-1][1]) for x_, P in HULL])(x)
    xs = [3.05, 6.8, RAMP0, 11.80, 12.98, RAMP1]
    for a, b in zip(xs, xs[1:]):
        if a < RAMP0: face([(a, 0, FLOOR), (a, RW, FLOOR), (b, RW, FLOOR), (b, 0, FLOOR)], (0, 0, 1), FLOORC)
        la, lb = (low(a) if a != RAMP0 else HULL[14][1][-1][1]), low(b)
        face([(a, RW, la), (a, RW, CEIL - .2), (b, RW, CEIL - .2), (b, RW, lb)], (0, -1, 0), INNER)
        face([(a, RW, CEIL - .2), (a, RW - .2, CEIL), (b, RW - .2, CEIL), (b, RW, CEIL - .2)], (0, -1, -1), INNER)
        face([(a, 0, CEIL), (a, RW - .2, CEIL), (b, RW - .2, CEIL), (b, 0, CEIL)], (0, 0, -1), PANEL)
    z = HULL[14][1][-1][1]; face([(RAMP0, 0, FLOOR), (RAMP0, RW, FLOOR), (RAMP0, RW, z), (RAMP0, 0, z)], (1, 0, 0), DARK)
    for x, d, z in ((3.05, 1, FLOOR), (RAMP1, -1, HULL[17][1][-1][1])):
        face([(x, 0, z), (x, RW, z), (x, RW, CEIL - .2), (x, RW - .2, CEIL), (x, 0, CEIL)], (d, 0, 0), INNER)
    face([(3.07, 0, FLOOR), (3.07, .36, FLOOR), (3.07, .36, .42), (3.07, 0, .42)], (1, 0, 0), DARK)          # Tür zum Cockpit
    for x in (4.3, 5.9, 7.5, 9.1):                                                                    # Sitzbänke
        box((x + .6, RW - .24, FLOOR + .44), (1.4, .44, .07), SEAT); box((x + .6, RW - .05, FLOOR + .86), (1.4, .07, .62), SEAT)
        for u in (0, 1.2): box((x + u, RW - .40, FLOOR + .2), (.06, .06, .42), DARK)
        box((x - .1, RW - .04, (FLOOR + CEIL) / 2 - .1), (.10, .08, CEIL - FLOOR - .2), PANEL)
        box((x + .6, 0, CEIL - .02), (.7, .30, .05), LAMP)

# ------------------------------------------------------------ Tragfläche, Landeklappen, Leitwerk
wing_le, wing_te, wing_z = (lambda y: 5.77 - (y - 1.29) * .0866), (lambda y: 8.39 - (y - 1.29) * .1017), (lambda y: 1.49 + (y - 1.1) * .0696)
FLAP = math.radians(32)
def foil(y, t, sd):
    a = math.sqrt(t) * (1 - t) * 1.30 + .62 * t * (1 - t)
    return (wing_le(y) + t * (wing_te(y) - wing_le(y)), y, wing_z(y) + .70 * (sd * a / .708 * .5 + .03 * math.sin(math.pi * t)))
def wing():
    up, lo = (0, .05, .32, .70), (.70, .32, .05)
    sec = lambda y: [foil(y, t, 1) for t in up] + [foil(y, t, -1) for t in lo]
    loft([sec(y) for y in (.9, 4.05, 6.60)], lambda i, j: TOP if j in (1, 2) else DARK if j in (0, 6, 3) else BELLY)
    for y in (2.1, 4.05, 5.5): slab([(foil(y, .45, -1)[0], foil(y, .45, -1)[2] + .05), (foil(y, .84, -1)[0], foil(y, .6, -1)[2] + .02), (foil(y, .84, -1)[0], foil(y, .6, -1)[2] - .16), (foil(y, .62, -1)[0], foil(y, .5, -1)[2] - .14)], y - .06, y + .06, PANEL)
    # Lager der Gondel an der Flügelspitze
    loft([[(x, y, z) for x, z in ((6.79 - r, 1.80 - r * .5), (6.79 - r * .6, 1.80 - r), (6.79 + r * .6, 1.80 - r), (6.79 + r, 1.80 - r * .5), (6.79 + r, 1.80 + r * .5), (6.79 + r * .6, 1.80 + r), (6.79 - r * .6, 1.80 + r), (6.79 - r, 1.80 + r * .5))] for y, r in ((6.2, .30), (6.42, .46), (6.56, .46))], DARK)
    ring = lambda x, r: [(x, 6.02 + r * math.cos((i + .5) * math.tau / 10), 1.74 + r * math.sin((i + .5) * math.tau / 10)) for i in range(10)]      # runder Lufteinlass vor der Gondel
    loft([ring(7.3, .20), ring(6.0, .44), ring(5.05, .47)], SIDE, (1, 0)); A, B, C = ring(5.05, .47), ring(5.05, .37), ring(5.30, .33)
    for i in range(10):
        k = (i + 1) % 10; face([A[i], A[k], B[k], B[i]], (-1, 0, 0), LIGHT); face([B[i], B[k], C[k], C[i]], sub(mid(B), mid([B[i], B[k]])), BLACK)
    face(C, (-1, 0, 0), BLACK); loft([ring(5.24, .13), ring(5.34, .15)], METAL)
def flap(y0, y1):
    R, piv = [], []
    for y in (y0, y1):
        h = add(foil(y, .72, -1), (0, 0, .06)); P = [foil(y, .71, 1), foil(y, .85, 1), foil(y, .995, 1), foil(y, .995, -1), foil(y, .72, -1)]
        P[2] = add(P[2], (0, 0, .025)); P[3] = add(P[3], (0, 0, -.025)); c, s = math.cos(FLAP), math.sin(FLAP); piv.append(h)
        R.append([(h[0] + (p[0] - h[0]) * c + (p[2] - h[2]) * s, y, h[2] - (p[0] - h[0]) * s + (p[2] - h[2]) * c) for p in P])
    loft(R, lambda i, j: PANEL if j in (0, 1) else LIGHT if j == 2 else SIDE); return piv
def tail():
    def sec(y, k):
        a, b, z, h = 15.33 + .1 * k, 17.65, .86, .19
        return [(a, y, z), (a + .18, y, z + h * .7), (a + .9, y, z + h), (b - .62, y, z + h * .55), (b, y, z + .03), (b, y, z - .03), (b - .62, y, z - h * .55), (a + .9, y, z - h), (a + .18, y, z - h * .7)]
    loft([sec(.0, 0), sec(2.70, 0)], lambda i, j: TOP if j in (1, 2) else PANEL if j in (3, 5) else DARK if j in (0, 8, 4) else BELLY)
    F0, F1, t = 2.66, 2.88, [(16.34, 3.18), (15.38, .87), (15.74, .0), (17.60, .12), (17.64, 3.18)]
    slab(t, F0, F1, SIDE, .05)
    slab([(16.50, 3.55), (16.33, 3.16), (17.66, 3.16), (17.65, 3.50)], F0 - .012, F1 + .012, ORANGE, .03)
    slab([(17.16, 3.10), (17.08, 1.55), (17.66, 1.55), (17.69, 3.10)], F0 - .025, F1 + .025, PANEL, .02)
PIX = {'2': ('111', '001', '111', '100', '111'),
       'feuer': ('...1...', '..11...', '..11.1.', '.11211.', '1122211', '1222221', '1122211', '.11211.')}
def pixel(rows, x0, z0, px, y, side, cols):
    """Pixelbild auf einer Seitenfläche; side +1 links (liest sich nach hinten), -1 rechts."""
    w = len(rows[0])
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch in '0.': continue
            k = i if side > 0 else w - 1 - i; a, b = x0 + k * px, z0 - j * px
            face([(a, y, b), (a + px, y, b), (a + px, y, b - px), (a, y, b - px)], (0, side, 0), cols[ch])
def marks():
    for s in (1, -1):
        y = s * 2.892
        box((16.9, s * 2.77, 3.60), (.22, .08, .10), RED)
        pixel(PIX['feuer'], 16.22, 2.86, .105, y, s, {'1': ORANGE, '2': YELLOW})
        for k in (0, 1): pixel(PIX['2'], 16.22 + .42 * k, 1.78, .105, y, s, {'1': WHITE})

# ------------------------------------------------------------ Gondel und Rotor, senkrecht gestellt. a: nach oben, u: nach außen, b: nach vorn
PIV = (6.79, 7.10, 1.80)
N = lambda a, u, b: (PIV[0] - b, PIV[1] + u, PIV[2] + a)
def oct_(a, u0, u1, b0, b1, r):
    return [N(a, u, b) for u, b in ((u0 + r, b0), (u1 - r, b0), (u1, b0 + r), (u1, b1 - r), (u1 - r, b1), (u0 + r, b1), (u0, b1 - r), (u0, b0 + r))]
def nacelle():
    A = [(-2.40, .10, .30, .30, 1.10, .08), (-1.9, -.04, .42, .43, 1.05, .14), (-1.2, -.27, .52, .60, .95, .22), (-.5, -.47, .58, .70, .76, .28), (.5, -.56, .62, .77, .68, .30), (1.2, -.55, .62, .73, .62, .30), (1.70, -.55, .60, .66, .58, .30), (2.12, -.54, .55, .55, .54, .30)]
    loft([oct_(a, -i, o, b, l, r) for a, b, i, o, l, r in A], lambda i, j: TOP if j in (0, 7, 1) else SIDE)
    E_ = [(-2.34, .36, .18, 1.14, .08), (-1.9, .41, .10, 1.20, .10), (-1.2, .50, .0, 1.30, .14), (-.5, .55, .0, 1.35, .20), (1.25, .55, .0, 1.35, .22), (1.62, .47, .05, 1.27, .22)]
    R = [oct_(a, -c, c, b, f, r) for a, c, b, f, r in E_]; loft(R, lambda i, j: DARK if i == 4 else BELLY if j in (3, 4, 5) else SIDE, (1, 0))
    O = oct_(1.62, -.47, .47, .50, 1.27, .22); I = oct_(1.62, -.34, .34, .62, 1.16, .17); D = oct_(1.30, -.30, .30, .64, 1.12, .15)     # Lufteinlass
    face(R[-1], (0, 0, 1), DARK)
    for i in range(8):
        k = (i + 1) % 8; o, p = (add(q, (0, 0, .07)) for q in (I[i], I[k])); q, r = (add(v, (0, 0, .07)) for v in (O[i], O[k]))
        face([q, r, p, o], (0, 0, 1), LIGHT); m = mid([O[i], O[k]]); face([O[i], O[k], r, q], sub(m, mid(O)), LIGHT)
        face([o, p, add(I[k], (0, 0, .01)), add(I[i], (0, 0, .01))], sub(mid(O), m), BLACK)
    face([add(p, (0, 0, .012)) for p in I], (0, 0, 1), BLACK)
    loft([oct_(-2.52, -.20, .20, .28, 1.00, .08), oct_(-2.38, -.25, .25, .22, 1.06, .08)], BLACK)                                     # Auspuff
    for k in range(3): loft([[N(.05 + k * .26 + d, u, b) for u, b in ((.70, -.22), (.80, -.22), (.80, .34), (.70, .34))] for d in (0, .14)], DARK)
    loft([[N(-.62 + d, u, b) for u, b in ((.55, .10), (.575, .10), (.575, 1.0), (.55, 1.0))] for d in (0, .12)], RED)
    c = N(1.15, .78, .0); box(c, (.14, .10, .14), RED)
def rotor():
    cyl = lambda a, r, n=10: [N(a, r * math.cos(t), r * math.sin(t)) for t in ((i + .5) * math.tau / n for i in range(n))]
    loft([cyl(2.05, .47), cyl(2.34, .47)], PANEL); loft([cyl(2.34, .36), cyl(2.46, .36)], BLACK)
    loft([cyl(2.46, .46), cyl(2.84, .44), cyl(3.06, .28), cyl(3.20, .06)], lambda i, j: DARK if i == 0 else ORANGE if i == 2 else PANEL)
    chord, thick, twist = line((.9, .84), (1.5, .90), (5.8, .60)), line((.9, .26), (1.5, .20), (3, .15), (5.8, .10)), line((.9, 40), (1.5, 34), (3.0, 19), (4.4, 9.5), (5.8, 2))
    for k in range(3):
        t = math.radians(90 + 120 * k); d, w = (math.cos(t), math.sin(t)), (-math.sin(t), math.cos(t))     # d: entlang des Blatts, w: Vorderkante (linker Rotor)
        at = lambda r, e, h: N(2.64 + h, d[0] * r + w[0] * e, d[1] * r + w[1] * e)
        loft([[at(r, e, h) for e, h in ((-s, -s), (s, -s), (s, s), (-s, s))] for r, s in ((.36, .15), (.95, .13))], DARK)
        def sec(r):
            c, h, g = chord(r), thick(r) / 2, math.radians(twist(r)); P = [(.36, -h * .5), (.36, h * .5), (.10, h), (-.64, .02), (-.64, -.02), (.10, -h)]
            return [at(r, e * c * math.cos(g) - v * math.sin(g), e * c * math.sin(g) + v * math.cos(g)) for e, v in P]
        C = [.80, 1.5, 3.0, 4.75, 5.0, 5.45, 5.80]; loft([sec(r) for r in C], lambda i, j: YELLOW if i in (3, 5) else BLACK if j in (0, 5) else DARK)

# ------------------------------------------------------------ Fahrwerk, Rampe, Kleinteile
def gear():
    r, zw = .40, GROUND + .40                                    # links
    tube((8.72, 1.60, -1.30), (8.86, 1.62, zw), .09, .08, LIGHT); tube((8.86, 1.30, zw), (8.86, 1.94, zw), .06, .06, DARK)
    tube((8.30, 1.60, -1.40), (8.80, 1.62, -1.62), .05, .05, METAL, 4)
    for y in (1.40, 1.84): wheel((8.86, y, zw), r, .27)
    face([(8.25, 1.02, -1.522), (8.25, 1.72, -1.522), (9.6, 1.70, -1.522), (9.6, 1.02, -1.522)], (0, 0, -1), BLACK)
    for y, d in ((1.03, 0), (2.14, .12)): loft([[(x, y, -1.48 if d == 0 else -1.30), (x, y + .05, -1.48 if d == 0 else -1.30), (x, y + .05 + d, -1.80), (x, y + d, -1.80)] for x in (8.28, 9.56)], SIDE)
def nose_gear():
    r = .27; zw = GROUND + r
    tube((1.30, 0, -1.30), (1.18, 0, zw), .075, .07, LIGHT); tube((1.18, -.26, zw), (1.18, .26, zw), .045, .045, DARK); tube((1.78, 0, -1.40), (1.24, 0, -1.60), .04, .04, METAL, 4)
    for y in (-.17, .17): wheel((1.18, y, zw), r, .18)
    face([(1.02, -.3, -1.43), (1.02, .3, -1.43), (2.3, .3, -1.525), (2.3, -.3, -1.525)], (0, 0, -1), BLACK)
    for s in (-1, 1): loft([[(x, s * y, z) for y, z in ((.30, zt), (.35, zt), (.40, -1.74), (.35, -1.74))] for x, zt in ((1.45, -1.43), (2.28, -1.48))], BELLY)
    box((1.12, 0, -1.46), (.10, .16, .12), WHITE)
def ramp():
    a, b = (RAMP0 + .01, FLOOR - .03), (12.90, GROUND + .03); L = math.dist(a, b); dx, dz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    P = lambda s, y, h: (a[0] + dx * s - dz * h, y, a[1] + dz * s + dx * h); W = RW - .03
    bar = lambda s0, s1, y0, y1, h0, h1, col: loft([[P(s, y0, h0), P(s, y1, h0), P(s, y1, h1), P(s, y0, h1)] for s in (s0, s1)], col)
    loft([[P(s, -W, -h), P(s, W, -h), P(s, W, 0), P(s, -W, 0)] for s, h in ((0, .11), (L - .4, .11), (L, .02))], lambda i, j: FLOORC if j == 2 else BELLY)
    for s in (-1, 1): bar(0, L - .1, *sorted((s * W, s * (W - .09))), -.01, .035, YELLOW)
    for k in range(6): bar(.25 + k * .33, .31 + k * .33, -W + .12, W - .12, 0, .03, DARK)
    for s in (-1, 1): tube((RAMP0 + 1.15, s * (RW + .03), -.72), P(1.3, s * (RW - .03), 0), .035, .035, METAL, 4)
def fittings():
    tube((-.45, -.62, -.62), (.9, -.74, -.56), .055, .07, METAL); tube((-.68, -.60, -.63), (-.42, -.62, -.62), .08, .08, DARK)            # Tankrohr rechts, eingezogen
    loft([[(x, -y0 - e, z) for e, z in ((-.20, -.72), (w, -.70), (w, -.44), (-.20, -.40))] for x, y0, w in ((.55, .66, .16), (1.22, .92, .10))], PANEL)
    tube((.78, 0, -1.34), (.78, 0, -1.60), .17, .17, PANEL, 8); tube((.78, 0, -1.60), (.78, 0, -1.70), .17, .09, BLACK, 8)                # Kamerakugel
    tube((4.55, 0, -1.50), (4.55, 0, -1.60), .34, .32, PANEL, 8); box((4.50, 0, -1.69), (.44, .30, .18), DARK); tube((4.30, 0, -1.69), (3.55, 0, -1.69), .05, .05, BLACK)
    for x, z, h in ((4.25, .94, .34), (10.0, 1.20, .42), (13.2, .88, .30)): slab([(x + .06, z + h), (x - .16, z), (x + .22, z), (x + .22, z + h)], -.035, .035, DARK)
    box((9.0, 0, 1.44), (.18, .18, .16), RED)
    for s in (1, -1):                                            # Kabinenfenster
        for x in (5.35, 8.95):
            O = lambda r, y: [(x + r * math.cos((i + .5) * math.tau / 8), s * y, .28 + r * math.sin((i + .5) * math.tau / 8)) for i in range(8)]
            loft([O(.32, 1.20), O(.29, 1.275)], DARK); g = O(.20, 1.28); face(g[:5], (0, s, 0), GLASS); face(g[4:] + g[:1], (0, s, 0), GLASS2)
        box((7.15, s * 2.17, -1.10), (.22, .07, .12), RED if s > 0 else GREEN)
        box((10.55, s * 1.90, -.50), (.40, .16, .26), PANEL)
    D = lambda e, y: [(3.28 - e, -y, -1.18 - e), (4.18 + e, -y - .025, -1.18 - e), (4.18 + e, -y - .025, .46 + e), (3.28 - e, -y + .06, .46 + e)]  # Tür rechts
    loft([D(.05, 1.10), D(.05, 1.222)], DARK); loft([D(0, 1.20), D(0, 1.245)], SIDE)
    q = [(p[0], p[1] - .03, p[2]) for p in D(0, 1.245)]; u = lambda s, t: add(add(q[0], sub(q[1], q[0]), s), sub(q[3], q[0]), t)
    pane([u(.22, .62), u(.78, .62), u(.78, .92), u(.22, .92)], (0, -1, 0), .07, .0)

def build():
    parts.clear()
    part('rumpf'); hull(); hold(); wing(); tail(); mirror('rumpf', 'rumpf_r'); parts['rumpf'] += parts.pop('rumpf_r'); part('rumpf'); fittings(); marks()
    part('fahrwerk'); gear(); mirror('fahrwerk', 'f'); parts['fahrwerk'] += parts.pop('f'); part('fahrwerk'); nose_gear()
    part('rampe'); ramp()
    part('klappe_innen_l'); p1 = flap(1.36, 3.99); part('klappe_aussen_l'); p2 = flap(4.11, 6.28)
    part('gondel_l'); nacelle(); part('rotor_l'); rotor()
    for n in ('klappe_innen', 'klappe_aussen', 'gondel', 'rotor'): mirror(n + '_l', n + '_r')
    r4 = lambda v: [round(c, 4) for c in v]; dreh = {}
    for n, (a, b) in (('klappe_innen', p1), ('klappe_aussen', p2)):
        a, b = G(a), G(b); d = unit(sub(b, a)); dreh[n + '_l'] = {'p': r4(a), 'achse': r4(d)}; dreh[n + '_r'] = {'p': r4((-a[0], a[1], a[2])), 'achse': r4((d[0], -d[1], -d[2]))}
    for s, k in (('l', 1), ('r', -1)):
        p = G(PIV); dreh['gondel_' + s] = {'p': r4((k * p[0], p[1], p[2])), 'achse': [1, 0, 0]}; dreh['rotor_' + s] = {'p': r4((k * p[0], p[1] + 2.64, p[2])), 'achse': [0, 1, 0]}
    dreh['rampe'] = {'p': r4(G((RAMP0, 0, FLOOR - .03))), 'achse': [1, 0, 0]}
    return dreh

# ------------------------------------------------------------ Ausgabe
def pack(tris):
    out = bytearray()
    for a, b, c, n, col in tris:
        for p in (a, b, c): out += struct.pack('<fffbbbBBBBB', *p, *(round(v * 127) for v in n), 0, *col, 0)
    return out
def patch(folder, key, dreh):
    """Hängt das Modell hinter die übrigen Requisiten (vor den Farbvarianten) oder ersetzt es dort."""
    jp, bp = os.path.join(folder, 'models.json'), os.path.join(folder, 'models.bin')
    J, B = json.load(open(jp, encoding='utf8')), open(bp, 'rb').read(); start, end = J['nverts'], J['nverts']
    if key in J['city']:
        r = J['city'].pop(key)['r']; start, old = r[0], r[0] + r[1]
        assert old == end, key + ' liegt nicht am Ende der Modelle'
    assert J['varOffset'][0] == end * 20, 'Farbvarianten liegen nicht direkt hinter den Modellen'
    data, teile = bytearray(), {}
    for n, t in parts.items(): teile[n] = [start + len(data) // 20, len(t) * 3]; data += pack(t)
    nv = len(data) // 20; P = [p for t in parts.values() for q in t for p in q[:3]]
    J['city'][key] = {'r': [start, nv], 'min': [round(min(p[k] for p in P), 4) for k in range(3)], 'max': [round(max(p[k] for p in P), 4) for k in range(3)], 'teile': teile, 'dreh': dreh}
    d = start + nv - end; J['nverts'] += d; J['cityCount'] += d; J['varOffset'] = [o + d * 20 for o in J['varOffset']]
    open(bp, 'wb').write(B[:start * 20] + data + B[end * 20:])
    json.dump(J, open(jp, 'w', encoding='utf8'), separators=(',', ':'))
    return J['city'][key]
def glb(path, dreh):
    """GLB mit Knoten je Teil im Drehpunkt (Rotor hängt an der Gondel), Farben als Vertexfarben."""
    lin = lambda v: (v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4)
    buf, views, acc, nodes, meshes = bytearray(), [], [], [{'name': 'Osprey', 'children': []}], []
    def put(rows, typ, mm=False):
        while len(buf) % 4: buf.append(0)
        k = len(rows[0]); views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(rows) * k * 4, 'target': 34962})
        for r in rows: buf.extend(struct.pack('<%df' % k, *r))
        a = {'bufferView': len(views) - 1, 'componentType': 5126, 'count': len(rows), 'type': typ}
        if mm:
            f = [struct.unpack('<3f', struct.pack('<3f', *r)) for r in rows]; a.update(min=[min(r[i] for r in f) for i in range(3)], max=[max(r[i] for r in f) for i in range(3)])
        acc.append(a); return len(acc) - 1
    idx = {}
    for n, t in parts.items():
        o = dreh.get(n, {'p': [0, 0, 0]})['p']; at = {'POSITION': put([sub(p, o) for q in t for p in q[:3]], 'VEC3', True), 'NORMAL': put([q[3] for q in t for _ in range(3)], 'VEC3'), 'COLOR_0': put([[lin(v) for v in q[4]] for q in t for _ in range(3)], 'VEC3')}
        meshes.append({'name': n, 'primitives': [{'attributes': at, 'material': 0}]}); parent = idx.get('gondel' + n[5:]) if n.startswith('rotor') else 0
        nodes.append({'name': n, 'mesh': len(meshes) - 1, 'translation': list(sub(o, dreh['gondel' + n[5:]]['p']) if parent else o)}); idx[n] = len(nodes) - 1; nodes[parent].setdefault('children', []).append(idx[n])
    while len(buf) % 4: buf.append(0)
    J = json.dumps({'asset': {'version': '2.0', 'generator': 'Blockfeuer tools/v22.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': meshes, 'materials': [{'name': 'Farben', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .85}}], 'buffers': [{'byteLength': len(buf)}], 'bufferViews': views, 'accessors': acc}, separators=(',', ':')).encode()
    J += b' ' * (-len(J) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(buf)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(buf), 0x004E4942) + buf)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--glb'); ap.add_argument('--assets', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')); arg = ap.parse_args()
    d = build(); print({k: len(v) for k, v in parts.items()}, 'Dreiecke zusammen', sum(map(len, parts.values())))
    if arg.glb: glb(arg.glb, d)
    else: e = patch(arg.assets, 'bf:V22', d); print('min', e['min'], 'max', e['max'])
