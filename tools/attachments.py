"""Visiere und Aufsätze für BLOCKFEUER, komplett aus Code gebaut, im selben Stil wie AK47 und M4 (ak47.py, m4a1.py).
   Aufruf: python3 tools/attachments.py assets
   Ersetzt den Zubehörteil 'acc' in assets/models.bin + assets/models.json. Grundformen: siehe gunkit.py.
   Ursprung je Teil: Visiere = Oberkante der Schiene, Mündung = Laufende (Teil liegt davor, s < 0), Unterlauf = Unterseite
   des Handschutzes, Trommel = Magazinschacht. Die Gläser zeichnet das Spiel (OPTIC in game.js), Höhen und Tiefen dort anpassen."""
import math, sys
from gunkit import *

MM = 0.00106                 # 1 mm in Spieleinheiten, gleicher Maßstab wie M4
CASE, CASE2, EDGE = (.215, .22, .235), (.16, .165, .178), (.30, .31, .325)      # Gehäuse, dunkler Absatz, Kanten
FDE, FDE2, SEAM = (.60, .565, .47), (.50, .465, .385), (.30, .285, .24)         # Sandfarbe wie die Anbauteile der Waffen
MARK, GREEN, AMBER = (.72, .72, .70), (.25, .75, .35), (.95, .55, .12)
RUBBER = (.105, .105, .115)

# ------------------------------------------------------------ zusätzliche Grundformen
def loop(part, rings, cols, skin=0, edge=1.0):
    """Geschlossener Hohlkörper: Ringe werden reihum verbunden (außen vorn, außen hinten, innen hinten, innen vorn).
       cols[i] = Farbe des Streifens zwischen Ring i und i + 1. edge: Helligkeit jeder zweiten Fläche."""
    n, m, tris = len(rings[0]), len(rings), []
    for k in range(m):
        A, B, col = rings[k], rings[(k + 1) % m], cols[k] if isinstance(cols, list) else cols
        for i in range(n):
            j = (i + 1) % n; c = shade(col, edge if i % 2 else 1.0)
            tris += [(A[i], A[j], B[j], c), (A[i], B[j], B[i], c)]
    mesh(part, tris, skin)
def pipe(part, y, prof, cols, n=16, x=0, skin=0):
    """Drehkörper um die Laufrichtung mit Bohrung: prof = geschlossenes Profil [(s, r)]."""
    loop(part, [[(x + u, y + v, s) for u, v in circle(r, n)] for s, r in prof], cols, skin)
def turned(part, axis, at, prof, col, n=10, skin=0, edge=1.0):
    """Drehkörper quer: axis 'x' oder 'y', prof = [(Abstand, Radius)], at = Mitte (x, y, s)."""
    x, y, s = at
    put = (lambda d, u, v: (x + d, y + u, s + v)) if axis == 'x' else (lambda d, u, v: (x + u, y + d, s + v))
    loft(part, [[put(d, u, v) for u, v in circle(r, n)] for d, r in prof], col, skin, edge)
def screw(part, x, y, s, r=3.2, col=STEEL, d=1.2):
    """Schraube mit Schlitz an der Seite (Vorzeichen von x = Seite)."""
    sg = 1 if x > 0 else -1
    turned(part, 'x', (x, y, s), [(-sg * 1, r), (sg * d, r), (sg * (d + .5), r * .75)], col, 8)
    box(part, x + sg * (d + .5), y, s, .5, r * .35, r * 1.2, BLACK, .1, 0, 1)
def knob(part, axis, at, r, h, col=CASE, grip=EDGE, n=10):
    """Rändelrad mit Kappe; h mit Vorzeichen."""
    x, y, s = at; k = 1 if h > 0 else -1; a = abs(h)
    turned(part, axis, at, [(0, r * .9), (k * a * .2, r * .9)], CASE2, n)
    turned(part, axis, at, [(k * a * .2, r), (k * (a - 1.2), r), (k * a, r - 1.2)], col, n, 0, 1.35)
    d = k * (a + .25)
    if axis == 'y': box(part, x, y + d, s, r * 1.1, .5, 1.3, grip, .1, 0, 1)
    else: box(part, x + d, y, s, .5, 1.3, r * 1.1, grip, .1, 0, 1)
def mount(part, s0, s1, h, w=22, lever=True):
    """Schienenklemme: Platte bis Höhe h über der Schiene, Backen greifen seitlich um die Schiene, links Schnellspannhebel."""
    m = (s0 + s1) / 2
    slab(part, [(s0, 0), (s1, 0), (s1 - 2, h), (s0 + 2, h)], w, CASE2, 1, 0)
    for sg in (-1, 1): slab(part, [(s0 + 1, -6.5), (s1 - 1, -6.5), (s1 - 1, 2), (s1 - 4, 4.5), (s0 + 4, 4.5), (s0 + 1, 2)], 4, CASE, .9, 0, x=sg * 12.6)
    for s in (s0 + 8, s1 - 8): screw(part, 14.6, -1.5, s, 3)
    if lever:
        turned(part, 'x', (-14.4, -1.5, m), [(0, 5), (-2.6, 5), (-3.4, 4)], STEEL, 10)
        sweep(part, [(m, -1.5), (m + 12, -1), (m + 22, .5)], 2.4, 5, EDGE, .8, 0, x=-16.6)

