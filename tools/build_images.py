#!/usr/bin/env python3
"""Prepara tutte le immagini del sito a partire dalla cartella dei materiali (../).
   - foto:   images/<pagina>/NN.webp (lato lungo 1800) e NN-m.webp (900)
   - sagome: images/sagome/<nome>.webp, scontornate in locale con Vision (macOS) e ritagliate "a forbice"
   Uso: python3 tools/build_images.py [foto|sagome|schede] [nome ...]   (con i nomi rifà solo quelli)
   Lavora su più processi (al massimo 4). Richiede: Pillow, numpy, scipy, pymupdf, potrace, swiftc"""
import json, os, pathlib, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import fitz, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy import ndimage as nd

SITO = pathlib.Path(__file__).resolve().parent.parent
MAT = SITO.parent
OUT = SITO / 'images'
TMP = pathlib.Path(tempfile.mkdtemp())
CAN, INV, GSC = 'Infanzia_ adolescenza /Cantastorie/', 'Infanzia_ adolescenza /Invento/', 'Infanzia_ adolescenza /GEN-_ progetto scolastico/'
CHA, GEN, UTO, OPE = 'Spettacoli/Chapeau/foto chapeau/', 'Spettacoli/GEN-_/', 'Spettacoli/Immaginando Utoya/', 'Spettacoli/Open the Windows/FOTO Open the Windows/'
COR, CHI = 'Laboratori/Alla ricerca di un corpo collettivo/', 'CHI siamo/'
PDF = {
    'portfolio': 'Portfolio/Portfolio VENTO.pdf', 'gen': 'Spettacoli/GEN-_/SCHEDA DI PRESENTAZIONE GEN-.pdf',
    'genscuola': GSC + 'GEN PROGETTO SCUOLE.pdf', 'invento': INV + 'SCHEDA PRESENTAZIONE INVENTO.pdf',
    'diario': 'Laboratori/Diario di bordo/Copia di Diario di Bordo.pdf',
}

