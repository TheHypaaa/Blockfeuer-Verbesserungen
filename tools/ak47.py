"""Eigenes AK47-Modell für BLOCKFEUER (im Spiel: AR-47), kurze taktische Ausführung mit Picatinny-Schienen und sandfarbenen Anbauteilen, komplett aus Code gebaut.
   Aufruf: python3 tools/ak47.py assets
   Ersetzt nur die Waffe 'ak' in assets/models.bin + assets/models.json (die Original-Pakete werden dafür nicht gebraucht).
   build_assets.py baut dasselbe Modell bei einem vollständigen Neubau mit ein.
   Maße in Millimetern wie beim Vorbild: x = rechts, y = über der Laufachse, s = Abstand von der Mündung nach hinten."""
import json, math, os, random, struct, sys

K, KQ = 0.0011, 0.00116      # mm -> Spieleinheiten längs und quer (quer etwas kräftiger)
BORE_Y, GRIP = 0.034, (-0.055, 0.06)
SIGHT = 50                   # Höhe der Visierlinie über der Laufachse
S0 = 650                     # s-Wert, der im Spiel bei z = 0,06 (Griff) liegt
T = lambda p: (p[0] * KQ, BORE_Y + p[1] * KQ, GRIP[1] + (p[2] - S0) * K)

STEEL, COVER, DARK, BLACK = (.275, .29, .31), (.365, .395, .425), (.19, .195, .21), (.085, .085, .095)
TAN, TAN2, TAN3, SEAM = (.68, .64, .535), (.59, .55, .455), (.46, .425, .35), (.37, .34, .28)
RAIL, BRIGHT, BRASS, WHITE, RED = (.235, .24, .255), (.60, .61, .61), (.80, .60, .25), (.85, .85, .85), (.75, .12, .08)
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
        for i in range(1, n - 1):
            a, b, c = R[0], R[i], R[i + 1]
            tris.append((a, c, b, col) if o else (a, b, c, col))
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
    plain = x or min(w, h, l) <= 4.5         # kleine Teile ohne Fasen an den Enden
    loft(part, along(None, [(s - l / 2, y, rrect(w - 2 * b, h - 2 * b, b * .6)), (s - l / 2 + b, y, rrect(w, h, b)), (s + l / 2 - b, y, rrect(w, h, b)), (s + l / 2, y, rrect(w - 2 * b, h - 2 * b, b * .6))])
         if not plain else [[(p[0] + x, p[1], p[2]) for p in R] for R in along(None, [(s - l / 2, y, rrect(w, h, b)), (s + l / 2, y, rrect(w, h, b))])], col, skin, edge)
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

# ------------------------------------------------------------ Picatinny-Schiene
def rail(s0, s1, at, turn=0, base=4.0, pitch=12.0, col=RAIL, foot=DARK):
    """Schiene von s0 bis s1. at = (x, y) der Unterseite, turn = Vierteldrehungen (0 oben, 1 links, 2 unten, 3 rechts)."""
    co, si = ((1, 0), (0, 1), (-1, 0), (0, -1))[turn]
    put = lambda q, s: [(at[0] + u * co - v * si, at[1] + u * si + v * co, s) for u, v in q]
    body = [(-7.5, -1), (7.5, -1), (7.5, base), (-7.5, base)]
    tooth = [(-7.5, base - 1.2), (7.5, base - 1.2), (10.6, base + 1.6), (8.6, base + 4), (-8.6, base + 4), (-10.6, base + 1.6)]
    loft('main', [put(body, s0), put(body, s1)], foot)
    n = max(1, round((s1 - s0 + pitch * .42) / pitch)); step = (s1 - s0 + pitch * .42) / n
    for i in range(n):
        s = s0 + i * step; loft('main', [put(tooth, s), put(tooth, s + step * .58)], col)