# ------------------------------------------------------------ Visiere
def reddot(p='reddot', y=34):
    """Rotpunkt: geschlossenes Rohr mit Blende, Einstellkappen und Batteriefach."""
    mount(p, -24, 24, 7)
    slab(p, [(-19, 5), (19, 5), (14, y - 15), (-14, y - 15)], 15, CASE, 2, 0)
    for sg in (-1, 1): slab(p, [(-10, 9), (10, 9), (7, y - 18), (-7, y - 18)], 1, CASE2, .3, 0, x=sg * 7.6)
    pipe(p, y, [(-37, 19.2), (-35, 20.4), (-24, 20.4), (-22, 18.6), (20, 18.6), (22, 19.8), (31, 19.8), (33, 18.6), (33, 16.4), (-37, 16.4)],
         [EDGE, CASE, CASE2, CASE, CASE2, RUBBER, RUBBER, EDGE, BLACK, EDGE], 20)
    for s in (-32.5, -29.5, -26.5): ring(p, 0, y, s, 20.9, 20, 1.2, CASE2, 20, 0)
    for s in (-13, 11): ring(p, 0, y, s, 19.4, 18, 3.4, EDGE, 20, 0)
    knob(p, 'y', (0, y + 17.5, -2), 6.5, 8.5); knob(p, 'x', (17.5, y, -2), 6.5, 8.5)
    # Batteriefach links vorn, schräg am Rohr, mit Helligkeitsrad
    turned(p, 'x', (-17, y - 3, -1), [(0, 8), (-5, 8), (-6, 7)], CASE, 12, 0, 1.2)
    turned(p, 'x', (-23, y - 3, -1), [(0, 6.6), (-5, 6.6), (-6, 5.4)], CASE2, 12, 0, 1.5)
    box(p, -23.2, y + 5.4, -1, 2, .6, 3, MARK, .1, 0, 1)

def holo(p='holo', y=44):
    """Holo: flaches Gehäuse mit Tasten, Schutzbügel aus Blech um die Scheibe, quer liegendes Batteriefach vorn."""
    mount(p, -30, 34, 6, 24)
    slab(p, [(-50, 6), (46, 6), (49, 9), (49, 20), (44, 25), (-30, 25), (-50, 22)], 42, CASE, 2.5, 0)
    for sg in (-1, 1):
        slab(p, [(-26, 10), (28, 10), (28, 19), (-26, 19)], 1.4, CASE2, .4, 0, x=sg * 21.2)
        for s in (-34, 36): screw(p, sg * 21.2, 14, s, 2.8)
        box(p, sg * 22, 14.5, 1, .5, 2.2, 26, MARK if sg < 0 else CASE, .1, 0, 1)
    # Batteriefach (liegende Zelle) mit Schraubkappe
    turned(p, 'x', (0, 15, -52), [(-21, 8), (-19, 9.5), (19, 9.5), (21, 8)], CASE2, 12, 0, 1.25)
    turned(p, 'x', (21, 15, -52), [(0, 7.5), (4, 7.5), (5, 6.4)], EDGE, 10, 0, .8)
    # Rahmen der Scheibe und Schutzbügel (hinten abgeschrägt)
    hole_ = lambda s: [(u, y + v, s) for u, v in rrect(37, 33, 5)]
    body = lambda s, w, h, b: [(u, y - .5 + v, s) for u, v in rrect(w, h, b)]
    loop(p, [body(-22, 45, 42, 6), body(-20, 47, 43.5, 6.5), body(10, 47, 43.5, 6.5), body(12, 45, 42, 6), hole_(12), hole_(-22)], [EDGE, CASE, EDGE, RUBBER, BLACK, RUBBER], 0, 1.1)
    for sg in (-1, 1):
        slab(p, [(-27, 20), (22, 20), (15, 50), (8, 62), (-20, 62), (-27, 54)], 2.6, CASE2, .8, 0, x=sg * 25)
        slab(p, [(-14, 34), (5, 34), (2, 50), (-14, 50)], 1, RUBBER, .3, 0, x=sg * 26.4)
        for s in (-21, 14): screw(p, sg * 26.2, 25, s, 2.4)
    slab(p, [(-20, 65.4), (8, 65.4), (9, 67.6), (-21, 67.6)], 45, CASE2, .8, 0)
    for sg in (-1, 1): sweep(p, [(-20, 61.5), (8, 61.5)], 3, 9, CASE2, .8, 0, x=sg * 24)
    # Tasten auf der Rückseite
    for x in (-11, 0, 11): box(p, x, 15, 49.6, 8, 7, 2.4, RUBBER, 1, 0, 1.3)
    for sg in (-1, 1): box(p, sg * 11, 15, 51, 3.6, 1, .5, MARK, .1, 0, 1)
    box(p, 11, 15, 51.05, 1, 3.6, .5, MARK, .1, 0, 1)

