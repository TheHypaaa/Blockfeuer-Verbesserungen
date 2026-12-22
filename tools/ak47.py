"""Eigenes AK47-Modell für BLOCKFEUER (im Spiel: AR-47), moderne taktische Ausführung mit Picatinny-Schienen, komplett aus Code gebaut.
   Aufruf: python3 tools/ak47.py assets
   Ersetzt nur die Waffe 'ak' in assets/models.bin + assets/models.json (die Original-Pakete werden dafür nicht gebraucht).
   build_assets.py baut dasselbe Modell bei einem vollständigen Neubau mit ein.
   Maße in Millimetern wie beim Vorbild: x = rechts, y = über der Laufachse, s = Abstand von der Mündung nach hinten."""
import json, math, os, random, struct, sys

K = 0.001045                 # mm -> Spieleinheiten (Gesamtlänge gut 0,9 wie bisher)
BORE_Y, GRIP = 0.034, (-0.055, 0.06)
SIGHT = 50                   # Höhe der Visierlinie über der Laufachse
S0 = 650                     # s-Wert, der im Spiel bei z = 0,06 (Griff) liegt
T = lambda p: (p[0] * K, BORE_Y + p[1] * K, GRIP[1] + (p[2] - S0) * K)

STEEL, COVER, DARK, BLACK = (.235, .24, .255), (.27, .275, .29), (.175, .18, .195), (.085, .085, .095)
POLY, POLY2, RAIL, PAD = (.165, .17, .175), (.215, .22, .225), (.20, .205, .22), (.12, .12, .125)
BRIGHT, BRASS, WHITE, RED = (.56, .57, .58), (.80, .60, .25), (.85, .85, .85), (.75, .12, .08)
MAG, MAGRIB = (.205, .21, .225), (.27, .275, .295)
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
def rail(s0, s1, at, turn=0, base=4.0, pitch=12.0):
    """Schiene von s0 bis s1. at = (x, y) der Unterseite, turn = Vierteldrehungen (0 oben, 1 links, 2 unten, 3 rechts)."""
    co, si = ((1, 0), (0, 1), (-1, 0), (0, -1))[turn]
    put = lambda q, s: [(at[0] + u * co - v * si, at[1] + u * si + v * co, s) for u, v in q]
    body = [(-7.5, -1), (7.5, -1), (7.5, base), (-7.5, base)]
    tooth = [(-7.5, base - 1.2), (7.5, base - 1.2), (10.6, base + 1.6), (8.6, base + 4), (-8.6, base + 4), (-10.6, base + 1.6)]
    loft('main', [put(body, s0), put(body, s1)], DARK)
    n = max(1, round((s1 - s0 + pitch * .42) / pitch)); step = (s1 - s0 + pitch * .42) / n
    for i in range(n):
        s = s0 + i * step; loft('main', [put(tooth, s), put(tooth, s + step * .58)], RAIL)
def panel(s0, s1, at, turn, base=4.0):
    """Gummierte Abdeckung auf einer Schiene, mit Querrippen."""
    co, si = ((1, 0), (0, 1), (-1, 0), (0, -1))[turn]
    put = lambda k, h, s: [(at[0] + u * co - v * si, at[1] + u * si + v * co, s) for u, v in ((-12.2 * k, base - 1), (12.2 * k, base - 1), (12.2 * k, base + 3), (8.5 * k, base + h), (-8.5 * k, base + h), (-12.2 * k, base + 3))]
    R, s = [put(.93, 5, s0), put(1, 6, s0 + 2)], s0 + 8
    while s < s1 - 9: R += [put(1, 6, s), put(1, 7.6, s + 1.5), put(1, 7.6, s + 5), put(1, 6, s + 6.5)]; s += 13
    loft('main', R + [put(1, 6, s1 - 2), put(.93, 5, s1)], POLY, 1, 1.0)

