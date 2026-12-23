#!/usr/bin/env python3
"""Genera le pagine HTML del sito a partire da content/*.json.
   Uso: python3 tools/build_pages.py   (dopo ogni modifica ai testi o alle date)"""
import datetime, html, json, math, pathlib, re, sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import girandola as g

R = pathlib.Path(__file__).resolve().parent.parent
def dati(n): return json.loads((R / 'content' / f'{n}.json').read_text())
S, MEMBRI, OPERE, LAB, DATE = (dati(n) for n in ('sito', 'membri', 'spettacoli', 'laboratori', 'appuntamenti'))
DIM = json.loads((R / 'images/dimensioni.json').read_text())
SPET, INF = ([o for o in OPERE if o['sezione'] == s] for s in ('spettacoli', 'infanzia'))
TUTTO = {o['id']: o for o in OPERE + LAB}
PER_ID = {m['id']: m for m in MEMBRI}
# le cinque pale prendono il colore dei cinque spettacoli
COLORI = [o['colore'] for o in SPET]
e = html.escape
MESI = 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split()
V = str(int(max(p.stat().st_mtime for p in list((R / 'css').glob('*')) + list((R / 'js').glob('*')) or [R])))

def foto(chiave, alt, cls='', sizes='100vw', pigra=True):
    w, h = DIM[chiave]
    wm = round(900 * w / max(w, h))
    return (f'<img{f" class={chr(34)}{cls}{chr(34)}" if cls else ""} src="images/{chiave}.webp" srcset="images/{chiave}-m.webp {wm}w, images/{chiave}.webp {w}w" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{e(alt)}"{" loading=lazy" if pigra else ""} decoding="async">')

def sagoma(nome, alt='', cls='', extra='', pigra=False):
    w, h = DIM[f'sagome/{nome}']
    return f'<img class="sagoma {cls}" src="images/sagome/{nome}.webp" width="{w}" height="{h}" alt="{e(alt)}" draggable="false" decoding="async"{" loading=lazy" if pigra else ""} {extra}>'

def galleria(pag):
    return [k for k in sorted(DIM) if k.startswith(pag + '/')]

def paragrafi(t): return ''.join(f'<p>{e(x)}</p>' for x in t)

def logo():
    return '<span class="marchio"><img src="images/logo/anello-240.webp" width="240" height="240" alt=""><img class="gira" src="images/logo/girandola-200.webp" width="200" height="200" alt=""></span>'

def pezzo_logo(nome, grande, piccolo, cls):
    return f'<img class="{cls}" src="images/logo/{nome}-{grande}.webp" srcset="images/logo/{nome}-{piccolo}.webp {piccolo}w, images/logo/{nome}-{grande}.webp {grande}w" sizes="(max-width:760px) 300px, 1000px" width="{grande}" height="{grande}" alt="" draggable="false" fetchpriority="high">'

MENU = [('chi-siamo', 'Chi siamo', []), ('spettacoli', 'Spettacoli', [(o['id'], o['titolo'] + (f". {o['sottotitolo']}" if o['id'] == 'chapeau' else '')) for o in SPET]),
        ('infanzia-adolescenza', 'Infanzia - Adolescenza', [(o['id'], o['titolo']) for o in INF]),
        ('laboratori', 'Laboratori', [(o['id'], o['titolo']) for o in LAB]),
        ('prossimi-appuntamenti', 'Prossimi appuntamenti', []), ('contatti', 'Contatti', []), ('newsletter', 'Newsletter', [])]

def menu(sez):
    s = ''
    for k, n, sub in MENU:
        cur = ' aria-current="page"' if k == sez else ''
        s += f'<li{" class=ha-sotto" if sub else ""}><a href="{k}.html" data-sez="{k}"{cur}>{n}</a>'
        if sub:
            s += '<ul>' + ''.join(f'<li><a href="{a}.html">{e(b)}</a></li>' for a, b in sub) + '</ul>'
        s += '</li>'
    return s

