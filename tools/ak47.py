"""Eigenes AK47-Modell für BLOCKFEUER (im Spiel: AR-47), komplett aus Code gebaut.
   Aufruf: python3 tools/ak47.py assets
   Ersetzt nur die Waffe 'ak' in assets/models.bin + assets/models.json (die Original-Pakete werden dafür nicht gebraucht).
   build_assets.py baut dasselbe Modell bei einem vollständigen Neubau mit ein.
   Maße in Millimetern wie beim Vorbild: x = rechts, y = über der Laufachse, s = Abstand von der Mündung nach hinten."""
import json, math, os, random, struct, sys

K = 0.001045                 # mm -> Spieleinheiten (Gesamtlänge gut 0,9 wie bisher)
BORE_Y, GRIP = 0.034, (-0.055, 0.06)
S0 = 650                     # s-Wert, der im Spiel bei z = 0,06 (Griff) liegt
T = lambda p: (p[0] * K, BORE_Y + p[1] * K, GRIP[1] + (p[2] - S0) * K)

STEEL, COVER, DARK, BLACK = (.27, .28, .30), (.32, .33, .35), (.20, .21, .23), (.10, .10, .11)
BRIGHT, WOOD, WOOD2, BRASS = (.60, .61, .62), (.46, .28, .165), (.37, .20, .11), (.80, .60, .25)
MAG, MAGRIB = (.23, .24, .27), (.30, .31, .34)
parts = {'main': [], 'mag': [], 'irear': [], 'bolt': []}
rng = random.Random(47)
shade = lambda c, k: tuple(min(1, v * k) for v in c)

# ------------------------------------------------------------ Grundformen
def mesh(part, tris, flag):
    """Geschlossenen Körper anhängen; die Umlaufrichtung wird über das Volumen nach außen gedreht."""
    vol = sum(a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]) for a, b, c, _ in tris)
    for a, b, c, col in tris:
        if vol < 0: b, c = c, b
        parts[part].append((T(a), T(b), T(c), col, flag))

def loft(part, rings, col, skin=1, edge=1.0, grain=0.0):
    """Ringe aus gleich vielen Punkten verbinden, Enden schließen. edge: Helligkeit der Fasen (jede zweite Fläche)."""
    n, tris = len(rings[0]), []
    tone = [(edge if i % 2 else 1.0) * (1 + rng.uniform(-grain, grain)) for i in range(n)]
    for A, B in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n; c = shade(col, tone[i])
            for t in ((A[i], A[j], B[j]), (A[i], B[j], B[i])):
                if len(set(t)) == 3: tris.append((*t, c))
    for R, o in ((rings[0], 1), (rings[-1], 0)):
        m = tuple(sum(p[k] for p in R) / n for k in range(3))
        for i in range(n):
            a, b = R[i], R[(i + 1) % n]
            tris.append((m, b, a, col) if o else (m, a, b, col))
    mesh(part, tris, skin)

def rrect(w, h, b):
    """Rechteck mit Fasen, 8 Punkte (u, v); gerade Flächen haben geraden, Fasen ungeraden Index."""
    w, h = w / 2, h / 2
    return [(-w + b, -h), (w - b, -h), (w, -h + b), (w, h - b), (w - b, h), (-w + b, h), (-w, h - b), (-w, -h + b)]
def circle(r, n=12):
    return [(r * math.cos((i + .5) * math.tau / n), r * math.sin((i + .5) * math.tau / n)) for i in range(n)]
def along(shape, secs):
    """Querschnitt entlang des Laufs: secs = [(s, Mitte y, Skalierung oder Form)]"""
    return [[(u, y + v, s) for u, v in (q if isinstance(q, list) else [(a * q, b * q) for a, b in shape])] for s, y, q in secs]
def tube(part, s0, s1, r, y=0, col=STEEL, n=12, bev=0, skin=1, x=0):
    q = [(s0, r - bev), (s0 + bev, r), (s1 - bev, r), (s1, r - bev)] if bev else [(s0, r), (s1, r)]
    loft(part, [[(x + u, y + v, s) for u, v in circle(rr, n)] for s, rr in q], col, skin)