# ------------------------------------------------------------ Lauf, Gassystem, Visier
def barrel():
    tube('main', 50, 440, 7.5, col=STEEL, n=10)
    # zweikammerige Mündungsbremse im Stil der AK-74
    c = lambda s, r: [(u, v, s) for u, v in circle(r)]
    loft('main', [c(0, 9), c(2, 11), c(8, 11), c(9, 9.5), c(12, 9.5), c(13, 12.6), c(50, 12.6), c(52, 11), c(62, 11), c(63, 9)], DARK)
    loft('main', [c(-.5, 6), c(2, 6)], BLACK, 0)
    for sg in (-1, 1):
        box('main', sg * 12, 0, 21, 2.2, 13, 9, BLACK, .5, 0, 1); box('main', sg * 12, 0, 38, 2.2, 10, 6, BLACK, .5, 0, 1)
    # Kornträger mit zwei Schutzohren und Kornstift
    tube('main', 64, 100, 11.5, bev=1.5, col=DARK)
    slab('main', [(67, 6), (98, 6), (92, 26), (90, 33), (72, 33), (70, 26)], 13, DARK, 1.5)
    for sg in (-1, 1): slab('main', [(72, 30), (90, 30), (88, 52), (84, 57), (78, 57), (74, 52)], 2.6, DARK, .7, x=sg * 7.6)
    loft('main', [[(u, y, 81 + v) for u, v in circle(r, 6)] for y, r in ((30, 3.2), (38, 3.2), (39, 1.9), (SIGHT, 1.6))], BLACK, 0)
    # kurzer, gerader Gasblock mit Bajonettwarze, Gasrohr
    tube('main', 176, 208, 11, bev=1.5, col=DARK)
    slab('main', [(180, 4), (208, 4), (208, 32), (184, 32), (180, 28)], 15, DARK, 2)
    tube('main', 176, 212, 9.4, y=22, bev=1.5, col=DARK)
    slab('main', [(178, -8), (200, -8), (200, -20), (190, -20), (178, -14)], 7, DARK, 1)
    tube('main', 210, 392, 7.6, y=22, col=STEEL, n=8)
    # Visierblock und Kimme (die Kimme ist ein eigenes Teil und verschwindet unter Optiken)
    slab('main', [(382, -16), (446, -16), (446, 27), (438, 34), (396, 34), (382, 27)], 27, DARK, 2.5)
    for sg in (-1, 1): slab('main', [(392, 31), (436, 31), (430, 38), (398, 38)], 3, DARK, .8, x=sg * 9)
    sweep('irear', [(394, 35), (420, 40), (437, 43)], 13, 4, STEEL)
    box('irear', 0, 40, 425, 17, 6, 6, DARK, 1)                             # Schieber
    for sg in (-1, 1): box('irear', sg * 7.3, SIGHT - 5, 435, 3.6, 7, 4, BLACK, .6, 0, 1)
    box('irear', 0, SIGHT - 8.5, 435, 18, 4, 4, BLACK, .6, 0, 1)