def pagina(nome, titolo, corpo, sez='', desc=None, colore='#ffffff'):
    t = S['titolo'] if nome == 'index' else f'{titolo} - Collettivo Vento'
    desc = desc or S['descrizione']
    desc = desc if len(desc) < 165 else desc[:160].rsplit(' ', 1)[0] + '...'
    out = f'''<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(t)}</title>
<meta name="description" content="{e(desc)}">
{'<meta name="robots" content="noindex, nofollow">' if S.get('bozza') else ''}
<meta property="og:title" content="{e(t)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:locale" content="it_IT">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/Bitter-bold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/Bitter-boldItalic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/SourceSans3-regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="css/style.css?v={V}">
<script>document.documentElement.classList.add('js');</script>
<script src="js/app.js?v={V}" defer></script>
</head>
<body>
<a class="salta" href="#contenuto">Vai al contenuto</a>
<canvas id="vento" aria-hidden="true"></canvas>
<header class="testata">
  <a class="testata-logo" href="index.html" aria-label="Collettivo Vento, pagina iniziale">{logo()}</a>
  <button class="apri-menu" type="button" aria-expanded="false" aria-controls="menu"><span>Menu</span></button>
  <nav id="menu" aria-label="Principale"><ul class="menu">{menu(sez)}</ul></nav>
</header>
<main id="contenuto" data-pagina="{nome}">
{corpo}
</main>
<footer class="sipario-fondo">
  <div class="orlo" aria-hidden="true"></div>
  <p class="fondo-domanda soffia">Dove ci porta il vento?</p>
  <div class="fondo-griglia">
    <div><p>Scrivici o chiamaci</p><a class="grande" href="mailto:{S['email']}">{S['email']}</a><a class="grande" href="tel:{S['telefono'].replace(' ', '')}">{S['telefono']}</a></div>
    <div><p>Seguici</p><a class="grande" href="{S['instagram']}" target="_blank" rel="noopener">{S['instagram_nome']}</a></div>
    <div><p>Ogni mese un tema stagionale</p><a class="grande" href="newsletter.html">Iscriviti alla newsletter</a></div>
  </div>
  <div class="fondo-note">
    <p>Collettivo Vento, Bologna. Associato a Selene Centro Studi Ekodanza, Paleotto 11.</p>
    <ul><li><a href="privacy.html">Privacy</a></li><li><a href="termini.html">Termini e condizioni</a></li><li><a href="https://tommyzaffa.com" target="_blank" rel="noopener">Sito di Thomas Zaffalon</a></li></ul>
  </div>
</footer>
<i class="bordo su" aria-hidden="true"></i><i class="bordo giu" aria-hidden="true"></i>
<canvas class="sipario" data-colori="{','.join(COLORI)}" aria-hidden="true"></canvas>
<dialog class="lente" aria-label="Foto ingrandita"><button class="chiudi" type="button">Chiudi</button><button class="prec" type="button" aria-label="Foto precedente">&larr;</button><figure><img alt=""></figure><button class="succ" type="button" aria-label="Foto successiva">&rarr;</button></dialog>
<dialog class="proiezione" aria-label="Video"><button class="chiudi" type="button">Chiudi</button><div></div></dialog>
</body>
</html>
'''
    (R / f'{nome}.html').write_text(out)

def bottoni(o):
    b = ''
    if o.get('scheda'):
        est = o['scheda'].startswith('http')
        n = 'Scheda artistica' if o.get('sezione') == 'spettacoli' else 'Scheda di presentazione'
        if est or S.get('schede_online'):
            b += f'<a class="striscia" href="{o["scheda"]}" target="_blank" rel="noopener"{"" if est else " data-file"}>{n}</a>'
        else:
            b += f'<span class="striscia attesa">{n} in arrivo</span>'
    v = o.get('trailer') or o.get('video')
    if v:
        b += f'<a class="striscia chiara" href="https://youtu.be/{v}" data-video="{v}" target="_blank" rel="noopener">{"Trailer" if o.get("trailer") else "Video"}</a>'
    return f'<p class="bottoni">{b}</p>' if b else ''

def filo(chiavi, titolo, crediti=None):
    """le foto stese al filo"""
    if not chiavi: return ''
    f = ''
    for i, k in enumerate(chiavi):
        w, h = DIM[k]
        f += (f'<figure class="stesa {"alta" if h > w else ""}" style="--r:{w / h:.4f}"><i class="molletta"></i><i class="molletta due"></i>'
              f'<button type="button" data-foto="images/{k}.webp" aria-label="Ingrandisci la foto {i + 1} di {len(chiavi)}">{foto(k, f"{titolo}, foto {i + 1}", sizes="(max-width:700px) 80vw, 50vw")}</button></figure>')
    c = f'<p class="crediti-foto">Foto di {e(crediti)}</p>' if crediti else ''
    return f'<section class="filo" aria-label="Foto"><div class="filo-scorri" tabindex="0"><div class="filo-pista"><svg class="corda" aria-hidden="true"><path/></svg>{f}</div></div>{c}</section>'