def box(part, x, y, s, w, h, l, col, b=0.8, skin=1, edge=1.25):
    loft(part, along(None, [(s - l / 2, y, rrect(w - 2 * b, h - 2 * b, b * .6)), (s - l / 2 + b, y, rrect(w, h, b)), (s + l / 2 - b, y, rrect(w, h, b)), (s + l / 2, y, rrect(w - 2 * b, h - 2 * b, b * .6))])
         if not x else [[(p[0] + x, p[1], p[2]) for p in R] for R in along(None, [(s - l / 2, y, rrect(w, h, b)), (s + l / 2, y, rrect(w, h, b))])], col, skin, edge)
def slab(part, prof, w, col, b=1.0, skin=1, edge=1.25, x=0):
    """Seitenprofil [(s, y)] mit Breite w und umlaufender Fase; das Profil darf nicht zu stark einspringen."""
    n = len(prof); area = sum(prof[i][0] * prof[(i + 1) % n][1] - prof[(i + 1) % n][0] * prof[i][1] for i in range(n)); sg = 1 if area > 0 else -1
    inner = []
    for i in range(n):
        p0, p, p1 = prof[i - 1], prof[i], prof[(i + 1) % n]
        d0, d1 = (p[0] - p0[0], p[1] - p0[1]), (p1[0] - p[0], p1[1] - p[1]); l0, l1 = math.hypot(*d0), math.hypot(*d1)
        n0, n1 = (-d0[1] / l0 * sg, d0[0] / l0 * sg), (-d1[1] / l1 * sg, d1[0] / l1 * sg)
        k = b / max(.5, 1 + n0[0] * n1[0] + n0[1] * n1[1])
        inner.append((p[0] + (n0[0] + n1[0]) * k, p[1] + (n0[1] + n1[1]) * k))
    L = [[(x + X, y, s) for s, y in q] for X, q in ((-w / 2, inner), (-w / 2 + b, prof), (w / 2 - b, prof), (w / 2, inner))]
    tris = []
    for r in range(3):
        for i in range(n):
            j = (i + 1) % n; c = shade(col, 1 if r == 1 else edge)
            tris += [(L[r][i], L[r][j], L[r + 1][j], c), (L[r][i], L[r + 1][j], L[r + 1][i], c)]
    idx, P = list(range(n)), inner              # Deckflächen: Ohren abschneiden
    cr = lambda a, b, c: ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sg
    while len(idx) > 2:
        for q in range(len(idx)):
            i, j, k = idx[q - 1], idx[q], idx[(q + 1) % len(idx)]
            if cr(P[i], P[j], P[k]) <= 0 and len(idx) > 3: continue
            if any(cr(P[i], P[j], P[m]) >= 0 and cr(P[j], P[k], P[m]) >= 0 and cr(P[k], P[i], P[m]) >= 0 for m in idx if m not in (i, j, k)): continue
            break
        else: raise ValueError('Profil überschneidet sich')
        tris += [(L[0][i], L[0][k], L[0][j], col), (L[3][i], L[3][j], L[3][k], col)]; idx.pop(q)
    mesh(part, tris, skin)
def sweep(part, path, w, h, col, b=.8, skin=1, x=0, edge=1.25, grain=0):
    """Rechteck entlang eines Pfads in der Seitenansicht: path = [(s, y[, w, h])], h quer zum Pfad."""
    R = []
    for i, p in enumerate(path):
        a, c = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        ds, dy = c[0] - a[0], c[1] - a[1]; l = math.hypot(ds, dy); ns, ny = -dy / l, ds / l
        ww, hh = (p[2], p[3]) if len(p) > 2 else (w, h)
        R.append([(x + u, p[1] + v * ny, p[0] + v * ns) for u, v in rrect(ww, hh, min(b, ww * .45, hh * .45))])
    loft(part, R, col, skin, edge, grain)