def mini(p='mini', y=24):
    """Mini-Reflex: offenes Reflexvisier, passt auch auf Pistolen. Der Rahmen ist aus einem Stück gefräst."""
    slab(p, [(-22, 0), (24, 0), (24, 6), (21, 8), (-22, 8)], 25, CASE, 1.4, 0)
    for sg in (-1, 1):
        slab(p, [(-21, 4), (23, 4), (22, 9), (4, 11), (-6, 26), (-20, 30), (-21, 26)], 3.6, CASE, .9, 0, x=sg * 13.6)
        screw(p, sg * 15.4, 5, 13, 2.4)
        for s in (3, 7, 11): box(p, sg * 15.5, 8.4, s - 14, .8, 5, 1.4, CASE2, .2, 0, 1)
    out = [(-15.6, 7), (15.6, 7), (16.2, 12), (16.2, 32), (11, 40.5), (-11, 40.5), (-16.2, 32), (-16.2, 12)]
    inn = [(-11.5, 10.5), (11.5, 10.5), (13, 12.5), (13, 30), (9, 37), (-9, 37), (-13, 30), (-13, 12.5)]
    at = lambda q, s, k=1.0: [(u * k, y + (v - y) * k, s) for u, v in q]
    loop(p, [at(out, -21, .96), at(out, -19), at(out, -12), at(out, -10, .96), at(inn, -10), at(inn, -21)], [EDGE, CASE, EDGE, CASE2, BLACK, CASE2], 0, 1.12)
    box(p, 0, 9, 9, 10, 2.4, 9, CASE2, .8, 0); box(p, 0, 10.4, 9, 3, 1.2, 3, AMBER, .3, 0, 1)           # Sender mit Leuchtdiode
    turned(p, 'y', (-7, 7.4, 18), [(0, 2.4), (1.4, 2.4)], STEEL, 8); turned(p, 'y', (7, 7.4, 18), [(0, 2.4), (1.4, 2.4)], STEEL, 8)
    turned(p, 'x', (15.2, 5.4, 2), [(0, 3.4), (1.6, 3.4), (2.2, 2.6)], RUBBER, 8)
def riser(p='riser'):
    """Schienensockel für das Mini-Reflex auf Langwaffen: Oberkante 7 mm über der Schiene."""
    mount(p, -23, 25, 7, 23, False)

def prism(p='prism', y=37):
    """Prismenvisier 2x: kurzes, kräftiges Rohr mit großem Okular, Doppelringen und sandfarbenem Sockel."""
    mount(p, -30, 30, 7)
    slab(p, [(-27, 5), (27, 5), (22, y - 14), (-22, y - 14)], 18, FDE2, 2, 0, 1.15)
    for sg in (-1, 1): slab(p, [(-14, 9), (14, 9), (11, 17), (-11, 17)], 1, SEAM, .3, 0, x=sg * 9)
    pipe(p, y, [(-52, 19.5), (-50, 21), (-34, 21), (-28, 18), (12, 18), (18, 22.4), (38, 22.4), (41, 21), (41, 18.6), (12, 15.6), (-52, 16.8)],
         [EDGE, CASE, CASE2, CASE, CASE2, CASE, RUBBER, RUBBER, BLACK, BLACK, EDGE], 20)
    for s in range(20, 37, 4): ring(p, 0, y, s, 23, 22, 1.8, CASE2, 20, 0)
    for s in (-22, 7): 
        ring(p, 0, y, s, 20, 17.6, 8, FDE, 16, 0)
        for sg in (-1, 1): slab(p, [(s - 4, y - 5), (s + 4, y - 5), (s + 4, y + 5), (s - 4, y + 5)], 5, FDE, 1, 0, x=sg * 20.5); screw(p, sg * 23, y, s, 2.2)
    slab(p, [(-15, y + 14), (1, y + 14), (0, y + 21), (-14, y + 21)], 17, CASE, 1.5, 0)
    knob(p, 'y', (0, y + 20, -7), 7, 8); knob(p, 'x', (17, y, -7), 7, 9)
    turned(p, 'x', (-16, y, -7), [(0, 7), (-6, 7), (-7, 6)], CASE, 10); turned(p, 'x', (-23, y, -7), [(0, 6.4), (-4, 6.4), (-5, 5.2)], RUBBER, 10, 0, 1.6)