def elenco_dati(voci): return '<dl class="dati">' + ''.join(f'<div><dt>{e(a)}</dt><dd>{e(b)}</dd></div>' for a, b in voci) + '</dl>'

def stampa(o):
    if not o.get('stampa'): return ''
    s = ''
    for q in o['stampa']:
        f = f'<a href="{e(q["url"])}" target="_blank" rel="noopener">{e(q["fonte"])}</a>' if q.get('url') else e(q['fonte'])
        s += f'<blockquote><p>“{e(q["testo"])}”</p><footer>{f}</footer></blockquote>'
    return f'<section class="stampa">{s}</section>'

def disegno(tipo, colore):
    if tipo == 'giambi':
        piedi = ['Shall I', 'compare', 'thee to', 'a sum-', 'mer’s day?']
        s = ''
        for i, p in enumerate(piedi):
            x = 60 + i * 176
            s += (f'<path d="M{x} 120q22 34 48 2" fill="none" stroke="#111" stroke-width="6" stroke-linecap="round"/>'
                  f'<path d="{g.pastello([(x + 66, 92), (x + 142, 86), (x + 144, 134), (x + 68, 138)], 8, 8, i + 2, 4)}" fill="none" stroke="{colore}" stroke-width="8" stroke-linecap="round"/>'
                  f'<text x="{x + 70}" y="206" text-anchor="middle">{p}</text>')
        return f'<svg class="disegno giambi" viewBox="20 50 920 190" role="img" aria-label="Il ritmo del verso di Shakespeare: Shall I compare thee to a summer’s day?">{s}</svg>'
    A, B, C, D, E_ = (640, 150), (880, 60), (760, 300), (716, 206), (700, 262)
    pt = lambda *p: ' '.join(f'{x},{y}' for x, y in p)
    return (f'<svg class="disegno aeroplano" viewBox="20 20 900 400" role="img" aria-label="Un aeroplano di carta in volo"><path class="scia" d="M40 360C160 400 300 330 330 230S250 90 210 180s90 190 230 130 130-90 236-90" fill="none" stroke="#111" stroke-width="5" stroke-dasharray="20 17" stroke-linecap="round"/>'
            f'<g class="aereo"><polygon points="{pt(A, B, D)}" fill="#fff"/><polygon points="{pt(D, B, C)}" fill="{colore}"/><path d="{g.pastello([A, B, D], 70, 9, 4, 3)}" fill="none" stroke="{colore}" stroke-width="7" stroke-linecap="round"/><polygon points="{pt(D, B, E_)}" fill="#111"/>'
            f'<polygon points="{pt(A, B, C, D)}" fill="none" stroke="#111" stroke-width="5" stroke-linejoin="round"/><path d="M880 60L716 206" stroke="#111" stroke-width="5"/></g></svg>')