def rivet(s, y, x=16.2, r=2.6):
    for sg in (-1, 1): loft('main', [[(sg * (x - 1), y + v, s + u) for u, v in circle(r, 6)], [(sg * (x + .9), y + v * .6, s + u * .6) for u, v in circle(r, 6)]], COVER)

# ------------------------------------------------------------ Lauf, Gassystem, Visier
def barrel():
    tube('main', 24, 440, 7.5, col=STEEL)
    # schräge Mündungsbremse: unten länger als oben
    ring = lambda r, f: [(u, v, f(v)) for u, v in circle(r)]
    loft('main', [ring(9.2, lambda v: 7 + v * .75), ring(10.4, lambda v: 9 + v * .75), ring(10.4, lambda v: 28), ring(9, lambda v: 30)], DARK)
    loft('main', [ring(6.2, lambda v: 6.6 + v * .75), ring(6.2, lambda v: 9 + v * .75)], BLACK, 0)
    # Kornträger mit zwei Schutzohren und Kornstift
    tube('main', 40, 74, 11.5, bev=1.5, col=DARK)
    slab('main', [(42, 6), (72, 6), (66, 24), (64, 31), (46, 31), (44, 24)], 13, DARK, 1.5)
    for sg in (-1, 1): slab('main', [(46, 28), (64, 28), (62, 50), (58, 55), (52, 55), (48, 50)], 2.6, DARK, .7, x=sg * 7.6)
    loft('main', [[(u, y, 55 + v) for u, v in circle(r, 8)] for y, r in ((28, 3.2), (36, 3.2), (37, 1.9), (48.5, 1.6))], BLACK, 0)
    tube('main', 44, 236, 2.3, y=-13.5, col=BRIGHT, n=6)                    # Putzstock
    # Gasblock mit schrägem Kanal, Gasrohr
    tube('main', 176, 206, 11, bev=1.5, col=DARK)
    slab('main', [(178, 4), (204, 4), (212, 14), (212, 32), (190, 32), (184, 27)], 15, DARK, 2)
    tube('main', 188, 216, 9.6, y=22, bev=1.5, col=DARK)
    tube('main', 214, 392, 7.6, y=22, col=STEEL)
    slab('main', [(186, -8), (200, -8), (200, -18), (186, -18)], 7, DARK, 1)
    # Visierblock und Kimme (die Kimme ist ein eigenes Teil und verschwindet unter Optiken)
    slab('main', [(382, -16), (446, -16), (446, 27), (438, 33), (396, 33), (382, 27)], 27, DARK, 2.5)
    for sg in (-1, 1): slab('main', [(392, 30), (436, 30), (430, 37), (398, 37)], 3, DARK, .8, x=sg * 9)
    sweep('irear', [(394, 34), (420, 39), (437, 42)], 13, 4, STEEL)
    box('irear', 0, 39, 425, 17, 6, 6, DARK, 1)                             # Schieber
    for sg in (-1, 1): box('irear', sg * 7.3, 43.5, 435, 3.6, 7, 4, BLACK, .6, 0, 1)
    box('irear', 0, 40, 435, 18, 4, 4, BLACK, .6, 0, 1)