def acog(p='acog', y=40):
    """ACOG: Gussgehäuse mit Prismenbuckel, konischem Objektiv und roter Leuchtfaser obenauf."""
    mount(p, -28, 32, 8, 21, False)
    for s in (-14, 18): turned(p, 'x', (-14.4, -1, s), [(0, 6), (-5, 6), (-6, 5)], STEEL, 10, 0, .75); turned(p, 'x', (-20.2, -1, s), [(0, 2.4), (-1.5, 2.4)], CASE2, 6)
    slab(p, [(-26, 6), (30, 6), (26, y - 12), (-20, y - 12)], 14, CASE, 2, 0)
    slab(p, [(-10, 12), (14, 12), (12, 21), (-8, 21)], 14.8, BLACK, .5, 0)
    sec = lambda s, w, h, b, o=0: [(u, y + o + v, s) for u, v in rrect(w, h, b)]
    loft(p, [sec(-46, 33, 33, 10), sec(-22, 31, 34, 8, .5), sec(-18, 36, 40, 7, .5), sec(16, 36, 40, 7, .5), sec(22, 31, 34, 8), sec(42, 32, 32, 10)], CASE, 0, 1.18)
    pipe(p, y, [(-80, 21), (-78, 22.8), (-60, 22.8), (-46, 17), (-46, 12), (-80, 19)], [EDGE, CASE, CASE, BLACK, BLACK, EDGE], 16)
    pipe(p, y, [(40, 16), (46, 19.5), (62, 19.5), (64, 18), (64, 15.5), (40, 12)], [CASE, RUBBER, RUBBER, RUBBER, BLACK, BLACK], 16)
    for s in (49, 53, 57): ring(p, 0, y, s, 20.2, 19, 1.6, CASE2, 16, 0)
    # Leuchtfaser in ihrer Fassung, Kimmenrest obenauf
    slab(p, [(-40, y + 16), (12, y + 20), (12, y + 23), (-14, y + 23), (-40, y + 19.5)], 9, CASE2, 1, 0)
    sweep(p, [(-36, y + 20), (-14, y + 23.4), (8, y + 23.4)], 3.4, 2.4, (.85, .12, .08), .7, 0)
    for x, ax, sg in ((18, 'x', 1), (0, 'y', 1)):
        turned(p, ax, (x, y if ax == 'x' else y + 20.5, 2 if ax == 'x' else 24), [(0, 6), (5, 6), (6, 5)] if ax == 'x' else [(-6, 5), (1, 5), (2, 4)], CASE, 8, 0, 1.3)
    for sg in (-1, 1):
        slab(p, [(-12, y - 11), (12, y - 11), (12, y + 9), (-12, y + 9)] , 1, CASE2, .3, 0, x=sg * 18.1)
        box(p, sg * 18.8, y + 4, -4, .4, 2, 12, MARK, .1, 0, 1)

def thermal(p='thermal', y=42):
    """Wärmebild: kantiges Gehäuse mit Germaniumlinse, Kühlrippen, Tastenfeld und Gummiokular."""
    mount(p, -34, 36, 7, 24)
    slab(p, [(-52, 7), (44, 7), (50, 14), (50, y + 14), (42, y + 22), (-38, y + 22), (-52, y + 14)], 46, FDE, 4, 0, 1.12)
    for sg in (-1, 1):
        slab(p, [(-40, 14), (38, 14), (38, y + 10), (32, y + 15), (-34, y + 15), (-40, y + 10)], 1.6, FDE2, .5, 0, x=sg * 23.2)
        for i in range(6): slab(p, [(-34 + i * 6, 20), (-31 + i * 6, 20), (-31 + i * 6, y + 9), (-34 + i * 6, y + 9)], 2.4, CASE2, .4, 0, x=sg * 23.8)
        for s, yy in ((-46, 14), (45, 18), (-46, y + 10), (41, y + 13)): screw(p, sg * 22.6, yy, s, 2.2)
    for i in range(3): turned(p, 'x', (-23.6, 24 + i * 11, 16), [(0, 4), (-2, 4), (-2.6, 3)], RUBBER, 8, 0, 1.4)
    box(p, -24.2, y - 4, 28, 1.4, 14, 5, CASE2, .3, 0); box(p, -25, y + 1, 28, .5, 2.4, 2.4, GREEN, .1, 0, 1)
    turned(p, 'x', (23, 26, 20), [(0, 9), (5, 9), (6.5, 7.5)], CASE, 12, 0, 1.25); box(p, 29.8, 26, 20, .5, 1.6, 11, EDGE, .1, 0, 1)
    pipe(p, y, [(-80, 21), (-77, 23.4), (-62, 23.4), (-58, 21), (-48, 21), (-48, 12), (-70, 18.6), (-80, 19)], [EDGE, CASE, CASE2, CASE, BLACK, BLACK, BLACK, EDGE], 16)
    for s in (-73, -69, -65): ring(p, 0, y, s, 24.2, 23, 1.8, CASE2, 16, 0)
    pipe(p, y, [(46, 17), (56, 17), (60, 21), (74, 23), (75, 20.5), (62, 15), (46, 12)], [CASE, RUBBER, RUBBER, RUBBER, RUBBER, BLACK, BLACK], 14)
    slab(p, [(-30, y + 21), (30, y + 21), (30, y + 24), (-30, y + 24)], 15, CASE2, 1, 0)
    for i in range(6): box(p, 0, y + 25, -26 + i * 10.4, 19, 3.4, 5.6, CASE, .8, 0)