# ------------------------------------------------------------------ pagine
def home():
    volo = [  # solo figure intere: sagoma, x, y (centro, in % della scena), x, y su telefono, altezza (vh), profondità
        ('cavallo', 14.5, 53.5, 16, 50.5, 45, 1.15, ''), ('tira', 85, 23, 82, 17.5, 25, .8, ''), ('torre', 87, 51, 88, 56, 38, 1.25, ''),
        ('calcio', 17, 21, 0, 0, 22, .65, 'solo-largo'),
    ]
    v = ''.join(f'<span class="volante {c}" data-x="{x}" data-y="{y}" data-sx="{sx}" data-sy="{sy}" data-p="{p}" style="--h:{h}">{sagoma(n)}</span>' for n, x, y, sx, sy, h, p, c in volo)
    alt = {'masciarone': .5, 'immaginando-utoya': .66, 'gen': .5, 'open-the-windows': .56, 'chapeau': .52}
    att = ''.join(f'<div class="attore" data-giu="{.022 if o["id"] == "gen" else round(alt[o["id"]] * .085, 3)}" style="--h:{alt[o["id"]]}">{sagoma(o["id"])}</div>' for i, o in enumerate(SPET))
    tit = ''.join(f'''<article class="titolo-spettacolo" data-i="{i}" style="--n:{max(len(w) for w in o["titolo"].split())}"><p class="genere">{e(o["genere"])}</p><h2 class="soffia"><a href="{o["id"]}.html">{e(o["titolo"])}</a></h2><p class="frase">“{e(o["frase_breve"])}”</p><a class="striscia" href="{o["id"]}.html" aria-label="Scopri {e(o["titolo"])}">Scopri lo spettacolo</a></article>''' for i, o in enumerate(SPET))
    H = S['home']
    gruppo = ''.join(f'<a class="ritratto" href="{m["id"]}.html" style="--c:{m["colore"]};--i:{i}">{g.pala((i * 2) % 5, m["colore"], i)}{sagoma(m["id"], pigra=True)}<span><b>{e(m["vento"])}</b>{e(m["nome"])}</span></a>' for i, m in enumerate(MEMBRI))
    prato = ''.join(f'<a class="gioco" href="{o["id"]}.html">{sagoma(o["sagoma"], pigra=True)}<span><b>{e(o["titolo"])}</b>{e(o["eta"])}</span></a>' for o in (INF[1], INF[2], INF[0]))
    labs = ''.join(f'<li><a href="{l["id"]}.html"><span class="nome">{e(l["titolo"])}</span><span>{e(l["breve"])}</span></a></li>' for l in LAB)
    corpo = f'''
<section class="palco" data-n="{len(SPET)}" aria-label="Collettivo Vento">
  <div class="scena">
    <i class="metro"></i>
    <h1 class="nascosto">Collettivo Vento</h1>
    <div class="ruota">{att}</div>
    {pezzo_logo('girandola', 2000, 1200, 'pale')}
    {pezzo_logo('anello', 1600, 900, 'anello')}
    <div class="volanti" aria-hidden="true">{v}</div>
    <div class="apertura">
      <p class="domanda soffia" data-ritardo="900">{e(H['domanda'])}</p>
      <div class="apertura-testo"><p>{e(H['intro'])}<br>{e(H['parole'])}</p>
      <button class="soffio" type="button"><svg viewBox="0 0 48 34" aria-hidden="true"><path d="M3 11h25c8 0 8-9 2-9-4 0-5 3-4 5M3 18h36c8 0 8 10 1 10-4 0-5-3-4-5M3 25h20c7 0 7 8 1 8-3 0-4-2-3-4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg><span>Soffia nel microfono</span></button></div>
    </div>
    <div class="titoli">{tit}</div>
  </div>
</section>
<section class="manifesto">
  <h2>{''.join(f'<span class="soffia riga">{e(r)}</span>' for r in H['manifesto'])}</h2>
  <div><p>{e(H['manifesto_testo'])}</p><p><a href="chi-siamo.html">Chi siamo</a></p></div>
</section>
<section class="gruppo" aria-label="La rosa dei venti, i membri del collettivo"><div class="gruppo-fila">{gruppo}</div></section>
<section class="prato">
  <h2 class="soffia">Infanzia - Adolescenza</h2>
  <blockquote><p>“{e(S['infanzia_citazione'].split('. La ')[0])}.”</p></blockquote>
  <div class="giochi">{prato}</div>
  <p class="centro"><a class="striscia" href="infanzia-adolescenza.html">Il nostro lavoro con l’infanzia</a></p>
</section>
<section class="labs-home">
  <h2 class="soffia">Laboratori</h2>
  <ul class="righe">{labs}</ul>
</section>
{blocco_date(breve=True)}
'''
    pagina('index', '', corpo)

def quando(d):
    a = datetime.date.fromisoformat(d['data']); s = f'{a.day} {MESI[a.month - 1]}'
    if d.get('fine'):
        b = datetime.date.fromisoformat(d['fine']); s = f'{a.day}-{b.day} {MESI[b.month - 1]}' if a.month == b.month else f'{s} - {b.day} {MESI[b.month - 1]}'
    return s

