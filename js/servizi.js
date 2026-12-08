/* Vinted Studio — dati e lavori: impostazioni, articoli, foto, elaborazione sfondi, Gemini, vendite, backup. */
(function (g) {
  'use strict';

  const DEFAULT = {
    gemini_api_key: '', modello_immagini: 'gemini-3-pro-image', modello_testo: '', risoluzione_ai: '2K', credito_mensile_usd: 0,
    soglia_valore_ai: 25, max_foto_capo_ai: 6, consenti_viste_senza_riferimento: false,
    manichino_misure: { busto: 96, vita: 74, fianchi: 104 },
    profilo: Object.assign({}, VS.PROFILO_DEFAULT),
    usa_modello: true, url_modello: '', usa_pavimento_foto: false, sfondo: 'bianco', colore_bianco: [252, 252, 251],
    seed_pavimento: 7, doghe_lato_corto: 7, colore_parquet: [201, 200, 197],
    luminosita_auto: true, bianco_obiettivo: 0.92, guadagno_min: 1.0, guadagno_max: 1.6, ev_manuale: 0,
    qualita_jpeg: 95, ombra_intensita: 0.30, distanza_parete: 0.10,
    raddrizza: true, bilanciamento: 'prudente', togli_pelucchi: true, verso_ai: true, verifica_fedelta: true,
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
  S.cfg = async () => {
    if (!_cfg) {
      const salvata = await DB.get('config', 'cfg');
      _cfg = unisci(DEFAULT, salvata);
      if (salvata && salvata.sfondo === undefined && salvata.usa_pavimento_foto) _cfg.sfondo = 'foto'; // chi usava la foto del pavimento la ritrova
    }
    return _cfg;
  };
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
        const mini = await S.jpeg(file, 600, 0.8), dim = await S.dimensioni(file), nome = file.name || 'foto.jpg', capo = tipo === 'originale';
        // foto delle misure (con il metro) ed etichette: restano originali, così metro e scritte si leggono
        const misure = capo && !!(file._misure || MISURE.test(nome));
        const trattamento = file._trattamento || (capo && (misure || ORIG.test(nome)) ? 'originale' : 'auto');
        const rec = { articolo: aid, tipo, nome, blob: file.slice(0, file.size, file.type), mini, ordine: ++base, w: dim.w, h: dim.h, trattamento };
        if (misure) rec.misure = true;
        const id = await DB.add('foto', rec);
        nuovi.push(id);
      } catch (e) { errori.push(`${file.name}: ${e.message}`); }
    }
    return { nuovi, errori };
  };

  const MISURE = /misur|(^|[^a-zà-ù])metr[oi]([^a-zà-ù]|$)/i; // foto del capo con il metro
  const COPERTINA = /^0*1_/;                                     // "1_qualcosa.jpg" è sempre la copertina
  S.eMisure = f => !!(f && (f.misure || MISURE.test(f.nome || '')));
  S.eCopertina = f => !!(f && COPERTINA.test(f.nome || ''));
  /** vista di un'immagine AI: 'fronte' | 'lato' | 'retro' (su di te) oppure 'manichino_<tipo>_<vista>' */
  S.vistaAI = v => { const m = /^manichino_([a-z]+?)(?:_(fronte|lato|retro))?$/.exec(v || ''); return m ? { manichino: true, tipo: m[1], vista: m[2] || 'fronte' } : { manichino: false, vista: v }; };
  const ORD_VISTE = v => { const i = VISTE.indexOf(v); return i < 0 ? 9 : i; };

  /** foto da caricare su Vinted, nell'ordine scelto dalla venditrice:
      copertina (file "1_…"), manichino AI fronte/lato/retro, prova virtuale AI fronte/lato/retro,
      altre foto del capo, indossate vere, etichette e dettagli, misure. Vinted ne accetta al massimo 20. */
  S.fotoFinali = function (a, lista) {
    const perId = new Map(lista.map(f => [f.id, f])), fatte = new Set(lista.filter(f => f.sorgente).map(f => f.sorgente));
    const voci = [];
    for (const f of lista) {
      if (f.tipo === 'sfondo') voci.push({ f, src: perId.get(f.sorgente) || f });
      else if (f.tipo === 'originale' && !fatte.has(f.id)) voci.push({ f, src: f, grezza: true });
    }
    voci.sort((x, y) => perOrdine(x.src, y.src));
    const G = { copertina: [], capo: [], etichette: [], misure: [] };
    for (const x of voci) {
      const det = x.grezza ? x.src.trattamento === 'originale' : !!(x.f.report && x.f.report.dettaglio);
      G[S.eCopertina(x.src) ? 'copertina' : S.eMisure(x.src) ? 'misure' : det ? 'etichette' : 'capo'].push(x);
    }
    const nome = (x, t) => ({ f: x.f, tipo: x.grezza ? 'da elaborare' : t, grezza: !!x.grezza });
    const ai = lista.filter(f => f.tipo === 'ai' && f.stato === 'approvata' && f.blob).map(f => ({ f, v: S.vistaAI(f.vista) }));
    const perVista = (p, q) => ORD_VISTE(p.v.vista) - ORD_VISTE(q.v.vista);
    const man = ai.filter(x => x.v.manichino).sort(perVista).map(x => ({ f: x.f, tipo: `manichino AI · ${x.v.vista}` }));
    const prova = ai.filter(x => !x.v.manichino).sort(perVista).map(x => ({ f: x.f, tipo: `su di te AI · ${x.v.vista}` }));
    const ind = lista.filter(f => f.tipo === 'indossata').sort(perOrdine).map(f => ({ f, tipo: 'indossata vera' }))
      .concat(lista.filter(f => f.tipo === 'indossata_orig' && !fatte.has(f.id)).sort(perOrdine).map(f => ({ f, tipo: 'da elaborare', grezza: true })));
    // senza un file "1_…", la copertina è la prima foto del capo (mai un'immagine AI)
    const prima = G.copertina.length ? G.copertina.shift() : G.capo.length ? G.capo.shift() : null;
    let out = [
      ...(prima ? [nome(prima, 'articolo')] : []), ...man, ...prova,
      ...G.copertina.map(x => nome(x, 'articolo')), ...G.capo.map(x => nome(x, 'articolo')), ...ind,
      ...G.etichette.map(x => nome(x, 'etichetta')), ...G.misure.map(x => nome(x, 'misure')),
    ];
    // copertina scelta a mano con la stella: vince sull'ordine automatico
    const k = out.findIndex(x => S.chiaveFoto(x.f) === a.copertina);
    if (k > 0) out.unshift(out.splice(k, 1)[0]);
    out.forEach((x, i) => { x.n = i + 1; });
    return out;
  };
  S.daElaborare = lista => { const fatte = new Set(lista.filter(f => f.sorgente).map(f => f.sorgente)); return lista.filter(f => (f.tipo === 'originale' || f.tipo === 'indossata_orig') && !fatte.has(f.id)); };

  /** 'originale' (etichetta/dettaglio: niente scontorno), 'scontorna' (sempre sfondo nuovo) o 'auto' */
  /** opzioni per singola foto (rotazione, raddrizzatura, pelucchi): si salvano sulla foto originale e la si rielabora */
  S.impostaFoto = async function (aid, modifiche) {
    const ids = [];
    for (const [srcId, m] of Object.entries(modifiche)) { const f = await DB.get('foto', +srcId); if (!f) continue; Object.assign(f, m); await DB.put('foto', f); ids.push(+srcId); }
    return ids.length ? S.elabora(aid, { ids }) : null;
  };
  S.ruotaFoto = function (aid, rotazioni) { // { srcId: gradi in senso orario da aggiungere }
    return (async () => {
      const mod = {};
      for (const [id, d] of Object.entries(rotazioni)) { const f = await DB.get('foto', +id); if (!f) continue; mod[id] = { rotazione: (((f.rotazione || 0) + d) % 360 + 360) % 360, rotazione_manuale: true }; }
      return S.impostaFoto(aid, mod);
    })();
  };

  /** Gemini guarda le foto del capo (piccole, senza quelle indossate) e dice se qualcuna è girata di 90° o capovolta */
  async function controllaVerso(src, cfg, prefisso) {
    const da = src.filter(f => f.tipo === 'originale' && !f.verso_controllato && !f.rotazione_manuale);
    if (!da.length) return 0;
    UI.job.passo((prefisso || '') + 'Gemini controlla il verso delle foto…');
    let girate = 0;
    for (let i = 0; i < da.length; i += 10) {
      const blocco = da.slice(i, i + 10), parti = [];
      for (let k = 0; k < blocco.length; k++) { parti.push(Gemini.parteTesto(`Foto ${k + 1}:`)); parti.push(await Gemini.parteImmagine(blocco[k].blob, 448)); }
      parti.push(Gemini.parteTesto(Gemini.PROMPT_VERSO));
      const out = await Gemini.generaJSON(cfg, parti), lista = (out && Array.isArray(out.foto)) ? out.foto : [];
      for (let k = 0; k < blocco.length; k++) {
        const f = blocco[k], r = lista.find(x => +x.n === k + 1) || {}, gradi = +r.ruota;
        f.verso_controllato = true;
        if (r.sicuro === true && [90, 180, 270].includes(gradi)) { f.rotazione = gradi; f.rotazione_auto = true; girate++; }
        await DB.put('foto', f);
      }
    }
    return girate;
  }

  S.impostaTrattamento = async function (aid, srcId, valore) {
    const f = await DB.get('foto', srcId); if (!f) return;
    f.trattamento = valore; await DB.put('foto', f);
    return S.elabora(aid, { ids: [srcId] });
  };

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
    ann.firma = VS.firmaTesto(c, opz); ann.opz = opz;
    ann.titolo_auto = ann.titolo; ann.descrizione_auto = ann.descrizione; ann.fonte = 'automatico';
    if (a.testo && (a.testo.titolo || a.testo.descrizione)) {
      // testo scritto con Gemini o modificato a mano: vale quello, i dati restano per i controlli
      ann.titolo = a.testo.titolo || ann.titolo; ann.descrizione = a.testo.descrizione || ann.descrizione;
      // la nota sulle foto segue sempre le foto vere (es. immagini AI approvate dopo aver scritto il testo)
      const nota = VS.notaFoto(opz), d0 = ann.descrizione;
      if (/^Nota sulle foto:.*$/m.test(d0)) ann.descrizione = d0.replace(/^Nota sulle foto:.*$/m, 'Nota sulle foto: ' + nota);
      else if (opz.dichiaraAI && (opz.aiProva || opz.aiManichino)) ann.descrizione = inserisciNota(d0, nota);
      if (d0.length <= 2000 && ann.descrizione.length > 2000) ann.descrizione = accorcia(ann.descrizione, 2000);
      ann.fonte = a.testo.fonte || 'manuale'; ann.superato = a.testo.firma !== ann.firma;
      ann.pronto = !/\[__|\[DA COMPLETARE\]/.test(ann.descrizione) && !ann.campi_mancanti.length;
    }
    ann.avvisi = VS.controllaTesto(ann.titolo, ann.descrizione, c, prof);
    let pos = null;
    if (r.ok && r.mediana_comparabili) {
      const rr = r.prezzo_pubblicazione / r.mediana_comparabili;
      pos = rr < 0.9 ? 'bassa' : rr > 1.1 ? 'alta' : 'media';
      r.avvisi.push('Giorni attesi alla vendita: ' + VS.stimaGiorni(vendite, pos));
    }
    Object.assign(a, { vestibilita: vest, prezzo: r, annuncio: ann, posizione: pos, titolo: ann.titolo });
    return a;
  };
  // ------------------------------------------------------------------ testi dell'annuncio
  /** limiti di lunghezza: la nota sulle foto la aggiunge l'app, quindi Gemini scrive il resto */
  function limiti(nota) { const max = Math.max(1200, 2000 - nota.length - 22); return { max, min: Math.max(900, max - 250) }; }
  function inserisciNota(desc, nota) {
    desc = String(desc || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
    const i = desc.search(/\n\s*parole chiave\s*:/i);
    return i >= 0 ? desc.slice(0, i).trim() + '\n\nNota sulle foto: ' + nota + '\n' + desc.slice(i).replace(/^\n\s*/, '\n') : desc + '\n\nNota sulle foto: ' + nota;
  }
  function accorcia(desc, max) {
    if (desc.length <= max) return desc;
    // prima si tolgono parole chiave dalla coda, poi si taglia all'ultimo paragrafo intero
    const m = desc.match(/\n(Parole chiave:\s*)([^\n]*)$/i);
    if (m) {
      let parole = m[2].split(/\s*,\s*/), base = desc.slice(0, desc.length - m[0].length);
      while (parole.length > 4 && (base + '\n' + m[1] + parole.join(', ')).length > max) parole.pop();
      desc = base + '\n' + m[1] + parole.join(', ');
      if (desc.length <= max) return desc;
    }
    const cut = desc.slice(0, max), j = cut.lastIndexOf('\n');
    return (j > max * 0.6 ? cut.slice(0, j) : cut).trim();
  }
  S.pulisciTitolo = t => String(t || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').replace(/^["'«]|["'»]$/g, '').trim();

  /** Gemini scrive titolo e descrizione partendo solo dai dati del capo (nessuna foto inviata) */
  S.scriviTesti = async function (aid, opz = {}) {
    const cfg = await S.cfg();
    if (!cfg.gemini_api_key) throw new Error('Collega Gemini in Collegamenti per scrivere i testi.');
    const lista = await S.foto(aid), a = await S.articolo(aid); if (!a) return null;
    S.ricalcola(a, cfg, await S.vendite(), lista);
    const c = a.campi || {}, ann = a.annuncio, prof = cfg.profilo || {}, cat = c.categoria || 'altro';
    const nota = VS.notaFoto(ann.opz), lim = limiti(nota);
    const misure = {};
    for (const k of VS.cat(cat)[2]) { const v = (c.misure || {})[k]; misure[VS.MISURE[k].split(',')[0].toLowerCase()] = v === undefined || v === null || v === '' ? null : (k === 'taglia_eu' ? String(v) : VS.num(v) + ' cm'); }
    const fatti = {
      categoria: VS.cat(cat)[0], tipologia: c.tipo || '', marca: c.marca || '', modello: c.modello || '', taglia: c.taglia || null,
      colore: c.colore || '', composizione: c.materiale || null, condizione: VS.CONDIZIONI[VS.normCond(c.condizione)],
      difetti: String(c.difetti || '').split(/[\n;]+/).map(x => x.trim()).filter(Boolean), dettaglio: c.dettaglio_titolo || '', stile: c.stile || '',
      note_venditrice: c.note || '', misure_in_piano: misure,
      vestibilita: (a.vestibilita || {}).it || [],
      profilo_venditrice: prof.altezza_cm ? { altezza_cm: prof.altezza_cm, taglia_abituale: prof.taglia || '', foto_indossate_reali: !!ann.opz.indossateReali } : null,
      materiali_menu: VS.materialiMenu(c.materiale).menu, materiali_extra: VS.materialiMenu(c.materiale).extra,
      stagione_suggerita: VS.stagione(VS.fibra(c.materiale)), parole_chiave_base: VS.paroleChiave(c), titolo_proposto: ann.titolo_auto,
    };
    UI.job.inizia((opz.prefisso || '') + 'Gemini scrive titolo e descrizione…', false);
    try {
      const out = await Gemini.generaJSON(cfg, [Gemini.parteTesto(Gemini.promptTesti(fatti, lim))], { temperature: 0.7 });
      let titolo = S.pulisciTitolo(out && out.titolo), desc = String((out && out.descrizione) || '').trim();
      if (!titolo || desc.length < 200) throw new Error('Gemini ha risposto con un testo incompleto: riprova.');
      if (titolo.length > 80) titolo = titolo.slice(0, 80).replace(/\s+\S*$/, '');
      desc = accorcia(desc, lim.max);
      desc = accorcia(inserisciNota(desc, nota), 2000);
      await S.aggiornaCalcoli(aid, x => { x.testo = { titolo, descrizione: desc, fonte: 'gemini', data: VS.oggi(), firma: ann.firma }; });
      UI.job.fine((opz.prefisso || '') + 'Testo scritto: rileggilo prima di pubblicare.', true);
      return { titolo, descrizione: desc };
    } catch (e) { UI.job.fine(e.message, false); throw e; }
  };
  S.salvaTesto = async function (aid, titolo, descrizione) {
    return S.aggiornaCalcoli(aid, a => {
      const prima = a.testo || {};
      a.testo = { titolo: S.pulisciTitolo(titolo), descrizione: String(descrizione || '').replace(/\r/g, '').trim(), fonte: prima.fonte === 'gemini' || prima.fonte === 'gemini_modificato' ? 'gemini_modificato' : 'manuale', data: VS.oggi(), firma: (a.annuncio || {}).firma || prima.firma };
    });
  };
  S.testoAutomatico = aid => S.aggiornaCalcoli(aid, a => { delete a.testo; });
  S.confermaTesto = aid => S.aggiornaCalcoli(aid, a => { if (a.testo) a.testo.firma = (a.annuncio || {}).firma; });

  // Un salvataggio alla volta per articolo. Prima due salvataggi automatici vicini (es. le proposte di Gemini
  // e la descrizione del capo per le immagini AI) leggevano la stessa copia e il secondo cancellava il primo.
  const blocchi = new Map();
  S.aggiornaCalcoli = function (aid, modifica) {
    const k = String(aid), prima = blocchi.get(k) || Promise.resolve();
    const p = prima.then(async () => {
      const a = await S.articolo(aid); if (!a) return null;
      if (modifica) modifica(a);
      S.ricalcola(a, await S.cfg(), await S.vendite(), await S.foto(aid));
      await S.salvaArticolo(a);
      return a;
    });
    const fine = p.then(() => {}, () => {}); blocchi.set(k, fine);
    fine.then(() => { if (blocchi.get(k) === fine) blocchi.delete(k); });
    return p;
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
    const k = [cfg.sfondo, cfg.seed_pavimento, cfg.colore_parquet].join('|');
    if (!scene.has(k)) scene.set(k, await immagine('stanza', { w: 1152, h: 1536, cfg: copiaProfonda(cfg) }));
    return scene.get(k);
  };

  const nomeUscita = (n, t) => String(n || 'foto').replace(/\.[^.]+$/, '') + '_pronta.jpg';

  /** sostituisce lo sfondo a TUTTE le foto indicate (nessuna esclusa: se lo scontorno fallisce, la foto esce con solo la luce e un avviso) */
  S.inAttesa = new Set(); // articoli con elaborazione in coda o in corso
  S.prenotati = new Set(); // bozze importate in attesa del loro turno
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
    const pav = cfg.sfondo === 'foto' ? await S.pavimento() : null;
    if (cfg.gemini_api_key && cfg.verso_ai !== false) {
      try { await controllaVerso(src, cfg, opz.prefisso); }
      catch (e) { console.warn('controllo del verso non riuscito', e); }
    }
    const art = await S.articolo(aid), noPel = VS.motivoNoPelucchi((art && art.campi) || {});
    let ok = 0, n = 0, det = 0;
    const errori = [], t0 = Date.now();
    for (let i = 0; i < src.length; i++) {
      if (signal.aborted) break;
      const f = src[i];
      const resto = i ? Math.round((Date.now() - t0) / i * (src.length - i) / 1000) : null;
      UI.job.passo(`${opz.prefisso || ''}Foto ${i + 1} di ${src.length}${resto ? ` · circa ${resto} s alla fine` : ''}`, i / src.length);
      n++;
      try {
        let { bmp, ridotta } = await S.bitmap(f.blob);
        let maschera = null;
        const trattamento = f.trattamento || 'auto';
        // verso giusto (quarti di giro) e piccola inclinazione; le etichette lasciate originali non si raddrizzano
        const quarti = ((f.rotazione || 0) % 360 + 360) % 360;
        let incl = null;
        if (cfg.raddrizza !== false && f.raddrizza !== false && trattamento !== 'originale') incl = VSImg.stimaInclinazione(bmp);
        const angolo = incl && incl.correggi ? incl.angolo : 0;
        if (quarti || angolo) { const r = await VSImg.ruota(bmp, quarti, angolo); bmp.close && bmp.close(); bmp = r; }
        const pelucchi = cfg.togli_pelucchi !== false && f.pelucchi !== false && !noPel;
        const motivoNoPel = pelucchi ? '' : f.pelucchi === false ? 'disattivato per questa foto' : cfg.togli_pelucchi === false ? 'disattivato nelle impostazioni' : noPel;
        if (usaModello && trattamento !== 'originale') {
          try { maschera = await Scontorno.maschera(bmp, url); }
          catch (e) { Scontorno.errore(e); usaModello = false; motivo = 'errore del modello: ' + e.message; }
        }
        const pavimento = pav ? await createImageBitmap(pav) : null;
        const res = await processa({ bitmap: bmp, cfg: copiaProfonda(cfg), maschera, modo: f.tipo === 'originale' ? 'oggetto' : 'persona', nome: f.nome, pavimento, ridotta, trattamento,
          rotazione: quarti, raddrizzata: angolo, pelucchi, motivo_no_pelucchi: motivoNoPel });
        if (f.rotazione_auto && quarti) res.report.avvisi.push(`Girata di ${quarti}° perché sembrava ${quarti === 180 ? 'capovolta' : 'di lato'} (controllo di Gemini). Se è sbagliato, ruotala con il pulsante sulla foto.`);
        if (!maschera && motivo && trattamento !== 'originale') res.report.motivo_ripiego = motivo;
        const tipoOut = f.tipo === 'originale' ? 'sfondo' : 'indossata';
        for (const v of await S.foto(aid)) if (v.sorgente === f.id) await DB.del('foto', v.id);
        await DB.add('foto', { articolo: aid, tipo: tipoOut, sorgente: f.id, ordine: f.ordine, nome: nomeUscita(f.nome, tipoOut), blob: res.blob, mini: res.mini, confronto: res.confronto, report: res.report, w: res.w, h: res.h });
        if (res.report.sfondo_sostituito) ok++;
        if (res.report.dettaglio) det++;
      } catch (e) { errori.push(`${f.nome}: ${e.message}`); }
    }
    await S.aggiornaCalcoli(aid, a => { a.errori_foto = errori; // gli errori di caricamento restano in errori_caricamento
      a.scontorno = usaModello ? 'modello' : 'ripiego'; a.motivo_ripiego = usaModello ? '' : motivo; });
    const annullato = signal.aborted;
    UI.job.fine(annullato ? `Interrotto: elaborate ${n} foto su ${src.length}. Le altre restano da elaborare.` :
      errori.length ? `${ok} foto con nuovo sfondo, ${errori.length} con errore: guarda la scheda Foto.` :
      `Fatto: ${ok} di ${n} foto con sfondo ${{ parquet: 'parquet', foto: 'del tuo pavimento' }[cfg.sfondo] || 'bianco'}${det ? `, ${det} etichett${det === 1 ? 'a' : 'e'}/dettagli lasciat${det === 1 ? 'a' : 'i'} originali` : ''}${usaModello || ok === 0 ? '' : ' (scontorno di ripiego)'}. Controlla il report qualità.`, !errori.length);
    return { n, ok, errori, annullato };
  });

  // ------------------------------------------------------------------ immagini AI (Gemini, il TUO account)
  const EN = { fronte: 'front', lato: 'side', retro: 'back' };
  async function fotoCapo(lista, cfg, a) {
    const perId = new Map(lista.map(f => [f.id, f]));
    let capo = lista.filter(f => f.tipo === 'sfondo' && !(f.report && f.report.dettaglio) && !S.eMisure(perId.get(f.sorgente))).sort(perOrdine);
    if (!capo.length) capo = lista.filter(f => f.tipo === 'sfondo').sort(perOrdine);
    if (!capo.length) capo = lista.filter(f => f.tipo === 'originale').sort(perOrdine);
    const k = capo.findIndex(f => S.chiaveFoto(f) === a.copertina); if (k > 0) capo.unshift(capo.splice(k, 1)[0]);
    // con lo scontorno di ripiego la sagoma può essere rovinata: all'AI va la foto originale
    capo = capo.map(f => f.tipo === 'sfondo' && f.report && f.report.scontorno !== 'BiRefNet' && perId.get(f.sorgente) ? perId.get(f.sorgente) : f);
    return capo.slice(0, +cfg.max_foto_capo_ai || 6);
  }
  /** descrizione oggettiva del capo VISTA nelle foto (Gemini testo, anche gratis): ancora le immagini AI al capo vero */
  async function schedaVisiva(aid, cfg, a, capo) {
    if (!cfg.gemini_api_key || !capo.length) return null;
    const firma = capo.map(f => f.id).join(',');
    if (a.scheda_visiva && a.scheda_visiva.firma === firma) return a.scheda_visiva;
    try {
      const parti = [];
      for (const f of capo.slice(0, 4)) parti.push(await Gemini.parteImmagine(f.blob, 1024));
      parti.push(Gemini.parteTesto(Gemini.PROMPT_SCHEDA));
      const out = await Gemini.generaJSON(cfg, parti);
      if (!out || !out.it) return null;
      const sv = { it: String(out.it).slice(0, 500), en: String(out.en || out.it).slice(0, 500), firma, data: VS.oggi() };
      await S.aggiornaCalcoli(aid, x => { x.scheda_visiva = sv; });
      a.scheda_visiva = sv;
      return sv;
    } catch (e) { console.warn('scheda visiva non riuscita', e); return null; }
  }
  const conScheda = (campi, sv) => Object.assign({}, campi || {}, sv ? { _scheda_it: sv.it, _scheda_en: sv.en } : {});
  /** Gemini (testo, anche gratis) confronta l'immagine AI con le foto vere del capo */
  S.verificaFedelta = async function (aid, fotoId) {
    const cfg = await S.cfg(); if (!cfg.gemini_api_key) return null;
    const lista = await S.foto(aid), a = await S.articolo(aid), f = lista.find(x => x.id === fotoId);
    if (!f || !f.blob) return null;
    const capo = (await fotoCapo(lista, cfg, a)).slice(0, 3);
    if (!capo.length) return null;
    const parti = [];
    for (const c of capo) { parti.push(Gemini.parteTesto('Foto vera del capo:')); parti.push(await Gemini.parteImmagine(c.blob, 1024)); }
    parti.push(Gemini.parteTesto('Immagine generata:')); parti.push(await Gemini.parteImmagine(f.blob, 1024));
    parti.push(Gemini.parteTesto(Gemini.PROMPT_FEDELTA));
    const out = await Gemini.generaJSON(cfg, parti);
    if (!out || out.punteggio === undefined) return null;
    const fe = { stesso: out.stesso_capo !== false, punteggio: Math.max(0, Math.min(100, Math.round(+out.punteggio) || 0)), differenze: [].concat(out.differenze || []).map(String).slice(0, 6), data: VS.oggi() };
    const g = await DB.get('foto', fotoId); if (g) { g.fedelta = fe; await DB.put('foto', g); }
    return fe;
  };
  S.fedeltaBassa = fe => !!fe && (!fe.stesso || fe.punteggio < 60);
  async function salvaAI(aid, vista, rec) {
    for (const v of await S.foto(aid)) if (v.tipo === 'ai' && v.vista === vista) await DB.del('foto', v.id);
    const pv = S.vistaAI(vista);
    return DB.add('foto', Object.assign({ articolo: aid, tipo: 'ai', vista, ordine: 1000 + (pv.manichino ? 0 : 10) + ORD_VISTE(pv.vista), nome: `ai_${vista}.png` }, rec));
  }
  // spesa stimata del mese per le immagini via API (Google AI Pro include un credito mensile: qui si tiene il conto)
  const mese = () => VS.oggi().slice(0, 7);
  S.spesaAI = async () => +((await DB.get('config', 'spesa_ai_' + mese())) || 0);
  async function registraSpesa(usd) { if (!(usd > 0)) return; const k = 'spesa_ai_' + mese(); await DB.put('config', Math.round(((await S.spesaAI()) + usd) * 1000) / 1000, k); }
  async function generaE(aid, vista, parti, cfg, signal, avvisi) {
    try {
      const r = await Gemini.generaImmagine(cfg, parti, '3:4', { signal });
      await registraSpesa(Gemini.costo(cfg, 1, parti.filter(p => p.inlineData).length));
      const mini = await S.jpeg(r.blob, 900, 0.82), dim = await S.dimensioni(r.blob);
      const fid = await salvaAI(aid, vista, { stato: 'da_approvare', blob: r.blob, mini, modello: r.modello, nota: (r.testo || '').slice(0, 300), avvisi, w: dim.w, h: dim.h, data: VS.oggi() });
      if (cfg.verifica_fedelta !== false) { UI.job.passo('Gemini confronta l\'immagine con il capo vero…'); await S.verificaFedelta(aid, fid).catch(e => console.warn(e)); }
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
      UI.job.passo('Gemini guarda le foto del capo…');
      const sv = await schedaVisiva(aid, cfg, a, capo);
      const ordine = VISTE.filter(v => rif[v]), parti = [];
      for (let i = 0; i < ordine.length; i++) parti.push(Gemini.parteTesto(`Image ${i + 1}: person reference, ${EN[ordine[i]]} view.`), await Gemini.parteImmagine(rif[ordine[i]]));
      for (let j = 0; j < capo.length; j++) parti.push(Gemini.parteTesto(`Image ${ordine.length + j + 1}: garment photo.`), await Gemini.parteImmagine(capo[j].blob));
      parti.push(Gemini.parteTesto('Scene reference image (match this background, floor and light):'), await Gemini.parteImmagine(await S.scena(cfg), 1536));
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
        if (vista === 'retro') avvisi.push(AVV_RETRO);
        UI.job.passo(`Nano Banana: vista ${vista} (${k + 1} di ${viste.length}) · di solito 30-90 secondi`, k / viste.length);
        const prompt = Gemini.promptProva(conScheda(a.campi, sv), a.vestibilita, cfg.profilo, vista, ordine.length, capo.length, cfg.sfondo);
        if (await generaE(aid, vista, parti.concat([Gemini.parteTesto(prompt)]), cfg, signal, avvisi)) fatte++;
      }
      await S.aggiornaCalcoli(aid);
      UI.job.fine(`Generate ${fatte} di ${viste.length} viste: approvale solo dopo il confronto.`, fatte > 0);
    } catch (e) { UI.job.fine(signal.aborted ? 'Annullato.' : e.message, false); if (!signal.aborted) throw e; }
  });

  const AVV_RETRO = 'Il retro del capo è ricostruito dalle tue foto: se nessuna foto mostra il retro del capo, quei dettagli sono inventati. Approvala solo se corrisponde al capo vero.';
  /** manichino AI nelle viste indicate (di serie fronte, lato e retro); un tipo diverso sostituisce il manichino precedente */
  S.manichino = (aid, tipo, viste) => S.inCoda(async () => {
    const cfg = await S.cfg(), a = await S.articolo(aid), lista = await S.foto(aid);
    tipo = tipo || VS.cat((a.campi || {}).categoria)[1];
    if (!tipo) throw new Error('Per questa categoria (scarpe, borse, altro) il manichino non è previsto: scegli il tipo a mano.');
    viste = (viste && viste.length ? viste : VISTE).filter(v => VISTE.includes(v));
    const capo = await fotoCapo(lista, cfg, a);
    if (!capo.length) throw new Error('Nessuna foto del capo.');
    const signal = UI.job.inizia('Preparo le immagini per Gemini…', true);
    try {
      const parti = [];
      for (let j = 0; j < capo.length; j++) parti.push(Gemini.parteTesto(`Image ${j + 1}: garment photo.`), await Gemini.parteImmagine(capo[j].blob));
      parti.push(Gemini.parteTesto('Scene reference image (match this background, floor and light):'), await Gemini.parteImmagine(await S.scena(cfg), 1536));
      UI.job.passo('Gemini guarda le foto del capo…');
      const sv = await schedaVisiva(aid, cfg, a, capo);
      for (const v of await S.foto(aid)) { const pv = S.vistaAI(v.vista); if (v.tipo === 'ai' && pv.manichino && (pv.tipo !== tipo || v.vista === 'manichino_' + tipo)) await DB.del('foto', v.id); }
      let fatte = 0;
      for (let k = 0; k < viste.length; k++) {
        const vista = viste[k];
        UI.job.passo(`Nano Banana: manichino ${vista} (${k + 1} di ${viste.length}) · di solito 30-90 secondi`, k / viste.length);
        const prompt = Gemini.promptManichino(conScheda(a.campi, sv), a.vestibilita, tipo, capo.length, cfg.manichino_misure, cfg.sfondo, vista);
        if (await generaE(aid, `manichino_${tipo}_${vista}`, parti.concat([Gemini.parteTesto(prompt)]), cfg, signal, vista === 'retro' ? [AVV_RETRO] : [])) fatte++;
      }
      await S.aggiornaCalcoli(aid);
      UI.job.fine(fatte ? `Manichino: ${fatte} di ${viste.length} viste generate, da approvare.` : 'Manichino non generato: guarda il motivo nella scheda.', fatte > 0);
    } catch (e) { UI.job.fine(signal.aborted ? 'Annullato.' : e.message, false); if (!signal.aborted) throw e; }
  });

  /** cosa verrebbe creato con "Crea tutte le immagini" e quanto costa, rispetto al credito del mese */
  S.pianoAI = async function (aid) {
    const cfg = await S.cfg(), rif = await S.rif(), a = await S.articolo(aid), lista = await S.foto(aid);
    const tipo = VS.cat((a.campi || {}).categoria)[1] || null, capo = await fotoCapo(lista, cfg, a);
    const viste = rif.fronte ? VISTE.filter(v => rif[v] || cfg.consenti_viste_senza_riferimento) : [];
    const nRif = VISTE.filter(v => rif[v]).length, nCapo = capo.length;
    const cM = tipo ? Gemini.costo(cfg, 3, nCapo + 1) : 0, cP = viste.length ? Gemini.costo(cfg, viste.length, nRif + nCapo + 1) : 0;
    return { tipo, viste, nCapo, n: (tipo ? 3 : 0) + viste.length, costo: cM === null || cP === null ? null : Math.round((cM + cP) * 100) / 100,
      spesa: await S.spesaAI(), credito: +cfg.credito_mensile_usd || 0, risoluzione: cfg.risoluzione_ai, chiave: !!cfg.gemini_api_key };
  };
  /** manichino (fronte, lato, retro) e prova su di te (le viste con la tua foto), in un colpo solo */
  S.creaTutto = async function (aid, opz = {}) {
    const p = await S.pianoAI(aid);
    if (!p.chiave) throw new Error('Collega Gemini in Collegamenti.');
    if (!p.nCapo) throw new Error('Nessuna foto del capo.');
    if (!p.n) throw new Error('Niente da creare: aggiungi le tue foto in Impostazioni oppure scegli una categoria che prevede il manichino.');
    if (opz.auto && p.credito && p.costo !== null && p.spesa + p.costo > p.credito) {
      await S.aggiornaCalcoli(aid, a => { a.ai_saltate = `immagini AI non create: credito del mese esaurito (circa ${p.spesa.toFixed(2).replace('.', ',')} $ su ${p.credito} $)`; });
      return Object.assign(p, { saltate: true });
    }
    const errori = [];
    if (p.tipo) await S.manichino(aid, p.tipo, VISTE).catch(e => errori.push('manichino: ' + e.message));
    if (p.viste.length) await S.prova(aid, p.viste).catch(e => errori.push('su di te: ' + e.message));
    await S.aggiornaCalcoli(aid, a => { delete a.ai_saltate; });
    if (errori.length && !opz.auto) throw new Error(errori.join(' · '));
    return p;
  };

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
    const pv = S.vistaAI(scelta);
    const sv = await schedaVisiva(aid, cfg, a, capo);
    if (pv.manichino) {
      prompt = Gemini.promptManichinoApp(conScheda(a.campi, sv), a.vestibilita, pv.tipo, cfg.manichino_misure, cfg.sfondo, pv.vista);
      if (pv.vista === 'retro') avvisi.push(AVV_RETRO);
    } else {
      if (!rif.fronte) throw new Error('Manca la tua foto frontale: aggiungila in Impostazioni › Le tue foto.');
      const persone = [rif[scelta] ? scelta : null, scelta !== 'fronte' ? 'fronte' : null].filter(Boolean);
      if (!rif[scelta]) avvisi.push(`Manca la tua foto "${scelta}": corpo e tatuaggi di quel lato verrebbero inventati.`);
      for (const v of persone) files.push(new File([await S.jpeg(rif[v], 2048, 0.92)], `tu_${v}.jpg`, { type: 'image/jpeg' }));
      prompt = Gemini.promptProvaApp(conScheda(a.campi, sv), a.vestibilita, cfg.profilo, scelta, cfg.sfondo);
    }
    for (const f of capo) files.push(new File([await S.jpeg(f.blob, 2048, 0.92)], nomeCapo(), { type: 'image/jpeg' }));
    files.push(new File([await S.scena(cfg)], cfg.sfondo === 'parquet' ? 'stanza_parquet.jpg' : 'studio_bianco.jpg', { type: 'image/jpeg' }));
    return { prompt, files, avvisi };
  };
  /** tutte le immagini in una sola chat dell'app Gemini: ordine, foto da allegare e istruzioni */
  S.pianoApp = async function (aid) {
    const cfg = await S.cfg(), rif = await S.rif(), a = await S.articolo(aid);
    const tipo = VS.cat((a.campi || {}).categoria)[1] || null;
    const piano = [];
    if (tipo) VISTE.forEach(v => piano.push({ chiave: `manichino_${tipo}_${v}`, man: true, tipo, vista: v }));
    if (rif.fronte) VISTE.filter(v => rif[v] || cfg.consenti_viste_senza_riferimento).forEach(v => piano.push({ chiave: v, man: false, vista: v }));
    return piano;
  };
  S.nomeSlot = k => { const p = S.vistaAI(k); return `${p.manichino ? 'manichino' : 'su di te'} · ${p.vista}`; };
  S.kitSessione = async function (aid) {
    const cfg = await S.cfg(), rif = await S.rif(), a = await S.articolo(aid), lista = await S.foto(aid);
    S.ricalcola(a, cfg, await S.vendite(), lista);
    const piano = await S.pianoApp(aid), capo = (await fotoCapo(lista, cfg, a)).slice(0, 3), files = [], avvisi = [];
    if (!capo.length) throw new Error('Nessuna foto del capo.');
    if (!piano.length) throw new Error('Niente da creare: aggiungi le tue foto in Impostazioni oppure scegli una categoria che prevede il manichino.');
    if (piano.some(x => !x.man)) for (const v of VISTE) if (rif[v]) files.push(new File([await S.jpeg(rif[v], 2048, 0.92)], `tu_${v}.jpg`, { type: 'image/jpeg' }));
    let k = 0; for (const f of capo) files.push(new File([await S.jpeg(f.blob, 2048, 0.92)], `capo_${++k}.jpg`, { type: 'image/jpeg' }));
    files.push(new File([await S.scena(cfg)], cfg.sfondo === 'parquet' ? 'stanza_parquet.jpg' : 'studio_bianco.jpg', { type: 'image/jpeg' }));
    if (rif.fronte) for (const v of VISTE) if (!rif[v] && !cfg.consenti_viste_senza_riferimento) avvisi.push(`Manca la tua foto "${v}": quella vista su di te non è in elenco (aggiungila in Impostazioni).`);
    if (piano.some(x => x.vista === 'retro')) avvisi.push(AVV_RETRO);
    const sv = await schedaVisiva(aid, cfg, a, capo);
    const p = Gemini.promptSessioneApp(conScheda(a.campi, sv), a.vestibilita, cfg.profilo, piano, cfg.manichino_misure, cfg.sfondo);
    return { piano, files, avvisi, prompt: p.principale, passi: p.passi };
  };
  /** con la chiave Gemini (anche gratuita) riconosce quale immagine è quale; senza chiave restituisce null */
  S.riconosciAI = async function (files, piano) {
    const cfg = await S.cfg(); if (!cfg.gemini_api_key || !files.length) return null;
    const parti = [];
    for (let i = 0; i < files.length; i++) { parti.push(Gemini.parteTesto(`Immagine ${i + 1}:`)); parti.push(await Gemini.parteImmagine(files[i], 512)); }
    parti.push(Gemini.parteTesto(Gemini.PROMPT_RICONOSCI));
    const out = await Gemini.generaJSON(cfg, parti), lista = (out && Array.isArray(out.immagini)) ? out.immagini : [];
    const liberi = new Set(piano.map(x => x.chiave));
    return files.map((f, i) => {
      const r = lista.find(x => +x.n === i + 1) || {}, s = piano.find(x => liberi.has(x.chiave) && x.vista === r.vista && (r.soggetto === 'manichino' ? x.man : r.soggetto === 'persona' ? !x.man : false));
      if (s) liberi.delete(s.chiave);
      return s ? s.chiave : null;
    });
  };
  /** importa più immagini insieme: [{ file, chiave }] */
  S.importaTanteAI = async function (aid, voci) {
    let n = 0; for (const v of voci) if (v.chiave) { await S.importaAI(aid, v.chiave, v.file); n++; }
    return n;
  };
  /** importa un'immagine generata a mano: va nell'elenco da approvare, come le altre */
  S.importaAI = async function (aid, scelta, file) {
    const mini = await S.jpeg(file, 900, 0.82), dim = await S.dimensioni(file);
    const pv = S.vistaAI(scelta);
    if (pv.manichino) for (const v of await S.foto(aid)) { const q = S.vistaAI(v.vista); if (v.tipo === 'ai' && q.manichino && (q.tipo !== pv.tipo || v.vista === 'manichino_' + pv.tipo)) await DB.del('foto', v.id); }
    const avvisi = ['Generata a mano nell\'app Gemini: confrontala con molta attenzione (volto, ogni tatuaggio, corporatura, colore e difetti del capo) prima di approvarla.'];
    if (Math.max(dim.w, dim.h) < 1200) avvisi.push(`Risoluzione ${dim.w}×${dim.h}: su Vinted si vedrà meno nitida delle altre foto.`);
    const blob = file.slice(0, file.size, file.type || 'image/png');
    const fid = await salvaAI(aid, scelta, { stato: 'da_approvare', blob, mini, modello: 'app Gemini (a mano)', manuale: true, avvisi, w: dim.w, h: dim.h, data: VS.oggi() });
    const cfg = await S.cfg();
    if (cfg.verifica_fedelta !== false) await S.verificaFedelta(aid, fid).catch(e => console.warn(e));
    return S.aggiornaCalcoli(aid);
  };
  S.zipFile = async files => { const z = new JSZip(); files.forEach((f, i) => z.file(`${i + 1}_${f.name}`, f)); return z.generateAsync({ type: 'blob', compression: 'STORE' }); };

  S.statoAI = async (aid, id, stato) => { const f = await DB.get('foto', id); if (!f) return; f.stato = stato; await DB.put('foto', f); await S.aggiornaCalcoli(aid); };

  /** campi che Gemini può riempire da solo nelle bozze importate (solo se vuoti) */
  const CAMPI_AI = { tipo: 'tipo', marca: 'marca', modello: 'modello', colore: 'colore', taglia: 'taglia', materiale: 'materiale', stile: 'stile' };
  S.precompila = (aid, opz = {}) => S.inCoda(async () => {
    const cfg = await S.cfg(), lista = await S.foto(aid), art = await S.articolo(aid);
    const foto = lista.filter(f => f.tipo === 'originale').sort(perOrdine).slice(0, 8);
    if (!foto.length) throw new Error('Nessuna foto da leggere.');
    UI.job.inizia((opz.prefisso || '') + 'Gemini legge foto ed etichette…', false);
    try {
      const parti = [];
      for (const f of foto) parti.push(await Gemini.parteImmagine(f.blob, 1536));
      if (art && art.nome) parti.push(Gemini.parteTesto(`The seller named this item "${art.nome}". Treat it as information from the seller (it may contain type or brand), but what you can read on labels and see in the photos has priority.`));
      parti.push(Gemini.parteTesto(Gemini.PROMPT_ATTRIBUTI));
      const out = await Gemini.generaJSON(cfg, parti);
      await S.aggiornaCalcoli(aid, a => {
        a.suggerimenti = out && typeof out === 'object' ? out : {};
        if (!opz.auto) return;
        // bozze importate: riempio solo i campi vuoti e segno cosa va controllato
        const c = a.campi = a.campi || {}, sg = a.suggerimenti, fatti = [];
        const val = v => Array.isArray(v) ? v.filter(Boolean).join(', ') : (v === null || v === undefined ? '' : String(v).trim());
        if ((!c.categoria || c.categoria === 'altro') && sg.categoria && VS.CATEGORIE[sg.categoria] && sg.categoria !== 'altro') { c.categoria = sg.categoria; fatti.push('categoria'); }
        for (const [k, campo] of Object.entries(CAMPI_AI)) if (!String(c[campo] || '').trim() && val(sg[k])) { c[campo] = val(sg[k]); fatti.push(campo); }
        const dif = [].concat(sg.difetti_visibili || []).filter(Boolean);
        if (!String(c.difetti || '').trim() && dif.length) { c.difetti = dif.join('\n'); fatti.push('difetti'); }
        a.ai_compilati = [...new Set((a.ai_compilati || []).concat(fatti))];
      });
      UI.job.fine(opz.auto ? (opz.prefisso || '') + 'Campi compilati da Gemini: da controllare.' : 'Proposte pronte: controllale e inseriscile nei campi.', true);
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

  // ------------------------------------------------------------------ importazione di una cartella (per esempio Google Drive per desktop)
  const IMG = /\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?|avif)$/i;
  const IND_FILE = /^ind(ossat[aoe]?)?(?=[\s_\-.\d]|$)/i, IND_DIR = /indoss/i;
  const ORIG = /etichett|cartellin|label|dettagl|difett|(^|[\s_\-])tag([\s_\-.\d]|$)|^et(?=[\s_\-.\d])/i; // foto da lasciare originali
  const PAROLE = [
    [/\b(jeans|denim)\b/i, 'jeans'], [/\b(shorts?|pantaloncin\w*|bermuda)\b/i, 'shorts'], [/\b(pantalon\w*|leggings?|joggers?|palazzo)\b/i, 'pantaloni'],
    [/\b(salopette|tut[ae]|jumpsuit)\b/i, 'tute'], [/\b(gonn[ae]|minigonna|skirt)\b/i, 'gonne'], [/\b(vestit[oi]|abit[oi]|dress|tubino|chemisier)\b/i, 'vestiti'],
    [/\b(camici[ae]|blus[ae]|shirt)\b/i, 'camicie'], [/\b(giacc[ah]e?|giubbott?[oi]|cappott[oi]|piumin[oi]|blazer|trench|parka|gilet|bomber)\b/i, 'giacche'],
    [/\b(maglion[ei]|felp[ae]|cardigan|pullover|dolcevita|hoodie)\b/i, 'maglioni'], [/\b(top|canott\w*|t-?shirt|maglietta|magliett\w*|crop|body|bralette)\b/i, 'top'],
    [/\b(sciarp[ae]|foulard|stola|scialle)\b/i, 'sciarpe'], [/\b(cappell[oi]|berrett[oi]|basco|cuffia|bucket)\b/i, 'cappelli'], [/\b(fasci[ae]|cerchiett[oi]|bandana|turbante)\b/i, 'fasce'],
    [/\b(scarp[ae]|sneakers?|stival[ei]|stivaletti|sandal[oi]|decollet[eé]|mocassin[oi]|ballerin[ae])\b/i, 'scarpe'], [/\b(bors[ae]|zain[oi]|pochette|tracolla|marsupio|shopper)\b/i, 'borse'],
  ];
  S.costoDaNome = function (nome) {
    const re = [/(\d+(?:[.,]\d{1,2})?)\s*(?:€|eur(?:o)?\b)/i, /€\s*(\d+(?:[.,]\d{1,2})?)/];
    for (const r of re) { const m = String(nome).match(r); if (m) return { costo: VS.num(m[1]), resto: String(nome).replace(m[0], ' ').replace(/[\s\-–_,;]+$/g, '').replace(/^[\s\-–_,;]+/g, '').replace(/\s{2,}/g, ' ').trim() }; }
    return { costo: null, resto: String(nome).trim() };
  };
  S.categoriaDaNome = nome => { for (const [re, c] of PAROLE) if (re.test(nome)) return c; return 'altro'; };
  const chiaveCartella = nome => String(nome).trim().toLowerCase().replace(/\s+/g, ' ');
  /** dai file di una cartella scelta: una bozza per ogni sottocartella (o per la cartella stessa, se contiene direttamente le foto) */
  S.raggruppaCartella = function (files) {
    const gruppi = new Map(), percorso = f => f.webkitRelativePath || f.name;
    let ignorati = 0;
    for (const f of files) {
      const parti = percorso(f).split('/'), nomeFile = parti[parti.length - 1];
      if (parti.some(p => p.startsWith('.')) || !(IMG.test(nomeFile) || /^image\//.test(f.type))) { ignorati++; continue; }
      const diretta = parti.length <= 2, nome = diretta ? parti[0] : parti[1], interni = diretta ? [] : parti.slice(2, -1);
      const k = chiaveCartella(nome);
      if (!gruppi.has(k)) gruppi.set(k, { chiave: k, nome, capo: [], indossate: [] });
      const g = gruppi.get(k);
      const ind = interni.some(d => IND_DIR.test(d)) || IND_FILE.test(nomeFile);
      if (!ind && (MISURE.test(nomeFile) || interni.some(d => MISURE.test(d)))) { try { f._misure = true; f._trattamento = 'originale'; } catch (e) {} g.misure = (g.misure || 0) + 1; }
      else if (!ind && (ORIG.test(nomeFile) || interni.some(d => ORIG.test(d)))) { try { f._trattamento = 'originale'; } catch (e) {} g.originali = (g.originali || 0) + 1; }
      (ind ? g.indossate : g.capo).push(f);
    }
    const ord = (a, b) => percorso(a).localeCompare(percorso(b), 'it', { numeric: true });
    const lista = [...gruppi.values()].map(g => {
      g.capo.sort(ord); g.indossate.sort(ord);
      const c = S.costoDaNome(g.nome);
      return Object.assign(g, { costo: c.costo, titolo: c.resto || g.nome, categoria: S.categoriaDaNome(c.resto || g.nome) });
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true }));
    return { gruppi: lista, ignorati };
  };
  S.cartelleImportate = async () => (await DB.get('config', 'cartelle_importate')) || {};
  /** crea le bozze, poi (in coda) sfondo e lettura etichette per ognuna */
  S.importaGruppi = async function (gruppi, opz = {}) {
    const fatte = await S.cartelleImportate(), ids = [], errori = [];
    UI.job.inizia('Salvo le foto…', false);
    for (let i = 0; i < gruppi.length; i++) {
      const g = gruppi[i];
      UI.job.passo(`Salvo le foto: cartella ${i + 1} di ${gruppi.length} (${g.titolo})`, i / gruppi.length);
      try {
        const id = await S.nuovoArticolo({ categoria: g.categoria || 'altro', condizione: 'ottime' }, { nome: g.titolo, costo_acquisto: g.costo, origine: 'cartella', cartella: g.nome });
        const r1 = await S.aggiungiOriginali(id, g.capo, 'originale'), r2 = await S.aggiungiOriginali(id, g.indossate, 'indossata_orig');
        await S.aggiornaCalcoli(id, a => { a.errori_caricamento = r1.errori.concat(r2.errori); });
        fatte[g.chiave] = { id, data: VS.oggi(), foto: g.capo.length + g.indossate.length };
        await DB.put('config', fatte, 'cartelle_importate');
        ids.push(id);
      } catch (e) { errori.push(`${g.nome}: ${e.message}`); }
    }
    UI.job.fine(`${ids.length} bozze create: preparo le foto…`, !errori.length);
    DB.chiediPersistenza();
    // il resto lavora in coda, una bozza alla volta (prenotate: aprendole non partono due elaborazioni)
    ids.forEach(id => S.prenotati.add(id));
    (async () => {
      for (let i = 0; i < ids.length; i++) {
        const pre = `Bozza ${i + 1} di ${ids.length} · `;
        const r = await S.elabora(ids[i], { prefisso: pre }).catch(e => ({ errore: e.message }));
        if (r && r.annullato) break;
        if (opz.leggi) await S.precompila(ids[i], { auto: true, prefisso: pre }).catch(() => {});
        if (opz.testi) await S.scriviTesti(ids[i], { prefisso: pre }).catch(() => {});
        if (opz.ai) await S.creaTutto(ids[i], { auto: true, prefisso: pre }).catch(() => {});
        S.prenotati.delete(ids[i]);
        opz.dopo && opz.dopo(ids[i], i, ids.length);
      }
      ids.forEach(id => S.prenotati.delete(id));
      opz.fine && opz.fine(ids);
    })();
    return { ids, errori };
  };

  // ------------------------------------------------------------------ pubblicazione e vendite
  /** solo link di Vinted (www.vinted.it/items/…): altro testo viene scartato */
  S.pulisciLink = function (l) {
    l = String(l || '').trim(); if (!l) return '';
    if (!/^https?:\/\//i.test(l)) l = 'https://' + l;
    try { const u = new URL(l); return u.protocol === 'https:' && /(^|\.)vinted\.[a-z.]{2,}$/i.test(u.hostname) ? u.href : ''; } catch (e) { return ''; }
  };
  S.pubblicato = (aid, prezzo, data, link) => S.aggiornaCalcoli(aid, a => {
    a.stato = 'pubblicato'; a.prezzo_pubblicato = VS.num(prezzo) || (a.prezzo || {}).prezzo_pubblicazione || null;
    a.data_pubblicazione = /^\d{4}-\d{2}-\d{2}$/.test(data || '') ? data : VS.oggi();
    if (link !== undefined) a.link_vinted = S.pulisciLink(link);
  });
  S.rimettiInBozza = aid => S.aggiornaCalcoli(aid, a => { a.stato = 'bozza'; });
  S.ritira = aid => S.aggiornaCalcoli(aid, a => { a.stato = 'ritirato'; a.data_ritiro = VS.oggi(); });
  /** prezzo abbassato su Vinted: resta traccia per le statistiche */
  S.ribasso = async function (aid, prezzo) {
    const a = await S.articolo(aid), p = VS.num(prezzo);
    if (!(p > 0)) throw new Error('Scrivi il nuovo prezzo.');
    await DB.add('eventi', { articolo: aid, tipo: 'ribasso', data: VS.oggi(), da: a.prezzo_pubblicato || null, a: p });
    return S.aggiornaCalcoli(aid, x => { x.prezzo_pubblicato = p; x.ultimo_ribasso = VS.oggi(); });
  };
  /** numeri letti dall'app Vinted (l'app non si collega a Vinted: li scrivi tu quando vuoi) */
  S.monitor = (aid, dati) => S.aggiornaCalcoli(aid, a => {
    for (const k of ['visite', 'preferiti']) if (k in dati) a[k] = dati[k] === '' || dati[k] === null ? null : Math.max(0, Math.round(VS.num(dati[k]) || 0));
    if ('link' in dati) a.link_vinted = S.pulisciLink(dati.link);
    a.monitor_data = VS.oggi();
  });
  /** situazione di un articolo pubblicato: giorni online, cosa fare, suggerimento */
  S.statoMonitor = function (a) {
    if (a.stato !== 'pubblicato' || !a.data_pubblicazione) return null;
    const gg = Math.max(0, VS.giorniTra(a.data_pubblicazione, VS.oggi())), piano = (a.prezzo || {}).piano_ribassi || [];
    const passati = piano.filter(s => s.giorno <= gg), futuri = piano.filter(s => s.giorno > gg), cur = passati[passati.length - 1];
    let azione;
    if (cur && a.prezzo_pubblicato && cur.prezzo < a.prezzo_pubblicato - 0.01) azione = { tipo: 'ribasso', prezzo: cur.prezzo, testo: `porta il prezzo a ${VS.eur(cur.prezzo)}` };
    else if (futuri.length) azione = { tipo: 'attesa', giorno: futuri[0].giorno, testo: `prossimo controllo al giorno ${futuri[0].giorno}` };
    else azione = { tipo: 'revisione', testo: 'revisione: foto, titolo, stagione' };
    let consiglio = '';
    const v = a.visite, p = a.preferiti;
    if (p >= 1 && gg >= 3) consiglio = `${p === 1 ? 'Una persona l\'ha' : p + ' persone l\'hanno'} tra i preferiti: puoi mandare un'offerta a chi l'ha messo tra i preferiti.`;
    else if (v >= 30 && p === 0) consiglio = 'Molte visite ma nessun preferito: controlla copertina e prezzo.';
    else if (v !== null && v !== undefined && v < 10 && gg >= 7) consiglio = 'Poche visite: controlla titolo, categoria, taglia e colore (servono per essere trovati).';
    return { gg, azione, urgente: azione.tipo === 'ribasso', consiglio };
  };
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
    const m = S.statoMonitor(a);
    return m ? `online da ${m.gg} gg: ${m.azione.testo}` : '';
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