def scope(p='scope', y=39):
    """Zielfernrohr: 30-mm-Rohr mit 50er Objektiv, Absehentürmen, Parallaxenrad und zwei Ringen."""
    for s in (-52, 46):
        mount(p, s - 10, s + 10, 7, 21, False)
        slab(p, [(s - 8, 5), (s + 8, 5), (s + 7, y - 13), (s - 7, y - 13)], 16, CASE, 1.5, 0)
        ring(p, 0, y, s, 20, 15.6, 15, CASE, 16, 0)
        for sg in (-1, 1):
            slab(p, [(s - 7.5, y - 5), (s + 7.5, y - 5), (s + 7.5, y + 5), (s - 7.5, y + 5)], 5, CASE2, 1, 0, x=sg * 20.5)
            for d in (-4, 4): turned(p, 'y', (sg * 20.8, y + 4.6, s + d), [(0, 2), (1.6, 2)], STEEL, 6)
    pipe(p, y, [(-172, 25.5), (-170, 27.4), (-128, 27.4), (-92, 16), (88, 16), (104, 20.5), (142, 20.5), (145, 19), (145, 16.5), (120, 10), (-150, 10), (-166, 24)],
         [EDGE, CASE, CASE, CASE, CASE, CASE, RUBBER, RUBBER, BLACK, BLACK, BLACK, EDGE], 18)
    ring(p, 0, y, -164, 28.2, 27, 5, CASE2, 18, 0); ring(p, 0, y, -128, 27.8, 26, 3, EDGE, 18, 0)
    # Vergrößerungsring mit Hebel, Okularrippen
    ring(p, 0, y, 101, 22, 15, 13, CASE2, 18, 0); sweep(p, [(101, y + 21), (101, y + 30)], 6, 5, CASE, 1, 0)
    for i in range(12):
        a = i * math.tau / 12; box(p, math.cos(a) * 21.8, y + math.sin(a) * 21.8, 101, 2, 2, 11, EDGE, .4, 0, 1)
    for s in (126, 131, 136): ring(p, 0, y, s, 21.2, 20, 2, RUBBER, 18, 0)
    # Türme
    slab(p, [(-20, y - 17), (14, y - 17), (14, y + 17), (-20, y + 17)], 35, CASE, 4, 0)
    knob(p, 'y', (0, y + 16, -3), 10.5, 19, CASE2, MARK, 14); knob(p, 'x', (16, y, -3), 10.5, 15, CASE2, MARK, 14)
    turned(p, 'x', (-16, y, -3), [(0, 12), (-9, 12), (-10.5, 10.5)], CASE2, 14, 0, 1.4)
    ring(p, 0, y, -36, 16.8, 15, 4, AMBER, 18, 0)

# ------------------------------------------------------------ Mündung (Laufende bei s = 0)
def sup(p='sup'):
    """Schalldämpfer: Schnellverschluss, geriffelte Hülse, abgesetzte Endkappe mit Bohrung."""
    pipe(p, 0, [(6, 12), (4, 14), (-14, 14), (-18, 16), (-18, 8), (6, 8)], [EDGE, STEEL, STEEL, CASE, BLACK, BLACK], 16)
    for i in range(12):
        a = i * math.tau / 12; box(p, math.cos(a) * 14, math.sin(a) * 14, -5, 2.4, 2.4, 13, CASE2, .5, 0, 1)
    loft(p, [[(u, v, s) for u, v in circle(r, 16)] for s, r in ((-16, 17), (-19, 19), (-150, 19), (-152, 18))], CASE, 0, 1.12)
    for s in (-30, -36, -42, -120, -126, -132): ring(p, 0, 0, s, 19.7, 18, 2.6, CASE2, 16, 0)
    ring(p, 0, 0, -81, 19.6, 18, 22, FDE2, 16, 0)
    pipe(p, 0, [(-151, 18.2), (-166, 18.2), (-170, 15), (-170, 5.5), (-151, 5.5)], [CASE2, EDGE, STEEL, BLACK, BLACK], 16)
    for i in range(6):
        a = i * math.tau / 6; box(p, math.cos(a) * 10.5, math.sin(a) * 10.5, -170.3, 2.6, 2.6, 1, BLACK, .3, 0, 1)
