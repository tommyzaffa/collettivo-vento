/* Collettivo Vento
   Un solo vento muove tutto: girandola, lettere, sagome e foto stese.
   Lo alimentano il cursore, lo scorrimento, la pressione prolungata e, se si vuole, il microfono. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const liscio = t => (t = lim(t, 0, 1), t * t * (3 - 2 * t));
  const caso = (a, b) => a + Math.random() * (b - a);
  const verso = (dt, k) => 1 - Math.exp(-dt * k);

  /* ------------------------------------------------------------ il vento */
  const V = {
    v: 0, giri: 0, angolo: 0, spinta: 0, tenuto: false, mic: 0, mx: 0, my: 0,
    soffia(f) { if (!calmo) this.spinta += f; },
    frame(dt, t) {
      if (calmo) { this.v = .2; return; }
      const brezza = .17 + .07 * Math.sin(t * .5) + .05 * Math.sin(t * 1.7);
      let meta = brezza;
      if (this.tenuto) meta = 2.3;
      if (this.mic > .05) meta = Math.max(meta, this.mic);
      this.v += (meta - this.v) * verso(dt, meta > this.v ? 4 : 1.35);
      this.v = lim(this.v + this.spinta, -3, 3); this.spinta = 0;
      const g = 16 + 460 * Math.max(0, Math.abs(this.v) - .12);
      this.giri += (g - this.giri) * verso(dt, g > this.giri ? 3.2 : .6);
      this.angolo += this.giri * dt;
    }
  };
  let px = 0, py = 0, primo = true;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    if (!primo) V.soffia(lim((e.clientX - px) * .0021, -.2, .2) + Math.sign(e.clientX - px || 1) * Math.min(.05, Math.abs(e.clientY - py) * .0007));
    primo = false; px = e.clientX; py = e.clientY;
    V.mx = px / innerWidth - .5; V.my = py / innerHeight - .5;
  }, { passive: true });

  /* ------------------------------------------------------------ segni e carta nell'aria */
  const tela = $('#vento'), pen = tela.getContext('2d');
  const COL = ['#e8402a', '#ffc21f', '#2f49d8', '#2bb5e6', '#ff8a1f', '#b9d93f'];
  const aria = { w: 0, h: 0, vis: 0, base: 0, sporca: false, p: [] };
  function misuraTela() {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    aria.w = tela.offsetWidth; aria.h = tela.offsetHeight;
    tela.width = aria.w * d; tela.height = aria.h * d; pen.setTransform(d, 0, 0, d, 0, 0);
    const n = aria.w < 760 ? 26 : 54;
    aria.p = Array.from({ length: n }, (_, i) => ({ x: caso(-50, aria.w), y: caso(0, aria.h), z: caso(.45, 1.35), f: caso(0, 7), carta: i % 3 === 0, c: COL[i % 6], g: caso(0, 6), l: caso(12, 34), s: caso(6, 13) }));
  }
  function frameTela(dt, t) {
    if (calmo) return;
    const f = Math.abs(V.v), segno = V.v < 0 ? -1 : 1;
    const meta = Math.max(aria.base, lim((f - .42) * 1.1, 0, .9));
    aria.vis += (meta - aria.vis) * verso(dt, 3);
    if (aria.vis < .015) { if (aria.sporca) { pen.clearRect(0, 0, aria.w, aria.h); aria.sporca = false; } return; }
    pen.clearRect(0, 0, aria.w, aria.h); aria.sporca = true; pen.lineCap = 'round';
    for (const p of aria.p) {
      const vx = (26 + 620 * f) * p.z * segno, onda = Math.sin(p.f + p.x * .0045 + t * .8), vy = onda * (12 + 60 * f);
      p.x += vx * dt; p.y += vy * dt; p.g += dt * (1 + f * 7) * p.z;
      if (p.x > aria.w + 160) { p.x = -caso(20, 150); p.y = caso(0, aria.h); } else if (p.x < -170) { p.x = aria.w + caso(20, 120); p.y = caso(0, aria.h); }
      pen.globalAlpha = aria.vis * (p.carta ? 1 : .75);
      if (p.carta) {
        const k = Math.cos(p.g), s = p.s * p.z;
        pen.save(); pen.translate(p.x, p.y); pen.rotate(p.g * .6); pen.scale(1, k);
        pen.fillStyle = k > 0 ? p.c : '#fff'; pen.strokeStyle = '#111'; pen.lineWidth = 1.3;
        pen.beginPath(); pen.moveTo(-s, -s * .8); pen.lineTo(s * .9, -s); pen.lineTo(s, s * .7); pen.lineTo(-s * .8, s); pen.closePath(); pen.fill(); pen.stroke(); pen.restore();
      } else {
        const l = (p.l + 120 * f) * p.z, a = vy / (Math.abs(vx) + 30);
        pen.strokeStyle = '#111'; pen.lineWidth = 1.1 + p.z * .9;
        pen.beginPath(); pen.moveTo(p.x, p.y); pen.quadraticCurveTo(p.x - segno * l * .5, p.y - l * a * .5 + 3 * p.z, p.x - segno * l, p.y - l * a); pen.stroke();
      }
    }
    pen.globalAlpha = 1;
  }

  /* ------------------------------------------------------------ lettere
     entrata e uscita le esegue il compositore del browser: restano fluide anche mentre si scorre */
  const MOLLA = window.CSS && CSS.supports('transition-timing-function', 'linear(0, 1)') ? 'linear(0, .2 8%, .6 18%, .92 28%, 1.06 38%, 1.07 46%, 1.02 60%, .996 76%, 1)' : 'cubic-bezier(.2,1.3,.4,1)';
  // i titoli aspettano il loro carattere: altrimenti comparirebbero due volte, prima con quello di riserva
  const caratteri = Promise.race([Promise.all(['700 1em Bitter', 'italic 700 1em Bitter'].map(f => document.fonts ? document.fonts.load(f).catch(() => 0) : 0)), new Promise(r => setTimeout(r, 1500))]);
  class Lettere {
    constructor(el) {
      this.el = el; this.l = []; this.anim = []; this.dentro = this.visibile = this.sveglio = false; this.q = !!el.closest('.quieto');
      const giro = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), testi = [];
      while (giro.nextNode()) testi.push(giro.currentNode);
      for (const n of testi) {
        if (!n.data.trim()) continue;
        const vero = document.createElement('span'), finto = document.createElement('span');
        vero.className = 'nascosto'; vero.textContent = n.data; finto.setAttribute('aria-hidden', 'true');
        n.data.split(/(\s+)/).forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) return finto.append(' ');
          const p = document.createElement('span'); p.className = 'p';
          for (const c of w) {
            const s = document.createElement('span'); s.className = 'l'; s.textContent = c; p.append(s);
            this.l.push({ s, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, f: caso(0, 6) });
          }
          finto.append(p);
        });
        n.replaceWith(vero, finto);
      }
    }
    ferma() { this.anim.forEach(a => a.cancel()); this.anim = []; this.riposa(); }
    riposa() { this.sveglio = false; this.el.classList.remove('mossa'); for (const l of this.l) { l.x = l.y = l.a = l.vx = l.vy = l.va = 0; l.s.style.transform = ''; } }
    entra(ritardo = 0) {
      this.ferma(); this.dentro = true; this.el.classList.add('pronta');
      if (calmo) return;
      const passo = Math.min(34, 550 / this.l.length);
      this.anim = this.l.map((l, i) => l.s.animate(this.q
        ? [{ transform: 'translateX(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }]
        : [{ transform: `translate(${-caso(110, 280)}px,${caso(-80, 45)}px) rotate(${-caso(25, 80)}deg)`, opacity: 0 }, { opacity: 1, offset: .35 }, { transform: 'none', opacity: 1 }],
        { duration: this.q ? 700 : 1000, delay: ritardo * 1000 + i * passo, easing: this.q ? 'cubic-bezier(.2,.8,.2,1)' : MOLLA, fill: 'backwards' }));
    }
    via() {
      this.ferma(); this.dentro = false; if (calmo) return;
      this.anim = this.l.map((l, i) => l.s.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(170px,-12px) rotate(14deg)', opacity: 0 }], { duration: 230, delay: i * 7, easing: 'cubic-bezier(.5,0,1,.6)', fill: 'both' }));
    }
    // il tremolio segue cursore, pressione e soffio; mentre si scorre le lettere stanno ferme
    frame(dt, t) {
      if (calmo || !this.visibile || !this.dentro) return;
      const libero = V.tenuto || V.mic > .05 || (conMouse && !S.scorre), forza = libero ? Math.max(0, Math.abs(V.v) - .38) * Math.sign(V.v) * (this.q ? .12 : 1) : 0;
      if (!forza && !this.sveglio) return;
      if (!this.sveglio) { this.sveglio = true; this.el.classList.add('mossa'); }
      let moto = 0;
      for (let i = 0; i < this.l.length; i++) {
        const l = this.l[i], onda = .55 + .45 * Math.sin(t * 7 - i * .55 + l.f * .3);
        const ta = forza * 15 * onda, tx = forza * 5 * onda, ty = -Math.abs(forza) * 7 * onda;
        l.vx += ((tx - l.x) * 105 - l.vx * 12.5) * dt; l.vy += ((ty - l.y) * 105 - l.vy * 12.5) * dt; l.va += ((ta - l.a) * 95 - l.va * 9.5) * dt;
        l.x += l.vx * dt; l.y += l.vy * dt; l.a += l.va * dt;
        moto = Math.max(moto, Math.abs(l.vx), Math.abs(l.vy), Math.abs(l.va), Math.abs(l.a));
        l.s.style.transform = `translate(${l.x.toFixed(2)}px,${l.y.toFixed(2)}px) rotate(${l.a.toFixed(2)}deg)`;
      }
      if (!forza && moto < .08) this.riposa();
    }
  }

  /* ------------------------------------------------------------ scorrimento: resta quello del dispositivo, qui si misura soltanto */
  const S = {
    ultimo: 0, fino: 0, scorre: false,
    vai: y => scrollTo({ top: y, behavior: calmo ? 'instant' : 'smooth' }),
    frame(dt, ora) {
      const y = scrollY, d = Math.abs(y - this.ultimo); this.ultimo = y;
      if (d > .5) this.fino = ora + 180;
      this.scorre = ora < this.fino;
      if (d > 1 && d < 400) V.soffia(Math.min(.07, d * .0009 * dt * 60));
    }
  };
  const blocca = si => html.classList.toggle('bloccata', si);

  /* ------------------------------------------------------------ palco: il logo diventa ruota degli spettacoli, poi torna logo
     la posizione insegue lo scorrimento con una piccola inerzia: niente scatti con dita, rotelle e trackpad */
  function Palco(sez, lettere) {
    const scena = $('.scena', sez), metro = $('.metro', sez), pale = $('.pale', sez), anello = $('.anello', sez), ruota = $('.ruota', sez), apertura = $('.apertura', sez);
    const attori = $$('.attore', sez).map(el => ({ el, img: $('img', el), giu: +el.dataset.giu, p: 0, vp: 0, acceso: null }));
    const volanti = $$('.volante', sez).map((el, i) => ({ el, img: $('img', el), i, x: +el.dataset.x, y: +el.dataset.y, sx: +el.dataset.sx, sy: +el.dataset.sy, p: +el.dataset.p, e: 1, ve: 0, att: .25 + i * .13, pronto: false, vivo: null }));
    const titoli = $$('.titolo-spettacolo', sez).map(el => ({ el, l: lettere.get($('.soffia', el)) }));
    const O = 505, P = [[433, 188, 570, 297], [779, 340, 744, 495], [710, 765, 554, 741], [370, 792, 305, 630], [168, 498, 291, 372]].map(([ax, ay, bx, by]) => {
      let phi = Math.atan2(by - ay, bx - ax); if (phi < 0) phi += Math.PI * 2;
      const mx = (ax + bx) / 2 - O, my = (ay + by) / 2 - O, c = Math.cos(-phi), s = Math.sin(-phi);
      return { t: -phi * 180 / Math.PI, x: mx * c - my * s, y: mx * s + my * c };
    });
    P[4].t = P[4].t > -200 ? P[4].t - 360 : P[4].t;
    const N = P.length, INIZIO = 1.05, PASSO = .95, FINE = INIZIO + (N - 1) * PASSO + .5, TOT = FINE + 1.1;
    sez.style.setProperty('--schermi', TOT + 1);
    const riposo = y => y < .36 ? Math.min(y, 0) : y < FINE + .4 ? INIZIO + PASSO * lim(Math.round((y - INIZIO) / PASSO), 0, N - 1) : Math.max(y, FINE + 1);
    let presa = 4.2, m = {}, attivo = -1, avvio = null, coda = 0, visibile = true, pos = null;
    for (const v of volanti) { (v.img.decode ? v.img.decode() : Promise.resolve()).catch(() => 0).then(() => v.pronto = true); v.el.style.opacity = 0; }
    attori.forEach(a => a.img.decode && a.img.decode().catch(() => 0));

    function misura() {
      const w = scena.clientWidth, h = metro.offsetHeight, H = (sez.offsetHeight - scena.offsetHeight) / TOT;
      if (w === m.w && h === m.h && H === m.H) return; // la barra di Safari che va e viene non sposta nulla
      const st = w < 760 || w / h < .9, u = st ? Math.min(h * .61, w * 1.4) : Math.min(h * .98, w * .7), G = 2.02 * u, L = Math.min(h * (st ? .42 : .8), w * (st ? .86 : .93)) / .9;
      m = { w, h, H, st, u, G, L, lato: .72 * G, cx: w * .5, cy: h * (st ? .345 : .5), xa: w * (st ? .5 : .72), ya: h * (st ? .8 : .745), top: sez.offsetTop };
      pale.style.width = pale.style.height = m.lato + 'px'; anello.style.width = anello.style.height = L + 'px';
      scena.style.setProperty('--u', u + 'px');
      attori.forEach((a, i) => { a.el.style.transform = `rotate(${-P[i].t}deg) translate(${P[i].x * G / 1000}px,${P[i].y * G / 1000 + u * a.giu}px)`; });
      volanti.forEach(v => { const mw = v.img.offsetWidth / 2 + 12; v.px = lim(w * (st ? v.sx : v.x) / 100, mw, w - mw); v.py = h * (st ? v.sy : v.y) / 100; });
    }
    function scegli(i) {
      if (i === attivo) return;
      const pr = titoli[attivo], nu = titoli[i]; attivo = i;
      titoli.forEach(x => x !== pr && x !== nu && x.el.classList.remove('attivo'));
      if (pr) { pr.l.via(); setTimeout(() => titoli[attivo] !== pr && pr.el.classList.remove('attivo'), calmo ? 0 : 300); }
      if (nu) { nu.el.classList.add('attivo'); nu.l.visibile = true; nu.l.entra(pr ? .14 : .05); }
      if (pr || nu) V.soffia(.4);
    }
    misura();
    const oss = new IntersectionObserver(r => { visibile = r[r.length - 1].isIntersecting; }); oss.observe(sez);
    let fase = 0;
    const tieni = e => { if (fase < .3 && !e.target.closest('a,button')) V.tenuto = true; };
    const lascia = () => { V.tenuto = false; };
    scena.addEventListener('pointerdown', tieni); addEventListener('pointerup', lascia); addEventListener('pointercancel', lascia);
    const mic = Microfono($('.soffio', sez));

    return {
      misura,
      frame(dt, t) {
        const y = scrollY - m.top, meta = y / m.H;
        html.classList.toggle('sul-palco', meta < TOT);
        if (!visibile) { pos = null; aria.base = 0; return; }
        // mentre si scorre segue il dito; appena ci si ferma si assesta sulla scena piu' vicina, cosi' nessuno resta a meta' del bordo
        const dove = S.scorre ? meta : riposo(meta); presa = S.scorre ? Math.min(10.5, presa + dt * 26) : Math.max(4.2, presa - dt * 40);
        if (pos === null || calmo || Math.abs(meta - pos) > 2.5) pos = riposo(meta); else { pos += (dove - pos) * verso(dt, presa); if (Math.abs(dove - pos) < .0003) pos = dove; }
        const A = fase = lim(pos / .95, 0, 1), U = liscio(pos - FINE), E1 = liscio(A), E = E1 * (1 - U), K = A * (1 - U);
        aria.base = .62 * (1 - lim(A * 1.4, 0, 1)) + .45 * U;
        const r = lim((pos - INIZIO) / PASSO, 0, N - 1), i0 = Math.floor(r), i1 = Math.min(N - 1, i0 + 1), f = liscio((r - i0 - .22) / .78), q = i0 + f;
        // all'inizio comanda il vento, poi lo scorrimento, alla fine di nuovo il vento
        if (A > .001) { if (!avvio) avvio = { da: V.angolo, a: P[0].t + 360 * Math.ceil((V.angolo - P[0].t) / 360 - .12) }; V.angolo = avvio.da; } else avvio = null;
        coda = U > 0 ? coda + V.giri * dt * U : 0; if (U === 1) coda %= 360;
        const soffio = lim(V.v - .2, -1.5, 1.5), T = mix(P[i0].t, P[i1].t, f);
        const ang = avvio ? mix(avvio.da, avvio.a, E1) + (T - P[0].t) + (Math.sin(t * 1.3) * .5 + soffio * 1.2) * E + coda : V.angolo;
        const g = m.G / 1000, hx = m.xa - mix(P[i0].x, P[i1].x, f) * g, hy = m.ya - mix(P[i0].y, P[i1].y, f) * g, cy = mix(m.cy, m.h * .52, U);
        const s = Math.pow(m.L / m.G, 1 - E), x = mix(m.cx, hx, E), yy = mix(cy, hy, E);
        pale.style.transform = `translate3d(${(x - m.lato / 2).toFixed(2)}px,${(yy - m.lato / 2).toFixed(2)}px,0) rotate(${ang.toFixed(3)}deg) scale(${s.toFixed(4)})`;
        ruota.style.transform = `translate3d(${x.toFixed(2)}px,${yy.toFixed(2)}px,0) rotate(${ang.toFixed(3)}deg) scale(${s.toFixed(4)})`;
        anello.style.transform = `translate3d(${(m.cx - m.L / 2).toFixed(2)}px,${(cy - m.L / 2).toFixed(2)}px,0) rotate(${(soffio * 3.2 - K * 40).toFixed(2)}deg) scale(${(1 + K * 1.5).toFixed(4)})`;
        anello.style.opacity = (1 - lim(K * 2.1, 0, 1)).toFixed(3);
        apertura.style.opacity = (1 - lim(A * 3.2, 0, 1)).toFixed(3); apertura.style.transform = `translate3d(${(A * m.w * .5).toFixed(1)}px,0,0)`; apertura.classList.toggle('via', A > .33);

        // in scena c'è solo chi sta sulla pala in alto: i vicini non spuntano a metà dai bordi
        attori.forEach((a, i) => {
          const su = A > .55 && U < .05 && Math.abs(q - i) < .6 ? 1 : 0;
          if (calmo) a.p = su; else { a.vp += ((su - a.p) * 130 - a.vp * (su ? 14 : 23)) * dt; a.p = Math.max(0, a.p + a.vp * dt); }
          const acceso = a.p > .015; if (acceso !== a.acceso) { a.acceso = acceso; a.img.style.opacity = acceso ? 1 : 0; }
          if (!acceso) return;
          const ond = calmo ? 0 : Math.sin(t * 1.6 + i) * .8 + soffio * (i === 1 ? .8 : 3);
          a.img.style.transform = `translate3d(-50%,0,0) rotate(${ond.toFixed(2)}deg) scale(${a.p.toFixed(4)})`;
        });
        volanti.forEach((v, i) => {
          if (v.pronto && v.att > 0) v.att -= dt;
          if (v.att <= 0 && (v.e || v.ve)) { if (calmo) v.e = v.ve = 0; v.ve += ((0 - v.e) * 26 - v.ve * 6.4) * dt; v.e += v.ve * dt; if (Math.abs(v.e) + Math.abs(v.ve) < 1e-4) v.e = v.ve = 0; }
          const vivo = v.att <= 0 && A < .98; if (vivo !== v.vivo) { v.vivo = vivo; v.el.style.opacity = vivo ? 1 : 0; }
          if (!vivo) return;
          const fuga = Math.pow(A, 1.25), w = lim(V.v - .2, -2, 2);
          const X = v.px - v.e * m.w * 1.1 - V.mx * 34 * v.p + w * (m.st ? 6 : 18) * v.p + fuga * m.w * 1.5 * (.7 + v.p * .4);
          const Y = v.py + v.e * m.h * (i % 2 ? .35 : -.3) - V.my * 22 * v.p + (calmo ? 0 : Math.sin(t * (.8 + i * .13) + i * 2) * 7 * v.p) - fuga * m.h * (.12 + .22 * (i % 3));
          const R = (calmo ? 0 : Math.sin(t * (.7 + i * .1) + i) * 1.6) + w * (5 + i % 3 * 2) - v.e * 70 + fuga * (i % 2 ? 70 : 38);
          v.el.style.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0) rotate(${R.toFixed(2)}deg)`;
        });
        scegli(A > .8 && U < .05 ? Math.round(q) : -1);
      },
      via() { oss.disconnect(); mic.via(); V.tenuto = false; removeEventListener('pointerup', lascia); removeEventListener('pointercancel', lascia); aria.base = 0; html.classList.remove('sul-palco'); }
    };
  }

  /* ------------------------------------------------------------ soffiare davvero: l'audio resta nel dispositivo */
  function Microfono(b) {
    const et = $('span', b); let flusso, ctx, vivo = false;
    const spegni = () => { vivo = false; V.mic = 0; flusso && flusso.getTracks().forEach(x => x.stop()); ctx && ctx.close(); flusso = ctx = null; b.classList.remove('ascolta'); };
    const clic = async () => {
      if (vivo) { spegni(); et.textContent = 'Soffia nel microfono'; return; }
      try {
        flusso = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 1024;
        const basso = ctx.createBiquadFilter(); basso.type = 'lowpass'; basso.frequency.value = 500;
        ctx.createMediaStreamSource(flusso).connect(basso); basso.connect(an);
        const d = new Float32Array(an.fftSize); vivo = true; b.classList.add('ascolta'); et.textContent = 'Soffia adesso';
        (function senti() {
          if (!vivo) return;
          an.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x;
          const r = Math.sqrt(s / d.length); V.mic = mix(V.mic, r > .03 ? lim((r - .02) * 16, 0, 3) : 0, .25);
          requestAnimationFrame(senti);
        })();
      } catch (_) { spegni(); et.textContent = 'Tieni premuta la girandola'; V.soffia(1.6); }
    };
    b.addEventListener('click', clic);
    return { via: spegni };
  }

  /* ------------------------------------------------------------ foto stese al filo */
  function Filo(sez) {
    const sc = $('.filo-scorri', sez), pista = $('.filo-pista', sez), corda = $('.corda path', sez);
    const foto = $$('.stesa', sez).map((el, i) => ({ el, a: 0, va: 0, f: i * 1.3, k: caso(30, 44) })), q = sez.closest('.quieto') ? .3 : 1;
    let vis = false, ult = sc.scrollLeft, preso = false, x0 = 0, s0 = 0, mosso = 0, vel = 0, inerzia = false, lx = 0, lt = 0;
    function misura() {
      const w = pista.scrollWidth, y = 52; let d = `M-20 20`, x = -20;
      foto.forEach(f => {
        const l = f.el.offsetLeft, r = l + f.el.offsetWidth, a = l + f.el.offsetWidth * .15, b = r - f.el.offsetWidth * .15;
        d += `Q${(x + a) / 2} ${y + 13} ${a} ${y}Q${(a + b) / 2} ${y + 6} ${b} ${y}`; x = b;
      });
      corda.setAttribute('d', d + `Q${(x + w) / 2} ${y + 12} ${w + 20} 18`);
    }
    misura();
    const oss = new IntersectionObserver(r => { vis = r[0].isIntersecting; if (vis) V.soffia(.5 * q); }); oss.observe(sez);
    sc.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; preso = true; mosso = 0; inerzia = false; x0 = lx = e.clientX; s0 = sc.scrollLeft; lt = e.timeStamp; vel = 0; });
    const muovi = e => { if (!preso) return; const d = e.clientX - x0; mosso = Math.max(mosso, Math.abs(d)); if (mosso > 4) sc.classList.add('preso'); sc.scrollLeft = s0 - d; const dt = Math.max(8, e.timeStamp - lt); vel = mix(vel, (lx - e.clientX) / dt * 1000, .4); lx = e.clientX; lt = e.timeStamp; };
    const molla = () => { if (!preso) return; preso = false; sc.classList.remove('preso'); vel = lim(vel, -2400, 2400); inerzia = Math.abs(vel) > 60; };
    addEventListener('pointermove', muovi); addEventListener('pointerup', molla);
    sc.addEventListener('click', e => { if (mosso > 4) { e.preventDefault(); e.stopPropagation(); mosso = 0; } }, true);
    return {
      misura,
      frame(dt, t) {
        if (!vis) return;
        if (inerzia) { sc.scrollLeft += vel * dt; vel *= Math.exp(-dt * 2.6); if (Math.abs(vel) < 20) inerzia = false; }
        const d = (sc.scrollLeft - ult) / Math.max(dt, .008); ult = sc.scrollLeft;
        if (calmo) return;
        for (const f of foto) {
          const meta = ((V.v - .1) * 7 * (.65 + .35 * Math.sin(t * 2.1 + f.f)) * -1 + lim(d * .006, -11, 11)) * q;
          f.va += ((meta - f.a) * f.k - f.va * 3.1) * dt; f.a += f.va * dt;
          f.el.style.transform = `translateZ(0) rotate(${f.a.toFixed(3)}deg)`;
        }
      },
      via() { oss.disconnect(); removeEventListener('pointermove', muovi); removeEventListener('pointerup', molla); }
    };
  }

  /* ------------------------------------------------------------ rosa dei venti */
  function Rosa(sez) {
    const ago = $('.ago', sez), segni = new Map($$('[data-vento]', sez).map(a => [a.dataset.vento, a]));
    const voci = $$('.vento-membro', sez).map(el => ({ el, id: el.id, g: +el.dataset.gradi, c: getComputedStyle(el).getPropertyValue('--c'), y: 0, fig: $('.grande-r', el), fondo: 0, alta: 1, k: 1 }));
    const bussola = $('.rosa-bussola', sez); let orlo = 0, stretto = false;
    let a = -40, va = 0, meta = 0, qui = null, su = 0, giu = 0;
    const misura = () => { const r = sez.getBoundingClientRect(); su = r.top + scrollY; giu = su + r.height; stretto = innerWidth <= 760; orlo = bussola.offsetHeight + 22;
      voci.forEach(v => { v.fig.style.transform = ''; v.k = 1; const b = v.el.getBoundingClientRect(), f = v.fig.getBoundingClientRect(); v.y = b.top + b.height / 2 + scrollY; v.fondo = f.bottom + scrollY; v.alta = f.height * 1.1; }); };
    const scegli = v => {
      if (v === qui) return; qui = v; V.soffia(.5);
      segni.forEach((s, k) => s.classList.toggle('qui', k === v.id));
      meta = a + ((v.g - a) % 360 + 540) % 360 - 180; ago.style.setProperty('--c', v.c);
    };
    segni.forEach((s, k) => s.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const el = document.getElementById(k); S.vai(el.getBoundingClientRect().top + scrollY - (innerWidth < 760 ? innerHeight * .32 : 0)); }));
    misura();
    return {
      misura,
      frame(dt, t) {
        const y = scrollY, h = innerHeight; if (y > giu || y + h < su) return;
        const c = y + h * (innerWidth < 760 ? .62 : .5); let best = voci[0];
        for (const v of voci) if (Math.abs(v.y - c) < Math.abs(best.y - c)) best = v;
        scegli(best);
        // su telefono la bussola resta in alto: i ritratti si ripiegano prima di finirci sotto, cosi' non vengono mai tagliati
        if (stretto) for (const v of voci) { const k = lim((v.fondo - y - orlo) / v.alta, 0, 1); if (k !== v.k) { v.k = k; v.fig.style.transform = `scale(${k.toFixed(4)})`; } }
        if (calmo) a = meta; else { va += ((meta - a) * 38 - va * 4.4) * dt; a += va * dt; }
        ago.style.transform = `rotate(${(a + (calmo ? 0 : Math.sin(t * 2.3) * 1.4 + (V.v - .2) * 7)).toFixed(2)}deg)`;
      }, via() {}
    };
  }

  /* ------------------------------------------------------------ sagome a molla */
  function Molla(img) {
    let e = 1, ve = 0, a = 0, va = 0, pronto = calmo; const q = img.closest('.quieto') ? .3 : 1;
    img.style.opacity = calmo ? 1 : 0;
    (img.decode ? img.decode() : Promise.resolve()).catch(() => 0).then(() => setTimeout(() => { pronto = true; }, 260));
    return {
      frame(dt, t) {
        if (!pronto || calmo) return;
        img.style.opacity = 1;
        ve += ((0 - e) * 48 - ve * 8.2) * dt; e += ve * dt;
        const meta = (lim(V.v - .2, -2, 2) * 6 + Math.sin(t * 1.1) * .9) * q; va += ((meta - a) * 60 - va * 6) * dt; a += va * dt;
        img.style.transform = `translate(${(-e * innerWidth * .5 * q - V.mx * 16 * q).toFixed(1)}px,${(-e * 60 - V.my * 10 * q).toFixed(1)}px) rotate(${(a - e * 45 * q).toFixed(2)}deg)`;
      }, via() {}
    };
  }

  /* ------------------------------------------------------------ bordi dello schermo: prendono il colore della sezione che toccano */
  const Bordi = {
    su: $('.bordo.su'), giu: $('.bordo.giu'), vento: $('#vento'), meta: $('meta[name=theme-color]'), zone: [], fine: 0, prima: 0,
    misura() {
      const tinta = el => [null, '::before'].map(p => getComputedStyle(el, p).backgroundColor).find(c => c && c !== 'rgba(0, 0, 0, 0)');
      this.fine = html.scrollHeight;
      // il footer vale anche oltre la fine della pagina: li' Safari rimbalza
      this.zone = $$('.testa,.prato,.citazione-prato,.lab-testa,.prossimo,.sipario-fondo').map(el => { const b = el.getBoundingClientRect(); return [b.top + scrollY, el.matches('.sipario-fondo') ? 1e7 : b.bottom + scrollY, tinta(el)]; }).filter(z => z[2]);
    },
    a(y) { const z = this.zone.find(z => y >= z[0] && y < z[1]); return z ? z[2] : '#fff'; },
    frame() {
      const y = S.ultimo, h = innerHeight, c = testata.classList, menu = html.classList.contains('menu-aperto') && innerWidth < 500 && '#ffc21f';
      // Safari sfuma ogni cambio in un decimo di secondo: si parte prima, tanto piu' quanto si scorre veloci
      const avanti = Math.max(-h * .7, Math.min(h * .7, (y - this.prima) * 6)); this.prima = y;
      const cima = this.a(Math.max(0, y + avanti) + 3), s = menu || (c.contains('piena') && !c.contains('su') ? '#fff' : cima), g = menu || this.a(y + h - 3 + avanti);
      if (s !== this.cs) { this.su = this.tingi(this.su, this.cs = s); this.meta.content = s; }
      if (g !== this.cg) this.giu = this.tingi(this.giu, this.cg = g);
      // il colore del documento si vede solo nei rimbalzi: in fondo e' quello del footer, in cima quello della testa
      const sotto = y + h > this.fine - h ? this.a(1e6) : y < 60 ? cima : '#fff';
      if (sotto !== this.cr) html.style.backgroundColor = this.cr = sotto;
      // il vento si ferma dove comincia il footer: altrimenti si vedrebbe nel rimbalzo
      const piede = this.zone[this.zone.length - 1][0] - y, taglio = piede < h ? `inset(0 0 calc(100% - ${Math.max(0, piede).toFixed(0)}px) 0)` : '';
      if (taglio !== this.ct) this.vento.style.clipPath = this.ct = taglio;
    },
    // Safari legge il colore una volta sola per elemento: per cambiarlo serve una striscia nuova
    tingi(vecchia, c) { const n = vecchia.cloneNode(); n.style.backgroundColor = c; vecchia.replaceWith(n); return n; }
  };

  /* ------------------------------------------------------------ vita della pagina */
  let moduli = [], scritte = [], occhio;
  const cambi = new ResizeObserver(() => rimisura());
  const giraLogo = $('.testata-logo .gira');
  function accendi() {
    const main = $('main');
    const mappa = new Map();
    occhio = new IntersectionObserver(r => r.forEach(x => { const l = mappa.get(x.target); l.visibile = x.isIntersecting; if (x.isIntersecting && !l.dentro && !l.mano) l.entra((+x.target.dataset.ritardo || 0) / 1000); }), { rootMargin: '0px 0px -8% 0px' });
    const o = occhio;
    $$('.soffia').forEach(el => {
      let l = el._l; if (!l) { l = el._l = new Lettere(el); }
      l.mano = !!el.closest('.titoli'); mappa.set(el, l); scritte.push(l); if (!l.mano) caratteri.then(() => o === occhio && o.observe(el));
    });
    const palco = $('.palco', main);
    if (palco) moduli.push(Palco(palco, mappa));
    $$('.filo', main).forEach(s => moduli.push(Filo(s)));
    const rosa = $('.rosa', main); if (rosa) moduli.push(Rosa(rosa));
    $$('[data-molla]', main).forEach(i => moduli.push(Molla(i)));
    const oggi = new Date().toLocaleDateString('sv');
    $$('[data-date=prossime]', main).forEach(u => { $$('li', u).forEach(li => li.dataset.fine < oggi && li.remove()); const v = u.nextElementSibling; if (v && v.classList.contains('vuoto')) v.hidden = !!u.children.length; });
    prepara(); S.ultimo = scrollY; Bordi.misura(); cambi.disconnect(); cambi.observe(main);
  }
  // le figure piu' in basso si preparano una alla volta quando la pagina e' ferma, non mentre ci si scorre sopra
  async function prepara() {
    const mio = $('main');
    await attendi(1200);
    for (const i of $$('.sagoma[loading=lazy]', mio)) {
      while (S.scorre) await attendi(300);
      if (!mio.isConnected) return;
      i.loading = 'eager'; if (i.decode) await i.decode().catch(() => 0); await attendi(60);
    }
  }
  function spegni() { moduli.forEach(m => m.via && m.via()); moduli = []; scritte = []; occhio && occhio.disconnect(); }

  /* ------------------------------------------------------------ cambio pagina: la girandola si chiude e si riapre */
  const sip = $('.sipario'), penna = sip.getContext('2d'), TINTE = sip.dataset.colori.split(','), scorta = new Map();
  let viaggio = 0;
  const dolce = t => (t = lim(t, 0, 1), t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2), attendi = ms => new Promise(r => setTimeout(r, ms));
  function sipario(dur, passo, posa) {
    const W = sip.offsetWidth, H = sip.offsetHeight, d = Math.min(devicePixelRatio || 1, 1.5), R = Math.hypot(W, H) * .5 / Math.cos(Math.PI / 5) + 60;
    sip.width = W * d; sip.height = H * d; sip.style.visibility = 'visible'; if (calmo) dur = passo = 1;
    return new Promise(fatto => {
      const inizio = performance.now();
      (function quadro(ora) {
        const t = ora - inizio; penna.setTransform(1, 0, 0, 1, 0, 0); penna.clearRect(0, 0, sip.width, sip.height); penna.lineJoin = 'round'; penna.lineWidth = 3; penna.strokeStyle = '#111';
        TINTE.forEach((c, i) => {
          const { giro, scala, via } = posa(dolce((t - i * passo) / dur), R), m = (72 * (i + .5) - 90) * Math.PI / 180, a = -36.4 * Math.PI / 180, r = R * scala;
          if (r < 1) return;
          penna.setTransform(d, 0, 0, d, (W / 2 + Math.cos(m) * via) * d, (H / 2 + Math.sin(m) * via) * d); penna.rotate(m + giro);
          penna.beginPath(); penna.moveTo(0, 0); penna.lineTo(r * Math.cos(a), r * Math.sin(a)); penna.lineTo(r * 1.24, 0); penna.lineTo(r * Math.cos(-a), r * Math.sin(-a)); penna.closePath(); penna.fillStyle = c; penna.fill(); penna.stroke();
        });
        t < dur + passo * 4 ? requestAnimationFrame(quadro) : fatto();
      })(inizio);
    });
  }
  const chiudi = () => sipario(560, 24, k => ({ giro: -4 * (1 - k), scala: k, via: 0 }));
  const apri = () => sipario(680, 20, (k, R) => ({ giro: .66 * k, scala: 1, via: R * 1.3 * k })).then(() => { sip.style.visibility = ''; });
  const prendi = u => { if (!scorta.has(u)) scorta.set(u, fetch(u).then(r => { if (!r.ok) throw r; return r.text(); }).catch(e => { scorta.delete(u); throw e; })); return scorta.get(u); };
  async function naviga(url, indietro) {
    const io = ++viaggio, dest = new URL(url, location.href), u = dest.pathname + dest.search;
    if (!indietro) { history.replaceState({ y: scrollY }, ''); }
    chiudiMenu(); testata.classList.add('sotto-chiusi'); blocca(true); V.soffia(2);
    try {
      const [testo] = await Promise.all([prendi(u), chiudi()]);
      if (io !== viaggio) return;
      const doc = new DOMParser().parseFromString(testo, 'text/html'), nuovo = $('main', doc); if (!nuovo) throw 0;
      spegni();
      if (!indietro) history.pushState({ y: 0 }, '', dest.href);
      document.title = doc.title; const de = $('meta[name=description]'), dn = $('meta[name=description]', doc); if (de && dn) de.content = dn.content;
      $('main').replaceWith(document.adoptNode(nuovo));
      const att = $('.menu>li>a[aria-current]', doc);
      $$('.menu>li>a').forEach(a => att && a.dataset.sez === att.dataset.sez ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
      const anc = dest.hash && document.getElementById(dest.hash.slice(1));
      scrollTo({ top: indietro ? (history.state && history.state.y) || 0 : anc ? anc.getBoundingClientRect().top + scrollY : 0, behavior: 'instant' });
      testata.classList.remove('su'); const fd = $('.fondo-domanda'); fd._l.ferma(); fd._l.dentro = false; fd.classList.remove('pronta'); // riparte nascosta, come alla prima visita
     
      accendi();
      nuovo.tabIndex = -1; nuovo.style.outline = 'none'; nuovo.focus({ preventScroll: true });
      blocca(false);
      // prima si preparano le immagini in vista, poi si apre: cosi' l'apertura non inciampa
      await Promise.race([Promise.all($$('.testa .sagoma,.pale,.anello,.bio-foto img', nuovo).map(i => i.decode ? i.decode().catch(() => 0) : 0)), attendi(450)]);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      await apri();
    } catch (_) { if (io === viaggio) location.href = dest.href; }
  }
  const interno = a => a && a.origin === location.origin && !a.target && !a.hasAttribute('data-file') && /(\.html|\/)$/.test(a.pathname) && location.protocol !== 'file:';
  document.addEventListener('pointerover', e => { const a = e.target.closest && e.target.closest('a[href]'); if (interno(a) && a.pathname !== location.pathname) prendi(a.pathname).catch(() => 0); });
  addEventListener('popstate', () => { if (location.pathname !== quiSono) { quiSono = location.pathname; naviga(location.href, true); } });
  let quiSono = location.pathname; history.scrollRestoration = 'manual';

  /* ------------------------------------------------------------ testata e menu */
  const testata = $('.testata'), tasto = $('.apri-menu');
  function chiudiMenu() { html.classList.remove('menu-aperto'); tasto.setAttribute('aria-expanded', 'false'); tasto.firstElementChild.textContent = 'Menu'; blocca(false); }
  tasto.addEventListener('click', () => {
    if (html.classList.contains('menu-aperto')) return chiudiMenu();
    html.classList.add('menu-aperto'); tasto.setAttribute('aria-expanded', 'true'); tasto.firstElementChild.textContent = 'Chiudi'; blocca(true); V.soffia(1.2);
    setTimeout(() => Bordi.cs = Bordi.cg = null, 600); // a cassetto fermo Safari rilegge i bordi
  });
  $('#menu').addEventListener('pointerleave', () => testata.classList.remove('sotto-chiusi'));
  $('#menu').addEventListener('focusin', () => testata.classList.remove('sotto-chiusi'));
  let yt = 0;
  addEventListener('scroll', () => {
    const y = scrollY; if (Math.abs(y - yt) < 8) return;
    testata.classList.toggle('su', y > yt && y > 160 && !html.classList.contains('menu-aperto'));
    testata.classList.toggle('piena', y > 160 && !(html.classList.contains('sul-palco'))); yt = y;
  }, { passive: true });

  /* ------------------------------------------------------------ finestre: foto e video */
  const lente = $('.lente'), film = $('.proiezione'); let serie = [], quale = 0;
  const mostra = (i, d = 1) => {
    quale = (i + serie.length) % serie.length; const im = $('img', lente), da = $('img', serie[quale]);
    im.src = serie[quale].dataset.foto; im.alt = da ? da.alt : '';
    if (!calmo) im.animate([{ transform: `translateX(${-34 * d}vw) rotate(${-14 * d}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.2,1.25,.4,1)' });
    $$('.prec,.succ', lente).forEach(b => b.hidden = serie.length < 2); V.soffia(.7 * d);
  };
  const chiudiFinestre = d => d.close();
  [lente, film].forEach(d => {
    $('.chiudi', d).addEventListener('click', () => chiudiFinestre(d));
    d.addEventListener('click', e => { if (e.target === d || e.target.tagName === 'FIGURE') chiudiFinestre(d); });
    d.addEventListener('close', () => { blocca(false); if (d === film) $('div', film).replaceChildren(); });
  });
  $('.prec', lente).addEventListener('click', () => mostra(quale - 1, -1));
  $('.succ', lente).addEventListener('click', () => mostra(quale + 1));
  lente.addEventListener('keydown', e => { if (e.key === 'ArrowRight') mostra(quale + 1); if (e.key === 'ArrowLeft') mostra(quale - 1, -1); });

  /* ------------------------------------------------------------ clic e modulo */
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const f = e.target.closest('[data-foto]');
    if (f) { serie = $$('[data-foto]', f.closest('.filo')); blocca(true); lente.showModal(); return mostra(serie.indexOf(f)); }
    const v = e.target.closest('[data-video]');
    if (v) {
      e.preventDefault(); blocca(true);
      const i = document.createElement('iframe'); i.src = `https://www.youtube-nocookie.com/embed/${v.dataset.video}?autoplay=1&rel=0`; i.allow = 'autoplay; fullscreen; encrypted-media'; i.allowFullscreen = true; i.title = 'Video dello spettacolo'; i.referrerPolicy = 'strict-origin-when-cross-origin';
      $('div', film).replaceChildren(i); film.showModal(); return;
    }
    const a = e.target.closest('a[href]');
    if (!interno(a)) return;
    e.preventDefault();
    if (a.pathname === location.pathname) { const el = a.hash && document.getElementById(a.hash.slice(1)); chiudiMenu(); return S.vai(el ? el.getBoundingClientRect().top + scrollY : 0); }
    quiSono = a.pathname; naviga(a.href);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && html.classList.contains('menu-aperto')) { chiudiMenu(); tasto.focus(); } });
  document.addEventListener('submit', e => {
    const m = e.target.closest('.iscrizione'); if (!m) return; e.preventDefault();
    const c = `Ciao! Vorrei iscrivermi alla newsletter con questo indirizzo: ${m.email.value}`;
    location.href = `mailto:${m.dataset.email}?subject=${encodeURIComponent('Iscrizione alla newsletter')}&body=${encodeURIComponent(c)}`; V.soffia(2);
  });

  /* ------------------------------------------------------------ avvio */
  let tr; const rimisura = () => { clearTimeout(tr); tr = setTimeout(() => { if (tela.offsetWidth !== aria.w || Math.abs(tela.offsetHeight - aria.h) > 4) misuraTela(); moduli.forEach(m => m.misura && m.misura()); Bordi.misura(); }, 120); };
  addEventListener('resize', rimisura); addEventListener('load', rimisura); document.fonts && document.fonts.ready.then(rimisura);
  misuraTela(); accendi();
  if (location.hash) { const el = document.getElementById(location.hash.slice(1)); el && el.scrollIntoView(); }
  let prima = performance.now();
  (function giro(ora) {
    const dt = lim((ora - prima) / 1000, 0, 1 / 28), t = ora / 1000; prima = ora;
    S.frame(dt, ora); V.frame(dt, t);
    for (const m of moduli) m.frame(dt, t);
    for (const l of scritte) l.frame(dt, t);
    frameTela(dt, t); Bordi.frame();
    if (!testata.classList.contains('su')) giraLogo.style.transform = `rotate(${(V.angolo + S.ultimo * .12).toFixed(1)}deg)`;
    requestAnimationFrame(giro);
  })(prima);
  setTimeout(() => V.soffia(1.9), 500);
  // appiglio per le verifiche automatiche
  window.__vento = V;
})();