def riga_data(d):
    o = TUTTO.get(d['titolo']); nome = o['titolo'] if o else d['titolo']
    t = f'<a href="{d["titolo"]}.html">{e(nome)}</a>' if o else e(nome)
    sotto = f'<small>{e(d["citta"])}</small>' if d['luogo'] and d['citta'] else ''  # senza il nome del luogo, la citta' prende il suo posto
    return (f'<li data-fine="{d.get("fine", d["data"])}"><time datetime="{d["data"]}">{quando(d)}<small>{d["data"][:4]}</small></time><span class="cosa">{t}<small>{e(d["tipo"])}</small></span>'
            f'<span class="dove">{e(d["luogo"] or d["citta"])}{sotto}</span></li>')

def blocco_date(breve):
    oggi = datetime.date.today().isoformat()
    fut = [d for d in DATE if d.get('fine', d['data']) >= oggi]
    vuoto = f'<p class="vuoto"{" hidden" if fut else ""}>Le nuove date stanno arrivando. Intanto seguici su <a href="{S["instagram"]}" target="_blank" rel="noopener">Instagram</a> o iscriviti alla <a href="newsletter.html">newsletter</a>.</p>'
    lista = f'<ul class="date" data-date="prossime">{"".join(riga_data(d) for d in fut)}</ul>'
    if breve:
        return f'<section class="date-home"><h2 class="soffia">Prossimi appuntamenti</h2>{lista}{vuoto}<p><a href="prossimi-appuntamenti.html">Tutte le date</a></p></section>'
    return lista + vuoto

def testa(titolo, testo='', sag='', colore='#ffc21f', pala=0, cls=''):
    d = f'<div class="testa-figura">{g.pala(pala, colore)}{sagoma(sag, extra="data-molla")}</div>' if sag else ''
    return f'<section class="testa {cls} {"con-figura" if sag else ""}"><div class="testa-testo"><h1 class="soffia">{e(titolo)}</h1>{testo}</div>{d}</section>'

def bussola():
    pt = lambda gr, r: (250 + r * math.sin(math.radians(gr)), 250 - r * math.cos(math.radians(gr)))
    s = '<circle cx="250" cy="250" r="176" fill="none" stroke="#111" stroke-width="2.4" stroke-dasharray="17 9 24 11 14 10" stroke-linecap="round"/>'
    for k in range(32):
        a, b = pt(k * 11.25, 166 if k % 4 else 154), pt(k * 11.25, 173)
        s += f'<path d="M{a[0]:.1f} {a[1]:.1f}L{b[0]:.1f} {b[1]:.1f}" stroke="#111" stroke-width="{1.4 if k % 4 else 3}" stroke-linecap="round"/>'
    for m in MEMBRI:
        x, y = pt(m['gradi'], 200)
        anc = 'middle' if m['gradi'] in (0, 180) else ('start' if m['gradi'] < 180 else 'end')
        px, py = pt(m['gradi'], 176)
        s += (f'<a href="#{m["id"]}" data-vento="{m["id"]}" aria-label="{m["vento"]}, {e(m["nome"])}"><circle cx="{px:.1f}" cy="{py:.1f}" r="9" fill="{m["colore"]}" stroke="#111" stroke-width="2.4"/>'
              f'<text x="{x:.1f}" y="{y + 6 + (-6 if m["gradi"] == 0 else 0):.1f}" text-anchor="{anc}">{m["vento"]}</text></a>')
    ago = f'<svg class="ago" viewBox="-40 0 580 500" aria-hidden="true"><polygon points="250,92 268,250 250,262 232,250" fill="var(--c,#e8402a)" stroke="#111" stroke-width="2.4" stroke-linejoin="round"/><path d="{g.pastello([(232, 254), (250, 266), (268, 254), (250, 392)], 80, 7, 5, 2)}" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round"/><polygon points="232,252 250,264 268,252 250,398" fill="none" stroke="#111" stroke-width="2.4" stroke-linejoin="round"/><circle cx="250" cy="252" r="13" fill="#111"/></svg>'
    return f'<svg class="bussola" viewBox="-40 0 580 500" role="img" aria-label="Rosa dei venti con i membri del collettivo">{s}</svg>{ago}'