def comp(p='comp'):
    """Kompensator: kantiger Block, seitlich drei Kammern, oben Gasbohrungen."""
    tube(p, -6, 6, 12.5, bev=1.5, col=STEEL, n=12, skin=0)
    sec = lambda s, w, h, b: [(u, v, s) for u, v in rrect(w, h, b)]
    loft(p, [sec(-4, 25, 25, 6), sec(-7, 30, 29, 6), sec(-55, 30, 29, 6), sec(-59, 26, 25, 6)], CASE, 0, 1.25)
    for sg in (-1, 1):
        for i in range(3): slab(p, [(-15 - i * 14, -8), (-22 - i * 14, -8), (-24 - i * 14, 8), (-17 - i * 14, 8)], 1, BLACK, .2, 0, x=sg * 15); 
        for i in range(3): box(p, sg * 15.3, 0, -12.4 - i * 14, .8, 17, 1.2, EDGE, .2, 0, 1)
    for i in range(4): turned(p, 'y', (0, 14.2, -16 - i * 10), [(0, 2.8), (.7, 2.8)], BLACK, 8)
    pipe(p, 0, [(-58.5, 9), (-60, 9), (-60, 5.5), (-58.5, 5.5)], [STEEL, STEEL, BLACK, BLACK], 12)
    turned(p, 'x', (0, 0, -59.4), [(-.1, .1), (.1, .1)], BLACK, 4)
def flash(p='flash'):
    """Feuerdämpfer: vier lange Zinken, die den Feuerball zerteilen."""
    tube(p, -14, 6, 11.5, bev=1.5, col=STEEL, n=12, skin=0)
    for s in (-3, -8): ring(p, 0, 0, s, 12.4, 11, 2, CASE2, 12, 0)
    tube(p, -58, -12, 6, col=BLACK, n=8, skin=0)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2; c, d = math.cos(a), math.sin(a)
        put = lambda s, r0, r1, w: [(c * r - d * u, d * r + c * u, s) for r, u in ((r0, -w), (r1, -w * 1.25), (r1 + 1.2, 0), (r1, w * 1.25), (r0, w))]
        loft(p, [put(-12, 6.5, 11, 5), put(-22, 6.5, 12, 5), put(-60, 7, 12.6, 4), put(-66, 8.5, 12, 2.6)], CASE, 0, 1.2)
    ring(p, 0, 0, -20, 12.8, 9, 3, EDGE, 12, 0)
def longb(p='longb'):
    """Langer Lauf: geflutete Verlängerung mit Mündungsfeuerdämpfer."""
    tube(p, -14, 6, 12, bev=1.5, col=CASE2, n=12, skin=0)
    ring(p, 0, 0, -6, 13, 11, 4, EDGE, 12, 0)
    star = [((8.6 if i % 2 else 10.4) * math.cos(i * math.tau / 16), (8.6 if i % 2 else 10.4) * math.sin(i * math.tau / 16)) for i in range(16)]
    c = lambda s, r: [(u * r / 9.5, v * r / 9.5, s) for u, v in circle(9.5, 16)]
    loft(p, [c(-12, 10), c(-20, 10)], STEEL, 0); loft(p, [[(u, v, s) for u, v in star] for s in (-20, -104)], STEEL, 0, .72); loft(p, [c(-104, 10), c(-112, 10)], STEEL, 0)
    pipe(p, 0, [(-110, 11), (-112, 12.6), (-148, 12.6), (-151, 11), (-151, 6), (-110, 6)], [EDGE, CASE, EDGE, CASE2, BLACK, BLACK], 14)
    for i in range(5):
        a = math.pi / 2 + (i - 2) * .75; x, y = math.cos(a) * 12.4, math.sin(a) * 12.4
        box(p, x, y, -131, 3.4, 3.4, 24, BLACK, .8, 0, 1)

# ------------------------------------------------------------ Unterlauf (Unterseite des Handschutzes bei y = 0)
def shoe(p, s0, s1, col=CASE):
    """Klemmschuh nach unten: Platte und Backen um die untere Schiene."""
    slab(p, [(s0, 2), (s1, 2), (s1 - 2, -8), (s0 + 2, -8)], 25, col, 1.4, 0)
    for sg in (-1, 1): slab(p, [(s0 + 2, -3), (s1 - 2, -3), (s1 - 2, 5), (s0 + 2, 5)], 3.4, CASE2, .8, 0, x=sg * 13)
    screw(p, 14.4, 0, (s0 + s1) / 2, 3.2)