# ------------------------------------------------------------ Handschutz
def handguard():
    prof = [(-13, -25), (13, -25), (20, -17), (21, -6), (19, 6), (15, 10), (-15, 10), (-19, 6), (-21, -6), (-20, -17)]
    sc = lambda kx, dy: [(u * kx, v + (dy if v < -10 else 0)) for u, v in prof]
    loft('main', along(None, [(232, 0, sc(.86, 3)), (238, 0, sc(.95, 0)), (275, 0, sc(1, 0)), (300, 0, sc(1.05, -1)), (335, 0, sc(1.12, -4)), (358, 0, sc(1.12, -5)), (374, 0, sc(1.02, -2)), (380, 0, sc(.95, 0))]), WOOD, 1, 1.05, .07)
    for sg in (-1, 1):                                                       # Griffrillen, folgen der Wölbung
        for y in (-5, -13): loft('main', [[(sg * x + u, y + v, s) for u, v in rrect(1.6, 3.6, .4)] for s, x in ((256, 20.2), (275, 20.7), (300, 21.7), (335, 23.2), (350, 23.2))], WOOD2, 1)
    box('main', 0, 12, 308, 24, 8, 146, BLACK, 1, 0, 1)                       # Schattenfuge zwischen den Holzteilen
    up = [(-15, 13), (15, 13), (16.5, 20), (14, 30), (7, 35.5), (-7, 35.5), (-14, 30), (-16.5, 20)]
    us = lambda k: [(u * k, 20 + (v - 20) * k) for u, v in up]
    loft('main', along(None, [(240, 0, us(.88)), (246, 0, us(1)), (310, 0, us(1.03)), (366, 0, us(1)), (372, 0, us(.88))]), WOOD, 1, 1.06, .07)
    # Haltebleche vorn und hinten
    loft('main', along(None, [(222, 0, sc(.8, 5)), (226, 0, sc(.98, 0)), (234, 0, sc(.98, 0)), (235, 0, sc(.9, 0))]), STEEL)
    loft('main', along(None, [(232, 0, us(.95)), (242, 0, us(1.02))]), STEEL)
    loft('main', along(None, [(370, 0, us(1.02)), (384, 0, us(.98))]), STEEL)
    loft('main', along(None, [(379, 0, sc(.98, 0)), (386, 0, sc(.92, 0))]), STEEL)

# ------------------------------------------------------------ Gehäuse
def receiver():
    slab('main', [(440, 9), (440, -30), (446, -36), (690, -36), (708, -26), (708, 9)], 32, STEEL, 1.8)
    slab('main', [(438, 8), (478, 8), (478, 24), (472, 28), (438, 28)], 30, STEEL, 2.5)
    # Deckel: gewölbt, hinten abfallend, mit Quersicken
    dome = [(-15.4, 7), (15.4, 7), (15.6, 17), (13.4, 25), (7.5, 30.5), (-7.5, 30.5), (-13.4, 25), (-15.6, 17)]
    ds = lambda k, h=1: [(u * k, 7 + (v - 7) * h * (k if h == 1 else 1)) for u, v in dome]
    secs = [(474, 0, ds(.97)), (477, 0, ds(1))]
    for s in (580, 606, 632, 658): secs += [(s, 0, ds(1)), (s + 3, 0, ds(1.05)), (s + 9, 0, ds(1.05)), (s + 12, 0, ds(1))]
    loft('main', along(None, secs + [(690, 0, ds(1)), (703, 0, ds(.94, .72)), (708, 0, ds(.82, .3))]), COVER, 1, 1.08)
    box('main', 0, 22, 708, 9, 8, 8, DARK, 1.2)                             # Deckelknopf
    # Auswurffenster mit Verschluss (rechts) und Schlitz für den Spannhebel
    box('main', 15.4, 15, 523, 1.6, 12, 78, BLACK, .4, 0, 1)
    box('main', 15.8, 15, 512, 1.6, 8.5, 46, BRIGHT, .4, 1, 1.1)
    box('main', 15.4, 10.6, 568, 1.4, 3, 18, BLACK, .3, 0, 1)
    # Sicherungshebel rechts
    sweep('main', [(662, 0), (640, 0), (600, 2), (566, 3)], 2.2, 8, COVER, .7, x=17)
    box('main', 18.6, 3, 570, 4, 8, 7, COVER, .8)
    loft('main', [[(x, v, 658 + u) for u, v in circle(r, 10)] for x, r in ((14, 7), (18.6, 7), (19.2, 6))], COVER)
    # Magazinmulde, Nieten, Blech am Magazinschacht
    for sg in (-1, 1): sweep('main', [(484, -16), (536, -16)], 1.6, 13, DARK, .6, x=sg * 16.2, edge=1.5)
    for s, y in ((450, -6), (450, -25), (463, -28), (556, -29), (600, -29), (678, -26), (696, -8), (696, 3)): rivet(s, y)
    slab('main', [(468, -33), (560, -33), (556, -41), (472, -41)], 31, DARK, 1.5)
    # Magazinhalter, Abzugsbügel, Abzug
    slab('main', [(553, -36), (566, -36), (567, -58), (560, -66), (555, -62)], 11, DARK, 1.2)
    sweep('main', [(566, -40), (568, -62), (574, -68), (616, -68), (624, -62), (627, -38)], 11, 2.6, DARK, .6)
    sweep('main', [(596, -34, 6, 7), (600, -44, 6, 6), (599, -53, 6, 4.5), (593, -61, 6, 3)], 6, 5, BRIGHT, 1.2)
    slab('main', [(620, -34), (688, -34), (684, -41), (624, -41)], 27, DARK, 1.5)

