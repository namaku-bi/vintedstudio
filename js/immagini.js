/* Vinted Studio — elaborazione delle foto nel browser.
   Funziona sia in un Web Worker (consigliato: la pagina resta reattiva) sia nella pagina.

   Garanzie di fedeltà, come nella versione per PC:
   - i pixel del capo NON vengono generati né ritoccati: cambia solo lo sfondo;
   - la luce si alza con un solo guadagno uguale per i tre canali, in luce lineare:
     un capo nero resta nero, i rapporti tra i colori restano veri;
   - difetti e dettagli restano come nella foto originale;
   - l'uscita ha la risoluzione della foto (salvo il limite di 16 MP dei browser);
   - i dati EXIF (posizione GPS compresa) non vengono copiati. */
(function (g) {
  'use strict';

  // ------------------------------------------------------------- colore
  const S2L = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const a = i / 255; S2L[i] = a <= 0.04045 ? a / 12.92 : Math.pow((a + 0.055) / 1.055, 2.4); }
  const LN = 4096, L2S = new Uint8ClampedArray(LN + 1);
  for (let i = 0; i <= LN; i++) { const l = i / LN; L2S[i] = Math.round(255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055)); }
  const l2s = v => L2S[v <= 0 ? 0 : v >= 1 ? LN : (v * LN + 0.5) | 0];

  function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  // ------------------------------------------------------------- canvas
  const OFF = typeof OffscreenCanvas !== 'undefined';
  function tela(w, h) { if (OFF) return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const c2d = c => c.getContext('2d', { willReadFrequently: true });
  function inBlob(c, tipo, q) {
    if (c.convertToBlob) return c.convertToBlob({ type: tipo, quality: q });
    return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Codifica immagine non riuscita')), tipo, q));
  }

  // ------------------------------------------------------------- filtri
  function boxH(s, d, w, h, r) {
    const inv = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) {
      const o = y * w; let acc = 0;
      for (let i = -r; i <= r; i++) acc += s[o + Math.min(w - 1, Math.max(0, i))];
      for (let x = 0; x < w; x++) { d[o + x] = acc * inv; acc += s[o + Math.min(w - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; }
    }
  }
  function boxV(s, d, w, h, r) {
    const inv = 1 / (2 * r + 1);
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += s[Math.min(h - 1, Math.max(0, i)) * w + x];
      for (let y = 0; y < h; y++) { d[y * w + x] = acc * inv; acc += s[Math.min(h - 1, y + r + 1) * w + x] - s[Math.max(0, y - r) * w + x]; }
    }
  }
  /** sfocatura gaussiana approssimata (3 passate a scatola), restituisce un nuovo array */
  function sfoca(a, w, h, sigma) {
    const out = Float32Array.from(a);
    if (!(sigma >= 0.5)) return out;
    const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
    const t = new Float32Array(a.length);
    for (let k = 0; k < 3; k++) { boxH(out, t, w, h, r); boxV(t, out, w, h, r); }
    return out;
  }
  function sfoca1d(a, sigma) { return sfoca(a, a.length, 1, sigma); }

  /** media a blocchi di un canale (fattore intero f) */
  function riduci(src, W, H, f, peso) {
    const w = Math.ceil(W / f), h = Math.ceil(H / f), out = new Float32Array(w * h), n = new Float32Array(w * h);
    for (let y = 0; y < H; y++) {
      const ry = ((y / f) | 0) * w, o = y * W;
      for (let x = 0; x < W; x++) { const i = ry + ((x / f) | 0); const p = peso ? peso[o + x] : 1; out[i] += src[o + x] * p; n[i] += p; }
    }
    for (let i = 0; i < out.length; i++) out[i] = n[i] > 0 ? out[i] / n[i] : 0;
    return { d: out, w, h, n };
  }

  /** media a blocchi dell'alfa (0-255 -> 0-1) senza array intermedi a piena risoluzione */
  function riduciAlfa(alfa, W, H, f) {
    const w = Math.ceil(W / f), h = Math.ceil(H / f), s = new Float32Array(w * h), n = new Float32Array(w * h);
    for (let y = 0; y < H; y++) { const ry = ((y / f) | 0) * w, o = y * W; for (let x = 0; x < W; x++) { const i = ry + ((x / f) | 0); s[i] += alfa[o + x]; n[i]++; } }
    for (let i = 0; i < s.length; i++) s[i] = s[i] / (n[i] * 255);
    return { d: s, w, h };
  }
  /** media a blocchi dei canali RGB (sRGB 0-255) */
  function riduciRGB(px, W, H, f) {
    const w = Math.ceil(W / f), h = Math.ceil(H / f), r = new Float32Array(w * h), g_ = new Float32Array(w * h), b = new Float32Array(w * h), n = new Float32Array(w * h);
    for (let y = 0; y < H; y++) { const ry = ((y / f) | 0) * w, o = y * W; for (let x = 0; x < W; x++) { const i = ry + ((x / f) | 0), k = (o + x) * 4; r[i] += px[k]; g_[i] += px[k + 1]; b[i] += px[k + 2]; n[i]++; } }
    for (let i = 0; i < n.length; i++) { r[i] /= n[i]; g_[i] /= n[i]; b[i] /= n[i]; }
    return { r, g: g_, b, w, h };
  }

  /** campionatore bilineare di una mappa a bassa risoluzione (celle di f pixel) */
  function campionatore(m, mw, mh, f, W, H) {
    const x0 = new Int32Array(W), x1 = new Int32Array(W), fx = new Float32Array(W);
    for (let x = 0; x < W; x++) { let u = (x + 0.5) / f - 0.5; u = Math.max(0, Math.min(mw - 1, u)); x0[x] = u | 0; x1[x] = Math.min(mw - 1, x0[x] + 1); fx[x] = u - x0[x]; }
    return function riga(y) {
      let v = (y + 0.5) / f - 0.5; v = Math.max(0, Math.min(mh - 1, v));
      const y0 = v | 0, y1 = Math.min(mh - 1, y0 + 1), fy = v - y0, r0 = y0 * mw, r1 = y1 * mw;
      return x => { const a = m[r0 + x0[x]] + (m[r0 + x1[x]] - m[r0 + x0[x]]) * fx[x]; const b = m[r1 + x0[x]] + (m[r1 + x1[x]] - m[r1 + x0[x]]) * fx[x]; return a + (b - a) * fy; };
    };
  }

  // ------------------------------------------------------------- parquet
  function venatura(h, w, r) {
    const scala = h / 300, L = h * 4;
    let fine = new Float32Array(L), mid = new Float32Array(L);
    for (let i = 0; i < L; i++) { fine[i] = gauss(r); mid[i] = gauss(r); }
    fine = sfoca1d(fine, 1.2 * scala); mid = sfoca1d(mid, 7 * scala);
    let mf = 1e-6, mm = 1e-6, ms = 1e-6;
    const str = new Float32Array(L);
    for (let i = 0; i < L; i++) { mf = Math.max(mf, Math.abs(fine[i])); mm = Math.max(mm, Math.abs(mid[i])); str[i] = Math.max(0, fine[i] - 1.1) * 1.6; ms = Math.max(ms, str[i]); }
    const prof = new Float32Array(L);
    for (let i = 0; i < L; i++) prof[i] = 0.55 * fine[i] / mf + 0.4 * mid[i] / mm - 0.6 * str[i] / ms;
    const nc = Math.max(Math.floor(w / Math.max(3 * h, 1)), 1) + 2, ctrl = Array.from({ length: nc }, () => gauss(r));
    const off = new Float32Array(w), deriva = (r() - 0.5) * 0.04;
    const catt = r() < 0.35, cx = (0.25 + r() * 0.5) * w, ca = h * (0.35 + r() * 0.25);
    for (let x = 0; x < w; x++) {
      const u = x / Math.max(w - 1, 1) * (nc - 1), i0 = Math.min(nc - 2, u | 0), t = u - i0;
      off[x] = (ctrl[i0] * (1 - t) + ctrl[i0 + 1] * t) * h * 0.035 + x * deriva;
      if (catt) off[x] += Math.min(((x - cx) / Math.max(w * 0.3, 1)) ** 2 * ca, h * 0.7);
    }
    const base = (r() * L) | 0, out = new Float32Array(w * h);
    let mx = 1e-6;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = ((((y + off[x] + base) | 0) % L) + L) % L, v = prof[k];
      out[y * w + x] = v; if (Math.abs(v) > mx) mx = Math.abs(v);
    }
    for (let i = 0; i < out.length; i++) out[i] /= mx;
    return out;
  }

  /** parquet visto dall'alto, RGBA sRGB. Doghe proporzionali al lato corto: tutte le foto sembrano uguali. */
  function parquet(w, h, seed, base, doghe) {
    const r = rng(seed), corto = Math.min(w, h);
    const pw = Math.max(Math.round(corto / (doghe || 7)), 8), giunto = Math.max(1, corto / 1400);
    const lum = new Float32Array(w * h), caldo = new Float32Array(w * h), scuro = new Float32Array(w * h);
    const segna = (i, v) => { if (v > scuro[i]) scuro[i] = v; };
    const R = Math.ceil(2 * giunto), s2 = giunto * giunto * 0.8;
    for (let y = 0; y < h; y += pw) {
      const ph = Math.min(pw, h - y);
      let x = -Math.floor(r() * 4.5 * pw);
      while (x < w) {
        const plen = Math.floor((3.5 + r() * 3) * pw), x0 = Math.max(x, 0), x1 = Math.min(x + plen, w);
        if (x1 > x0) {
          const tono = gauss(r) * 0.03, wm = gauss(r) * 0.004, gr = venatura(pw, plen, r);
          for (let yy = 0; yy < ph; yy++) {
            const o = (y + yy) * w, go = yy * plen;
            for (let xx = x0; xx < x1; xx++) { lum[o + xx] = tono + 0.05 * gr[go + xx - x]; caldo[o + xx] = wm; }
            for (let k = -R; k <= R; k++) { const xx = x + k; if (xx >= 0 && xx < w) segna(o + xx, Math.exp(-(k * k) / s2)); }
          }
        }
        x += plen;
      }
      for (let k = -R; k <= R; k++) { const yy = y + k; if (yy >= 0 && yy < h) { const v = Math.exp(-(k * k) / s2), o = yy * w; for (let xx = 0; xx < w; xx++) segna(o + xx, v); } }
    }
    const out = new Uint8ClampedArray(w * h * 4), b = base.map(c => c / 255), sh = Math.round(giunto) + 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, d = Math.hypot((x - w * 0.45) / w, (y - h * 0.35) / h);
      const luce = 1.03 - 0.07 * Math.min(d, 1.2), sc = 1 - 0.22 * scuro[i], sm = y >= sh ? 0.025 * scuro[i - sh * w] : 0;
      const n = (r() - 0.5) * 0.02, v = 1 + lum[i];
      out[i * 4] = 255 * ((b[0] * v * (1 + caldo[i])) * sc + sm) * luce + 255 * n;
      out[i * 4 + 1] = 255 * ((b[1] * v) * sc + sm) * luce + 255 * n;
      out[i * 4 + 2] = 255 * ((b[2] * v * (1 - caldo[i])) * sc + sm) * luce + 255 * n;
      out[i * 4 + 3] = 255;
    }
    return out;
  }

  // omografia 4 punti (mappa a -> b), risolta con eliminazione di Gauss
  function omografia(a, b) {
    const A = [], B = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = a[i], [u, v] = b[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    for (let c = 0; c < 8; c++) {
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
    }
    const h = B.map((v, i) => v / A[i][i]);
    return (x, y) => { const z = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z]; };
  }

  /** stanza per le foto indossate: parete chiara, battiscopa, parquet in prospettiva. RGBA sRGB. */
  function stanza(w, h, lineaPav, seed, base) {
    const fy0 = Math.max(Math.round(h * 0.35), Math.min(Math.round(h * 0.95), lineaPav | 0)), fh = h - fy0;
    const out = new Uint8ClampedArray(w * h * 4), parete = [238, 237, 234].map(c => c / 255);
    for (let y = 0; y < fy0; y++) for (let x = 0; x < w; x++) {
      const l = 1.02 - 0.05 * (y / Math.max(fy0, 1)) - 0.04 * Math.abs(x / w - 0.5), i = (y * w + x) * 4;
      out[i] = 255 * parete[0] * l; out[i + 1] = 255 * parete[1] * l; out[i + 2] = 255 * parete[2] * l; out[i + 3] = 255;
    }
    // trama: doghe che corrono verso la parete (parquet generato e letto trasposto)
    const tw = Math.min(2 * w, 1800), th = Math.round(tw * 1.1);
    const P = parquet(th, tw, seed, base, 16); // larghezza th, altezza tw (doghe orizzontali)
    const Rw = tw, Rh = th; // trama ruotata: larghezza tw, altezza th, doghe verticali
    const map = omografia([[w * 0.05, 0], [w * 0.95, 0], [w * 1.45, fh], [-w * 0.45, fh]], [[0, 0], [Rw, 0], [Rw, Rh], [0, Rh]]);
    for (let y = 0; y < fh; y++) {
      const f = 0.93 + 0.10 * (y / Math.max(fh - 1, 1)), ao = 1 - 0.10 * Math.exp(-y / Math.max(fh * 0.06, 1));
      for (let x = 0; x < w; x++) {
        let [sx, sy] = map(x + 0.5, y + 0.5);
        sx = Math.max(0, Math.min(Rw - 1.001, sx)); sy = Math.max(0, Math.min(Rh - 1.001, sy));
        // R(sx, sy) = P(px = sy, py = sx)
        const px = sy, py = sx, x0 = px | 0, y0 = py | 0, ax = px - x0, ay = py - y0, i = ((fy0 + y) * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const p00 = P[(y0 * th + x0) * 4 + c], p10 = P[(y0 * th + x0 + 1) * 4 + c], p01 = P[((y0 + 1) * th + x0) * 4 + c], p11 = P[((y0 + 1) * th + x0 + 1) * 4 + c];
          const v = (p00 * (1 - ax) + p10 * ax) * (1 - ay) + (p01 * (1 - ax) + p11 * ax) * ay;
          out[i + c] = v * f * ao;
        }
        out[i + 3] = 255;
      }
    }
    const bh = Math.max(Math.round(h * 0.025), 4);
    for (let y = Math.max(fy0 - bh, 0); y < fy0; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; out[i] = 242; out[i + 1] = 242; out[i + 2] = 240; }
    for (let y = fy0 - 1; y <= fy0 + 1; y++) if (y >= 0 && y < h) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; out[i] *= 0.86; out[i + 1] *= 0.86; out[i + 2] *= 0.86; }
    return { px: out, lineaPav: fy0 };
  }

  /** sfondo bianco da studio: quasi bianco puro, appena più scuro verso il basso, con un filo di grana (niente strisce nel JPEG) */
  function bianco(W, H, seed, tinta) {
    const out = new Uint8ClampedArray(W * H * 4), r = rng(seed + 3), t = tinta || [252, 252, 251];
    for (let y = 0; y < H; y++) {
      const k = 1 - 0.014 * (y / Math.max(H - 1, 1));
      const rr = t[0] * k, gg = t[1] * k, bb = t[2] * k;
      for (let x = 0, i = y * W * 4; x < W; x++, i += 4) { const n = (r() - 0.5) * 1.2; out[i] = rr + n; out[i + 1] = gg + n; out[i + 2] = bb + n; out[i + 3] = 255; }
    }
    return out;
  }
  /** studio bianco per le foto indossate: parete bianca e pavimento appena più grigio, con passaggio morbido (niente spigolo) */
  function studio(w, h, lineaPav, seed) {
    const fy0 = Math.max(Math.round(h * 0.35), Math.min(Math.round(h * 0.97), lineaPav | 0));
    const out = new Uint8ClampedArray(w * h * 4), r = rng(seed + 5), parete = 252, pav = 243, morb = Math.max(h * 0.06, 6);
    for (let y = 0; y < h; y++) {
      const t = Math.max(0, Math.min(1, (y - (fy0 - morb)) / (2 * morb))), s2 = t * t * (3 - 2 * t);
      const base = parete + (pav - parete) * s2 - (y > fy0 ? 4 * ((y - fy0) / Math.max(h - fy0, 1)) : 0);
      for (let x = 0, i = y * w * 4; x < w; x++, i += 4) { const lat = 1 - 0.012 * Math.abs(x / w - 0.5), n = (r() - 0.5) * 1.2, v = base * lat + n; out[i] = v; out[i + 1] = v; out[i + 2] = v - 0.6; out[i + 3] = 255; }
    }
    return { px: out, lineaPav: fy0 };
  }

  /** nitidezza delicata sulla luminosità (maschera di contrasto): rende leggibili etichette e dettagli senza cambiare i colori */
  function nitidezza(px, W, H, quanto) {
    const Y = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) Y[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    const sig = Math.max(0.8, Math.min(W, H) / 1600), r = Math.max(1, Math.round((Math.sqrt(4 * sig * sig + 1) - 1) / 2));
    const B = Float32Array.from(Y), t = new Float32Array(W * H);
    for (let k = 0; k < 3; k++) { boxH(B, t, W, H, r); boxV(t, B, W, H, r); }
    const soglia = 1.5;
    for (let i = 0; i < W * H; i++) {
      const d = Y[i] - B[i];
      if (d > soglia || d < -soglia) { const a = quanto * d, o = i * 4; px[o] += a; px[o + 1] += a; px[o + 2] += a; }
    }
  }

  /** genera uno sfondo a risoluzione ridotta e lo porta alla misura finale (le doghe restano nitide al livello di Vinted) */
  function sfondoGrande(W, H, generatore) {
    const s = Math.min(1, 1800 / Math.max(W, H)), w = Math.max(8, Math.round(W * s)), h = Math.max(8, Math.round(H * s));
    const piccolo = generatore(w, h, s), c = tela(w, h);
    c2d(c).putImageData(new ImageData(piccolo, w, h), 0, 0);
    const C = tela(W, H), x = c2d(C);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(c, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    c.width = c.height = C.width = C.height = 0; // libera subito la memoria (importante su iPhone)
    return d;
  }

  function sfondoDaFoto(bmp, W, H, seed) { // foto reale del pavimento, ritagliata sempre allo stesso modo
    const s = Math.max(W / bmp.width, H / bmp.height), sw = bmp.width * s, sh = bmp.height * s, r = rng(seed);
    const ox = r() * Math.max(sw - W, 0), oy = r() * Math.max(sh - H, 0);
    const C = tela(W, H), x = c2d(C);
    x.imageSmoothingQuality = 'high';
    x.drawImage(bmp, -ox, -oy, sw, sh);
    const d = x.getImageData(0, 0, W, H).data;
    C.width = C.height = 0;
    return d;
  }

  // ------------------------------------------------------------- scontorno di ripiego (senza modello)
  function lab(r, g_, b) {
    const R = S2L[r], G = S2L[g_], B = S2L[b];
    let X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089;
    const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    X = f(X); Y = f(Y); Z = f(Z);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  }

  function componenti(mask, w, h) { // etichette 8-connesse; restituisce {lab, aree}
    const lab_ = new Int32Array(w * h), q = new Int32Array(w * h), aree = [0];
    let n = 0;
    for (let s = 0; s < w * h; s++) {
      if (!mask[s] || lab_[s]) continue;
      n++; let qa = 0, qb = 0, area = 0; q[qb++] = s; lab_[s] = n;
      while (qa < qb) {
        const p = q[qa++], px = p % w, py = (p / w) | 0; area++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const k = ny * w + nx; if (mask[k] && !lab_[k]) { lab_[k] = n; q[qb++] = k; }
        }
      }
      aree.push(area);
    }
    return { lab: lab_, aree };
  }

  function scontornoColore(px, W, H) {
    const f = Math.max(1, Math.ceil(Math.max(W, H) / 640)), rgb = riduciRGB(px, W, H, f), w = rgb.w, h = rgb.h;
    const ch = [rgb.r, rgb.g, rgb.b];
    const L = new Float32Array(w * h), A = new Float32Array(w * h), B = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) { const v = lab(ch[0][i] | 0, ch[1][i] | 0, ch[2][i] | 0); L[i] = v[0]; A[i] = v[1]; B[i] = v[2]; }
    const bd = Math.max(3, Math.round(Math.min(w, h) * 0.03)), bordo = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < bd || y < bd || x >= w - bd || y >= h - bd) bordo.push(y * w + x);
    const med = arr => { const s = bordo.map(i => arr[i]).sort((a, b) => a - b); return s[s.length >> 1]; };
    const mL = med(L), mA = med(A), mB = med(B);
    const dist = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) dist[i] = Math.hypot(L[i] - mL, A[i] - mA, B[i] - mB);
    const bdist = bordo.map(i => dist[i]).sort((a, b) => a - b), spread = bdist[Math.floor(bdist.length * 0.9)] + 4;
    // sfondo = zone simili al colore dei bordi e collegate ai bordi
    const cand = new Uint8Array(w * h), sf = new Uint8Array(w * h), q = new Int32Array(w * h);
    for (let i = 0; i < w * h; i++) cand[i] = dist[i] < spread * 1.3 ? 1 : 0;
    let qa = 0, qb = 0;
    for (const i of bordo) if (cand[i] && !sf[i]) { sf[i] = 1; q[qb++] = i; }
    while (qa < qb) {
      const p = q[qa++], x = p % w, y = (p / w) | 0;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const k of nb) if (k >= 0 && cand[k] && !sf[k]) { sf[k] = 1; q[qb++] = k; }
    }
    let fg = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) fg[i] = sf[i] ? 0 : 1;
    fg = sfoca(fg, w, h, 1.0);
    const duro = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) duro[i] = fg[i] > 0.5 ? 1 : 0;
    const { lab: lb, aree } = componenti(duro, w, h);
    if (aree.length > 2) { const mx = Math.max(...aree.slice(1)), soglia = Math.max(mx * 0.01, 30); for (let i = 0; i < w * h; i++) if (lb[i] && aree[lb[i]] < soglia) duro[i] = 0; }
    let morb = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) morb[i] = duro[i];
    morb = sfoca(morb, w, h, 0.7);
    // alla risoluzione piena; sui bordi si ricalcola l'alfa dal colore vero del pixel
    const alfa = new Uint8Array(W * H), rig = campionatore(morb, w, h, f, W, H);
    for (let y = 0; y < H; y++) {
      const s = rig(y);
      for (let x = 0; x < W; x++) {
        const i = y * W + x; let a = s(x);
        if (a > 0.03 && a < 0.97) {
          const v = lab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), d = Math.hypot(v[0] - mL, v[1] - mA, v[2] - mB);
          const t = Math.max(0, Math.min(1, (d - spread * 0.9) / (spread * 1.3)));
          a = t * t * (3 - 2 * t);
        }
        alfa[i] = a * 255 + 0.5;
      }
    }
    return alfa;
  }

  function ingrandisciMaschera(m, mw, mh, W, H) {
    const alfa = new Uint8Array(W * H), sx = mw / W, sy = mh / H;
    for (let y = 0; y < H; y++) {
      let v = (y + 0.5) * sy - 0.5; v = Math.max(0, Math.min(mh - 1, v));
      const y0 = v | 0, y1 = Math.min(mh - 1, y0 + 1), fy = v - y0;
      for (let x = 0; x < W; x++) {
        let u = (x + 0.5) * sx - 0.5; u = Math.max(0, Math.min(mw - 1, u));
        const x0 = u | 0, x1 = Math.min(mw - 1, x0 + 1), fx = u - x0;
        const a = m[y0 * mw + x0] + (m[y0 * mw + x1] - m[y0 * mw + x0]) * fx, b = m[y1 * mw + x0] + (m[y1 * mw + x1] - m[y1 * mw + x0]) * fx;
        alfa[y * W + x] = a + (b - a) * fy + 0.5;
      }
    }
    return alfa;
  }

  /** toglie frammenti staccati (polvere, riflessi) senza chiudere i buchi veri del capo */
  function pulisci(alfa, W, H) {
    const f = Math.max(1, Math.ceil(Math.max(W, H) / 1024)), r = riduciAlfa(alfa, W, H, f), w = r.w, h = r.h, duro = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) duro[i] = r.d[i] > 0.5 ? 1 : 0;
    const { lab: lb, aree } = componenti(duro, w, h);
    if (aree.length <= 2) return alfa;
    const mx = Math.max(...aree.slice(1)), soglia = Math.max(mx * 0.01, 50), tieni = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) tieni[i] = lb[i] && aree[lb[i]] >= soglia ? 1 : 0;
    const dil = new Uint8Array(w * h), t = new Uint8Array(w * h), R = 4;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let k = -R; k <= R && !v; k++) { const xx = x + k; if (xx >= 0 && xx < w && tieni[y * w + xx]) v = 1; } t[y * w + x] = v; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let k = -R; k <= R && !v; k++) { const yy = y + k; if (yy >= 0 && yy < h && t[yy * w + x]) v = 1; } dil[y * w + x] = v; }
    for (let y = 0; y < H; y++) { const ry = ((y / f) | 0) * w; for (let x = 0; x < W; x++) if (!dil[ry + ((x / f) | 0)]) alfa[y * W + x] = 0; }
    return alfa;
  }

  function qualita(alfa, W, H) {
    let duri = 0, incerti = 0, perim = 0;
    const b = Math.max(1, Math.round(Math.min(W, H) * 0.01)), tocca = { alto: false, basso: false, sinistra: false, destra: false };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = alfa[i], d = a > 127;
      if (d) { duri++; if (y < b) tocca.alto = true; if (y >= H - b) tocca.basso = true; if (x < b) tocca.sinistra = true; if (x >= W - b) tocca.destra = true; }
      if (a > 25 && a < 230) incerti++;
      if (x < W - 1 && d !== (alfa[i + 1] > 127)) perim++;
      if (y < H - 1 && d !== (alfa[i + W] > 127)) perim++;
    }
    return { copertura: Math.round(duri / (W * H) * 1000) / 1000, tocca_bordi: Object.keys(tocca).filter(k => tocca[k]), incertezza_bordi: Math.round(incerti / (perim + 1) * 100) / 100 };
  }

  function guadagno(px, alfa, W, H, cfg) {
    const ev = Math.pow(2, +cfg.ev_manuale || 0);
    if (cfg.luminosita_auto === false) return ev;
    const N = 2048, hs = new Uint32Array(N + 1), ho = new Uint32Array(N + 1);
    let n = 0, no = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      const i = y * W + x, Y = 0.2126 * S2L[px[i * 4]] + 0.7152 * S2L[px[i * 4 + 1]] + 0.0722 * S2L[px[i * 4 + 2]], k = Math.min(N, (Y * N) | 0);
      hs[k]++; n++;
      // sul capo conta il canale più alto: nessun colore deve saturare (bianchi e colori accesi mantengono la trama)
      if (alfa[i] > 230) { const M = Math.max(S2L[px[i * 4]], S2L[px[i * 4 + 1]], S2L[px[i * 4 + 2]]); ho[Math.min(N, (M * N) | 0)]++; no++; }
    }
    const perc = (hh, tot, q) => { const lim = tot * q; let c = 0; for (let k = 0; k <= N; k++) { c += hh[k]; if (c >= lim) return (k + 0.5) / N; } return 1; };
    let gg = (+cfg.bianco_obiettivo || 0.92) / Math.max(perc(hs, n, 0.995), 1e-3);
    if (no > 100) gg = Math.min(gg, 0.985 / Math.max(perc(ho, no, 0.997), 1e-3));
    gg *= ev;
    return Math.max(+cfg.guadagno_min || 1, Math.min(+cfg.guadagno_max || 1.6, gg));
  }

  // ------------------------------------------------------------- pipeline
  async function processa(job) {
    const { bitmap, cfg } = job, modo = job.modo || 'oggetto', W = bitmap.width, H = bitmap.height;
    const rep = { file: job.nome || '', risoluzione: `${W}×${H}`, sfondo_sostituito: false, avvisi: [] };
    if (job.ridotta) rep.avvisi.push(`Foto ridotta a ${W}×${H} (limite di 16 MP dei browser).`);
    const C = tela(W, H), X = c2d(C);
    X.drawImage(bitmap, 0, 0);
    const img = X.getImageData(0, 0, W, H), px = img.data;

    // confronto prima/dopo: metà sinistra = originale
    const ch = 700, cw = Math.round(W * ch / H), CF = tela(cw * 2 + 12, ch), XF = c2d(CF);
    XF.fillStyle = '#fff'; XF.fillRect(0, 0, cw * 2 + 12, ch); XF.drawImage(bitmap, 0, 0, cw, ch);

    const trattamento = job.trattamento || 'auto', tipoSfondo = cfg.sfondo || 'bianco';
    // foto lasciata com'è (etichetta, cartellino, dettaglio): solo luce e nitidezza
    const soloMigliora = motivo => {
      const tutto = new Uint8Array(W * H).fill(255), gg = guadagno(px, tutto, W, H, cfg);
      for (let i = 0; i < W * H; i++) { const o = i * 4; px[o] = l2s(S2L[px[o]] * gg); px[o + 1] = l2s(S2L[px[o + 1]] * gg); px[o + 2] = l2s(S2L[px[o + 2]] * gg); }
      nitidezza(px, W, H, 0.45);
      rep.guadagno = Math.round(gg * 100) / 100; rep.dettaglio = true; rep.sfondo_sostituito = false;
      rep.avvisi.push(motivo);
    };
    let alfa = null, q = null, g_ = 1;
    if (trattamento === 'originale') {
      rep.scontorno = 'nessuno';
      soloMigliora('Foto lasciata originale (etichetta o dettaglio): migliorate solo luce e nitidezza.');
    } else {
      if (job.maschera) { alfa = ingrandisciMaschera(job.maschera.data, job.maschera.w, job.maschera.h, W, H); rep.scontorno = 'BiRefNet'; }
      else { alfa = scontornoColore(px, W, H); rep.scontorno = 'ripiego'; }
      alfa = pulisci(alfa, W, H);
      q = qualita(alfa, W, H);
      Object.assign(rep, q);
      const primoPiano = modo === 'oggetto' && (q.copertura > 0.80 || q.tocca_bordi.length >= 3);
      const ripiegoIncerto = rep.scontorno === 'ripiego' && q.incertezza_bordi > 6;
      if (trattamento === 'auto' && primoPiano) soloMigliora('Sembra un\'etichetta, un cartellino o un dettaglio da vicino: sfondo originale mantenuto, migliorate solo luce e nitidezza. Se invece è il capo intero, premi "Scontorna" sulla foto.');
      else if (trattamento === 'auto' && ripiegoIncerto) soloMigliora('Scontorno di ripiego troppo incerto: per non rovinare la foto ho tenuto lo sfondo originale (solo luce e nitidezza). Con il modello di scontorno attivo il risultato è migliore.');
      else { g_ = guadagno(px, alfa, W, H, cfg); rep.guadagno = Math.round(g_ * 100) / 100; }
    }

    if (rep.dettaglio) {
      // la foto resta quella originale migliorata
    } else if (q.copertura < 0.003) {
      for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) px[i * 4 + c] = l2s(S2L[px[i * 4 + c]] * g_);
      rep.avvisi.push("Capo non trovato: sfondo NON sostituito, solo luce. Rifai la foto con più contrasto tra capo e superficie.");
    } else {
      const seed = +cfg.seed_pavimento || 7, baseRGB = cfg.colore_parquet || [201, 200, 197];
      let bg, ombra;
      const sfBianco = tipoSfondo === 'bianco' || (tipoSfondo === 'foto' && !job.pavimento);
      if (modo === 'persona') {
        let basso = -1;
        for (let y = H - 1; y >= 0 && basso < 0; y--) for (let x = 0; x < W; x += 2) if (alfa[y * W + x] > 127) { basso = y; break; }
        if (basso < 0) basso = Math.round(H * 0.9);
        const lineaPav = Math.round(basso - H * (+cfg.distanza_parete || 0.10));
        let linea = lineaPav;
        bg = sfondoGrande(W, H, (w, h, s) => { const st = sfBianco ? studio(w, h, lineaPav * s, seed) : stanza(w, h, lineaPav * s, seed, baseRGB); linea = Math.round(st.lineaPav / s); return st.px; });
        const banda = Math.max(Math.round(H * 0.05), 4); let xmin = W, xmax = -1;
        for (let y = Math.max(basso - banda, 0); y <= basso; y++) for (let x = 0; x < W; x += 2) if (alfa[y * W + x] > 127) { if (x < xmin) xmin = x; if (x > xmax) xmax = x; }
        const cx = (xmin + xmax) / 2, mezzo = Math.max((xmax - xmin) / 2, W * 0.04) * 1.25, ry = H * 0.018;
        ombra = (x, y) => { if (y < linea) return 0; const e = ((x - cx) / mezzo) ** 2 + ((y - basso) / ry) ** 2; return e < 8 ? Math.exp(-e * 1.6) * 0.45 : 0; };
        if (basso >= H - 2) rep.avvisi.push("Piedi tagliati: l'ombra a terra è approssimata. Inquadra la figura intera.");
      } else {
        bg = job.pavimento && tipoSfondo === 'foto' ? sfondoDaFoto(job.pavimento, W, H, seed)
          : sfBianco ? bianco(W, H, seed, cfg.colore_bianco)
          : sfondoGrande(W, H, (w, h) => parquet(w, h, seed, baseRGB, +cfg.doghe_lato_corto || 7));
        // ombra di contatto: senza, il capo sembra "galleggiare"
        const corto = Math.min(W, H), f = Math.max(1, Math.ceil(Math.max(W, H) / 800));
        const r = riduciAlfa(alfa, W, H, f), w = r.w, h = r.h;
        const s1 = sfoca(r.d, w, h, corto * 0.010 / f), s2 = sfoca(r.d, w, h, corto * 0.0025 / f);
        const dy = Math.round(corto * 0.006 / f), dx = Math.round(corto * 0.003 / f), m = new Float32Array(w * h);
        const k1 = (+cfg.ombra_intensita || 0.30) * (sfBianco ? 0.75 : 1); // sul bianco l'ombra si nota di più
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const sy = Math.max(0, y - dy), sx = Math.max(0, x - dx);
          m[y * w + x] = Math.min(0.6, k1 * s1[sy * w + sx] + 0.18 * s2[y * w + x]);
        }
        const rig = campionatore(m, w, h, f, W, H); let rc = -1, fn = null;
        ombra = (x, y) => { if (y !== rc) { rc = y; fn = rig(y); } return fn(x); };
      }

      // colore vero sui bordi semitrasparenti: si toglie la parte dovuta al vecchio sfondo
      const fd = Math.max(1, Math.ceil(Math.max(W, H) / 400)), sig = Math.max(Math.min(W, H) / 120 / fd, 1);
      const dw = Math.ceil(W / fd), dh = Math.ceil(H / fd), nn = dw * dh;
      const somme = [[0, 1, 2, 3].map(() => new Float32Array(nn)), [0, 1, 2, 3].map(() => new Float32Array(nn))]; // [vecchio sfondo, interno del capo]
      for (let y = 0; y < H; y++) {
        const ry = ((y / fd) | 0) * dw;
        for (let x = 0; x < W; x++) {
          const i = y * W + x, a = alfa[i]; let S;
          if (a < 13) S = somme[0]; else if (a > 242) S = somme[1]; else continue;
          const c = ry + ((x / fd) | 0), o = i * 4;
          S[0][c] += S2L[px[o]]; S[1][c] += S2L[px[o + 1]]; S[2][c] += S2L[px[o + 2]]; S[3][c] += 1;
        }
      }
      const [vecchio, interno] = somme.map(S => {
        const nw = sfoca(S[3], dw, dh, sig);
        return [0, 1, 2].map(c => { const m = sfoca(S[c], dw, dh, sig); for (let i = 0; i < nn; i++) m[i] /= (nw[i] + 1e-4); return campionatore(m, dw, dh, fd, W, H); });
      });
      const grana = rng(seed + 11);
      for (let y = 0; y < H; y++) {
        let vr = null, ir = null;
        for (let x = 0; x < W; x++) {
          const i = y * W + x, o = i * 4, a = alfa[i] / 255;
          if (a >= 0.998) { px[o] = l2s(S2L[px[o]] * g_); px[o + 1] = l2s(S2L[px[o + 1]] * g_); px[o + 2] = l2s(S2L[px[o + 2]] * g_); continue; }
          const sh = ombra(x, y), n = job.pavimento || sfBianco ? 0 : (grana() - 0.5) * 0.006, k = 1 - sh * (1 - a);
          const br = (S2L[bg[o]] + n) * k, bgg = (S2L[bg[o + 1]] + n) * k, bb = (S2L[bg[o + 2]] + n) * k;
          if (a <= 0.002) { px[o] = l2s(br); px[o + 1] = l2s(bgg); px[o + 2] = l2s(bb); continue; }
          if (!vr) { vr = vecchio.map(f => f(y)); ir = interno.map(f => f(y)); }
          for (let c = 0; c < 3; c++) {
            let F;
            if (a < 0.15) F = ir[c](x);
            else F = Math.max(0, Math.min(1, (S2L[px[o + c]] - (1 - a) * vr[c](x)) / Math.max(a, 0.15)));
            px[o + c] = l2s(a * F * g_ + (1 - a) * [br, bgg, bb][c]);
          }
        }
      }
      rep.sfondo_sostituito = true;
      if (modo === 'persona') { if (q.copertura > 0.85) rep.avvisi.push('La figura occupa quasi tutta la foto: controlla che lo sfondo sia stato separato bene.'); }
      else if (q.copertura > 0.85 || q.tocca_bordi.length >= 3) rep.avvisi.push("Primo piano (etichetta o dettaglio?): resta pochissimo sfondo. Controlla che il dettaglio sia intatto.");
      else if (q.tocca_bordi.length && modo === 'oggetto') rep.avvisi.push(`Il capo esce dall'inquadratura (${q.tocca_bordi.join(', ')}): va bene per i dettagli, per la copertina meglio intero.`);
      if (q.incertezza_bordi > 6) rep.avvisi.push('Bordi incerti (pelo, pizzo, frange, trasparenze?): controlla che nessuna parte sia stata tagliata.');
      if (rep.scontorno === 'ripiego') rep.avvisi.push('Scontorno di ripiego, senza modello: qualità inferiore. Scarica il modello in Collegamenti.');
      if (g_ >= (+cfg.guadagno_max || 1.6) - 1e-3) rep.avvisi.push('Foto molto scura: luce alzata al massimo consentito. Confronta il colore col capo vero (meglio rifare la foto con più luce).');
      else if (g_ >= 1.35) rep.avvisi.push(`Luce alzata di ${g_.toFixed(2).replace('.', ',')}×: confronta il colore col capo vero.`);
    }
    X.putImageData(img, 0, 0);
    const blob = await inBlob(C, 'image/jpeg', (+cfg.qualita_jpeg || 95) / 100);
    XF.drawImage(C, cw + 12, 0, cw, ch);
    const confronto = await inBlob(CF, 'image/jpeg', 0.85);
    const mini = await miniatura(C, 900);
    C.width = C.height = CF.width = CF.height = 0;
    return { blob, mini, confronto, report: rep, w: W, h: H };
  }

  async function miniatura(src, lato) {
    const W = src.width, H = src.height, s = Math.min(1, lato / Math.max(W, H)), w = Math.max(1, Math.round(W * s)), h = Math.max(1, Math.round(H * s));
    const c = tela(w, h), x = c2d(c);
    x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h);
    return inBlob(c, 'image/jpeg', 0.82);
  }

  async function immagineStanza(w, h, cfg) {
    const st = (cfg.sfondo || 'bianco') === 'parquet' ? stanza(w, h, Math.round(h * 0.72), +cfg.seed_pavimento || 7, cfg.colore_parquet || [201, 200, 197]) : studio(w, h, Math.round(h * 0.72), +cfg.seed_pavimento || 7);
    const c = tela(w, h); c2d(c).putImageData(new ImageData(st.px, w, h), 0, 0);
    return inBlob(c, 'image/jpeg', 0.92);
  }
  async function immagineParquet(w, h, cfg) {
    const p = (cfg.sfondo || 'bianco') === 'parquet' ? parquet(w, h, +cfg.seed_pavimento || 7, cfg.colore_parquet || [201, 200, 197], +cfg.doghe_lato_corto || 7) : bianco(w, h, +cfg.seed_pavimento || 7, cfg.colore_bianco);
    const c = tela(w, h); c2d(c).putImageData(new ImageData(p, w, h), 0, 0);
    return inBlob(c, 'image/jpeg', 0.9);
  }

  g.VSImg = { processa, miniatura, immagineStanza, immagineParquet, _test: { parquet, stanza, studio, bianco, nitidezza, scontornoColore, guadagno, sfoca } };
})(self);
