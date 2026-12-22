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
    const d = Math.min(devicePixelRatio || 1, 1.75);
    aria.w = innerWidth; aria.h = innerHeight;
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

  /* ------------------------------------------------------------ lettere */
  class Lettere {
    constructor(el) {
      this.el = el; this.l = []; this.dentro = false; this.visibile = false; this.quiete = el.closest('.quieto') ? .12 : 1;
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
            this.l.push({ s, x: 0, y: 0, a: 0, o: 1, vx: 0, vy: 0, va: 0, f: caso(0, 6), att: 0 });
          }
          finto.append(p);
        });
        n.replaceWith(vero, finto);
      }
    }
    entra(ritardo = 0) {
      this.dentro = true; this.fuori = false; this.sveglio = true; this.el.classList.add('pronta');
      if (calmo) return;
      const passo = Math.min(.034, .55 / this.l.length), q = this.quiete < 1;
      this.l.forEach((l, i) => Object.assign(l, q
        ? { x: -26, y: 0, a: 0, o: 0, vx: 0, vy: 0, va: 0, att: ritardo + i * passo }
        : { x: -caso(120, 300), y: caso(-90, 50), a: caso(-85, -25), o: 0, vx: 0, vy: 0, va: 0, att: ritardo + i * passo }));
      this.scrivi();
    }
    via() { this.dentro = false; this.fuori = true; this.sveglio = true; this.l.forEach((l, i) => { l.att = i * .008; }); }
    scrivi() { for (const l of this.l) { l.s.style.transform = `translate(${l.x.toFixed(2)}px,${l.y.toFixed(2)}px) rotate(${l.a.toFixed(2)}deg)`; l.s.style.opacity = l.o; } }
    frame(dt, t) {
      if (calmo || !this.visibile || !(this.dentro || this.fuori)) return;
      const forza = Math.max(0, Math.abs(V.v) - .38) * Math.sign(V.v) * this.quiete;
      if (!forza && !this.sveglio) return;
      let moto = 0;
      for (let i = 0; i < this.l.length; i++) {
        const l = this.l[i];
        if (l.att > 0) { l.att -= dt; moto = 1; continue; }
        if (this.fuori) { l.vx += 5200 * dt; l.va += 500 * dt; l.x += l.vx * dt; l.a += l.va * dt; l.o = Math.max(0, l.o - dt * 5); moto = 1; continue; }
        const onda = .55 + .45 * Math.sin(t * 7 - i * .55 + l.f * .3);
        const ta = forza * 15 * onda, tx = forza * 5 * onda, ty = -Math.abs(forza) * 7 * onda;
        l.vx += ((tx - l.x) * 105 - l.vx * 12.5) * dt; l.vy += ((ty - l.y) * 105 - l.vy * 12.5) * dt; l.va += ((ta - l.a) * 95 - l.va * 9.5) * dt;
        l.x += l.vx * dt; l.y += l.vy * dt; l.a += l.va * dt; l.o = Math.min(1, l.o + dt * 7);
        moto = Math.max(moto, Math.abs(l.vx) + Math.abs(l.vy) + Math.abs(l.va) + Math.abs(l.x - tx) + Math.abs(l.a - ta));
      }
      this.sveglio = moto > .08;
      if (!this.sveglio && !forza && !this.fuori) for (const l of this.l) l.x = l.y = l.a = l.vx = l.vy = l.va = 0;
      this.scrivi();
    }
  }

  /* ------------------------------------------------------------ scorrimento morbido (solo con il mouse) */
  const S = {
    y: 0, meta: 0, va: false, ultimo: 0, vel: 0, fermo: false,
    max: () => html.scrollHeight - innerHeight,
    sinc() { this.y = this.meta = scrollY; this.va = false; },
    vai(y) { if (calmo || !conMouse) return scrollTo({ top: y, behavior: calmo ? 'instant' : 'smooth' }); this.y = scrollY; this.meta = lim(y, 0, this.max()); this.va = true; },
    frame(dt) {
      if (this.va) {
        if (Math.abs(scrollY - this.y) > 4) this.sinc();
        else {
          this.y += (this.meta - this.y) * verso(dt, 8.5);
          if (Math.abs(this.meta - this.y) < .4) { this.y = this.meta; this.va = false; }
          scrollTo({ top: this.y, behavior: 'instant' });
        }
      }
      const d = scrollY - this.ultimo; this.ultimo = scrollY;
      this.vel = mix(this.vel, d / Math.max(dt, .008), .25);
      if (Math.abs(d) > 1 && Math.abs(d) < 400) V.soffia(Math.min(.1, Math.abs(d) * .0011));
    }
  };
  addEventListener('wheel', e => {
    if (calmo || !conMouse || e.ctrlKey || S.fermo || Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.target.closest('#menu, dialog')) return;
    e.preventDefault();
    if (!S.va) S.sinc();
    S.meta = lim(S.meta + e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? innerHeight : 1), 0, S.max()); S.va = true;
  }, { passive: false });

  /* ------------------------------------------------------------ palco: il logo che diventa ruota degli spettacoli */
  function Palco(sez, lettere) {
    const scena = $('.scena', sez), pale = $('.pale', sez), anello = $('.anello', sez), ruota = $('.ruota', sez), apertura = $('.apertura', sez);
    const attori = $$('.attore', sez).map(el => ({ el, img: $('img', el), p: 0, vp: 0 }));
    const volanti = $$('.volante', sez).map((el, i) => ({ el, i, x: +el.dataset.x, y: +el.dataset.y, p: +el.dataset.p, e: 1, ve: 0, att: .25 + i * .13, pronto: false }));
    const titoli = $$('.titolo-spettacolo', sez).map(el => ({ el, l: lettere.get($('.soffia', el)) }));
    const strette = [[16, 58], [79, 17.5], [85, 60]];
    const O = 505, P = [[433, 188, 570, 297], [779, 340, 744, 495], [710, 765, 554, 741], [370, 792, 305, 630], [168, 498, 291, 372]].map(([ax, ay, bx, by]) => {
      let phi = Math.atan2(by - ay, bx - ax); if (phi < 0) phi += Math.PI * 2;
      const mx = (ax + bx) / 2 - O, my = (ay + by) / 2 - O, c = Math.cos(-phi), s = Math.sin(-phi);
      return { t: -phi * 180 / Math.PI, x: mx * c - my * s, y: mx * s + my * c };
    });
    P[4].t = P[4].t > -200 ? P[4].t - 360 : P[4].t;
    sez.style.setProperty('--passi', P.length);
    let m = {}, attivo = -1, avvio = null, visibile = true;
    for (const v of volanti) { const im = $('img', v.el); (im.decode ? im.decode() : Promise.resolve()).catch(() => 0).then(() => v.pronto = true); v.el.style.opacity = 0; }

    function misura() {
      const w = scena.clientWidth, h = scena.clientHeight, st = w < 760 || w / h < .9;
      const u = st ? Math.min(h * .61, w * 1.4) : Math.min(h * .98, w * .7), G = 2.02 * u, D = Math.min(h * (st ? .42 : .8), w * (st ? .86 : .93));
      const L = D / .9;
      m = { w, h, st, u, G, L, lato: .69 * G, cx: w * .5, cy: h * (st ? .345 : .5), xa: w * (st ? .5 : .72), ya: h * (st ? .8 : .745), vh: innerHeight };
      pale.style.width = pale.style.height = m.lato + 'px';
      anello.style.width = anello.style.height = L + 'px';
      scena.style.setProperty('--u', u + 'px');
      attori.forEach((a, i) => { a.el.style.transform = `rotate(${-P[i].t}deg) translate(${P[i].x * G / 1000}px,${P[i].y * G / 1000 + u * .022}px)`; });
    }
    function scegli(i) {
      if (i === attivo) return;
      const pr = titoli[attivo], nu = titoli[i]; attivo = i;
      titoli.forEach(x => x !== pr && x !== nu && x.el.classList.remove('attivo'));
      if (pr) { pr.l.via(); setTimeout(() => titoli[attivo] !== pr && pr.el.classList.remove('attivo'), calmo ? 0 : 260); }
      if (nu) { nu.el.classList.add('attivo'); nu.l.visibile = true; nu.l.entra(pr ? .16 : .05); }
      if (pr || nu) V.soffia(.55);
    }
    misura();
    const oss = new IntersectionObserver(r => { visibile = r[0].isIntersecting; }); oss.observe(sez);

    const tieni = e => { if (e.target.closest('a,button') || +sez.dataset.fase > .3) return; V.tenuto = true; };
    const lascia = () => { V.tenuto = false; };
    scena.addEventListener('pointerdown', tieni); addEventListener('pointerup', lascia); addEventListener('pointercancel', lascia);
    const mic = Microfono($('.soffio', sez));

    return {
      misura,
      frame(dt, t) {
        const y = -sez.getBoundingClientRect().top, A = lim(y / (m.vh * .95), 0, 1), E = liscio(A);
        sez.dataset.fase = A.toFixed(2);
        aria.base = visibile ? .62 * (1 - lim(A * 1.4, 0, 1)) : 0;
        html.classList.toggle('oltre', y > m.vh * .8);
        if (!visibile) return;
        const r = lim((y - m.vh * 1.05) / (m.vh * .95), 0, P.length - 1), i0 = Math.min(P.length - 1, Math.floor(r)), i1 = Math.min(P.length - 1, i0 + 1), f = liscio((r - i0 - .3) / .7), q = i0 + f;
        // all'inizio comanda il vento, poi lo scorrimento
        if (A > .001) {
          if (!avvio) avvio = { da: V.angolo, a: P[0].t + 360 * Math.ceil((V.angolo - P[0].t) / 360 - .12) };
        } else if (avvio) { avvio = null; }
        const dondola = Math.sin(t * 1.3) * .5 + lim(V.v - .2, -1.5, 1.5) * 1.6;
        const T = mix(P[i0].t, P[i1].t, f), ang = avvio ? mix(avvio.da, avvio.a, E) + (T - P[0].t) + dondola * E : V.angolo;
        if (avvio) V.angolo = avvio.da;
        const g = m.G / 1000, hx = m.xa - mix(P[i0].x, P[i1].x, f) * g, hy = m.ya - mix(P[i0].y, P[i1].y, f) * g;
        const s0 = m.L / m.G, s = Math.pow(s0, 1 - E), x = mix(m.cx, hx, E), yy = mix(m.cy, hy, E);
        pale.style.transform = `translate(${(x - m.lato / 2).toFixed(2)}px,${(yy - m.lato / 2).toFixed(2)}px) rotate(${ang.toFixed(3)}deg) scale(${s.toFixed(4)})`;
        ruota.style.transform = `translate(${x.toFixed(2)}px,${yy.toFixed(2)}px) rotate(${ang.toFixed(3)}deg) scale(${s.toFixed(4)})`;
        const an = lim(A * 2.1, 0, 1);
        anello.style.transform = `translate(${m.cx - m.L / 2}px,${m.cy - m.L / 2}px) rotate(${(lim(V.v - .2, -2, 2) * 3.2 - A * 40).toFixed(2)}deg) scale(${(1 + A * 1.5).toFixed(3)})`;
        anello.style.opacity = 1 - an; anello.style.visibility = an >= 1 ? 'hidden' : '';
        apertura.style.opacity = 1 - lim(A * 3.2, 0, 1); apertura.style.transform = `translateX(${(A * m.w * .5).toFixed(1)}px)`; apertura.style.visibility = A > .33 ? 'hidden' : '';

        attori.forEach((a, i) => {
          const meta = A > .52 + i * .05 ? 1 : 0;
          if (calmo) a.p = meta; else { a.vp += ((meta - a.p) * 120 - a.vp * 13) * dt; a.p += a.vp * dt; }
          const d = Math.abs(q - i), ond = calmo ? 0 : Math.sin(t * 1.6 + i) * .8 + lim(V.v - .2, -2, 2) * (i === 1 ? .8 : 3.4);
          a.img.style.visibility = a.p < .02 || (d > 2.2 && d < 2.8) ? 'hidden' : '';
          a.img.style.transform = `translateX(-50%) rotate(${ond.toFixed(2)}deg) scale(${Math.max(0, a.p).toFixed(3)})`;
        });
        volanti.forEach((v, i) => {
          if (v.pronto) { v.att -= dt; if (v.att <= 0) { if (calmo) v.e = 0; v.ve += ((0 - v.e) * 26 - v.ve * 6.4) * dt; v.e += v.ve * dt; v.el.style.opacity = 1; } }
          if (A > .98) { v.el.style.visibility = 'hidden'; return; }
          v.el.style.visibility = '';
          const [vx, vy] = m.st && strette[i] ? strette[i] : [v.x, v.y], w = lim(V.v - .2, -2, 2), fuga = Math.pow(A, 1.25);
          const X = m.w * vx / 100 - v.e * m.w * 1.1 - V.mx * 34 * v.p + w * 20 * v.p + fuga * m.w * 1.5 * (.7 + v.p * .4);
          const Y = m.h * vy / 100 + v.e * m.h * (i % 2 ? .35 : -.3) - V.my * 22 * v.p + (calmo ? 0 : Math.sin(t * (.8 + i * .13) + i * 2) * 7 * v.p) - fuga * m.h * (.12 + .22 * (i % 3));
          const R = (calmo ? 0 : Math.sin(t * (.7 + i * .1) + i) * 1.6) + w * (5 + i % 3 * 2) - v.e * 70 + fuga * (i % 2 ? 70 : 38);
          v.el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) rotate(${R.toFixed(2)}deg)`;
        });
        scegli(A > .8 ? Math.round(q) : -1);
      },
      via() { oss.disconnect(); mic.via(); V.tenuto = false; removeEventListener('pointerup', lascia); removeEventListener('pointercancel', lascia); aria.base = 0; html.classList.remove('oltre'); }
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
          f.el.style.transform = `rotate(${f.a.toFixed(3)}deg)`;
        }
      },
      via() { oss.disconnect(); removeEventListener('pointermove', muovi); removeEventListener('pointerup', molla); }
    };
  }

  /* ------------------------------------------------------------ rosa dei venti */
  function Rosa(sez) {
    const ago = $('.ago', sez), voci = $$('.vento-membro', sez), segni = new Map($$('[data-vento]', sez).map(a => [a.dataset.vento, a]));
    let a = -40, va = 0, meta = 0, qui = null;
    const scegli = v => {
      if (v === qui) return; qui = v; V.soffia(.5);
      segni.forEach((s, k) => s.classList.toggle('qui', k === v.id));
      const g = +v.dataset.gradi; meta = a + ((g - a) % 360 + 540) % 360 - 180;
      ago.style.setProperty('--c', getComputedStyle(v).getPropertyValue('--c'));
    };
    segni.forEach((s, k) => s.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const el = document.getElementById(k); S.vai(el.getBoundingClientRect().top + scrollY - (innerWidth < 760 ? innerHeight * .32 : 0)); }));
    return {
      frame(dt, t) {
        const r = sez.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
        const c = innerHeight * (innerWidth < 760 ? .62 : .5); let best = voci[0], bd = 1e9;
        for (const v of voci) { const b = v.getBoundingClientRect(), d = Math.abs((b.top + b.bottom) / 2 - c); if (d < bd) { bd = d; best = v; } }
        scegli(best);
        if (calmo) a = meta; else { va += ((meta - a) * 38 - va * 4.4) * dt; a += va * dt; }
        ago.setAttribute('transform', `rotate(${(a + (calmo ? 0 : Math.sin(t * 2.3) * 1.4 + (V.v - .2) * 7)).toFixed(2)} 250 252)`);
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

  /* ------------------------------------------------------------ vita della pagina */
  let moduli = [], scritte = [], occhio;
  const giraLogo = $('.testata-logo .gira');
  function accendi() {
    const main = $('main'), casa = main.dataset.pagina === 'index';
    html.classList.toggle('interna', !casa);
    const mappa = new Map();
    occhio = new IntersectionObserver(r => r.forEach(x => { const l = mappa.get(x.target); l.visibile = x.isIntersecting; if (x.isIntersecting && !l.dentro && !l.mano) l.entra((+x.target.dataset.ritardo || 0) / 1000); }), { rootMargin: '0px 0px -8% 0px' });
    $$('.soffia').forEach(el => {
      let l = el._l; if (!l) { l = el._l = new Lettere(el); }
      l.mano = !!el.closest('.titoli'); mappa.set(el, l); scritte.push(l); if (!l.mano) occhio.observe(el);
    });
    const palco = $('.palco', main);
    if (palco) moduli.push(Palco(palco, mappa));
    $$('.filo', main).forEach(s => moduli.push(Filo(s)));
    const rosa = $('.rosa', main); if (rosa) moduli.push(Rosa(rosa));
    $$('[data-molla]', main).forEach(i => moduli.push(Molla(i)));
    const oggi = new Date().toLocaleDateString('sv');
    $$('[data-date=prossime]', main).forEach(u => { $$('li', u).forEach(li => li.dataset.fine < oggi && li.remove()); const v = u.nextElementSibling; if (v && v.classList.contains('vuoto')) v.hidden = !!u.children.length; });
    S.sinc(); S.ultimo = scrollY;
  }
  function spegni() { moduli.forEach(m => m.via && m.via()); moduli = []; scritte = []; occhio && occhio.disconnect(); }

  /* ------------------------------------------------------------ cambio pagina: la girandola si chiude e si riapre */
  const sip = $('.sipario'), spicchi = $$('polygon', sip), scorta = new Map();
  let viaggio = 0;
  const anima = (fn, dur, passo, curva) => Promise.all(spicchi.map((p, i) => p.animate(fn(i), { duration: calmo ? 1 : dur, delay: calmo ? 0 : i * passo, easing: curva, fill: 'both' }).finished.catch(() => 0)));
  const chiudi = () => { sip.style.visibility = 'visible'; return anima(() => [{ transform: 'rotate(-230deg) scale(0)' }, { transform: 'rotate(0deg) scale(1)' }], 620, 26, 'cubic-bezier(.5,0,.25,1)'); };
  const apri = () => anima(i => { const a = (72 * (i + .5) - 90) * Math.PI / 180; return [{ transform: 'none' }, { transform: `translate(${Math.cos(a) * 1250}px,${Math.sin(a) * 1250}px) rotate(38deg)` }]; }, 760, 22, 'cubic-bezier(.6,0,.3,1)').then(() => { sip.style.visibility = ''; });
  const prendi = u => { if (!scorta.has(u)) scorta.set(u, fetch(u).then(r => { if (!r.ok) throw r; return r.text(); }).catch(e => { scorta.delete(u); throw e; })); return scorta.get(u); };
  async function naviga(url, indietro) {
    const io = ++viaggio, dest = new URL(url, location.href), u = dest.pathname + dest.search;
    if (!indietro) { history.replaceState({ y: scrollY }, ''); }
    chiudiMenu(); testata.classList.add('sotto-chiusi'); S.fermo = true; V.soffia(2);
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
      testata.classList.remove('su'); $('.fondo-domanda')._l.dentro = false;
      accendi();
      nuovo.tabIndex = -1; nuovo.style.outline = 'none'; nuovo.focus({ preventScroll: true });
      S.fermo = false; await apri();
    } catch (_) { if (io === viaggio) location.href = dest.href; }
  }
  const interno = a => a && a.origin === location.origin && !a.target && !a.hasAttribute('data-file') && /(\.html|\/)$/.test(a.pathname) && location.protocol !== 'file:';
  document.addEventListener('pointerover', e => { const a = e.target.closest && e.target.closest('a[href]'); if (interno(a) && a.pathname !== location.pathname) prendi(a.pathname).catch(() => 0); });
  addEventListener('popstate', () => { if (location.pathname !== quiSono) { quiSono = location.pathname; naviga(location.href, true); } });
  let quiSono = location.pathname; history.scrollRestoration = 'manual';

  /* ------------------------------------------------------------ testata e menu */
  const testata = $('.testata'), tasto = $('.apri-menu');
  function chiudiMenu() { html.classList.remove('menu-aperto'); tasto.setAttribute('aria-expanded', 'false'); tasto.firstElementChild.textContent = 'Menu'; S.fermo = false; }
  tasto.addEventListener('click', () => {
    if (html.classList.contains('menu-aperto')) return chiudiMenu();
    html.classList.add('menu-aperto'); tasto.setAttribute('aria-expanded', 'true'); tasto.firstElementChild.textContent = 'Chiudi'; S.fermo = true; V.soffia(1.2);
  });
  $('#menu').addEventListener('pointerleave', () => testata.classList.remove('sotto-chiusi'));
  $('#menu').addEventListener('focusin', () => testata.classList.remove('sotto-chiusi'));
  let yt = 0;
  addEventListener('scroll', () => {
    const y = scrollY; if (Math.abs(y - yt) < 8) return;
    testata.classList.toggle('su', y > yt && y > 160 && !html.classList.contains('menu-aperto'));
    testata.classList.toggle('piena', y > 160 && !($('.palco') && y < innerHeight * 5.6)); yt = y;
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
    d.addEventListener('close', () => { S.fermo = false; if (d === film) $('div', film).replaceChildren(); });
  });
  $('.prec', lente).addEventListener('click', () => mostra(quale - 1, -1));
  $('.succ', lente).addEventListener('click', () => mostra(quale + 1));
  lente.addEventListener('keydown', e => { if (e.key === 'ArrowRight') mostra(quale + 1); if (e.key === 'ArrowLeft') mostra(quale - 1, -1); });

  /* ------------------------------------------------------------ clic, modulo, font */
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const f = e.target.closest('[data-foto]');
    if (f) { serie = $$('[data-foto]', f.closest('.filo')); S.fermo = true; lente.showModal(); return mostra(serie.indexOf(f)); }
    const v = e.target.closest('[data-video]');
    if (v) {
      e.preventDefault(); S.fermo = true;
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
  const segnaFont = () => $$('.prova-font button').forEach(b => b.setAttribute('aria-pressed', b.dataset.font === html.dataset.font));
  $$('.prova-font button').forEach(b => b.addEventListener('click', () => { html.dataset.font = b.dataset.font; try { localStorage.setItem('font', b.dataset.font); } catch (_) { } segnaFont(); V.soffia(1.3); setTimeout(() => moduli.forEach(m => m.misura && m.misura()), 300); }));
  segnaFont();

  /* ------------------------------------------------------------ avvio */
  let tr; const rimisura = () => { clearTimeout(tr); tr = setTimeout(() => { if (innerWidth !== aria.w || Math.abs(innerHeight - aria.h) > 120) misuraTela(); moduli.forEach(m => m.misura && m.misura()); S.sinc(); }, 120); };
  addEventListener('resize', rimisura); addEventListener('load', rimisura);
  misuraTela(); accendi();
  if (location.hash) { const el = document.getElementById(location.hash.slice(1)); el && el.scrollIntoView(); S.sinc(); }
  let prima = performance.now();
  (function giro(ora) {
    const dt = lim((ora - prima) / 1000, 0, 1 / 28), t = ora / 1000; prima = ora;
    S.frame(dt); V.frame(dt, t);
    for (const m of moduli) m.frame(dt, t);
    for (const l of scritte) l.frame(dt, t);
    frameTela(dt, t);
    giraLogo.setAttribute('transform', `rotate(${((html.classList.contains('interna') || html.classList.contains('oltre') ? V.angolo : V.angolo * .6) + scrollY * .12).toFixed(1)} 505 505)`);
    requestAnimationFrame(giro);
  })(prima);
  setTimeout(() => V.soffia(1.9), 500);
  // appiglio per le verifiche automatiche
  window.__vento = V;
})();
