"""Genera il logo del collettivo in SVG: tratto a inchiostro originale (vettorializzato) + pale colorate a pastello."""
import math, random, pathlib

QUI = pathlib.Path(__file__).parent
# coordinate misurate sul disegno originale (sistema 1000x1000)
MOZZO = (505, 505)
PALE = [  # punta, angolo, piega
    ((433, 188), (570, 297), (598, 428)),
    ((779, 340), (744, 495), (590, 580)),
    ((710, 765), (554, 741), (472, 634)),
    ((370, 792), (305, 630), (384, 530)),
    ((168, 498), (291, 372), (452, 382)),
]

def _taglia(poli, a, b, c):
    """intersezioni della retta ax+by=c con il poligono"""
    pts = []
    for i in range(len(poli)):
        (x1, y1), (x2, y2) = poli[i], poli[(i + 1) % len(poli)]
        d1, d2 = a * x1 + b * y1 - c, a * x2 + b * y2 - c
        if d1 * d2 < 0:
            t = d1 / (d1 - d2)
            pts.append((x1 + (x2 - x1) * t, y1 + (y2 - y1) * t))
    return pts

def pastello(poli, gradi, passo=9, seme=1, sbordo=5):
    """tratteggio a zig-zag, come una campitura fatta a mano"""
    rnd = random.Random(seme)
    g = math.radians(gradi)
    a, b = math.cos(g), math.sin(g)
    vals = [a * x + b * y for x, y in poli]
    c, fine, verso, out = min(vals) + passo * .4, max(vals), 1, []
    while c < fine:
        p = _taglia(poli, a, b, c + rnd.uniform(-1.6, 1.6))
        if len(p) == 2:
            p.sort(key=lambda q: -b * q[0] + a * q[1])
            if verso < 0:
                p.reverse()
            for k, (x, y) in enumerate(p):
                s = (1 if k else -1) * verso * rnd.uniform(-sbordo * .9, sbordo)
                out.append((x - b * s, y + a * s))
            verso *= -1
        c += passo * rnd.uniform(.82, 1.18)
    if not out:
        return ''
    d = f'M{out[0][0]:.1f} {out[0][1]:.1f}'
    for (x0, y0), (x, y) in zip(out, out[1:]):
        mx, my = (x0 + x) / 2 + rnd.uniform(-2.5, 2.5), (y0 + y) / 2 + rnd.uniform(-2.5, 2.5)
        d += f'Q{mx:.1f} {my:.1f} {x:.1f} {y:.1f}'
    return d

def leggi(nome):
    return (QUI / 'logo' / f'{nome}.path').read_text()

def inchiostro(nome):
    return f'<path transform="translate(0 1000) scale(.33333 -.33333)" d="{leggi(nome)}"/>'

def pale(colori):
    s = ''
    for i, ((t, k, f), col) in enumerate(zip(PALE, colori)):
        pt = lambda *p: ' '.join(f'{x},{y}' for x, y in p)
        ang = math.degrees(math.atan2(k[1] - MOZZO[1], k[0] - MOZZO[0])) + 62
        s += (f'<g class="pala" data-i="{i}"><polygon class="carta" points="{pt(MOZZO, t, k, f)}"/>'
              f'<polygon points="{pt(MOZZO, t, k)}" fill="{col}" transform="translate(5 4)"/>'
              f'<path d="{pastello([MOZZO, k, f], ang, 10, i + 3)}" fill="none" stroke="{col}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/></g>')
    return s

COLORI = ['#e8402a', '#ffc21f', '#2f49d8', '#2bb5e6', '#ff8a1f']

def pala(i, colore, seme=0):
    """una singola pala, usata come fondale di carta dietro a sagome e ritratti"""
    t, k, f = PALE[i]
    xs, ys = zip(MOZZO, t, k, f)
    m = 14
    vb = f'{min(xs) - m} {min(ys) - m} {max(xs) - min(xs) + 2 * m} {max(ys) - min(ys) + 2 * m}'
    pt = lambda *p: ' '.join(f'{x},{y}' for x, y in p)
    ang = math.degrees(math.atan2(k[1] - MOZZO[1], k[0] - MOZZO[0])) + 62
    dx, dy = t[0] - MOZZO[0], t[1] - MOZZO[1]; n = math.hypot(dx, dy); nx, ny = -dy / n, dx / n
    dorso = pt((MOZZO[0] + nx * 2, MOZZO[1] + ny * 2), (t[0] + nx * 5, t[1] + ny * 5), (t[0] - nx * 4, t[1] - ny * 4), (MOZZO[0] - nx * 3, MOZZO[1] - ny * 3))
    return (f'<svg class="pala-sola" viewBox="{vb}" aria-hidden="true"><polygon points="{pt(MOZZO, t, k)}" fill="{colore}" transform="translate(4 3)"/>'
            f'<path d="{pastello([MOZZO, k, f], ang, 9, seme + i + 3)}" fill="none" stroke="{colore}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<polyline points="{pt(t, k, MOZZO)}" fill="none" stroke="#111" stroke-width="2"/><polyline points="{pt(k, f)}" fill="none" stroke="#111" stroke-width="2"/>'
            f'<polygon points="{dorso}" fill="#111"/></svg>')

def scarabocchio(colore, w=600, h=60, seme=1, passo=11):
    return (f'<svg viewBox="0 0 {w} {h}" preserveAspectRatio="none" aria-hidden="true"><path d="{pastello([(6, h * .2), (w - 8, 4), (w - 4, h * .82), (4, h - 4)], 14, passo, seme, 4)}" '
            f'fill="none" stroke="{colore}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>')
