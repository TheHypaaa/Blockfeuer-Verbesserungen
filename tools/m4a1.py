"""Eigenes M4-Modell für BLOCKFEUER (M4 Karabiner), taktische Ausführung mit Schienen-Handschutz und Klappvisier, komplett aus Code gebaut.
   Aufruf: python3 tools/m4a1.py assets
   Ersetzt nur die Waffe 'm4' in assets/models.bin + assets/models.json. Grundformen und Maße: siehe gunkit.py."""
import math, sys
from gunkit import *

SIGHT = 66                   # Höhe der Visierlinie über der Laufachse
TAN, TAN2, TAN3, SEAM = (.63, .595, .495), (.55, .515, .425), (.44, .41, .34), (.33, .31, .26)
COVER1, COVER2 = (.60, .565, .51), (.46, .445, .43)               # Abdeckungen am Handschutz
GREEN, GREEN2 = (.36, .395, .385), (.285, .315, .31)                 # graugrünes Metall

def barrel():
    c = lambda s, r: [(u, v, s) for u, v in circle(r)]
    shift(-75)
    # Mündungsfeuerdämpfer mit Schlitzen, abgestufter Lauf
    loft('main', [c(115, 10), c(118, 12), c(158, 12), c(160, 10), c(166, 10), c(168, 8)], DARK)
    loft('main', [c(114.5, 6.5), c(117, 6.5)], BLACK, 0)
    for sg in (-1, 1): box('main', sg * 11.6, 0, 138, 1.8, 4.5, 28, BLACK, .4, 0, 1)
    box('main', 0, 11.6, 138, 4.5, 1.8, 28, BLACK, .4, 0, 1)
    loft('main', [c(166, 7.5), c(182, 7.5), c(183, 9.5), c(190, 9.5), c(191, 7.5), c(345, 7.5)], GREEN)
    shift(-25)
    # Gasblock mit Sockel; das Klappkorn verschwindet unter Optiken zusammen mit der Kimme
    tube('main', 248, 272, 12.5, bev=1.5, col=DARK)
    slab('main', [(250, 6), (276, 6), (276, 42), (254, 42), (250, 36)], 15, DARK, 2)
    slab('irear', [(256, 40), (274, 40), (270, SIGHT - 9), (258, SIGHT - 9)], 13, DARK, 1.5)
    ring('irear', 0, SIGHT, 264, 11.5, 8.8, 10, STEEL)
    loft('irear', [[(u, y, 264 + v) for u, v in circle(r, 6)] for y, r in ((SIGHT - 10, 2.6), (SIGHT - 4, 1.6), (SIGHT + .3, 1.2))], BLACK, 0)
    loft('irear', [[(x, 48 + v, 264 + u) for u, v in circle(4, 6)] for x in (-9, 9)], STEEL)   # Klappachse
    shift(0)

