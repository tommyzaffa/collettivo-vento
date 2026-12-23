#!/usr/bin/env python3
"""Trasforma girandola e anello del logo in immagini: il browser le fa ruotare senza ridisegnarle, quindi senza scatti.
   Da rilanciare solo se cambiano i colori degli spettacoli (serve Google Chrome).   python3 tools/build_logo.py"""
import json, pathlib, subprocess, sys, tempfile
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from PIL import Image
import girandola as g

R = pathlib.Path(__file__).resolve().parent.parent
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
colori = [o['colore'] for o in json.loads((R / 'content/spettacoli.json').read_text()) if o['sezione'] == 'spettacoli']
PEZZI = {  # nome: (contenuto, viewBox, larghezze)
    'girandola': (g.pale(colori) + g.inchiostro('girandola'), '145 145 720 720', (2000, 1200, 200)),
    'anello': (g.inchiostro('anello'), '0 0 1000 1000', (1600, 900, 240)),
}
(R / 'images/logo').mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as t:
    t = pathlib.Path(t)
    for nome, (dentro, vb, larghezze) in PEZZI.items():
        (t / 'l.html').write_text(f'<style>*{{margin:0}}body{{background:transparent}}.carta{{fill:#fff}}</style><svg xmlns="http://www.w3.org/2000/svg" width="2000" height="2000" viewBox="{vb}">{dentro}</svg>')
        subprocess.run([CHROME, '--headless=new', f'--user-data-dir={t / "p"}', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=2000,2000',
                        '--default-background-color=00000000', f'--screenshot={t / "l.png"}', (t / 'l.html').as_uri()], check=True, capture_output=True, timeout=60)
        im = Image.open(t / 'l.png').convert('RGBA')
        bordo = max(max(im.crop(b).getchannel('A').getextrema()) for b in ((0, 0, 2000, 4), (0, 1996, 2000, 2000), (0, 0, 4, 2000), (1996, 0, 2000, 2000)))
        assert bordo == 0, f'{nome}: il disegno tocca il bordo'
        for w in larghezze:
            f = R / f'images/logo/{nome}-{w}.webp'; im.resize((w, w), Image.LANCZOS).save(f, quality=88, method=6, alpha_quality=95); print(f.name, f.stat().st_size // 1024, 'KB')