# ------------------------------------------------------------ Lauf, Gassystem, Visier
def barrel():
    c = lambda s, r: [(u, v, s) for u, v in circle(r)]
    tube('main', 190, 440, 7.5, col=STEEL, n=10)
    # kurzer Mündungsfeuerdämpfer mit Rillen
    loft('main', [c(160, 9.5), c(162, 11.5), c(168, 11.5), c(169, 10), c(172, 10), c(173, 11.5), c(194, 11.5), c(197, 9)], STEEL)
    loft('main', [c(159.5, 6.5), c(162, 6.5)], BLACK, 0)
    for sg in (-1, 1): box('main', sg * 11, 0, 183, 2, 8, 12, BLACK, .5, 0, 1)
    # Kornträger: schlanke Säule, oben zwei Schutzohren um den Kornstift
    tube('main', 198, 226, 11, bev=1.5, col=STEEL)
    slab('main', [(202, 6), (222, 6), (218, 18), (217, 34), (205, 34), (204, 18)], 12, STEEL, 1.5)
    for sg in (-1, 1): slab('main', [(203, 32), (219, 32), (221, 42), (221, 53), (217, 56), (205, 56), (201, 53), (201, 42)], 2.6, DARK, .7, x=sg * 7.6)
    loft('main', [[(u, y, 211 + v) for u, v in circle(r, 6)] for y, r in ((32, 3.2), (38, 3.2), (39, 1.9), (SIGHT, 1.6))], BLACK, 0)
    # Gasblock, Gasrohr, Putzstock mit Halterungen
    tube('main', 250, 274, 10.5, bev=1.5, col=DARK)
    slab('main', [(254, 4), (274, 4), (274, 30), (258, 30), (254, 26)], 14, DARK, 2)
    tube('main', 246, 278, 9.6, y=22, bev=1.5, col=DARK)
    tube('main', 276, 392, 7.6, y=22, col=STEEL, n=8)
    tube('main', 204, 294, 2.6, y=-14, col=BRIGHT, n=6)
    for s in (212, 262): slab('main', [(s - 5, -7), (s + 5, -7), (s + 4, -18), (s - 4, -18)], 7, DARK, 1)
    # Visierblock und Kimme (die Kimme ist ein eigenes Teil und verschwindet unter Optiken)
    slab('main', [(382, 6), (446, 6), (446, 27), (438, 34), (396, 34), (382, 27)], 27, DARK, 2.5)
    for sg in (-1, 1): slab('main', [(392, 31), (436, 31), (430, 38), (398, 38)], 3, DARK, .8, x=sg * 9)
    sweep('irear', [(394, 35), (420, 40), (437, 43)], 13, 4, STEEL)
    box('irear', 0, 40, 425, 17, 6, 6, DARK, 1)                             # Schieber
    for sg in (-1, 1): box('irear', sg * 7.3, SIGHT - 5, 435, 3.6, 7, 4, BLACK, .6, 0, 1)
    box('irear', 0, SIGHT - 8.5, 435, 18, 4, 4, BLACK, .6, 0, 1)