def handguard():
    # dunkler Kern, oben Fachwerk bis zur Schiene
    core = [(-11, -20), (11, -20), (16, -14), (16, 11), (11, 17), (-11, 17), (-16, 11), (-16, -14)]
    loft('main', along(None, [(247, 0, [(u * .92, v * .92) for u, v in core]), (250, 0, core), (420, 0, core)]), DARK, 1, 1.15)
    slab('main', [(259, 14), (432, 14), (432, 35), (265, 35), (259, 30)], 17, BLACK, 1.5, 0)
    n, a, l = 7, 262, 22
    for sg in (-1, 1):
        sweep('main', [(a + i * l / 2, 16 if i % 2 else 32.5) for i in range(2 * n + 1)], 3, 5, COVER2, .6, x=sg * 9)
        # Abdeckungen: vorn sandfarben, hinten grau mit Rändelschraube
        slab('main', [(243, -18), (325, -18), (328, -15), (328, 10), (325, 13), (243, 13), (240, 10), (240, -15)], 8, COVER1, 2, x=sg * 19, edge=1.12)
        slab('main', [(334, -17), (408, -17), (408, 12), (334, 12)], 7, COVER2, 1.8, x=sg * 18.5, edge=1.2)
        for y in (-8.5, 3.5): hole([(sg * 23.2, v, s) for s, v in ((245, y), (323, y), (323, y + 1.3), (245, y + 1.3))], sg, SEAM)
        for s in (340, 397): hole([(sg * 22.2, v, s + u) for u, v in ((0, -13), (4, -13), (4, 8), (0, 8))], sg, BLACK)
        loft('main', [[(sg * x, -2 + v, 373 + u) for u, v in circle(r, 8)] for x, r in ((20, 8), (24, 8), (25, 6.5))], STEEL)
        hole([(sg * 25.2, -2 + v, 373 + u) for u, v in circle(3, 6)], sg, BLACK)
    tube('main', 412, 424, 20, y=-2, bev=2, col=GREEN2); tube('main', 422, 434, 17.5, y=-2, bev=2, col=DARK)
    # unten: Schiene auf dunklem Träger; oben: durchgehende Schiene bis über das Gehäuse
    slab('main', [(259, -18), (424, -18), (424, -27), (267, -27), (259, -22)], 20, DARK, 1.5)
    rail(265, 422, (0, -26.5), 2, 2.5)
    rail(259, 582, (0, 34.5), 0, 2.5)

def receiver():
    # Oberteil graugrün, darüber dunkler Schienensockel
    up = [(-9, -21), (9, -21), (15.5, -17), (15.5, 10), (10, 19), (-10, 19), (-15.5, 10), (-15.5, -17)]
    loft('main', along(None, [(430, 0, [(u * .93, v * .93) for u, v in up]), (433, 0, up), (612, 0, up), (618, 0, [(u * .9, v * .9) for u, v in up])]), GREEN, 1, 1.12)
    slab('main', [(432, 15), (612, 15), (608, 35), (432, 35)], 19, DARK, 1.5)
    for sg in (-1, 1):
        sweep('main', [(436, -13), (606, -13)], 1.8, 5, GREEN2, .6, x=sg * 15.8)
        for s in (452, 498, 544): slab('main', [(s, 20), (s + 30, 20), (s + 28, 28), (s + 2, 28)], 1.8, COVER2 if s == 498 else GREEN2, .5, x=sg * 9.8)
        for s, y in ((444, -26), (606, -30)): loft('main', [[(sg * x, y + v, s + u) for u, v in circle(r, 8)] for x, r in ((12, 4), (15.4, 4), (16.2, 2.8))], DARK)
    # rechts: Auswurffenster mit Klappe, Hülsenabweiser, Schließhilfe
    box('main', 15.4, 1, 486, 1.6, 15, 62, BLACK, .5, 0, 1)
    box('main', 15.8, 2, 480, 1.6, 9, 44, BRIGHT, .5, 1, 1.1)
    slab('main', [(456, -8), (516, -8), (516, -18), (456, -18)], 3, GREEN2, .8, x=17)
    slab('main', [(520, -8), (538, -8), (530, 13), (520, 13)], 8, GREEN, 1.5, x=15)
    loft('main', [[(17 + (s - 570) * .12 + v, 4 + u, s) for u, v in circle(r, 8)] for s, r in ((570, 5), (598, 6), (600, 7.5), (608, 7.5), (609, 6))], DARK)
    # Unterteil sandfarben: Magazinschacht mit Wulst, Abzugsgruppe
    slab('main', [(434, -18), (512, -18), (514, -94), (432, -75)], 31, TAN, 2, edge=1.12)
    sweep('main', [(429, -75), (517, -96)], 34, 5, TAN, 1.4, edge=1.18)
    slab('main', [(508, -18), (618, -18), (630, -26), (624, -46), (606, -66), (508, -66)], 27, TAN, 2, edge=1.12)
    for sg in (-1, 1):
        for s in (450, 466, 482): sweep('main', [(s, -30), (s - 1, -70)], 1.6, 2.4, TAN2, .5, x=sg * 15.8)
        for s, y in ((531, -56), (590, -52)): loft('main', [[(sg * x, y + v, s + u) for u, v in circle(2.8, 6)] for x in (12, 14.3)], DARK, 0)
    # links: Verschlussfang und Sicherungshebel; rechts: Magazinknopf
    sweep('main', [(514, -20), (513, -32), (517, -44)], 3, 7, BLACK, .8, 0, x=-15); box('main', -16.5, -24, 513, 4, 10, 11, DARK, 1)
    loft('main', [[(-x, -40 + v, 574 + u) for u, v in circle(r, 8)] for x, r in ((12, 6), (16.4, 6), (17.4, 4.5))], BLACK, 0)
    sweep('main', [(574, -40), (571, -52), (572, -59)], 2.6, 5, BLACK, .7, 0, x=-16.4)
    hole([(-13.9, -28 + v, 556 + u) for u, v in ((0, 0), (9, 0), (9, 1.5), (0, 1.5))], -1, SEAM); hole([(-13.9, -28 + v, 582 + u) for u, v in ((0, 0), (9, 0), (9, 1.5), (0, 1.5))], -1, SEAM)
    box('main', 15.2, -46, 520, 5, 9, 11, DARK, 1)
    # Abzugsbügel und Abzug
    sweep('main', [(512, -89), (520, -98), (560, -98), (570, -88), (572, -62)], 13, 3.4, TAN2, .8)
    sweep('main', [(547, -62, 6, 7), (551, -73, 6, 6), (549, -83, 6, 4.5), (543, -90, 6, 3)], 6, 5, DARK, 1.2)

