"""Eigenes AK47-Modell für BLOCKFEUER (im Spiel: AR-47), taktische Ausführung mit Picatinny-Schienen und sandfarbenen Anbauteilen, komplett aus Code gebaut.
   Aufruf: python3 tools/ak47.py assets
   Ersetzt nur die Waffe 'ak' in assets/models.bin + assets/models.json (die Original-Pakete werden dafür nicht gebraucht).
   build_assets.py baut dasselbe Modell bei einem vollständigen Neubau mit ein. Grundformen und Maße: siehe gunkit.py."""
import math, sys
from gunkit import *

SIGHT = 50                   # Höhe der Visierlinie über der Laufachse
TAN, TAN2, TAN3, SEAM = (.68, .64, .535), (.59, .55, .455), (.46, .425, .35), (.37, .34, .28)

# ------------------------------------------------------------ Lauf, Gassystem, Visier
def barrel():
    c = lambda s, r: [(u, v, s) for u, v in circle(r)]
    tube('main', 60, 440, 7.5, col=STEEL, n=10)
    shift(-130)
    # kurzer Mündungsfeuerdämpfer mit Rillen
    loft('main', [c(160, 9.5), c(162, 11.5), c(168, 11.5), c(169, 10), c(172, 10), c(173, 11.5), c(194, 11.5), c(197, 9)], STEEL)
    loft('main', [c(159.5, 6.5), c(162, 6.5)], BLACK, 0)
    for sg in (-1, 1): box('main', sg * 11, 0, 183, 2, 8, 12, BLACK, .5, 0, 1)
    # Kornträger: schlanke Säule, oben zwei Schutzohren um den Kornstift
    tube('main', 198, 226, 11, bev=1.5, col=STEEL)
    slab('main', [(202, 6), (222, 6), (218, 18), (217, 34), (205, 34), (204, 18)], 12, STEEL, 1.5)
    for sg in (-1, 1): slab('main', [(203, 32), (219, 32), (221, 42), (221, 53), (217, 56), (205, 56), (201, 53), (201, 42)], 2.6, DARK, .7, x=sg * 7.6)
    loft('main', [[(u, y, 211 + v) for u, v in circle(r, 6)] for y, r in ((32, 3.2), (38, 3.2), (39, 1.9), (SIGHT, 1.6))], BLACK, 0)
    shift(0)
    # Gasblock, Gasrohr, Putzstock mit Halterungen
    tube('main', 250, 274, 10.5, bev=1.5, col=DARK)
    slab('main', [(254, 4), (274, 4), (274, 30), (258, 30), (254, 26)], 14, DARK, 2)
    tube('main', 246, 278, 9.6, y=22, bev=1.5, col=DARK)
    tube('main', 276, 392, 7.6, y=22, col=STEEL, n=8)
    tube('main', 74, 294, 2.6, y=-14, col=BRIGHT, n=6)
    for s in (84, 262): slab('main', [(s - 5, -7), (s + 5, -7), (s + 4, -18), (s - 4, -18)], 7, DARK, 1)
    # Visierblock und Kimme (die Kimme ist ein eigenes Teil und verschwindet unter Optiken)
    slab('main', [(382, 6), (446, 6), (446, 27), (438, 34), (396, 34), (382, 27)], 27, DARK, 2.5)
    for sg in (-1, 1): slab('main', [(392, 31), (436, 31), (430, 38), (398, 38)], 3, DARK, .8, x=sg * 9)
    sweep('irear', [(394, 35), (420, 40), (437, 43)], 13, 4, STEEL)
    box('irear', 0, 40, 425, 17, 6, 6, DARK, 1)                             # Schieber
    for sg in (-1, 1): box('irear', sg * 7.3, SIGHT - 5, 435, 3.6, 7, 4, BLACK, .6, 0, 1)
    box('irear', 0, SIGHT - 8.5, 435, 18, 4, 4, BLACK, .6, 0, 1)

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
    tube('main', 712, 780, 15, y=-22, col=DARK, n=10)
    tube('main', 716, 726, 17.5, y=-22, bev=1.5, col=STEEL, n=10)
    shift(18)
    # Schubschaft: Körper, Zahnnaht, Verstellhebel, dunkler Steg, Schaftkappe
    loft('main', along(None, [(s, (a + b) / 2, rrect(w, a - b, 7)) for s, a, b, w in ((734, -5, -36, 34), (740, -3, -42, 38), (760, -3, -56, 39), (900, -3, -58, 39))]), TAN, 1, 1.08, .03)
    for sg in (-1, 1):
        for i in range(10): hole([(sg * 19.9, y, 752 + i * 14.5 + u) for u, y in ((0, -18), (8, -18), (10, -21), (-2, -21))], sg, SEAM)
        hole([(sg * 19.8, y, s) for s, y in ((744, -20.6), (898, -20.6), (898, -21.8), (744, -21.8))], sg, SEAM)
    slab('main', [(824, -52), (901, -52), (901, -138), (890, -132), (852, -92)], 14, TAN3, 1.5, edge=1.15)
    slab('main', [(762, -54), (836, -54), (858, -84), (858, -97), (850, -97), (828, -73), (776, -68), (762, -62)], 20, TAN2, 2)
    slab('main', [(898, -5), (902, -2), (918, -2), (923, -7), (923, -140), (918, -144), (902, -144), (898, -140)], 40, TAN2, 3, edge=1.1)
    for sg in (-1, 1): hole([(sg * 20.2, y, s) for s, y in ((908, -8), (909.6, -8), (909.6, -138), (908, -138))], sg, TAN3)
    shift(0)