FOTO = {
    'masciarone': ['pdf:portfolio:4:0'],
    'immaginando-utoya': [UTO + 'Copia di IMG_6250.jpeg', UTO + 'Copia di 2a09568d-1f54-4838-b141-b6738e84540e.JPG', UTO + 'Copia di IMG_6494.jpeg', UTO + 'Copia di PHOTO-2026-05-17-22-11-57 (3).jpg', UTO + 'Copia di IMG_6261.jpeg', UTO + 'Copia di PHOTO-2026-05-17-22-11-56 (1).jpg', UTO + 'Copia di 687e2312-d077-490b-a97f-da29ab174da2.JPG', UTO + 'Copia di PHOTO-2026-05-17-22-11-57.jpg'],
    'gen': ['pdf:gen:1:0', GEN + 'Copia di Copia di IMG_9197.jpg', GEN + 'Copia di Copia di IMG_8042.jpg', 'pdf:genscuola:8:1', GEN + 'Copia di Copia di IMG_6553.jpg', GEN + 'Copia di Copia di IMG_9194.jpg', GEN + 'Copia di Copia di IMG_6550.jpg'],
    'open-the-windows': [OPE + 'Copia di Foto 1.jpg', OPE + 'Copia di FOto 4.jpg', OPE + 'Copia di Foto 9.JPG', OPE + 'Copia di Foto 5.jpg', OPE + 'Copia di Foto 11.JPG', OPE + 'Copia di Foto 7.JPG', OPE + 'Copia di Foto 6.JPG', OPE + 'Copia di Foto 12.JPG'],
    'chapeau': [CHA + 'Copia di Vie dei Guitti_1-Settembre 2026.jpg', CHA + 'Copia di Vie dei Guitti_4.jpg', CHA + 'Copia di Festival Campeggia 2026_3.jpg', CHA + 'Copia di Vie dei guitti_6(1).jpg', CHA + 'Copia di Vie dei Guitti_7.jpg', CHA + 'Copia di Festival Campeggia 2026-Paleotto Bologna.jpg', CHA + 'Copia di Festival Granara 2026_1.jpg', CHA + 'Copia di Vie dei Guitti_6.jpg', CHA + 'Copia di Festival Granara 2026_2.jpg'],
    'gen-progetto-scolastico': [GSC + 'Copia di 495bfe3c-7a63-4fd9-a5c4-f82560342c95.JPG', GSC + 'Copia di be12eca5-7802-46b9-bf37-03ea63b86966.JPG', GSC + 'Copia di IMG_5486.HEIC', GSC + 'Copia di 17e0b272-b74a-43c9-a506-09cece37b651.JPG', GSC + 'Copia di WhatsApp Image 2026-04-20 at 20.05.02.jpeg', GSC + 'Copia di 555305d1-9bc9-4618-a961-523b337d0fa9.JPG', GSC + 'Copia di WhatsApp Image 2026-04-20 at 20.21.31.jpeg'],
    'cantastorie': [CAN + 'Copia di 01.jpg', CAN + 'Copia di Dai un_occhiata al mio progetto Canva_(3).jpg', CAN + 'Copia di E50A0186.JPG', CAN + 'Copia di 6W5A7133F.JPG', CAN + 'Copia di WhatsApp Image 2026-02-24 at 09.17.25.jpeg', CAN + 'Copia di 073-foto di Dante Farricella-_DFZ9761.jpg', CAN + 'Copia di E50A0295.JPG', CAN + 'Copia di 91533617-c727-44be-a058-15e5f01bfbdf.JPG', CAN + 'Copia di 08.jpg', CAN + 'Copia di Dai un_occhiata al mio progetto Canva_.jpg', CAN + 'Copia di E50A0341.JPG'],
    'invento': [INV + 'Copia di IMG_1691.jpg', INV + 'Copia di IMG_1619.heic', 'pdf:invento:7:1', INV + 'Copia di ddded520-0625-497d-8327-47984a024213.JPG', 'pdf:invento:7:2'],
    'corpo-collettivo': [COR + 'WhatsApp Image 2026-12-06 at 16.25.35 (2).jpeg', COR + 'WhatsApp Image 2026-12-06 at 16.23.47.jpeg', COR + 'WhatsApp Image 2026-12-06 at 16.25.35 (3).jpeg', COR + 'WhatsApp Image 2026-12-06 at 16.25.33.jpeg', COR + 'WhatsApp Image 2026-12-06 at 16.25.25.jpeg'],
    'diario-di-bordo': ['pdf:diario:3:0', 'pdf:diario:6:0', 'pdf:diario:5:0', 'pdf:diario:4:0', 'pdf:diario:2:0', 'pdf:diario:9:0'],
    'membri': [CHI + 'Isabella/opzione 1 Isa.jpg', GSC + 'Copia di 31ba8c12-f31b-4e6f-8a0a-acd5d528b47e.JPG', CHI + 'Giacomo/Nicoletta Lampa_01.jpg', CHI + 'Myriam/primo piano 2026 int(1) (1).jpeg', CHI + 'Veronica/image00076(1).jpeg', CHI + 'Alessandro/Tommasi_Alessandro_foto_primopiano.jpg.jpg', CHI + 'Manila/IMG_1953.JPG'],
}
# ritagli (x, y, larghezza, altezza in frazioni) per togliere bordi o persone di troppo
RITAGLI = {('membri', 1): (.20, .02, .72, .82), ('membri', 4): (.42, 0, .44, .98), ('membri', 5): (.118, .035, .765, .93), ('membri', 0): (.03, .02, .94, .96)}

# nome: (sorgente, lato massimo, ritaglio, bianco e nero)
SAGOME = {
    'masciarone': ('pdf:portfolio:4:0', 1500, None, 0), 'immaginando-utoya': (FOTO['immaginando-utoya'][1], 1700, None, 0),
    'gen': (GEN + 'Copia di Copia di IMG_9197.jpg', 1920, None, 0), 'open-the-windows': (OPE + 'Copia di Foto 6.JPG', 2600, None, 0),
    'chapeau': (CHA + 'Copia di Festival Campeggia 2026_3.jpg', 2048, None, 0),
    'cavallo': (CAN + 'Copia di 6W5A7047F.JPG', 1500, None, 0), 'invento': (INV + 'Copia di IMG_1691.jpg', 1800, None, 0),
    'velo': (CAN + 'Copia di Dai un_occhiata al mio progetto Canva_(3).jpg', 1300, None, 0), 'tira': (CHA + 'Copia di Festival Campeggia 2026-Paleotto Bologna.jpg', 1900, None, 0),
    'calcio': (GEN + 'Copia di Copia di IMG_8042.jpg', 1920, None, 0), 'basco': (CAN + 'Copia di WhatsApp Image 2026-02-24 at 09.17.27 (2).jpeg', 1300, None, 0),
    'torre': (CHA + 'Copia di Vie dei Guitti_4.jpg', 1500, None, 0), 'ali': (GEN + 'Copia di Copia di IMG_6550.jpg', 1920, None, 0),
    'mani': (CAN + 'Copia di 6W5A7063F.JPG', 1500, None, 0), 'gen-scuola': (FOTO['gen-progetto-scolastico'][0], 1440, None, 0),
    'isabella-covelli': (FOTO['membri'][0], 1494, None, 1), 'davide-isai-fontani': (FOTO['gen-progetto-scolastico'][0], 1440, (.56, 0, .44, 1), 1),
    'giacomo-liva': (FOTO['membri'][2], 1500, None, 1), 'myriam-nissim': (FOTO['membri'][3], 1500, (0, 0, 1, .86), 1),
    'veronica-solari': (FOTO['membri'][4], 2400, (.535, 0, .33, .74), 1), 'alessandro-tommasi': (FOTO['membri'][5], 1276, (.115, .03, .72, .94), 1),
    'manila-tunesi': (FOTO['membri'][6], 1500, (0, 0, 1, .8), 1),
}

