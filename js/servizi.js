/* Vinted Studio — dati e lavori: impostazioni, articoli, foto, elaborazione sfondi, Gemini, vendite, backup. */
(function (g) {
  'use strict';

  const DEFAULT = {
    gemini_api_key: '', modello_immagini: 'gemini-3-pro-image', modello_testo: '', risoluzione_ai: '4K',
    soglia_valore_ai: 25, max_foto_capo_ai: 6, consenti_viste_senza_riferimento: false,
    manichino_misure: { busto: 96, vita: 74, fianchi: 104 },
    profilo: Object.assign({}, VS.PROFILO_DEFAULT),
    usa_modello: true, url_modello: '', usa_pavimento_foto: false,
    seed_pavimento: 7, doghe_lato_corto: 7, colore_parquet: [201, 200, 197],
    luminosita_auto: true, bianco_obiettivo: 0.92, guadagno_min: 1.0, guadagno_max: 1.6, ev_manuale: 0,
    qualita_jpeg: 95, ombra_intensita: 0.30, distanza_parete: 0.10,
    k_richiesto_incassato: 0.88, cuscinetto_offerte: 0.08, margine_minimo: 0.30, comparabili_minimi: 4, giorni_annuncio_vecchio: 30,
    fee_fisso: 0.70, fee_pct: 0.05, fee_soglia: 500, fee_pct_oltre: 0.02,
    dichiara_ai: true, gemini_verifica: null,
  };
  const S = { DEFAULT };
  const copiaProfonda = o => JSON.parse(JSON.stringify(o));
  function unisci(base, u) {
    const out = copiaProfonda(base);
    for (const [k, v] of Object.entries(u || {})) {
      if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) out[k] = Object.assign(out[k], v);
      else out[k] = v;
    }
    return out;
  }

  // ------------------------------------------------------------------ impostazioni
  let _cfg = null;
  S.cfg = async () => { if (!_cfg) _cfg = unisci(DEFAULT, await DB.get('config', 'cfg')); return _cfg; };
  S.salvaCfg = async cfg => { _cfg = cfg; await DB.put('config', copiaProfonda(cfg), 'cfg'); };
  S.urlModello = cfg => cfg.url_modello || Scontorno.MODELLO_DEFAULT;

  const VISTE = ['fronte', 'lato', 'retro'];
  S.VISTE = VISTE;
  S.rif = async () => { const o = {}; for (const v of VISTE) { const b = await DB.get('config', 'rif_' + v); if (b) o[v] = b; } return o; };
  S.salvaRif = async (vista, file) => DB.put('config', await S.jpeg(file, 2048, 0.92), 'rif_' + vista);
  S.togliRif = vista => DB.del('config', 'rif_' + vista);
  S.pavimento = () => DB.get('config', 'pavimento');
  S.salvaPavimento = async file => DB.put('config', await S.jpeg(file, 3000, 0.92), 'pavimento');

  // ------------------------------------------------------------------ immagini (pagina)
  async function bitmapDaImg(blob) { // ripiego: formati che solo <img> sa leggere (es. HEIC su Safari)
    const u = URL.createObjectURL(blob);
    try {
      const im = new Image(); im.src = u; await im.decode();
      return await createImageBitmap(im);
    } finally { URL.revokeObjectURL(u); }
  }
  S.bitmap = async function (blob, maxPx = 16e6) {
    let bmp;
    try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
    catch (e) {
      try { bmp = await bitmapDaImg(blob); }
      catch (e2) { throw new Error('formato immagine non leggibile da questo browser (HEIC? esporta in JPEG)'); }
    }
    let ridotta = false;
    if (bmp.width * bmp.height > maxPx) {
      const s = Math.sqrt(maxPx / (bmp.width * bmp.height)), w = Math.floor(bmp.width * s), h = Math.floor(bmp.height * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
      bmp.close && bmp.close(); bmp = await createImageBitmap(c); c.width = c.height = 0; ridotta = true;
    }
    return { bmp, ridotta };
  };
  S.jpeg = async function (blob, lato, q) {
    const { bmp } = await S.bitmap(blob);
    const s = Math.min(1, lato / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * s)), h = Math.max(1, Math.round(bmp.height * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h); bmp.close && bmp.close();
    const out = await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('codifica non riuscita')), 'image/jpeg', q || 0.85));
    c.width = c.height = 0;
    return out;
  };
  S.dimensioni = async blob => { const { bmp } = await S.bitmap(blob, 1e12); const d = { w: bmp.width, h: bmp.height }; bmp.close && bmp.close(); return d; };

  // ------------------------------------------------------------------ articoli e foto
  S.articoli = () => DB.tutti('articoli');
  S.articolo = id => DB.get('articoli', id);
  S.salvaArticolo = a => { a.aggiornato = Date.now(); return DB.put('articoli', a); };
  S.foto = aid => DB.perArticolo('foto', aid);
  S.eventi = aid => DB.perArticolo('eventi', aid);
  S.tuttiEventi = () => DB.tutti('eventi');
  S.vendite = async () => (await DB.tutti('eventi')).filter(e => e.tipo === 'vendita');

  S.nuovoArticolo = async function (campi, extra) {
    const a = Object.assign({ creato: VS.oggi(), stato: 'bozza', campi: Object.assign({ categoria: 'altro', condizione: 'ottime', misure: {} }, campi), comparabili: [] }, extra || {});
    return DB.add('articoli', a);
  };

  const perOrdine = (x, y) => (x.ordine - y.ordine) || (x.id - y.id);
  S.chiaveFoto = f => f.sorgente || f.id;

  /** salva le foto caricate così come sono (originali) */
  S.aggiungiOriginali = async function (aid, files, tipo) {
    const lista = await S.foto(aid);
    let base = lista.reduce((m, f) => Math.max(m, f.ordine || 0), 0);
    const errori = [], nuovi = [];
    for (const file of files) {
      try {
        const mini = await S.jpeg(file, 600, 0.8), dim = await S.dimensioni(file);
        const id = await DB.add('foto', { articolo: aid, tipo, nome: file.name || 'foto.jpg', blob: file.slice(0, file.size, file.type), mini, ordine: ++base, w: dim.w, h: dim.h });
        nuovi.push(id);
      } catch (e) { errori.push(`${file.name}: ${e.message}`); }
    }
    return { nuovi, errori };
  };

  /** foto da caricare su Vinted, nell'ordine: articolo su parquet (copertina prima), indossate vere, AI approvate */
  S.fotoFinali = function (a, lista) {
    const per = t => lista.filter(f => f.tipo === t).sort(perOrdine);
    let out = [
      ...per('sfondo').map(f => ({ f, tipo: 'articolo' })),
      ...per('indossata').map(f => ({ f, tipo: 'indossata vera' })),
      ...per('ai').filter(f => f.stato === 'approvata' && f.blob).map(f => ({ f, tipo: 'AI (dichiarata)' })),
    ];
    // originali non ancora elaborate (per esempio aggiunte dopo): restano visibili e vengono segnalate
    const fatte = new Set(lista.filter(f => f.sorgente).map(f => f.sorgente));
    const mancanti = lista.filter(f => (f.tipo === 'originale' || f.tipo === 'indossata_orig') && !fatte.has(f.id)).sort(perOrdine);
    out = out.concat(mancanti.map(f => ({ f, tipo: 'da elaborare', grezza: true })));
    const k = out.findIndex(x => S.chiaveFoto(x.f) === a.copertina);
    if (k > 0) out.unshift(out.splice(k, 1)[0]);
    out.forEach((x, i) => { x.n = i + 1; });
    return out;
  };
  S.daElaborare = lista => { const fatte = new Set(lista.filter(f => f.sorgente).map(f => f.sorgente)); return lista.filter(f => (f.tipo === 'originale' || f.tipo === 'indossata_orig') && !fatte.has(f.id)); };

  S.eliminaFoto = async function (aid, id) {
    const lista = await S.foto(aid);
    for (const f of lista) if (f.id === id || f.sorgente === id) await DB.del('foto', f.id);
  };

  // ------------------------------------------------------------------ calcoli (prezzo, vestibilità, annuncio)
  S.ricalcola = function (a, cfg, vendite, lista) {
    const c = a.campi || {}, prof = cfg.profilo;
    const vest = VS.vestibilita(c.categoria || 'altro', c.misure || {}, prof);
    const r = VS.calcolaPrezzo(a.comparabili || [], c.condizione, cfg, VS.num(a.prezzo_listino), VS.num(a.costo_acquisto), VS.calibraK(vendite));
    const appr = lista.filter(f => f.tipo === 'ai' && f.stato === 'approvata').map(f => f.vista || '');
    const opz = {
      indossateReali: lista.some(f => f.tipo === 'indossata' || f.tipo === 'indossata_orig'),
      aiProva: appr.some(v => VISTE.includes(v)), aiManichino: appr.some(v => v.startsWith('manichino')),
      dichiaraAI: cfg.dichiara_ai !== false,
    };
    const ann = VS.annuncio(c, vest, prof, opz);
    let pos = null;
    if (r.ok && r.mediana_comparabili) {
      const rr = r.prezzo_pubblicazione / r.mediana_comparabili;
      pos = rr < 0.9 ? 'bassa' : rr > 1.1 ? 'alta' : 'media';
      r.avvisi.push('Giorni attesi alla vendita: ' + VS.stimaGiorni(vendite, pos));
    }
    Object.assign(a, { vestibilita: vest, prezzo: r, annuncio: ann, posizione: pos, titolo: ann.titolo });
    return a;
  };
  S.aggiornaCalcoli = async function (aid, modifica) {
    const a = await S.articolo(aid); if (!a) return null;
    if (modifica) modifica(a);
    S.ricalcola(a, await S.cfg(), await S.vendite(), await S.foto(aid));
    await S.salvaArticolo(a);
    return a;
  };

  // ------------------------------------------------------------------ coda dei lavori (uno alla volta)
  let coda = Promise.resolve();
  S.lavori = 0; // lavori in coda o in corso
  S.inCoda = fn => { S.lavori++; const p = coda.then(fn, fn).finally(() => { S.lavori--; }); coda = p.catch(() => {}); return p; };

  // ------------------------------------------------------------------ worker per le foto
  let worker = null, workerOk = null, seq = 0;
  const attese = new Map();
  function chiama(op, args, transfer, ms) {
    return new Promise((res, rej) => {
      const id = ++seq;
      const t = setTimeout(() => { attese.delete(id); riavvia(); rej(new Error('elaborazione troppo lunga, interrotta (foto molto grande o memoria insufficiente)')); }, ms || 240000);
      attese.set(id, { res: v => { clearTimeout(t); res(v); }, rej: e => { clearTimeout(t); rej(e); } });
      worker.postMessage({ id, op, args }, transfer || []);
    });
  }
  function riavvia() { if (worker) worker.terminate(); worker = null; workerOk = null; for (const p of attese.values()) p.rej(new Error('elaborazione interrotta')); attese.clear(); }
  async function usaWorker() {
    if (workerOk !== null) return workerOk;
    try {
      worker = new Worker('js/worker.js');
      worker.onmessage = e => { const { id, ok, res, err } = e.data, p = attese.get(id); if (p) { attese.delete(id); ok ? p.res(res) : p.rej(new Error(err)); } };
      worker.onerror = e => { e.preventDefault && e.preventDefault(); const lista = [...attese.values()]; attese.clear(); lista.forEach(p => p.rej(new Error('errore di elaborazione: ' + (e.message || 'memoria esaurita?')))); workerOk = null; worker && worker.terminate(); worker = null; };
      const r = await chiama('prova', {}, [], 8000);
      workerOk = !!(r && r.ok);
    } catch (e) { workerOk = false; }
    if (!workerOk && worker) { worker.terminate(); worker = null; }
    return workerOk;
  }
  async function processa(args) {
    if (await usaWorker()) {
      const tr = [args.bitmap]; if (args.maschera) tr.push(args.maschera.data.buffer); if (args.pavimento) tr.push(args.pavimento);
      return chiama('processa', args, tr);
    }
    try { return await VSImg.processa(args); }
    finally { args.bitmap.close && args.bitmap.close(); args.pavimento && args.pavimento.close && args.pavimento.close(); }
  }
  async function immagine(op, args) {
    if (await usaWorker()) return chiama(op, args, [], 60000);
    return op === 'stanza' ? VSImg.immagineStanza(args.w, args.h, args.cfg) : VSImg.immagineParquet(args.w, args.h, args.cfg);
  }
  S.anteprimaParquet = cfg => immagine('parquet', { w: 900, h: 600, cfg: copiaProfonda(cfg) });
  const scene = new Map();
  S.scena = async cfg => {
    const k = [cfg.seed_pavimento, cfg.colore_parquet].join('|');
    if (!scene.has(k)) scene.set(k, await immagine('stanza', { w: 1152, h: 1536, cfg: copiaProfonda(cfg) }));
    return scene.get(k);
  };

  const nomeUscita = (n, t) => String(n || 'foto').replace(/\.[^.]+$/, '') + (t === 'sfondo' ? '_parquet.jpg' : '_stanza.jpg');

  /** sostituisce lo sfondo a TUTTE le foto indicate (nessuna esclusa: se lo scontorno fallisce, la foto esce con solo la luce e un avviso) */
  S.inAttesa = new Set(); // articoli con elaborazione in coda o in corso
  S.elabora = (aid, opz = {}) => { S.inAttesa.add(aid); return _elabora(aid, opz).finally(() => S.inAttesa.delete(aid)); };
  const _elabora = (aid, opz = {}) => S.inCoda(async () => {
    const cfg = await S.cfg(), lista = await S.foto(aid);
    let src = lista.filter(f => (f.tipo === 'originale' && opz.solo !== 'persona') || (f.tipo === 'indossata_orig' && opz.solo !== 'oggetto'));
    if (opz.ids) src = src.filter(f => opz.ids.includes(f.id));
    src.sort((x, y) => (x.tipo === y.tipo ? 0 : x.tipo === 'originale' ? -1 : 1) || perOrdine(x, y));
    if (!src.length) return { n: 0, ok: 0, errori: [] };
    const signal = UI.job.inizia(`Preparo ${src.length} foto…`, true);
    const url = S.urlModello(cfg);
    let usaModello = false, motivo = '';
    try {
      if (cfg.usa_modello !== false) {
        const st = await Scontorno.stato(url);
        if (!st.scaricato) motivo = 'modello non ancora scaricato';
        else if (!st.webgpu.ok) motivo = st.webgpu.motivo;
        else {
          try { UI.job.passo('Avvio il modello di scontorno (la prima volta può richiedere un po\')…'); await Scontorno.carica(url); usaModello = true; }
          catch (e) { Scontorno.errore(e); motivo = 'modello non avviato: ' + e.message; }
        }
      } else motivo = 'modello disattivato nelle impostazioni';
    } catch (e) { motivo = e.message; }
    const pav = cfg.usa_pavimento_foto ? await S.pavimento() : null;
    let ok = 0, n = 0;
    const errori = [], t0 = Date.now();
    for (let i = 0; i < src.length; i++) {
      if (signal.aborted) break;
      const f = src[i];
      const resto = i ? Math.round((Date.now() - t0) / i * (src.length - i) / 1000) : null;
      UI.job.passo(`Foto ${i + 1} di ${src.length}${resto ? ` · circa ${resto} s alla fine` : ''}`, i / src.length);
      n++;
      try {
        const { bmp, ridotta } = await S.bitmap(f.blob);
        let maschera = null;
        if (usaModello) {
          try { maschera = await Scontorno.maschera(bmp, url); }
          catch (e) { Scontorno.errore(e); usaModello = false; motivo = 'errore del modello: ' + e.message; }
        }
        const pavimento = pav ? await createImageBitmap(pav) : null;
        const res = await processa({ bitmap: bmp, cfg: copiaProfonda(cfg), maschera, modo: f.tipo === 'originale' ? 'oggetto' : 'persona', nome: f.nome, pavimento, ridotta });
        if (!maschera && motivo) res.report.motivo_ripiego = motivo;
        const tipoOut = f.tipo === 'originale' ? 'sfondo' : 'indossata';
        for (const v of await S.foto(aid)) if (v.sorgente === f.id) await DB.del('foto', v.id);
        await DB.add('foto', { articolo: aid, tipo: tipoOut, sorgente: f.id, ordine: f.ordine, nome: nomeUscita(f.nome, tipoOut), blob: res.blob, mini: res.mini, confronto: res.confronto, report: res.report, w: res.w, h: res.h });
        if (res.report.sfondo_sostituito) ok++;
      } catch (e) { errori.push(`${f.nome}: ${e.message}`); }
    }
    await S.aggiornaCalcoli(aid, a => { a.errori_foto = errori; // gli errori di caricamento restano in errori_caricamento
      a.scontorno = usaModello ? 'modello' : 'ripiego'; a.motivo_ripiego = usaModello ? '' : motivo; });
    const annullato = signal.aborted;
    UI.job.fine(annullato ? `Interrotto: elaborate ${n} foto su ${src.length}. Le altre restano da elaborare.` :
      errori.length ? `${ok} foto con nuovo sfondo, ${errori.length} con errore: guarda la scheda Foto.` :
      `Fatto: ${ok} di ${n} foto con sfondo parquet${usaModello ? '' : ' (scontorno di ripiego)'}. Controlla il report qualità.`, !errori.length);
    return { n, ok, errori, annullato };
  });

  // ------------------------------------------------------------------ immagini AI (Gemini, il TUO account)
  const EN = { fronte: 'front', lato: 'side', retro: 'back' };
  async function fotoCapo(lista, cfg, a) {
    let capo = lista.filter(f => f.tipo === 'sfondo').sort(perOrdine);
    if (!capo.length) capo = lista.filter(f => f.tipo === 'originale').sort(perOrdine);
    const k = capo.findIndex(f => S.chiaveFoto(f) === a.copertina); if (k > 0) capo.unshift(capo.splice(k, 1)[0]);
    return capo.slice(0, +cfg.max_foto_capo_ai || 6);
  }
  async function salvaAI(aid, vista, rec) {
    for (const v of await S.foto(aid)) if (v.tipo === 'ai' && v.vista === vista) await DB.del('foto', v.id);
    return DB.add('foto', Object.assign({ articolo: aid, tipo: 'ai', vista, ordine: 1000 + (VISTE.indexOf(vista) + 1 || 9), nome: `ai_${vista}.png` }, rec));
  }
  async function generaE(aid, vista, parti, cfg, signal, avvisi) {
    try {
      const r = await Gemini.generaImmagine(cfg, parti, '3:4', { signal });
      const mini = await S.jpeg(r.blob, 900, 0.82), dim = await S.dimensioni(r.blob);
      await salvaAI(aid, vista, { stato: 'da_approvare', blob: r.blob, mini, modello: r.modello, nota: (r.testo || '').slice(0, 300), avvisi, w: dim.w, h: dim.h, data: VS.oggi() });
      return true;
    } catch (e) {
      if (signal && signal.aborted) throw e;
      await salvaAI(aid, vista, { stato: 'errore', avvisi: avvisi.concat([e.message]), data: VS.oggi() });
      return false;
    }
  }

  S.prova = (aid, viste) => S.inCoda(async () => {
    const cfg = await S.cfg(), rif = await S.rif(), a = await S.articolo(aid), lista = await S.foto(aid);
    if (!rif.fronte) throw new Error('Manca la tua foto frontale: aggiungila in Impostazioni › Le tue foto.');
    const capo = await fotoCapo(lista, cfg, a);
    if (!capo.length) throw new Error('Nessuna foto del capo.');
    const signal = UI.job.inizia('Preparo le immagini per Gemini…', true);
    try {
      const ordine = VISTE.filter(v => rif[v]), parti = [];
      for (let i = 0; i < ordine.length; i++) parti.push(Gemini.parteTesto(`Image ${i + 1}: person reference, ${EN[ordine[i]]} view.`), await Gemini.parteImmagine(rif[ordine[i]]));
      for (let j = 0; j < capo.length; j++) parti.push(Gemini.parteTesto(`Image ${ordine.length + j + 1}: garment photo.`), await Gemini.parteImmagine(capo[j].blob));
      parti.push(Gemini.parteTesto('Scene reference image (match this room, floor and light):'), await Gemini.parteImmagine(await S.scena(cfg), 1536));
      let fatte = 0;
      for (let k = 0; k < viste.length; k++) {
        const vista = viste[k], avvisi = [];
        if (!rif[vista]) {
          if (!cfg.consenti_viste_senza_riferimento) {
            await salvaAI(aid, vista, { stato: 'errore', avvisi: [`Nessuna tua foto "${vista}": vista NON generata, il modello dovrebbe inventare corpo e tatuaggi di quel lato. Aggiungila in Impostazioni.`] });
            continue;
          }
          avvisi.push(`Tua foto "${vista}" mancante: corpo e tatuaggi di quel lato sono INVENTATI.`);
        }
        UI.job.passo(`Nano Banana: vista ${vista} (${k + 1} di ${viste.length}) · di solito 30-90 secondi`, k / viste.length);
        const prompt = Gemini.promptProva(a.campi || {}, a.vestibilita, cfg.profilo, vista, ordine.length, capo.length);
        if (await generaE(aid, vista, parti.concat([Gemini.parteTesto(prompt)]), cfg, signal, avvisi)) fatte++;
      }
      await S.aggiornaCalcoli(aid);
      UI.job.fine(`Generate ${fatte} di ${viste.length} viste: approvale solo dopo il confronto.`, fatte > 0);
    } catch (e) { UI.job.fine(signal.aborted ? 'Annullato.' : e.message, false); if (!signal.aborted) throw e; }
  });

  S.manichino = (aid, tipo) => S.inCoda(async () => {
    const cfg = await S.cfg(), a = await S.articolo(aid), lista = await S.foto(aid);
    tipo = tipo || VS.cat((a.campi || {}).categoria)[1];
    if (!tipo) throw new Error('Per questa categoria (scarpe, borse, altro) il manichino non è previsto: scegli il tipo a mano.');
    const capo = await fotoCapo(lista, cfg, a);
    if (!capo.length) throw new Error('Nessuna foto del capo.');
    const signal = UI.job.inizia('Preparo le immagini per Gemini…', true);
    try {
      const parti = [];
      for (let j = 0; j < capo.length; j++) parti.push(Gemini.parteTesto(`Image ${j + 1}: garment photo.`), await Gemini.parteImmagine(capo[j].blob));
      parti.push(Gemini.parteTesto('Scene reference image (match this room, floor and light):'), await Gemini.parteImmagine(await S.scena(cfg), 1536));
      parti.push(Gemini.parteTesto(Gemini.promptManichino(a.campi || {}, a.vestibilita, tipo, capo.length, cfg.manichino_misure)));
      UI.job.passo('Nano Banana: manichino · di solito 30-90 secondi', 0.1);
      for (const v of await S.foto(aid)) if (v.tipo === 'ai' && String(v.vista).startsWith('manichino')) await DB.del('foto', v.id);
      const ok = await generaE(aid, 'manichino_' + tipo, parti, cfg, signal, []);
      await S.aggiornaCalcoli(aid);
      UI.job.fine(ok ? 'Manichino generato: da approvare.' : 'Manichino non generato: guarda il motivo nella scheda.', ok);
    } catch (e) { UI.job.fine(signal.aborted ? 'Annullato.' : e.message, false); if (!signal.aborted) throw e; }
  });

  // ------------------------------------------------------------------ via gratuita: app Gemini usata a mano
  /** foto da allegare e istruzioni da incollare nell'app Gemini, per una vista ('fronte'|'lato'|'retro') o un manichino ('manichino_busto'...) */
  S.kitApp = async function (aid, scelta) {
    const cfg = await S.cfg(), rif = await S.rif(), a = await S.articolo(aid), lista = await S.foto(aid);
    S.ricalcola(a, cfg, await S.vendite(), lista);
    const capo = (await fotoCapo(lista, cfg, a)).slice(0, 3), files = [], avvisi = [];
    if (!capo.length) throw new Error('Nessuna foto del capo.');
    let nCapo = 0;
    const nomeCapo = () => `capo_${++nCapo}.jpg`;
    let prompt;
    if (scelta.startsWith('manichino_')) {
      prompt = Gemini.promptManichinoApp(a.campi || {}, a.vestibilita, scelta.slice(10), cfg.manichino_misure);
    } else {
      if (!rif.fronte) throw new Error('Manca la tua foto frontale: aggiungila in Impostazioni › Le tue foto.');
      const persone = [rif[scelta] ? scelta : null, scelta !== 'fronte' ? 'fronte' : null].filter(Boolean);
      if (!rif[scelta]) avvisi.push(`Manca la tua foto "${scelta}": corpo e tatuaggi di quel lato verrebbero inventati.`);
      for (const v of persone) files.push(new File([await S.jpeg(rif[v], 2048, 0.92)], `tu_${v}.jpg`, { type: 'image/jpeg' }));
      prompt = Gemini.promptProvaApp(a.campi || {}, a.vestibilita, cfg.profilo, scelta);
    }
    for (const f of capo) files.push(new File([await S.jpeg(f.blob, 2048, 0.92)], nomeCapo(), { type: 'image/jpeg' }));
    files.push(new File([await S.scena(cfg)], 'stanza_parquet.jpg', { type: 'image/jpeg' }));
    return { prompt, files, avvisi };
  };
  /** importa un'immagine generata a mano: va nell'elenco da approvare, come le altre */
  S.importaAI = async function (aid, scelta, file) {
    const mini = await S.jpeg(file, 900, 0.82), dim = await S.dimensioni(file);
    if (scelta.startsWith('manichino_')) for (const v of await S.foto(aid)) if (v.tipo === 'ai' && String(v.vista).startsWith('manichino')) await DB.del('foto', v.id);
    const avvisi = ['Generata a mano nell\'app Gemini: confrontala con molta attenzione (volto, ogni tatuaggio, corporatura, colore e difetti del capo) prima di approvarla.'];
    if (Math.max(dim.w, dim.h) < 1200) avvisi.push(`Risoluzione ${dim.w}×${dim.h}: su Vinted si vedrà meno nitida delle altre foto.`);
    const blob = file.slice(0, file.size, file.type || 'image/png');
    await salvaAI(aid, scelta, { stato: 'da_approvare', blob, mini, modello: 'app Gemini (a mano)', manuale: true, avvisi, w: dim.w, h: dim.h, data: VS.oggi() });
    return S.aggiornaCalcoli(aid);
  };
  S.zipFile = async files => { const z = new JSZip(); files.forEach((f, i) => z.file(`${i + 1}_${f.name}`, f)); return z.generateAsync({ type: 'blob', compression: 'STORE' }); };

  S.statoAI = async (aid, id, stato) => { const f = await DB.get('foto', id); if (!f) return; f.stato = stato; await DB.put('foto', f); await S.aggiornaCalcoli(aid); };

  S.precompila = aid => S.inCoda(async () => {
    const cfg = await S.cfg(), lista = await S.foto(aid);
    const foto = lista.filter(f => f.tipo === 'originale').sort(perOrdine).slice(0, 8);
    if (!foto.length) throw new Error('Nessuna foto da leggere.');
    UI.job.inizia('Gemini legge foto ed etichette…', false);
    try {
      const parti = [];
      for (const f of foto) parti.push(await Gemini.parteImmagine(f.blob, 1536));
      parti.push(Gemini.parteTesto(Gemini.PROMPT_ATTRIBUTI));
      const out = await Gemini.generaJSON(cfg, parti);
      await S.aggiornaCalcoli(aid, a => { a.suggerimenti = out && typeof out === 'object' ? out : {}; });
      UI.job.fine('Proposte pronte: controllale e inseriscile nei campi.', true);
    } catch (e) { UI.job.fine(e.message, false); throw e; }
  });

  S.screenshot = (aid, files) => S.inCoda(async () => {
    const cfg = await S.cfg();
    UI.job.inizia('Gemini legge gli screenshot…', false);
    try {
      const parti = [];
      for (const f of [...files].slice(0, 10)) parti.push(await Gemini.parteImmagine(f, 2048));
      parti.push(Gemini.parteTesto(Gemini.PROMPT_COMPARABILI));
      const out = await Gemini.generaJSON(cfg, parti);
      const annunci = ((out && out.annunci) || []).filter(x => VS.num(x.prezzo) > 0)
        .map(x => ({ p: VS.num(x.prezzo), c: x.condizione || '', f: x.preferiti ?? '', testo: [x.marca, x.taglia, x.titolo].filter(Boolean).join(' · ') }));
      await S.aggiornaCalcoli(aid, a => { a.comparabili_proposti = annunci; });
      UI.job.fine(`Letti ${annunci.length} annunci: segna "stesso modello" e "stessa taglia", poi aggiungili.`, true);
      return annunci.length;
    } catch (e) { UI.job.fine(e.message, false); throw e; }
  });

  // ------------------------------------------------------------------ pubblicazione e vendite
  S.pubblicato = (aid, prezzo, data) => S.aggiornaCalcoli(aid, a => {
    a.stato = 'pubblicato'; a.prezzo_pubblicato = VS.num(prezzo) || (a.prezzo || {}).prezzo_pubblicazione || null;
    a.data_pubblicazione = /^\d{4}-\d{2}-\d{2}$/.test(data || '') ? data : VS.oggi();
  });
  S.offerta = async function (aid, importo) {
    const a = await S.articolo(aid), r = a.prezzo || {};
    if (!r.ok) throw new Error('Calcola prima il prezzo (scheda Prezzo).');
    const gg = a.data_pubblicazione ? VS.giorniTra(a.data_pubblicazione, VS.oggi()) : 0;
    const v = VS.valutaOfferta(importo, r, gg);
    const testo = { accetta: 'Accetta', rilancia: `Rilancia a ${VS.eur(v.prezzo)}`, rifiuta: `Rifiuta, proponi ${VS.eur(v.prezzo)}` }[v.azione];
    await DB.add('eventi', { articolo: aid, tipo: 'offerta', data: VS.oggi(), importo, azione: v.azione, consiglio: testo, motivo: v.motivo });
    return Object.assign(v, { testo });
  };
  S.vendita = async function (aid, dati) {
    const a = await S.articolo(aid), r = a.prezzo || {};
    const gg = a.data_pubblicazione ? Math.max(0, VS.giorniTra(a.data_pubblicazione, VS.oggi())) : null;
    for (const e of await S.eventi(aid)) if (e.tipo === 'vendita') await DB.del('eventi', e.id);
    await DB.add('eventi', { articolo: aid, tipo: 'vendita', data: VS.oggi(), prezzo_finale: dati.prezzo_finale, giorni_vendita: gg,
      mediana_comparabili: r.mediana_comparabili || null, prezzo_equilibrato: r.equilibrato || null, posizione: a.posizione || null,
      contestazione: !!dati.contestazione, spedizione_documentata: !!dati.spedizione_documentata });
    return S.aggiornaCalcoli(aid, x => { x.stato = 'venduto'; x.data_vendita = VS.oggi(); });
  };
  S.bump = (aid, d) => DB.add('eventi', Object.assign({ articolo: aid, tipo: 'bump', data: VS.oggi() }, d));

  /** cosa fare adesso con un articolo (lista in home) */
  S.prossimo = function (a) {
    if (a.stato === 'bozza') return 'completa, controlla le foto e pubblica';
    if (a.stato !== 'pubblicato' || !a.data_pubblicazione) return '';
    const gg = VS.giorniTra(a.data_pubblicazione, VS.oggi()), piano = (a.prezzo || {}).piano_ribassi || [];
    const passati = piano.filter(s => s.giorno <= gg), futuri = piano.filter(s => s.giorno > gg), cur = passati[passati.length - 1];
    if (cur && a.prezzo_pubblicato && cur.prezzo < a.prezzo_pubblicato - 0.01) return `online da ${gg} gg: porta il prezzo a ${VS.eur(cur.prezzo)}`;
    if (futuri.length) return `online da ${gg} gg: prossimo controllo al giorno ${futuri[0].giorno}`;
    return `online da ${gg} gg: revisione (foto, titolo, stagione)`;
  };

  // ------------------------------------------------------------------ backup e trasferimento tra dispositivi
  const est = t => /png/.test(t) ? 'png' : /webp/.test(t) ? 'webp' : /heic|heif/.test(t) ? 'heic' : 'jpg';
  S.esporta = async function (conChiave, progresso) {
    const zip = new JSZip();
    const [articoli, eventi, foto] = await Promise.all([DB.tutti('articoli'), DB.tutti('eventi'), DB.tutti('foto')]);
    const cfg = copiaProfonda(await S.cfg()); if (!conChiave) cfg.gemini_api_key = '';
    const meta = foto.map(f => {
      const m = Object.assign({}, f);
      for (const k of ['blob', 'mini', 'confronto']) if (f[k]) { const nome = `foto/${f.id}_${k}.${est(f[k].type)}`; zip.file(nome, f[k]); m[k] = { file: nome, type: f[k].type }; }
      return m;
    });
    const conf = {};
    for (const k of ['rif_fronte', 'rif_lato', 'rif_retro', 'pavimento']) { const b = await DB.get('config', k); if (b) { const nome = `config/${k}.${est(b.type)}`; zip.file(nome, b); conf[k] = { file: nome, type: b.type }; } }
    zip.file('vinted-studio.json', JSON.stringify({ app: 'vinted-studio-web', versione: 1, data: new Date().toISOString(), cfg, articoli, eventi, foto: meta, config: conf }));
    return zip.generateAsync({ type: 'blob', compression: 'STORE' }, m => progresso && progresso(m.percent / 100));
  };
  S.importa = async function (file, progresso) {
    const zip = await JSZip.loadAsync(file), j = zip.file('vinted-studio.json');
    if (!j) throw new Error('Questo file non è un backup di Vinted Studio.');
    const d = JSON.parse(await j.async('string'));
    if (d.app !== 'vinted-studio-web') throw new Error('Backup non riconosciuto.');
    const leggi = async ref => ref && zip.file(ref.file) ? new Blob([await zip.file(ref.file).async('arraybuffer')], { type: ref.type || 'image/jpeg' }) : null;
    const vecchia = (await S.cfg()).gemini_api_key;
    for (const s of ['articoli', 'foto', 'eventi', 'config']) await DB.svuota(s);
    const cfg = unisci(DEFAULT, d.cfg); if (!cfg.gemini_api_key) cfg.gemini_api_key = vecchia; await S.salvaCfg(cfg);
    for (const a of d.articoli || []) await DB.put('articoli', a);
    for (const e of d.eventi || []) await DB.put('eventi', e);
    let i = 0;
    for (const m of d.foto || []) {
      const f = Object.assign({}, m);
      for (const k of ['blob', 'mini', 'confronto']) f[k] = await leggi(m[k]);
      await DB.put('foto', f);
      progresso && progresso(++i / (d.foto.length || 1));
    }
    for (const [k, ref] of Object.entries(d.config || {})) { const b = await leggi(ref); if (b) await DB.put('config', b, k); }
    return { articoli: (d.articoli || []).length, foto: (d.foto || []).length };
  };
  S.cancellaTutto = async function () {
    for (const s of ['articoli', 'foto', 'eventi', 'config']) await DB.svuota(s);
    _cfg = null;
  };

  /** pacchetto di un articolo: foto numerate nell'ordine giusto + testi */
  S.zipArticolo = async function (a, lista) {
    const zip = new JSZip(), ff = S.fotoFinali(a, lista).filter(x => !x.grezza);
    ff.forEach(x => zip.file(`${String(x.n).padStart(2, '0')}_${x.f.nome.replace(/[^\w.-]+/g, '_')}`.replace(/\.png$/, '.png'), x.f.blob));
    const ann = a.annuncio || {}, r = a.prezzo || {};
    zip.file('annuncio.txt', [ann.titolo, '', ann.descrizione, '', 'Categoria: ' + (ann.categoria_vinted || ''), r.ok ? `Prezzo: ${VS.eur(r.prezzo_pubblicazione)} (minimo ${VS.eur(r.prezzo_minimo)})` : ''].join('\n'));
    return zip.generateAsync({ type: 'blob', compression: 'STORE' });
  };

  g.S = S;
})(self);
