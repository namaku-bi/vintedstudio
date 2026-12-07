/* Vinted Studio — modello di scontorno BiRefNet (licenza MIT) eseguito nel browser con WebGPU.
   - Il modello (123 MB) si scarica una volta e resta nella memoria del browser (Cache Storage).
   - Le foto non escono dal dispositivo.
   - Senza WebGPU, o se qualcosa va storto, l'app usa il metodo di ripiego basato sui colori. */
(function (g) {
  'use strict';
  const ORT_VER = '1.27.0';
  const ORT_URL = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/ort.webgpu.min.mjs`;
  const ORT_DIR = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/`;
  const MODELLO_DEFAULT = 'https://huggingface.co/runes/birefnet-lite-webgpu/resolve/main/birefnet_lite_webgpu_fp16.onnx';
  const CACHE = 'vs-modelli-v1', LATO = 1024;
  const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

  let ort = null, sessione = null, urlSessione = null, ultimoErrore = '';

  async function webgpu() {
    try {
      if (!navigator.gpu) return { ok: false, motivo: 'Questo browser non ha WebGPU.' };
      const a = await navigator.gpu.requestAdapter();
      if (!a) return { ok: false, motivo: 'WebGPU presente ma nessuna scheda grafica disponibile.' };
      return { ok: true };
    } catch (e) { return { ok: false, motivo: 'WebGPU non disponibile: ' + e.message }; }
  }

  async function inCache(url) {
    try { if (!('caches' in g)) return null; const c = await caches.open(CACHE); const r = await c.match(url); return r || null; } catch (e) { return null; }
  }

  async function stato(url) {
    url = url || MODELLO_DEFAULT;
    const r = await inCache(url), gpu = await webgpu();
    return { scaricato: !!r, mb: r ? Math.round((+r.headers.get('x-dimensione') || 0) / 1e6) : 0, webgpu: gpu, pronto: !!sessione && urlSessione === url, errore: ultimoErrore };
  }

  async function scarica(url, progresso) {
    url = url || MODELLO_DEFAULT;
    if (!('caches' in g)) throw new Error('Questo browser non permette di salvare il modello (serve HTTPS).');
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error(`Download non riuscito (${r.status}).`);
    const tot = +r.headers.get('content-length') || 0, lettore = r.body.getReader(), pezzi = [];
    let n = 0;
    for (;;) {
      const { done, value } = await lettore.read();
      if (done) break;
      pezzi.push(value); n += value.length;
      progresso && progresso(n, tot);
    }
    if (tot && n < tot) throw new Error('Download incompleto: riprova.');
    const blob = new Blob(pezzi, { type: 'application/octet-stream' });
    const c = await caches.open(CACHE);
    await c.put(url, new Response(blob, { headers: { 'content-type': 'application/octet-stream', 'x-dimensione': String(n) } }));
    sessione = null; ultimoErrore = '';
    return n;
  }

  async function rimuovi(url) { try { const c = await caches.open(CACHE); await c.delete(url || MODELLO_DEFAULT); } catch (e) {} sessione = null; }

  async function carica(url) {
    url = url || MODELLO_DEFAULT;
    if (sessione && urlSessione === url) return sessione;
    const gpu = await webgpu();
    if (!gpu.ok) throw new Error(gpu.motivo);
    const r = await inCache(url);
    if (!r) throw new Error('Modello non ancora scaricato.');
    if (!ort) {
      const mod = await import(ORT_URL);
      ort = mod.default || mod;
      ort.env.wasm.wasmPaths = ORT_DIR;
      if (!g.crossOriginIsolated) ort.env.wasm.numThreads = 1;
    }
    const buf = await r.arrayBuffer();
    sessione = await ort.InferenceSession.create(buf, { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' });
    urlSessione = url; ultimoErrore = '';
    return sessione;
  }

  function f16(u) { // half -> float
    const s = (u & 0x8000) ? -1 : 1, e = (u >> 10) & 0x1f, m = u & 0x3ff;
    if (e === 0) return s * Math.pow(2, -14) * (m / 1024);
    if (e === 31) return m ? NaN : s * Infinity;
    return s * Math.pow(2, e - 15) * (1 + m / 1024);
  }

  /** maschera 0-255 (1024×1024) del capo nella foto */
  async function maschera(bitmap, url) {
    const s = await carica(url);
    const c = document.createElement('canvas'); c.width = LATO; c.height = LATO;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(bitmap, 0, 0, LATO, LATO);
    const d = x.getImageData(0, 0, LATO, LATO).data, N = LATO * LATO, chw = new Float32Array(3 * N);
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) chw[k * N + i] = (d[i * 4 + k] / 255 - MEAN[k]) / STD[k];
    const input = new ort.Tensor('float32', chw, [1, 3, LATO, LATO]);
    const out = await s.run({ [s.inputNames[0]]: input });
    const t = out[s.outputNames[s.outputNames.length - 1]];
    const dims = t.dims, mh = dims[dims.length - 2], mw = dims[dims.length - 1];
    let v = t.data;
    if (v instanceof Uint16Array) v = Float32Array.from(v, f16); // float16 grezzo
    else if (!(v instanceof Float32Array)) v = Float32Array.from(v);
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < v.length; i += 97) { if (v[i] < mn) mn = v[i]; if (v[i] > mx) mx = v[i]; }
    const logit = mn < -0.01 || mx > 1.01, m = new Uint8Array(mw * mh);
    for (let i = 0; i < m.length; i++) { const p = logit ? 1 / (1 + Math.exp(-v[i])) : v[i]; m[i] = Math.max(0, Math.min(255, p * 255 + 0.5)); }
    if (t.dispose) t.dispose();
    return { data: m, w: mw, h: mh };
  }

  function errore(e) { ultimoErrore = String((e && e.message) || e); }

  g.Scontorno = { MODELLO_DEFAULT, ORT_URL, stato, scarica, rimuovi, carica, maschera, webgpu, errore };
})(self);