# zone di sfondo da togliere a mano (poligoni, in frazioni della sagoma)
TOGLI = {'veronica-solari': [(-.02, .36), (.1, .36), (.128, .39), (.182, .473), (.253, .513), (.361, .541), (.414, .567), (.421, .611), (.406, .675), (.369, .767), (.361, .859), (.392, 1.01), (-.02, 1.01)]}

def apri(src):
    if src.startswith('pdf:'):
        _, k, pag, n = src.split(':')
        d = fitz.open(MAT / PDF[k])
        grandi = [i for i in d[int(pag) - 1].get_images(full=True) if not i[1] and (i[2], i[3]) != (2165, 1469)]
        px = fitz.Pixmap(d, grandi[int(n)][0])
        if px.colorspace.n != 3:
            px = fitz.Pixmap(fitz.csRGB, px)
        return Image.frombytes('RGB', (px.width, px.height), px.samples)
    p = MAT / src
    if p.suffix.lower() == '.heic':
        t = TMP / (re.sub(r'\W', '', p.stem) + '.jpg')
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '95', str(p), '--out', str(t)], capture_output=True, check=True)
        p = t
    return ImageOps.exif_transpose(Image.open(p)).convert('RGB')

def ritaglio(im, r):
    if not r:
        return im
    w, h = im.size
    return im.crop((int(r[0] * w), int(r[1] * h), int((r[0] + r[2]) * w), int((r[1] + r[3]) * h)))

def una_foto(job):
    pag, i, src = job
    (OUT / pag).mkdir(parents=True, exist_ok=True)
    im = ritaglio(apri(src), RITAGLI.get((pag, i)))
    for lato, suf, q in ((1800, '', 80), (900, '-m', 76)):
        c = im.copy(); c.thumbnail((lato, lato), Image.LANCZOS)
        c.save(OUT / pag / f'{i + 1:02d}{suf}.webp', quality=q, method=6)
        if not suf:
            dim = c.size
    return f'{pag}/{i + 1:02d}', dim

def foto(solo):
    return [(una_foto, (p, i, s)) for p, l in FOTO.items() if not solo or p in solo for i, s in enumerate(l)]