def hole(R, side):
    """Aufgesetzte schwarze Fläche als Loch, Vorderseite nach side (+1 rechts, -1 links)."""
    for i in range(1, len(R) - 1):
        a, b, c = R[0], R[i], R[i + 1]
        if ((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) * side < 0: b, c = c, b
        parts['main'].append((T(a), T(b), T(c), BLACK, 0))

# ------------------------------------------------------------ Schienen-Handschutz
def handguard():
    # Unterteil: kantiger Aluminiumkörper, Schienen links, rechts und unten
    low = [(-10, -22), (10, -22), (16.5, -15), (16.5, 5), (13, 10), (-13, 10), (-16.5, 5), (-16.5, -15)]
    sc = lambda k: [(u * k, -6 + (v + 6) * k) for u, v in low]
    loft('main', along(None, [(222, 0, sc(.9)), (225, 0, sc(1)), (381, 0, sc(1)), (384, 0, sc(.93))]), POLY2, 1, 1.12)
    rail(230, 380, (0, -21.5), 2, 2.5)
    for turn, x in ((1, -16), (3, 16)):
        rail(230, 262, (x, -5), turn, 2.5); rail(352, 380, (x, -5), turn, 2.5); panel(264, 350, (x, -5), turn, 2.5)
    # Oberteil: Lüftungslöcher in den Schrägen, Schiene obenauf
    up = [(-13, 11), (13, 11), (16, 16), (15.5, 24), (9, 32), (-9, 32), (-15.5, 24), (-16, 16)]
    us = lambda k: [(u * k, 20 + (v - 20) * k) for u, v in up]
    loft('main', along(None, [(228, 0, us(.92)), (231, 0, us(1)), (377, 0, us(1)), (380, 0, us(.92))]), POLY2, 1, 1.12)
    nx, ny = 8 / math.hypot(8, 6.5), 6.5 / math.hypot(8, 6.5)                # Normale der Schräge
    for sg in (-1, 1):
        for i in range(8):
            s = 243 + i * 17.5
            hole([(sg * (12.25 + nx * .5 - ny * v), 28 + ny * .5 + nx * v, s + u * 1.35) for u, v in circle(3.1, 6)], sg)
            hole([(sg * 16.5, 20 + v, s + 8 + u * 1.35) for u, v in circle(2.6, 6)], sg)
    box('main', 0, 10.5, 304, 23, 5, 150, BLACK, 1, 0, 1)                    # Schattenfuge zwischen Ober- und Unterteil
    rail(232, 377, (0, 31.5), 0, 2.5)
    for s in (240, 372):
        for sg in (-1, 1): loft('main', [[(sg * x, 7 + v, s + u) for u, v in circle(r, 6)] for x, r in ((13, 3), (17.6, 3), (18.2, 2))], BRIGHT)   # Klemmschrauben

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
    box('main', 0, 20, 708, 9, 8, 8, DARK, 1.2)                             # Deckelknopf
    # Optikschiene über dem Deckel, links am Gehäuse verschraubt
    rail(478, 690, (0, 30.5), 0, 3.5)
    slab('main', [(530, -12), (640, -12), (632, 8), (616, 33), (548, 33), (538, 8)], 3.4, DARK, .9, x=-18)
    slab('main', [(548, 28), (616, 28), (616, 34), (548, 34)], 14, DARK, .8, x=-12.5)
    slab('main', [(526, -20), (646, -20), (646, -9), (526, -9)], 5, COVER, 1.2, x=-18.5)
    for s in (545, 585, 625): loft('main', [[(-x, -14.5 + v, s + u) for u, v in circle(r, 6)] for x, r in ((20, 4), (22.6, 4), (23.2, 3))], BRIGHT)
    for s in (562, 602): loft('main', [[(-x, 12 + v, s + u) for u, v in circle(6, 8)] for x in (19, 20.1)], BLACK, 0)   # Erleichterungsbohrungen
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
    for sg in (-1, 1): sweep('main', [(484, -16), (536, -16)], 1.6, 13, DARK, .6, x=sg * 16.2, edge=1.5)
    for s, y in ((450, -6), (450, -25), (463, -28), (556, -29), (600, -29), (678, -26), (696, -8), (696, 3)): rivet(s, y)
    slab('main', [(468, -33), (560, -33), (556, -41), (472, -41)], 31, DARK, 1.5)
    # Magazinhalter, Abzugsbügel, Abzug
    slab('main', [(553, -36), (566, -36), (567, -58), (560, -66), (555, -62)], 11, DARK, 1.2)
    sweep('main', [(566, -40), (568, -62), (574, -68), (616, -68), (624, -62), (627, -38)], 11, 2.6, DARK, .6)
    sweep('main', [(596, -34, 6, 7), (600, -44, 6, 6), (599, -53, 6, 4.5), (593, -61, 6, 3)], 6, 5, BRIGHT, 1.2)
    slab('main', [(620, -34), (688, -34), (684, -41), (624, -41)], 27, DARK, 1.5)

def furniture():
    # Pistolengriff aus Kunststoff: Fingermulden vorn, Daumenauflage, geriffelte Seiten
    sweep('main', [(650, -36, 26, 46), (653, -47, 27, 41), (658, -60, 30, 40), (662, -70, 31, 36), (667, -82, 31, 39), (671, -92, 31, 36), (676, -104, 32, 40), (681, -120, 32, 40), (684, -131, 31, 41), (685, -136, 27, 36)], 0, 0, POLY, 8, edge=1.12)
    for sg in (-1, 1):
        for o in range(5): y = -62 - o * 12; s = 662 - (y + 62) * .33; sweep('main', [(s - 11, y + 3), (s + 11, y - 3)], 1.8, 5, PAD, .6, x=sg * 15.6, edge=1.5)
    # Schubschaft: Adapter, Rohr mit Rasten, Sicherungsmutter
    slab('main', [(700, 9), (716, 9), (720, 4), (720, -30), (712, -35), (700, -33)], 28, DARK, 2)
    tube('main', 718, 868, 13, y=-8, col=STEEL, n=10)
    tube('main', 720, 730, 16.5, y=-8, bev=1.5, col=DARK, n=10)
    slab('main', [(730, -20), (760, -20), (760, -25), (730, -25)], 8, DARK, .8)
    # Schaftkörper mit seitlichen Batteriefächern und Gummikappe
    slab('main', [(752, 8), (880, 8), (884, 4), (884, -112), (872, -112), (860, -96), (842, -62), (820, -44), (790, -36), (762, -34), (752, -27)], 24, POLY, 2.5)
    for sg in (-1, 1):
        tube('main', 758, 882, 9.5, y=1, bev=2, col=POLY2, n=8, x=sg * 13)
        slab('main', [(772, -14), (872, -14), (872, -92), (854, -62), (832, -36), (800, -27), (772, -25)], 3, POLY2, 1, x=sg * 12)
        slab('main', [(846, -28), (864, -28), (864, -60), (846, -36)], 1.6, BLACK, .4, 0, 1, x=sg * 13.6)              # Riemenschlitz
    slab('main', [(764, -30), (806, -36), (806, -43), (770, -42), (764, -38)], 12, PAD, 1.2, edge=1.5)                # Entriegelung
    pad = [(883, 11), (890, 11), (895, 6), (897, -50), (894, -114), (888, -118), (883, -116)]
    slab('main', pad, 36, PAD, 3, edge=1.5)
    for y in range(-104, 4, 12): box('main', 0, y, 895.2, 27, 4, 4, BLACK, .8, 0)
    # Riemenbügel hinten am Gehäuse
    sweep('main', [(706, -4), (712, -14), (720, -14), (724, -4)], 3, 3, BRIGHT, .6, x=-20)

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
    under = at(-28, 306); mc = [r4((m[k] + m[k + 3]) / 2) for k in range(3)]
    return parts, {'bbox': b, 'grip': list(GRIP), 'scale': K, 'muz': [r4(BORE_Y), b[2]], 'sightY': at(SIGHT - .5, 0)[0], 'irz': 0.0,
                   'rail': at(37.5, 585), 'under': under, 'hand': [0, r4(under[0] - 0.025), under[1]],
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