def hole(R, side, col=BLACK):
    """Aufgesetzte dunkle Fläche als Loch oder Fuge, Vorderseite nach side (+1 rechts, -1 links)."""
    for i in range(1, len(R) - 1):
        a, b, c = R[0], R[i], R[i + 1]
        if ((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) * side < 0: b, c = c, b
        parts['main'].append((T(a), T(b), T(c), col, 0 if col is BLACK else 1))

# ------------------------------------------------------------ Handschutz, sandfarben
def handguard():
    # Unterteil: glatt, hinten nach unten gezogen, darunter eine Schiene
    low = lambda k, d, w=18.5: [(-11 * k, -30 - d), (11 * k, -30 - d), (w * k, -21 - d * .8), (w * k, 5), (14 * k, 11), (-14 * k, 11), (-w * k, 5), (-w * k, -21 - d * .8)]
    loft('main', along(None, [(288, 0, low(.9, -3)), (292, 0, low(1, 0)), (392, 0, low(1, 0)), (410, 0, low(1.02, 5)), (437, 0, low(1.02, 7)), (441, 0, low(.94, 5))]), TAN, 1, 1.06, .03)
    rail(294, 398, (0, -30), 2, 2.5, col=TAN2, foot=DARK)
    for sg in (-1, 1): sweep('main', [(300, -24.5), (396, -24.5)], 1.2, 1.8, SEAM, .3, 0, x=sg * 17.6, edge=1)      # Fuge über der Schiene
    # Oberteil: kantiger Block mit Fenstern, Schiene obenauf
    up = [(-15, 12), (15, 12), (17.5, 15), (17.5, 27), (12, 33), (-12, 33), (-17.5, 27), (-17.5, 15)]
    us = lambda k: [(u * k, 22 + (v - 22) * k) for u, v in up]
    loft('main', along(None, [(288, 0, us(.9)), (291, 0, us(1)), (380, 0, us(1)), (383, 0, us(.92))]), TAN, 1, 1.06, .03)
    box('main', 0, 11.5, 336, 28, 3, 92, BLACK, .5, 0, 1)                    # Schattenfuge
    rail(290, 382, (0, 32.5), 0, 2.5, col=TAN2, foot=SEAM)
    for sg in (-1, 1):
        for a, b in ((300, 322), (354, 368)):
            hole([(sg * 17.9, y, s) for s, y in ((a, 13.5), (b, 13.5), (b, 19), (b - 2, 21), (a + 2, 21), (a, 19))], sg)
        for s in range(298, 380, 13): hole([(sg * 17.9, y, s + u) for u, y in ((0, 24), (6, 24), (6, 26.5), (0, 26.5))], sg)
    # Riemenöse vorn links
    loft('main', [[(-x, -9 + v, 303 + u) for u, v in circle(r, 8)] for x, r in ((17, 7.5), (22, 7.5), (23.5, 5.5))], DARK)
    sweep('main', [(300, -14), (292, -20), (294, -29), (304, -31), (310, -25), (306, -15)], 2.6, 2.6, STEEL, .6, x=-21.5)

# ------------------------------------------------------------ Gehäuse
def receiver():
    slab('main', [(440, 9), (440, -30), (446, -36), (694, -38), (708, -34), (708, 7), (706, 9)], 32, STEEL, 1.8)
    slab('main', [(438, 8), (478, 8), (478, 24), (472, 28), (438, 28)], 30, STEEL, 2.5)
    # Deckel: gewölbt, hinten abfallend, mit Quersicken
    dome = [(-15.4, 7), (15.4, 7), (15.6, 17), (13.4, 25), (7.5, 30.5), (-7.5, 30.5), (-13.4, 25), (-15.6, 17)]
    ds = lambda k, h=1: [(u * k, 7 + (v - 7) * h * (k if h == 1 else 1)) for u, v in dome]
    secs = [(474, 0, ds(.97)), (477, 0, ds(1))]
    for s in (580, 606, 632, 658): secs += [(s, 0, ds(1)), (s + 3, 0, ds(1.05)), (s + 9, 0, ds(1.05)), (s + 12, 0, ds(1))]
    loft('main', along(None, secs + [(676, 0, ds(1)), (694, 0, ds(.92, .62)), (708, 0, ds(.8, .22))]), COVER, 1, 1.08)
    box('main', 0, 13, 706, 9, 7, 8, DARK, 1.2)                             # Deckelknopf
    # Optikschiene auf zwei Bügeln über dem Deckel, links am Gehäuse geklemmt
    rail(504, 650, (0, 32.5), 0, 2.5)
    for s in (524, 584):
        slab('main', [(s - 9, -8), (s + 13, -8), (s + 9, 6), (s + 9, 26), (s + 7, 33), (s - 9, 33)], 3, DARK, .9, x=-18.2)
        box('main', 0, 31.6, s, 36, 3, 16, DARK, .8)
        slab('main', [(s - 8, 33), (s + 8, 33), (s + 8, 24), (s - 8, 24)], 3, DARK, .8, x=17.6)
    slab('main', [(510, -23), (620, -23), (620, -5), (610, -2), (510, -2)], 4, DARK, 1.1, x=-18)
    box('main', -19.9, -13, 566, 1.2, 5, 92, BLACK, .3, 0, 1)
    loft('main', [[(-x, -13 + v, 556 + u) for u, v in circle(r, 10)] for x, r in ((19, 5), (22, 5), (22.2, 8.5), (27, 8.5), (28, 7))], BRIGHT)   # Rändelschraube
    sweep('main', [(640, 37), (652, 37), (656, 30), (650, 20), (644, 16)], 3, 3.4, DARK, .7, x=-13)   # Spannhebel der Schiene
    # Auswurffenster mit Verschluss (rechts) und Schlitz für den Spannhebel
    box('main', 15.4, 15, 523, 1.6, 12, 78, BLACK, .4, 0, 1)
    box('main', 15.8, 15, 512, 1.6, 8.5, 46, BRIGHT, .4, 1, 1.1)
    box('main', 15.4, 10.6, 568, 1.4, 3, 18, BLACK, .3, 0, 1)
    # Sicherungshebel rechts
    sweep('main', [(662, 0), (640, 0), (600, 2), (566, 3)], 2.2, 8, COVER, .7, x=17)
    box('main', 18.6, 3, 570, 4, 8, 7, COVER, .8)
    loft('main', [[(x, v, 658 + u) for u, v in circle(r, 10)] for x, r in ((14, 7), (18.6, 7), (19.2, 6))], COVER)
    for s, c in ((548, WHITE), (556, RED)): box('main', 16.3, -3, s, 1, 3, 3, c, .3, 0, 1)   # Markierungen am Sicherungshebel
    # Magazinmulde, Nieten, Blech am Magazinschacht
    for sg in (1,): sweep('main', [(484, -16), (536, -16)], 1.6, 13, DARK, .6, x=sg * 16.2, edge=1.5)
    for s, y in ((450, -6), (450, -25), (463, -28), (556, -29), (600, -29), (678, -26), (696, -8), (696, 3)): rivet(s, y)
    slab('main', [(468, -33), (560, -33), (556, -40), (472, -40)], 31, DARK, 1.5)
    # Magazinhalter, Abzugsbügel, Abzug
    slab('main', [(553, -36), (566, -36), (567, -58), (560, -66), (555, -62)], 11, DARK, 1.2)
    sweep('main', [(566, -40), (568, -62), (574, -68), (616, -68), (624, -62), (627, -38)], 11, 2.6, DARK, .6)
    sweep('main', [(596, -34, 6, 7), (600, -44, 6, 6), (599, -53, 6, 4.5), (593, -61, 6, 3)], 6, 5, BRIGHT, 1.2)
    slab('main', [(620, -34), (692, -34), (688, -43), (624, -43)], 32, DARK, 1.5)

def furniture():
    # Pistolengriff: glatt, abgesetzter Rücken, gerade abgeschnittener Fuß
    sweep('main', [(646, -37, 27, 40), (650, -48, 28, 37), (657, -66, 30, 35), (666, -90, 30, 36), (675, -114, 31, 39), (681, -130, 31, 41), (683, -137, 30, 41)], 0, 0, TAN, 6, edge=1.06, grain=.03)
    sweep('main', [(667, -38, 20, 14), (671, -52, 21, 12), (677, -70, 22, 12), (687, -96, 22, 13), (697, -122, 23, 14), (702, -134, 22, 14)], 0, 0, TAN2, 4, edge=1.06)
    for sg in (-1, 1): sweep('main', [(660, -58), (668, -84), (677, -110), (684, -131)], 1.2, 2, SEAM, .3, 0, x=sg * 15.2, edge=1)
    # kurzes Schaftrohr mit Mutter und Adapter
    slab('main', [(702, 4), (714, 0), (716, -6), (716, -40), (702, -38)], 28, DARK, 2)
    tube('main', 712, 760, 15, y=-22, col=DARK, n=10)
    tube('main', 716, 726, 17.5, y=-22, bev=1.5, col=STEEL, n=10)
    # Schubschaft: Körper, Zahnnaht, Verstellhebel, dunkler Steg, Schaftkappe
    loft('main', along(None, [(s, (a + b) / 2, rrect(w, a - b, 7)) for s, a, b, w in ((734, -5, -36, 34), (740, -3, -42, 38), (760, -3, -56, 39), (900, -3, -58, 39))]), TAN, 1, 1.08, .03)
    for sg in (-1, 1):
        for i in range(10): hole([(sg * 19.9, y, 752 + i * 14.5 + u) for u, y in ((0, -18), (8, -18), (10, -21), (-2, -21))], sg, SEAM)
        hole([(sg * 19.8, y, s) for s, y in ((744, -20.6), (898, -20.6), (898, -21.8), (744, -21.8))], sg, SEAM)
    slab('main', [(824, -52), (901, -52), (901, -138), (890, -132), (852, -92)], 14, TAN3, 1.5, edge=1.15)
    slab('main', [(762, -54), (836, -54), (858, -84), (858, -97), (850, -97), (828, -73), (776, -68), (762, -62)], 20, TAN2, 2)
    slab('main', [(898, -5), (902, -2), (918, -2), (923, -7), (923, -140), (918, -144), (902, -144), (898, -140)], 40, TAN2, 3, edge=1.1)
    for sg in (-1, 1): hole([(sg * 20.2, y, s) for s, y in ((908, -8), (909.6, -8), (909.6, -138), (908, -138))], sg, TAN3)

# ------------------------------------------------------------ Magazin und Verschluss
def magazine():
    pts, s, y = [], 514.0, -22.0
    N, A0, A1, L = 8, .06, .74, 186
    for i in range(N + 1):
        a = A0 + (A1 - A0) * i / N; pts.append((s, y, a)); s -= math.sin(a) * L / N; y -= math.cos(a) * L / N
    def ring(p, w, d, b, off=0, x=0):  # d = Tiefe vorn–hinten, senkrecht zur Bahn
        s, y, a = p; return [(x + u, y - (v + off) * math.sin(a), s + (v + off) * math.cos(a)) for u, v in rrect(w, d, b)]
    loft('mag', [ring(p, 25, 62, 4) for p in pts], TAN, 1, 1.06, .02)
    loft('mag', [ring(p, 27.5, 13, 3, 27) for p in pts[1:]], TAN, 1, 1.08)       # Rücken und Vorderkante
    loft('mag', [ring(p, 16, 4, 1.2, -31) for p in pts[1:]], TAN2, 1, 1.1)
    for sg in (-1, 1):                                                          # Längssicken
        for off in (-23, -14, -5, 4, 13): loft('mag', [ring(p, 1.8, 3.4, .6, off, sg * 12.3) for p in pts[1:]], TAN2, 1, 1.1)
        for i, off in ((2, 24), (5, 6), (7, -10)):
            s, y, a = pts[i]; loft('mag', [[(sg * x, y - off * math.sin(a) + v, s + off * math.cos(a) + u) for u, v in circle(2.2, 6)] for x in (12, 14.4)], SEAM, 0)
    e = pts[-1]; dn = lambda k: (e[0] - math.sin(e[2]) * k, e[1] - math.cos(e[2]) * k, e[2])
    loft('mag', [ring(dn(-1), 27.5, 66, 4), ring(dn(3), 27.5, 66, 4), ring(dn(5), 24, 62, 3)], TAN2, 1, 1.1)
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
    under = at(-36, 346); mc = [r4((m[k] + m[k + 3]) / 2) for k in range(3)]
    return parts, {'bbox': b, 'grip': list(GRIP), 'scale': K, 'muz': [r4(BORE_Y), b[2]], 'sightY': at(SIGHT - .5, 0)[0], 'irz': 0.0,
                   'rail': at(38.8, 578), 'under': under, 'hand': [0, r4(under[0] - 0.025), under[1]],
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