def chi_siamo():
    T = S['chi_siamo']
    rosa = ''.join(f'''<article class="vento-membro" id="{m["id"]}" data-gradi="{m["gradi"]}" style="--c:{m["colore"]}">
<a class="ritratto grande-r" href="{m["id"]}.html" tabindex="-1" aria-hidden="true">{g.pala((i * 2) % 5, m["colore"], i)}{sagoma(m["id"], pigra=True)}</a>
<div><h3><span class="soffia vento-nome">{e(m["vento"])}</span></h3><p class="poesia">{e(m["poesia"])}</p><p><a class="striscia" href="{m["id"]}.html">{e(m["nome"])}</a></p></div></article>''' for i, m in enumerate(MEMBRI))
    corpo = testa('Chi siamo') + f'''
<section class="racconto"><p class="attacco">{e(T[0])}</p><div class="colonne">{paragrafi(T[1:])}</div></section>
<section class="rosa"><h2 class="soffia">La rosa dei venti</h2><div class="rosa-griglia"><div class="rosa-bussola"><div class="quadrante">{bussola()}</div></div><div class="rosa-lista">{rosa}</div></div></section>'''
    pagina('chi-siamo', 'Chi siamo', corpo, 'chi-siamo')

def membri():
    for i, m in enumerate(MEMBRI):
        k = f'membri/{["isabella-covelli", "davide-isai-fontani", "giacomo-liva", "myriam-nissim", "veronica-solari", "alessandro-tommasi", "manila-tunesi"].index(m["id"]) + 1:02d}'
        pr, su = MEMBRI[i - 1], MEMBRI[(i + 1) % len(MEMBRI)]
        insc = ''.join(f'<li><a href="{x}.html">{e(TUTTO[x]["titolo"])}</a></li>' for x in m['in_scena'])
        fd = f'<figcaption>Foto di {e(m["foto_di"])}</figcaption>' if m.get('foto_di') else ''
        corpo = f'''
<article class="biografia" style="--c:{m['colore']}">
  <figure class="bio-foto"><div class="bio-pala">{g.pala((i * 2) % 5, m['colore'], i)}</div>{foto(k, m['nome'], sizes='(max-width:900px) 90vw, 40vw', pigra=False)}{fd}</figure>
  <div class="bio-testo"><p class="genere"><a href="chi-siamo.html#{m['id']}">{e(m['vento'])}</a></p><h1 class="soffia">{e(m['nome'])}</h1><p class="poesia">{e(m['poesia'])}</p>{paragrafi(m['bio'])}
  {f'<h2>Nel collettivo</h2><ul class="insieme">{insc}</ul>' if insc else ''}</div>
</article>
<nav class="due-venti" aria-label="Altri membri"><a href="{pr['id']}.html" style="--c:{pr['colore']}"><small>{e(pr['nome'])}</small><b>{e(pr['vento'])}</b></a><a href="{su['id']}.html" style="--c:{su['colore']}"><small>{e(su['nome'])}</small><b>{e(su['vento'])}</b></a></nav>'''
        pagina(m['id'], m['nome'], corpo, 'chi-siamo', m['bio'][0])

def elenco_opere(lista):
    s = ''
    for i, o in enumerate(lista):
        k = f'{o["id"]}/01'
        s += f'''<li><a class="locandina" href="{o['id']}.html" style="--c:{o['colore']}"><span class="locandina-foto taglio-{i % 4}">{foto(k, '', sizes='(max-width:900px) 92vw, 60vw')}</span><span class="locandina-testo"><small>{e(o['genere'])}</small><b class="soffia">{e(o['titolo'])}</b>{f'<i>{e(o["sottotitolo"])}</i>' if o.get('sottotitolo') else ''}</span></a></li>'''
    return f'<ul class="locandine">{s}</ul>'

def spettacoli():
    pagina('spettacoli', 'Spettacoli', testa('Spettacoli', f'<div class="intro">{paragrafi(S["spettacoli"])}</div>', 'torre', '#ff8a1f', 1) + elenco_opere(SPET), 'spettacoli', S['spettacoli'][0])