def forbici(im, bordo):
    """aggiunge il margine bianco tagliato a forbice (segmenti dritti) e un'ombra leggera"""
    m = bordo * 3
    base = Image.new('RGBA', (im.width + 2 * m, im.height + 2 * m)); base.paste(im, (m, m))
    a = np.asarray(base)[..., 3] > 110
    lab, n = nd.label(a)
    if n > 1:  # via i frammenti
        aree = nd.sum(a, lab, range(1, n + 1)); a = np.isin(lab, [k + 1 for k, v in enumerate(aree) if v > aree.max() * .05])
    dist = nd.distance_transform_edt(~a)
    k = 230 / max(base.size)
    pic = Image.fromarray(((dist < bordo) * 255).astype('uint8')).resize((round(base.width * k), round(base.height * k)), Image.BOX)
    pic = pic.filter(ImageFilter.GaussianBlur(1.3))
    W, H = pic.size
    mp = TMP / f'm{os.getpid()}'; f = mp.with_suffix('.pbm'); Image.fromarray(np.where(np.asarray(pic) > 118, 0, 255).astype('uint8')).convert('1').save(f)
    subprocess.run(['potrace', '-s', '-a', '0', '-t', '60', '--flat', '-u', '10', str(f), '-o', str(mp.with_suffix('.svg'))], check=True)
    d = ' '.join(re.findall(r'\bd="([^"]+)"', mp.with_suffix('.svg').read_text()))
    foglio = Image.new('L', base.size, 0); dr = ImageDraw.Draw(foglio)
    x = y = 0; cmd = None; pts = []; polis = []
    for t in re.findall(r'[MmLlzZ]|-?\d+', d):
        if t in 'MmLlzZ':
            if t in 'zZ':
                polis.append(pts); pts = []
            cmd = t; buf = []
            continue
        buf.append(int(t))
        if len(buf) == 2:
            x, y = (buf if cmd in 'ML' else (x + buf[0], y + buf[1])); buf = []
            if cmd in 'Mm':
                pts = []; cmd = 'l' if cmd == 'm' else 'L'
            pts.append((x / 10 / k, (H - y / 10) / k))
    area = lambda p: sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2
    segno = np.sign(area(max(polis, key=lambda p: abs(area(p)))))
    for p in polis:
        dr.polygon(p, fill=255 if np.sign(area(p)) == segno else 0)
    foglio = foglio.filter(ImageFilter.GaussianBlur(.8))
    ombra = Image.new('L', base.size, 0); ombra.paste(foglio, (bordo // 4, bordo // 2)); ombra = ombra.filter(ImageFilter.GaussianBlur(bordo * .55)).point(lambda v: int(v * .26))
    out = Image.new('RGBA', base.size, (20, 22, 40, 0)); out.putalpha(ombra)
    carta = Image.new('RGBA', base.size, (255, 255, 255, 0)); carta.putalpha(foglio); out.alpha_composite(carta)
    pulita = base.copy(); pulita.putalpha(Image.fromarray((np.asarray(base)[..., 3] * nd.binary_dilation(a, iterations=3)).astype('uint8')))
    out.alpha_composite(pulita)
    return out.crop(out.getbbox())

def smussa(im, lati=.045, fondo=.16):
    """dove la foto originale finiva dritta (busto, spalla) taglia una curva a forbice, cosi' la figura non sembra tranciata"""
    im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 110)).getbbox())
    al = im.getchannel('A'); a = np.asarray(al) > 110; W, H = im.size; dr = ImageDraw.Draw(al); rnd = np.random.default_rng(7)
    def tratti(riga, minimo):
        lab, n = nd.label(nd.binary_closing(riga, iterations=6)); return [(s[0].start, s[0].stop) for s in nd.find_objects(lab) if s[0].stop - s[0].start > minimo]
    def curva(da, a_, prof, bordo, mettere, prima=1e9, dopo=1e9):
        largo = (fondo if bordo == H else lati) * max(W, H); pr, do = min(prima / 2, largo), min(dopo / 2, largo)  # si porta via anche le punte rimaste ai lati
        n = max(5, round((a_ - da) / 90)); c, r = (da + a_) / 2, (a_ - da) / 2
        ts = np.linspace(-1, 1, n + 1); pts = [(c + r * t * 1.04, bordo - prof * abs(t) ** 2.2 + rnd.uniform(-.06, .06) * prof) for t in ts]
        alto = bordo - prof * 1.12
        dr.polygon([mettere(da - pr, alto)] + [mettere(x, y) for x, y in pts] + [mettere(a_ + do, alto), mettere(a_ + do, bordo + 30), mettere(da - pr, bordo + 30)], fill=0)
    sotto = tratti(a[H - 5:H - 1].any(0), W * .16)
    for i, (da, a_) in enumerate(sotto):
        curva(da, a_, min(.13 * H, .24 * (a_ - da)), H, lambda x, y: (x, y), da - sotto[i - 1][1] if i else 1e9, sotto[i + 1][0] - a_ if i + 1 < len(sotto) else 1e9)
    for da, a_ in tratti(a[:, W - 5:W - 1].any(1), H * .1): curva(da, a_ + .1 * H, min(.09 * W, .16 * (a_ - da)), W, lambda x, y: (y, x))
    for da, a_ in tratti(a[:, 1:5].any(1), H * .1): curva(da, a_ + .1 * H, min(.09 * W, .16 * (a_ - da)), 0, lambda x, y: (-y, x))
    im.putalpha(al.filter(ImageFilter.GaussianBlur(.8))); return im