def vgrip(p='vgrip'):
    """Vertikalgriff: ovaler Griff mit Rillen, Handflächenwulst und Verschlusskappe."""
    shoe(p, -24, 24)
    sec = lambda y, w, d, s=0: [(u, y, s + v) for u, v in rrect(w, d, min(w, d) * .3)]
    loft(p, [sec(-6, 27, 42), sec(-14, 26, 34), sec(-24, 25, 31), sec(-52, 28, 34, .5), sec(-78, 26, 31, 1), sec(-92, 29, 35, 1)], FDE2, 0, 1.14)
    for i in range(7): y = -26 - i * 7.6; k = 1 + .1 * math.sin((i + .5) / 7 * math.pi); loft(p, [sec(y, 26.6 * k, 32.6 * k, .5), sec(y - 3.2, 26.6 * k, 32.6 * k, .5)], SEAM, 0, 1.2)
    loft(p, [sec(-91, 31, 37, 1), sec(-93, 33, 39, 1), sec(-100, 33, 39, 1), sec(-103, 29, 35, 1)], CASE2, 0, 1.3)
def agrip(p='agrip'):
    """Winkelgriff: flacher Keil, vorn hoch, hinten Fingermulde."""
    shoe(p, -46, 50)
    slab(p, [(-56, -4), (54, -4), (56, -9), (44, -15), (30, -22), (14, -38), (4, -42), (-8, -40), (-30, -24), (-52, -13)], 25, FDE2, 4, 0, 1.12)
    for i in range(6): s, y = -36 + i * 6.4, -21.4 - i * 3.9; sweep(p, [(s - 1.4, y + .9), (s + 1.4, y - .9)], 19, 2, SEAM, .6, 0)
    for i in range(4): s, y = 20 + i * 6, -33 + i * 5; sweep(p, [(s - 1.2, y - 1), (s + 1.2, y + 1)], 19, 2, SEAM, .6, 0)
    for sg in (-1, 1): slab(p, [(-28, -9), (32, -9), (22, -17), (8, -31), (0, -33), (-10, -29)], 1.2, FDE, .4, 0, x=sg * 12.7)
def stop(p='stop'):
    """Handstopp: kurzer, nach vorn geneigter Haken."""
    shoe(p, -20, 26)
    slab(p, [(-17, -6), (24, -6), (22, -11), (6, -17), (-5, -36), (-13, -43), (-21, -42), (-22, -34), (-19, -18)], 23, FDE2, 3.4, 0, 1.14)
    slab(p, [(-14, -10), (8, -10), (0, -17), (-9, -32), (-15, -35)], 24, FDE, .6, 0)
    for i in range(4): s, y = 1.2 - i * 3.2, -21 - i * 5; sweep(p, [(s + .8, y + 1.3), (s - .8, y - 1.3)], 18, 2, SEAM, .6, 0)
def laser(p='laser'):
    """Lasermodul: Gehäuse mit zwei Austrittsöffnungen, Drehschalter und Kabel."""
    shoe(p, -30, 30)
    slab(p, [(-42, -7), (40, -7), (43, -11), (43, -25), (38, -30), (-38, -30), (-42, -26)], 37, FDE, 2.6, 0, 1.12)
    slab(p, [(-30, -29), (28, -29), (24, -33), (-26, -33)], 26, FDE2, 1, 0)
    for x, r in ((-9.5, 7), (9.5, 7)):
        pipe(p, -18, [(-40, r), (-47, r), (-48, r - 1), (-48, r - 2.4), (-40, r - 2.4)], [CASE, EDGE, EDGE, BLACK, BLACK], 12, x)
        turned(p, 'x', (x, -18, -42), [(-.1, .1), (.1, .1)], BLACK, 4)
    loft(p, [[(-9.5 + u, -18 + v, s) for u, v in circle(4.8, 10)] for s in (-43, -44)], (.45, .05, .04), 0)
    loft(p, [[(9.5 + u, -18 + v, s) for u, v in circle(4.8, 10)] for s in (-43, -44)], (.12, .16, .26), 0)
    for sg in (-1, 1):
        slab(p, [(-28, -12), (24, -12), (24, -25), (-28, -25)], 1, FDE2, .3, 0, x=sg * 18.6)
        for s in (-35, 34): screw(p, sg * 18.4, -18, s, 2.2)
    box(p, -19.2, -18, 4, .5, 6, 18, (.82, .72, .15), .1, 0, 1); box(p, -19.6, -18, 4, .4, 1.2, 14, BLACK, .1, 0, 1)      # Warnschild
    turned(p, 'x', (18.6, -18, 12), [(0, 7), (4, 7), (5, 6)], CASE, 10, 0, 1.3); box(p, 24, -18, 12, .5, 1.6, 9, MARK, .1, 0, 1)
    sweep(p, [(42, -17), (52, -17), (60, -12), (70, -5), (84, -3)], 3.4, 3.4, RUBBER, 1, 0, x=8)