def opera(o, lista, sez):
    i = lista.index(o); n = lista[(i + 1) % len(lista)]
    sag = o.get('sagoma', o['id'])
    di = f'<cite>{e(o["frase_di"])}</cite>' if o.get('frase_di') else ''
    va = TUTTO.get(o.get('vedi_anche', ''))
    corpo = f'''
<article class="opera{' quieto' if o.get('quieto') else ''}" style="--c:{o['colore']}">
  <section class="testa con-figura opera-testa"><div class="testa-testo"><p class="genere">{e(o['genere'])}{f", {e(o['eta'])}" if o.get('eta') else ''}</p><h1 class="soffia">{e(o.get('titolo_breve', o['titolo']))}</h1>{f'<p class="sottotitolo">{e(o["sottotitolo"])}</p>' if o.get('sottotitolo') else ''}{'<p class="sottotitolo">Progetto scolastico</p>' if o.get('titolo_breve') else ''}{bottoni(o)}</div>
  <div class="testa-figura">{g.pala(i * 2 % 5, o['colore'], i)}{sagoma(sag, extra="data-molla")}</div></section>
  <blockquote class="frase-grande"><p>“{e(o['frase'])}”</p>{di}</blockquote>
  {filo(galleria(o['id'])[0:], o['titolo'], o.get('foto_di'))}
  <section class="corpo-opera"><div class="testo">{paragrafi(o['testo'])}{f'<p><a href="{va["id"]}.html">{e("Vai al progetto scolastico" if va["sezione"] == "infanzia" else "Vai allo spettacolo")}</a></p>' if va else ''}</div><aside><h2>Crediti</h2>{elenco_dati(o['crediti'])}</aside></section>
  {stampa(o)}
</article>
<a class="prossimo" href="{n['id']}.html" style="--c:{n['colore']}"><small>Prosegui con</small><b class="soffia">{e(n.get('titolo_breve', n['titolo']))}</b>{sagoma(n.get('sagoma', n['id']), pigra=True)}</a>'''
    pagina(o['id'], o['titolo'], corpo, sez, o['testo'][0])

def infanzia():
    voci = ''.join(f'''<li><a class="gioco-riga" href="{o['id']}.html" style="--c:{o['colore']}"><span class="gioco-figura">{g.pala((i * 2 + 1) % 5, o['colore'], i)}{sagoma(o['sagoma'], pigra=True)}</span><span class="gioco-testo"><b class="soffia">{e(o['titolo'])}</b><span>{e(o['genere'])}, {e(o['eta'])}</span></span></a></li>''' for i, o in enumerate(INF))
    corpo = testa('Infanzia - Adolescenza', cls='su-prato') + f'''
<section class="citazione-prato"><blockquote><p>“{e(S['infanzia_citazione'])}”</p></blockquote></section>
<section class="racconto"><div class="colonne due">{paragrafi(S['infanzia'])}</div></section>
<ul class="giochi-lista">{voci}</ul>'''
    pagina('infanzia-adolescenza', 'Infanzia - Adolescenza', corpo, 'infanzia-adolescenza', S['infanzia'][0])

def laboratori():
    voci = ''
    for i, l in enumerate(LAB):
        fig = disegno(l['disegno'], l['colore']) if l.get('disegno') else foto(f'{l["id"]}/01', '', sizes='(max-width:900px) 92vw, 45vw')
        voci += f'''<li><a class="lab-riga" href="{l['id']}.html" style="--c:{l['colore']}"><span class="lab-figura {'dis' if l.get('disegno') else f'taglio-{i % 4}'}">{fig}</span><span class="lab-testo"><b class="soffia">{e(l['titolo'])}</b><span>{e(l['breve'])}</span><small>A cura di {e(l['cura'])}</small></span></a></li>'''
    pagina('laboratori', 'Laboratori', testa('Laboratori', f'<div class="intro">{paragrafi(S["laboratori"])}</div>', 'mani', '#2bb5e6', 3) + f'<ul class="lab-lista">{voci}</ul>', 'laboratori', S['laboratori'][0])
    for i, l in enumerate(LAB):
        n = LAB[(i + 1) % len(LAB)]
        fig = f'<div class="lab-disegno">{disegno(l["disegno"], l["colore"])}</div>' if l.get('disegno') else filo(galleria(l['id']), l['titolo'])
        riv = f'<section class="rivolto"><h2>A chi è rivolto?</h2><p>{e(l["rivolto"])}</p></section>' if l.get('rivolto') else ''
        corpo = f'''
<article class="opera lab" style="--c:{l['colore']}">
  <section class="testa lab-testa"><div class="testa-testo"><h1 class="soffia">{e(l['titolo'])}</h1>{f'<p class="sottotitolo">{e(l["sottotitolo"])}</p>' if l.get('sottotitolo') else ''}<p class="sottotitolo minore">{e(l['breve'])}</p>{bottoni(l)}</div></section>
  {riv}{fig}
  <section class="corpo-opera"><div class="testo">{paragrafi(l['testo'])}</div><aside><h2>Come funziona</h2>{elenco_dati(l['dettagli'])}<p><a href="contatti.html">Chiedi informazioni</a></p></aside></section>
  {stampa(l)}
</article>
<a class="prossimo" href="{n['id']}.html" style="--c:{n['colore']}"><small>Prosegui con</small><b class="soffia">{e(n['titolo'])}</b></a>'''
        pagina(l['id'], l['titolo'], corpo, 'laboratori', l['testo'][0])