# figure intere: i piedi poggiano dritti, non vanno smussate
INTERE = {'ali', 'calcio', 'cavallo', 'gen', 'tira', 'torre'}

def una_sagoma(nome):
    src, lato, r, bn = SAGOME[nome]
    (OUT / 'sagome').mkdir(parents=True, exist_ok=True)
    a, b = TMP / f'{nome}-in.png', TMP / f'{nome}-out.png'
    ritaglio(apri(src), r).save(a)
    subprocess.run([os.environ['RITAGLIA'], str(a), str(b), str(lato)], check=True, capture_output=True)
    im = Image.open(b).convert('RGBA')
    s = min(1.6, 1000 / max(im.size)); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    if nome in TOGLI:
        im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 110)).getbbox()); al = im.getchannel('A')
        ImageDraw.Draw(al).polygon([(x * im.width, y * im.height) for x, y in TOGLI[nome]], fill=0); im.putalpha(al.filter(ImageFilter.GaussianBlur(.8)))
    if nome not in INTERE:
        im = smussa(im, **({'lati': 0, 'fondo': 0} if nome == 'gen-scuola' else {'lati': 0} if nome == 'velo' else {}))
    if bn:
        al = im.getchannel('A'); g = ImageOps.grayscale(im.convert('RGB'))
        v = np.asarray(g)[np.asarray(al) > 128]; lo, hi = np.percentile(v, (1, 99.2))
        g = g.point(lambda p: int(255 * min(1, max(0, (p - lo) / (hi - lo))) ** (.72 if v.mean() < 90 else .92)))
        im = Image.merge('RGBA', (g, g, g, al))
    im = forbici(im, 15)
    im.save(OUT / 'sagome' / f'{nome}.webp', quality=82, method=6, alpha_quality=90)
    return f'sagome/{nome}', im.size

def sagome(solo):
    # compilato una volta sola, poi usato da tutti i processi
    bin_ = TMP / 'ritaglia'
    subprocess.run(['swiftc', '-O', str(SITO / 'tools/ritaglia.swift'), '-o', str(bin_)], check=True, capture_output=True)
    os.environ['RITAGLIA'] = str(bin_)
    return [(una_sagoma, n) for n in SAGOME if not solo or n in solo]

SCHEDE = {
    'immaginando-utoya': UTO + 'SCHEDA DI PRESENTAZIONE UTOYA-compresso.pdf', 'gen': PDF['gen'],
    'open-the-windows': 'Spettacoli/Open the Windows/Scheda tecnica artistica Open the Windows-Myriam Nissim.pdf',
    'chapeau': 'Spettacoli/Chapeau/Copia di CHAPEAU scheda artistica Collettivo Vento.pdf', 'gen-progetto-scolastico': PDF['genscuola'],
    'cantastorie': CAN + 'CANTASTORIE SCHEDA PRESENTAZIONE (2).pdf', 'invento': PDF['invento'], 'diario-di-bordo': PDF['diario'],
    'sostare-in-volo': 'Laboratori/Sostare in volo/SoStare in volo PROGETTO_rev (1).pdf',
}
def una_scheda(nome):
    src, o = MAT / SCHEDE[nome], SITO / 'schede' / f'{nome}.pdf'
    subprocess.run(['gs', '-q', '-dNOPAUSE', '-dBATCH', '-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.6', '-dPDFSETTINGS=/ebook', f'-sOutputFile={o}', str(src)], check=True)
    if o.stat().st_size > src.stat().st_size:
        o.write_bytes(src.read_bytes())
    return None, f'{nome} {src.stat().st_size // 1024} -> {o.stat().st_size // 1024} KB'

def schede(solo):
    return [(una_scheda, n) for n in SCHEDE if not solo or n in solo]

if __name__ == '__main__':
    cosa = [a for a in sys.argv[1:] if a in ('foto', 'sagome', 'schede')] or ['foto', 'sagome', 'schede']
    solo = [a for a in sys.argv[1:] if a not in ('foto', 'sagome', 'schede')]
    lavori = [j for c in cosa for j in globals()[c](solo)]
    f = OUT / 'dimensioni.json'; dim = json.loads(f.read_text()) if f.exists() else {}
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 2)) as ex:
        for fut in [ex.submit(fn, arg) for fn, arg in lavori]:
            k, v = fut.result(); print(k or '', v)
            if k: dim[k] = list(v)
    f.write_text(json.dumps(dict(sorted(dim.items())), indent=0))
