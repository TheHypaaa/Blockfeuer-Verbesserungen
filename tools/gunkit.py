"""Baukasten für eigene Waffenmodelle (ak47.py, m4a1.py) und Aufsätze (attachments.py): Grundformen, Picatinny-Schienen und Austausch in assets/.
   Maße in Millimetern: x = rechts, y = über der Laufachse, s = Abstand nach hinten (Mündung vorn)."""
import json, math, os, random, struct

STEEL, COVER, DARK, BLACK = (.275, .29, .31), (.365, .395, .425), (.19, .195, .21), (.085, .085, .095)
RAIL, BRIGHT, BRASS, WHITE, RED = (.235, .24, .255), (.60, .61, .61), (.80, .60, .25), (.85, .85, .85), (.75, .12, .08)
GRIP = (-0.055, 0.06)        # Griffpunkt im Spiel [y, z]
parts, rng, T, OFF = {}, None, None, 0
shade = lambda c, k: tuple(min(1, v * k) for v in c)

def start(k, kq, bore, s0, seed):
    """Neues Modell: k/kq = mm -> Spieleinheiten längs/quer, bore = Höhe der Laufachse, s0 = s-Wert am Griff."""
    global T, rng, OFF
    OFF = 0; T = lambda p: (p[0] * kq, bore + p[1] * kq, GRIP[1] + (p[2] + OFF - s0) * k)
    rng = random.Random(seed); parts.clear(); parts.update(main=[], mag=[], irear=[], bolt=[], magx=[])

def shift(ds):
    """Alle folgenden Formen um ds mm nach hinten (negativ: nach vorn) setzen."""
    global OFF
    OFF = ds