# ------------------------------------------------------------ Magazin und Verschluss
def magazine(part='mag', L=186):
    pts, s, y = [], 514.0, -22.0
    N, A0, A1 = 8, .06, .74 * (L / 186) ** .5
    for i in range(N + 1):
        a = A0 + (A1 - A0) * i / N; pts.append((s, y, a)); s -= math.sin(a) * L / N; y -= math.cos(a) * L / N
    def ring(p, w, d, b, off=0, x=0):  # d = Tiefe vorn–hinten, senkrecht zur Bahn
        s, y, a = p; return [(x + u, y - (v + off) * math.sin(a), s + (v + off) * math.cos(a)) for u, v in rrect(w, d, b)]
    loft(part, [ring(p, 25, 62, 4) for p in pts], TAN, 1, 1.06, .02)
    loft(part, [ring(p, 27.5, 13, 3, 27) for p in pts[1:]], TAN, 1, 1.08)       # Rücken und Vorderkante
    loft(part, [ring(p, 16, 4, 1.2, -31) for p in pts[1:]], TAN2, 1, 1.1)
    for sg in (-1, 1):                                                          # Längssicken
        for off in (-23, -14, -5, 4, 13): loft(part, [ring(p, 1.8, 3.4, .6, off, sg * 12.3) for p in pts[1:]], TAN2, 1, 1.1)
        for i, off in ((2, 24), (5, 6), (7, -10)):
            s, y, a = pts[i]; loft(part, [[(sg * x, y - off * math.sin(a) + v, s + off * math.cos(a) + u) for u, v in circle(2.2, 6)] for x in (12, 14.4)], SEAM, 0)
    e = pts[-1]; dn = lambda k: (e[0] - math.sin(e[2]) * k, e[1] - math.cos(e[2]) * k, e[2])
    loft(part, [ring(dn(-1), 27.5, 66, 4), ring(dn(3), 27.5, 66, 4), ring(dn(5), 24, 62, 3)], TAN2, 1, 1.1)
    loft(part, [[(u, -13 + v, s) for u, v in circle(r, 8)] for s, r in ((492, 1.5), (500, 4), (508, 5.6), (540, 5.6))], BRASS, 0)   # oberste Patrone

def bolt():
    loft('bolt', [[(x, 11 + v, 497 + u) for u, v in circle(r, 8)] for x, r in ((12, 4), (27, 3.6), (31, 4.6), (37, 4.6), (39, 3))], BRIGHT)
    box('bolt', 15.6, 11, 500, 3, 9, 16, BRIGHT)

def build():
    start(0.00104, 0.00106, 0.034, 650, 47)
    barrel(); handguard(); receiver(); furniture(); magazine(); bolt()
    magazine('magx', 258)                # erweitertes Magazin
    return finish(0.00104, SIGHT - .5, 0.0, rail=(38.8, 578), under=(-36, 346))

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    patch(sys.argv[1], 'ak', build)