def furniture():
    # Pistolengriff mit hellem Rücken und dunklem Fuß
    sweep('main', [(585, -58, 26, 42), (591, -72, 27, 39), (602, -98, 29, 38), (616, -130, 30, 41), (628, -158, 30, 43)], 0, 0, TAN2, 6, edge=1.1)
    sweep('main', [(603, -56, 19, 13), (613, -78, 21, 12), (623, -102, 22, 12), (636, -131, 23, 13), (647, -156, 23, 13)], 0, 0, TAN, 4, edge=1.15)
    sweep('main', [(628, -157, 29, 43), (631, -164, 27, 42)], 0, 0, BLACK, 5, 0, edge=1.1)
    for sg in (-1, 1):
        for i in range(4): s, y = 600 + i * 8.5, -88 - i * 19; sweep('main', [(s - 11, y + 4), (s + 10, y - 4)], 1.4, 2.4, SEAM, .4, 0, x=sg * 14.8, edge=1)
    # Endplatte, Schaftrohr mit Mutter
    slab('main', [(614, 14), (630, 14), (636, 6), (636, -30), (628, -38), (614, -38)], 30, BLACK, 2, 0)
    tube('main', 630, 710, 13.5, y=-6, col=GREEN, n=10)
    tube('main', 634, 645, 17, y=-6, bev=1.5, col=DARK, n=10)
    shift(20)
    # Schubschaft: runder Oberkörper mit Schlitzen, Verstellhebel, heruntergezogene Backe, runde Kappe
    loft('main', along(None, [(s, (a + b) / 2, rrect(w, a - b, 10)) for s, a, b, w in ((672, 6, -26, 32), (677, 8, -31, 36), (840, 8, -33, 37), (868, 7, -34, 37))]), TAN, 1, 1.1, .03)
    for sg in (-1, 1):
        for i in range(6): hole([(sg * 18.9, y, 694 + i * 26 + u) for u, y in ((0, -14), (17, -14), (17, -19), (0, -19))], sg)
    slab('main', [(776, -30), (880, -30), (880, -100), (874, -152), (860, -152), (838, -130), (815, -96), (800, -64)], 20, TAN3, 2, edge=1.15)
    slab('main', [(706, -30), (782, -30), (806, -56), (820, -92), (820, -104), (810, -104), (790, -80), (766, -71), (722, -68), (706, -60)], 28, TAN2, 2, edge=1.12)
    slab('main', [(738, -68), (752, -68), (752, -79), (738, -79)], 14, BLACK, 1.2, 0)
    for sg in (-1, 1): hole([(sg * 10.3, y, s) for s, y in ((828, -40), (862, -40), (862, -49), (828, -49))], sg)
    slab('main', [(864, 7), (874, 7), (885, 0), (891, -14), (891, -50), (886, -104), (878, -157), (866, -157), (864, -120)], 39, TAN2, 3, edge=1.12)
    shift(0)