def furniture():
    # Pistolengriff: oben schmal, Fingermulde, unten ausgestellt
    sweep('main', [(646, -36, 25, 42), (650, -48, 26, 39), (657, -68, 29, 35), (666, -92, 30, 36), (675, -118, 31, 39), (680, -132, 30, 38), (682, -137, 24, 30)], 0, 0, WOOD, 7, grain=.05, edge=1.08)
    for sg in (-1, 1):
        for o in (-9, 0, 9): sweep('main', [(660 + o, -72), (672 + o, -112)], 1.6, 3.2, WOOD2, .5, x=sg * 15.2)
    # Schaft mit Fasen, leicht abfallend; hinten Stahlkappe
    def sec(s, top, bot, w, b): return (s, (top + bot) / 2, rrect(w, top - bot, b))
    loft('main', along(None, [sec(702, 6, -33, 27, 6), sec(722, 3, -37, 29, 8), sec(752, -3, -47, 33, 10), sec(800, -9, -70, 36, 11), sec(850, -16, -96, 38, 12), sec(884, -20, -113, 38, 12)]), WOOD, 1, 1.08, .06)
    loft('main', along(None, [sec(883, -18, -115, 39.5, 12), sec(889, -18, -116, 39.5, 12), sec(892, -21, -113, 35, 11)]), DARK, 1, 1.25)
    slab('main', [(700, 8.5), (730, 3.5), (730, -2), (700, 2)], 15, DARK, 1)       # Laschen zum Gehäuse
    slab('main', [(700, -30), (734, -39), (734, -43), (700, -36)], 15, DARK, 1)
    sweep('main', [(816, -76), (818, -89), (844, -103), (848, -94)], 5, 3, STEEL, .6)   # Riemenöse

# ------------------------------------------------------------ Magazin und Verschluss
def magazine():
    pts, s, y = [], 514.0, -22.0
    N, A0, A1, L = 8, .06, .74, 196
    for i in range(N + 1):
        a = A0 + (A1 - A0) * i / N; pts.append((s, y, a)); s -= math.sin(a) * L / N; y -= math.cos(a) * L / N
    def ring(p, w, d, b, off=0, x=0):  # d = Tiefe vorn–hinten, senkrecht zur Bahn
        s, y, a = p; return [(x + u, y - (v + off) * math.sin(a), s + (v + off) * math.cos(a)) for u, v in rrect(w, d, b)]
    loft('mag', [ring(p, 24, 62, 4) for p in pts], MAG, 1, 1.2)
    loft('mag', [ring(p, 9, 5, 1.5, 32) for p in pts[1:]], MAGRIB, 1, 1.15)       # Rücken und Vorderkante
    loft('mag', [ring(p, 15, 4, 1.2, -31) for p in pts[1:]], MAGRIB, 1, 1.15)
    for sg in (-1, 1):                                                          # Längssicken
        for off, i0 in ((-18, 2), (-4, 2), (10, 2)): loft('mag', [ring(p, 3, 6.5, 1.2, off, sg * 11.8) for p in pts[i0:-1]], MAGRIB, 1, 1.25)
        loft('mag', [ring(p, 2.4, 50, 1, -3, sg * 11.8) for p in (tuple(a * .3 + b * .7 for a, b in zip(pts[0], pts[1])), tuple(a * .9 + b * .1 for a, b in zip(pts[1], pts[2])))], MAGRIB, 1, 1.25)
    e = pts[-1]; dn = lambda k: (e[0] - math.sin(e[2]) * k, e[1] - math.cos(e[2]) * k, e[2])
    loft('mag', [ring(dn(-2), 28, 68, 4), ring(dn(3.5), 28, 68, 4), ring(dn(5.5), 23, 62, 3)], DARK, 1, 1.4)
    loft('mag', [[(u, -13 + v, s) for u, v in circle(r, 8)] for s, r in ((492, 1.5), (500, 4), (508, 5.6), (540, 5.6))], BRASS, 0)   # oberste Patrone