def finish(scale, sight, irz, rail, under):
    """-> (Teile: Name -> Dreiecke (p0, p1, p2, Farbe, Flag), Metadaten wie in models.json). rail/under = (y, s)"""
    r4 = lambda v: round(v, 4)
    box3 = lambda tr: [r4(f(p[k] for t in tr for p in t[:3])) for f in (min, max) for k in range(3)]
    b, m = box3(sum((t for k, t in parts.items() if k != 'magx'), [])), box3(parts['mag'])
    at = lambda y, s: [r4(v) for v in T((0, y, s))[1:]]
    under = at(*under); mc = [r4((m[k] + m[k + 3]) / 2) for k in range(3)]
    return dict(parts), {'bbox': b, 'grip': list(GRIP), 'scale': scale, 'muz': [at(0, 0)[0], b[2]], 'sightY': at(sight, 0)[0], 'irz': irz,
                         'rail': at(*rail), 'under': under, 'hand': [0, r4(under[0] - 0.025), under[1]],
                         'magC': mc, 'magB': [m[1], mc[2]], 'magSize': [r4(m[k + 3] - m[k]) for k in range(3)]}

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
def rivet(s, y, x=16.2, r=2.6, col=COVER):
    for sg in (-1, 1): loft('main', [[(sg * (x - 1), y + v, s + u) for u, v in circle(r, 6)], [(sg * (x + .9), y + v * .6, s + u * .6) for u, v in circle(r, 6)]], col)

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
def hole(R, side, col=BLACK):
    """Aufgesetzte dunkle Fläche als Loch oder Fuge, Vorderseite nach side (+1 rechts, -1 links)."""
    for i in range(1, len(R) - 1):
        a, b, c = R[0], R[i], R[i + 1]
        if ((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) * side < 0: b, c = c, b
        parts['main'].append((T(a), T(b), T(c), col, 0 if col is BLACK else 1))
def ring(part, x, y, s, R, r, l, col, n=10, skin=1):
    """Ring um die Laufrichtung (Lochkimme, Kornschutz): Radius außen R, innen r, Länge l."""
    P = [[(x + q * math.cos(a), y + q * math.sin(a), s + d) for q, d in ((r, -l / 2), (R, -l / 2), (R, l / 2), (r, l / 2))] for a in (i * math.tau / n for i in range(n))]
    tris = []
    for i in range(n):
        A, B = P[i], P[(i + 1) % n]
        for k in range(4): m = (k + 1) % 4; tris += [(A[k], A[m], B[m], col), (A[k], B[m], B[k], col)]
    mesh(part, tris, skin)

# ------------------------------------------------------------ Ausgabe
def pack(tris):
    out = bytearray()
    for *P, col, flag in tris:
        u, v = ([P[i][k] - P[0][k] for k in range(3)] for i in (1, 2))
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; l = math.sqrt(sum(c * c for c in n)) or 1
        for p in P: out += struct.pack('<fffbbbBBBBB', *p, *[round(c / l * 127) for c in n], flag, *[max(0, min(255, round(c * 255))) for c in col], 0)
    return out

def patch(folder, key, build):
    """Tauscht nur die Waffe key in models.bin/models.json aus; alle übrigen Modelle bleiben unverändert."""
    jp, bp = os.path.join(folder, 'models.json'), os.path.join(folder, 'models.bin')
    J, B = json.load(open(jp, encoding='utf8')), open(bp, 'rb').read()
    old = J['guns'][key]['parts'].values(); start = min(r[0] for r in old); end = start + sum(r[1] for r in old)
    assert end == max(r[0] + r[1] for r in old), 'Teile von ' + key + ' liegen nicht am Stück'
    tris, meta = build(); data, ranges = bytearray(), {}
    for k, t in tris.items():
        ranges[k] = [start + len(data) // 20, len(t) * 3]; data += pack(t)
    d = len(data) // 20 - (end - start)
    def move(r):                                # alles hinter der Waffe verschiebt sich
        if r[0] >= end: r[0] += d
    for g in J['guns'].values():
        for r in g['parts'].values(): move(r)
    for k, r in J['acc'].items():
        if not k.endswith('_box'): move(r)
    for c in J['city'].values(): move(c['r'])
    J['cityStart'] += d; J['nverts'] += d; J['varOffset'] = [o + d * 20 for o in J['varOffset']]
    J['guns'][key] = {'parts': ranges, 'meta': meta}
    open(bp, 'wb').write(B[:start * 20] + data + B[end * 20:])
    json.dump(J, open(jp, 'w', encoding='utf8'), separators=(',', ':'))
    print(key + ':', {k: r[1] // 3 for k, r in ranges.items()}, 'Dreiecke', json.dumps(meta))

def patch_acc(folder, tris):
    """Tauscht das gesamte Zubehör (Visiere und Aufsätze) aus. tris = {Name: Dreiecke}; box = Ausdehnung je Teil."""
    jp, bp = os.path.join(folder, 'models.json'), os.path.join(folder, 'models.bin')
    J, B = json.load(open(jp, encoding='utf8')), open(bp, 'rb').read()
    old = [r for k, r in J['acc'].items() if not k.endswith('_box')]; start = min(r[0] for r in old); end = start + sum(r[1] for r in old)
    assert end == max(r[0] + r[1] for r in old) == J['cityStart'], 'Zubehör liegt nicht am Stück vor den Stadtmodellen'
    data, acc = bytearray(), {}
    for k, t in tris.items():
        acc[k] = [start + len(data) // 20, len(t) * 3]; data += pack(t)
        acc[k + '_box'] = [round(f(p[i] for q in t for p in q[:3]), 4) for f in (min, max) for i in range(3)]
    d = len(data) // 20 - (end - start)
    for c in J['city'].values(): c['r'][0] += d
    J['acc'] = acc; J['cityStart'] += d; J['nverts'] += d; J['varOffset'] = [o + d * 20 for o in J['varOffset']]
    open(bp, 'wb').write(B[:start * 20] + data + B[end * 20:])
    json.dump(J, open(jp, 'w', encoding='utf8'), separators=(',', ':'))
    print({k: len(t) for k, t in tris.items()}, 'Dreiecke zusammen', sum(map(len, tris.values())))