def magazine(part='mag', L=172):
    # leicht gebogen: oben graugrün mit Sicken, unten schwarzes Griffband und heller Boden
    pts, s, y = [], 474.0, -26.0
    N, A0, A1 = 9, .03, .24 * L / 172
    for i in range(N + 1):
        a = A0 + (A1 - A0) * i / N; pts.append((s, y, a)); s -= math.sin(a) * L / N; y -= math.cos(a) * L / N
    def sec(p, w, d, b, off=0, x=0):
        s, y, a = p; return [(x + u, y - (v + off) * math.sin(a), s + (v + off) * math.cos(a)) for u, v in rrect(w, d, b)]
    loft(part, [sec(p, 23, 64, 4) for p in pts[:7]], GREEN, 1, 1.15)
    for sg in (-1, 1):
        for off in (-19, -4, 11): loft(part, [sec(p, 2.4, 7, 1, off, sg * 11.4) for p in pts[2:7]], GREEN2, 1, 1.3)
    loft(part, [sec(pts[6], 24.5, 65.5, 4), *[sec(p, 26, 67, 4) for p in pts[6:9]]], BLACK, 0, 1.3)
    for p in pts[6:9]: loft(part, [sec((p[0], p[1] - o, p[2]), 27, 68, 4) for o in (5, 9)], DARK, 1, 1.2)
    e = pts[-1]; dn = lambda k: (e[0] - math.sin(e[2]) * k, e[1] - math.cos(e[2]) * k, e[2])
    loft(part, [sec(pts[8], 25, 66, 4), sec(dn(-6), 27, 70, 4), sec(dn(2), 27, 70, 4), sec(dn(5), 23, 64, 3)], GREEN, 1, 1.2)
    loft(part, [[(u, -20 + v, s) for u, v in circle(r, 8)] for s, r in ((448, 1.2), (456, 3), (464, 4.6), (498, 4.6))], BRASS, 0)   # oberste Patrone

def sights():
    # klappbare Lochkimme mit Stellrädern (eigenes Teil, verschwindet unter Optiken)
    slab('irear', [(574, 39), (604, 39), (604, 46), (598, 50), (580, 50), (574, 46)], 22, DARK, 1.5)
    slab('irear', [(582, 48), (597, 48), (594, SIGHT - 8), (584, SIGHT - 8)], 13, DARK, 1.5)
    ring('irear', 0, SIGHT, 589, 11.5, 8, 6, DARK)
    for sg in (-1, 1): loft('irear', [[(sg * x, 46 + v, 594 + u) for u, v in circle(r, 8)] for x, r in ((9, 5.5), (15, 5.5), (16, 4))], STEEL)

def bolt():
    # Spannhebel hinten am Gehäuse
    slab('bolt', [(586, 20), (640, 20), (640, 28), (586, 28)], 10, DARK, 1)
    slab('bolt', [(628, 18), (643, 18), (643, 28), (636, 30), (628, 28)], 36, DARK, 2)
    sweep('bolt', [(620, 24), (640, 24)], 4, 7, STEEL, .8, x=-18)

def build():
    start(0.00106, 0.00107, 0.0333, 603, 4)
    barrel(); handguard(); receiver(); furniture(); magazine(); sights(); bolt()
    magazine('magx', 238)                # erweitertes Magazin
    return finish(0.00106, SIGHT, 0.045, rail=(40.3, 540), under=(-32.5, 325))

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    patch(sys.argv[1], 'm4', build)