def appuntamenti():
    oggi = datetime.date.today().isoformat(); anni = {}
    for d in reversed([d for d in DATE if d.get('fine', d['data']) < oggi]):
        anni.setdefault(d['data'][:4], []).append(d)
    arch = ''.join(f'<h3>{a}</h3><ul class="date passate">{"".join(riga_data(d) for d in v)}</ul>' for a, v in anni.items())
    corpo = testa('Prossimi appuntamenti', f'<div class="intro"><p>{e(S["appuntamenti"])}</p></div>', 'immaginando-utoya', '#2bb5e6', 0, 'bassa') + f'''
<section class="agenda">{blocco_date(False)}</section>
<section class="agenda archivio"><h2 class="soffia">Dove siamo passati</h2>{arch}</section>'''
    pagina('prossimi-appuntamenti', 'Prossimi appuntamenti', corpo, 'prossimi-appuntamenti', S['appuntamenti'])

def altre():
    pagina('contatti', 'Contatti', testa('Contatti', f'''<div class="intro"><p>{e(S['contatti'])}</p></div>
<p class="recapiti"><a href="mailto:{S['email']}">{S['email'].replace('@', '<wbr>@')}</a><a href="tel:{S['telefono'].replace(' ', '')}">{S['telefono']}</a><a href="{S['instagram']}" target="_blank" rel="noopener">{S['instagram_nome']}</a></p>''', 'velo', '#e8402a', 1), 'contatti', S['contatti'])
    pagina('newsletter', 'Newsletter', testa('Newsletter', f'''<div class="intro"><p>{e(S['newsletter'])}</p></div>
<form class="iscrizione" data-email="{S['email']}"><label for="posta">La tua email</label><div><input id="posta" name="email" type="email" autocomplete="email" required placeholder="nome@esempio.it"><button class="striscia" type="submit">Iscriviti</button></div><p class="esito" role="status">Si apre la tua posta con la richiesta già scritta: ti basta premere invia.</p><p>Usiamo il tuo indirizzo solo per la newsletter: i dettagli sono nella pagina <a href="privacy.html">Privacy</a>.</p></form>''', 'basco', '#b9d93f', 3), 'newsletter', S['newsletter'])
    pagina('404', 'Pagina non trovata', testa('Volata via', '<div class="intro"><p>Il vento ha portato altrove questa pagina.</p><p><a class="striscia" href="index.html">Torna all’inizio</a></p></div>', 'cavallo', '#ffc21f', 0))

def con_link(t):
    """testo con i link scritti [cosi'](indirizzo)"""
    def link(m):
        fuori = ' target="_blank" rel="noopener"' if m[2].startswith('http') else ''
        return f'<a href="{m[2]}"{fuori}>{m[1]}</a>'
    return re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, e(t))

def legale():
    L = dati('legale')
    for nome in ('privacy', 'termini'):
        p = L[nome]
        voci = ''.join(f'<section><h2>{e(t)}</h2><div>{"".join(f"<p>{con_link(x)}</p>" for x in righe)}</div></section>' for t, righe in p['sezioni'])
        pagina(nome, p['titolo'], testa(p['titolo'], f'<div class="intro"><p>{e(p["intro"])}</p></div>', cls='bassa') + f'<div class="legale">{voci}<p class="data">Aggiornato il {L["aggiornato"]}.</p></div>', '', p['intro'])

home(); chi_siamo(); membri(); spettacoli(); infanzia(); laboratori(); appuntamenti(); altre(); legale()
for o in SPET: opera(o, SPET, 'spettacoli')
for o in INF: opera(o, INF, 'infanzia-adolescenza')
(R / 'favicon.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="150 170 660 640"><style>.carta{{fill:#fff}}</style>{g.pale(COLORI)}{g.inchiostro("girandola")}</svg>')
print(len(list(R.glob('*.html'))), 'pagine generate')