def bolt():
    loft('bolt', [[(x, 11 + v, 497 + u) for u, v in circle(r, 8)] for x, r in ((12, 4), (27, 3.6), (31, 4.6), (37, 4.6), (39, 3))], BRIGHT)
    box('bolt', 15.6, 11, 500, 3, 9, 16, BRIGHT)

barrel(); handguard(); receiver(); furniture(); magazine(); bolt()

# ------------------------------------------------------------ Angaben fürs Spiel
def build():
    """-> (Teile: Name -> Dreiecke (p0, p1, p2, Farbe, Flag), Metadaten wie in models.json)"""
    r4 = lambda v: round(v, 4)
    box3 = lambda tr: [r4(f(p[k] for t in tr for p in t[:3])) for f in (min, max) for k in range(3)]
    b, m = box3(sum(parts.values(), [])), box3(parts['mag'])
    at = lambda y, s: [r4(v) for v in T((0, y, s))[1:]]
    under = at(-29, 318); mc = [r4((m[k] + m[k + 3]) / 2) for k in range(3)]
    return parts, {'bbox': b, 'grip': list(GRIP), 'scale': K, 'muz': [r4(BORE_Y), b[2]], 'sightY': at(48.5, 0)[0], 'irz': 0.0,
                   'rail': at(31, 560), 'under': under, 'hand': [0, r4(under[0] - 0.025), under[1]],
                   'magC': mc, 'magB': [m[1], mc[2]], 'magSize': [r4(m[k + 3] - m[k]) for k in range(3)]}

def pack(tris):
    out = bytearray()
    for *P, col, flag in tris:
        u, v = ([P[i][k] - P[0][k] for k in range(3)] for i in (1, 2))
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; l = math.sqrt(sum(c * c for c in n)) or 1
        for p in P: out += struct.pack('<fffbbbBBBBB', *p, *[round(c / l * 127) for c in n], flag, *[max(0, min(255, round(c * 255))) for c in col], 0)
    return out

def patch(folder):
    jp, bp = os.path.join(folder, 'models.json'), os.path.join(folder, 'models.bin')
    J, B = json.load(open(jp, encoding='utf8')), open(bp, 'rb').read()
    old = J['guns']['ak']['parts'].values(); start = min(r[0] for r in old); end = start + sum(r[1] for r in old)
    assert end == max(r[0] + r[1] for r in old), 'Teile der ak liegen nicht am Stück'
    tris, meta = build(); data, ranges = bytearray(), {}
    for k, t in tris.items():
        ranges[k] = [start + len(data) // 20, len(t) * 3]; data += pack(t)
    d = len(data) // 20 - (end - start)
    def shift(r):                                # alles hinter der Waffe verschiebt sich
        if r[0] >= end: r[0] += d
    for g in J['guns'].values():
        for r in g['parts'].values(): shift(r)
    for k, r in J['acc'].items():
        if not k.endswith('_box'): shift(r)
    for c in J['city'].values(): shift(c['r'])
    J['cityStart'] += d; J['nverts'] += d; J['varOffset'] = [o + d * 20 for o in J['varOffset']]
    J['guns']['ak'] = {'parts': ranges, 'meta': meta}
    open(bp, 'wb').write(B[:start * 20] + data + B[end * 20:])
    json.dump(J, open(jp, 'w', encoding='utf8'), separators=(',', ':'))
    print('ak:', {k: r[1] // 3 for k, r in ranges.items()}, 'Dreiecke', json.dumps(meta))

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    patch(sys.argv[1])