def bipod(p='bipod', q='bileg'):
    """Zweibein: Kopf mit Gelenk; das Bein (Teil bileg, Drehpunkt am Ursprung) wird je Seite einmal gezeichnet."""
    shoe(p, -22, 22)
    slab(p, [(-13, -7), (13, -7), (10, -20), (-10, -20)], 22, CASE, 2, 0)
    turned(p, 'x', (0, -15, 0), [(-21, 5.5), (-19, 7), (19, 7), (21, 5.5)], CASE2, 10, 0, 1.4)
    for sg in (-1, 1): turned(p, 'x', (sg * 21, -15, 0), [(0, 4), (sg * 2, 4), (sg * 2.6, 3)], STEEL, 8)
    rod = lambda y, r, n=8: [(u, y, v) for u, v in circle(r, n)]
    slab(q, [(-6, 5), (6, 5), (7, 0), (5, -16), (-5, -16), (-7, 0)], 9, CASE, 1.4, 0)
    loft(q, [rod(-12, 5.6), rod(-95, 5.6), rod(-97, 4.6)], CASE, 0, 1.25)
    for i in range(5): y = -28 - i * 12; loft(q, [rod(y, 6.1), rod(y - 4, 6.1)], CASE2, 0, 1.3)
    loft(q, [rod(-88, 7), rod(-99, 7)], FDE2, 0, 1.2); loft(q, [rod(-96, 3.6), rod(-160, 3.6)], STEEL, 0, 1.15)
    for i in range(5): loft(q, [rod(-108 - i * 9, 4), rod(-110 - i * 9, 4)], CASE2, 0)
    loft(q, [rod(-156, 5), rod(-160, 8.5), rod(-168, 8.5), rod(-170, 6)], RUBBER, 0, 1.5)

# ------------------------------------------------------------ Magazine
def drum(p='drum'):
    """Trommelmagazin: Hals im Schacht (Oberkante y = 0), darunter die Trommel mit Rippen und Aufziehrad."""
    sec = lambda y, w, d: [(u, y, v) for u, v in rrect(w, d, 4)]
    loft(p, [sec(0, 23, 60), sec(-40, 23, 60), sec(-52, 34, 62)], CASE, 1, 1.15)
    for sg in (-1, 1):
        for s in (-18, 0, 18): slab(p, [(s - 3, -4), (s + 3, -4), (s + 3, -40), (s - 3, -40)], 1.6, CASE2, .4, 1, x=sg * 11.8)
    y, n = -98, 20
    c = lambda s, r: [(u, y + v, s) for u, v in circle(r, n)]
    loft(p, [c(-36, 50), c(-33, 55), c(33, 55), c(36, 50)], CASE, 1, 1.1)
    for s in (-22, 0, 22): ring(p, 0, y, s, 56.6, 54, 5, CASE2, n)
    for s0, sg in ((-36, -1), (36, 1)):
        loft(p, [c(s0 - sg, 42), c(s0 + sg * 1.6, 40)], CASE2, 1, 1.15)
        loft(p, [c(s0, 13), c(s0 + sg * 4, 12)], STEEL, 0, .9)
        for i in range(8):
            a = i * math.tau / 8 + .2; x, v = math.cos(a), math.sin(a)
            loft(p, [[(x * r - v * w, y + v * r + x * w, s0 + sg * d) for r, w in ((16, -2), (38, -2.6), (38, 2.6), (16, 2))] for d in (0, 2.8)], EDGE, 1)
    box(p, 0, y, 41, 16, 3, 1.5, CASE2, .4, 0)
    loft(p, [[(u, 3 + v, s) for u, v in circle(r, 8)] for s, r in ((-27, 1.2), (-19, 3), (-11, 4.6), (22, 4.6))], BRASS, 0)
def couple(p='couple'):
    """Klammer des Doppelmagazins: Einheitsgröße (Breite über beide Magazine, Tiefe), wird je Waffe skaliert."""
    sec = lambda y, k: [(u, y, v) for u, v in rrect(100 * k, 100 * k, 9)]
    loft(p, [sec(-10, .98), sec(-8, 1), sec(8, 1), sec(10, .98)], CASE2, 0, 1.3)
    for sg in (-1, 1): box(p, 0, 0, sg * 50.4, 16, 12, 2, STEEL, .5, 0)

ALL = (reddot, holo, mini, riser, prism, acog, thermal, scope, sup, comp, flash, longb, vgrip, agrip, stop, laser, bipod, drum, couple)
def build():
    start(MM, MM, 0, GRIP[1] / MM, 7)               # Ursprung = Montagepunkt
    parts.clear(); parts.update({k: [] for k in [f.__name__ for f in ALL] + ['bileg']})
    for f in ALL: f()
    return dict(parts)

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    patch_acc(sys.argv[1], build())
