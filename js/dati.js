/* Vinted Studio — logica pura: categorie, prezzi, vestibilità, testo dell'annuncio, KPI.
   Nessuna dipendenza: funziona nel browser e nei test. */
(function (g) {
  'use strict';
  const VS = g.VS || (g.VS = {});

  // ------------------------------------------------------------------ categorie
  // chiave: [etichetta, manichino, misure richieste, percorso Vinted indicativo]
  VS.CATEGORIE = {
    top: ['Top e t-shirt', 'busto', ['petto', 'lunghezza', 'manica', 'spalle'], 'Donna > Abbigliamento > Top e t-shirt'],
    camicie: ['Camicie e bluse', 'busto', ['petto', 'lunghezza', 'manica', 'spalle'], 'Donna > Abbigliamento > Top e t-shirt > Camicie / Bluse'],
    maglioni: ['Maglioni e felpe', 'busto', ['petto', 'lunghezza', 'manica', 'spalle'], 'Donna > Abbigliamento > Maglioni e pullover / Felpe'],
    giacche: ['Giacche e cappotti', 'busto', ['petto', 'lunghezza', 'manica', 'spalle'], 'Donna > Abbigliamento > Capispalla'],
    vestiti: ['Vestiti', 'intero', ['petto', 'vita', 'fianchi', 'lunghezza'], 'Donna > Abbigliamento > Vestiti'],
    gonne: ['Gonne', 'intero', ['vita', 'fianchi', 'lunghezza'], 'Donna > Abbigliamento > Gonne'],
    pantaloni: ['Pantaloni e leggings', 'intero', ['vita', 'fianchi', 'cavallo', 'interno_gamba', 'fondo'], 'Donna > Abbigliamento > Pantaloni e leggings'],
    jeans: ['Jeans', 'intero', ['vita', 'fianchi', 'cavallo', 'interno_gamba', 'fondo'], 'Donna > Abbigliamento > Jeans'],
    shorts: ['Shorts', 'intero', ['vita', 'fianchi', 'cavallo', 'interno_gamba'], 'Donna > Abbigliamento > Shorts'],
    tute: ['Tute e salopette', 'intero', ['petto', 'vita', 'fianchi', 'cavallo', 'interno_gamba'], 'Donna > Abbigliamento > Tute e salopette'],
    sciarpe: ['Sciarpe e foulard', 'busto', ['lunghezza', 'larghezza'], 'Donna > Accessori > Sciarpe e scialli'],
    cappelli: ['Cappelli', 'testa', ['circonferenza'], 'Donna > Accessori > Cappelli'],
    fasce: ['Fasce e copricapi', 'testa', ['circonferenza'], 'Donna > Accessori > Accessori per capelli'],
    scarpe: ['Scarpe', null, ['taglia_eu', 'lunghezza_soletta'], 'Donna > Scarpe'],
    borse: ['Borse', null, ['larghezza', 'altezza', 'profondita', 'manico'], 'Donna > Borse'],
    altro: ['Altro', null, [], '(scegli tu la categoria)'],
  };
  VS.MISURE = {
    petto: 'Petto, da ascella ad ascella', vita: 'Vita', fianchi: 'Fianchi', lunghezza: 'Lunghezza totale',
    manica: 'Lunghezza manica', spalle: 'Spalle, da cucitura a cucitura', cavallo: 'Cavallo / altezza vita',
    interno_gamba: 'Interno gamba', fondo: 'Fondo gamba', larghezza: 'Larghezza', circonferenza: 'Circonferenza interna',
    taglia_eu: 'Taglia EU', lunghezza_soletta: 'Lunghezza soletta', altezza: 'Altezza', profondita: 'Profondità', manico: 'Altezza manico',
  };
  const PIATTE = new Set(['petto', 'vita', 'fianchi']); // capo steso: x2 = circonferenza
  VS.cat = k => VS.CATEGORIE[k] || VS.CATEGORIE.altro;

  VS.CONDIZIONI = {
    nuovo_con_cartellino: 'Nuovo con cartellino', nuovo_senza_cartellino: 'Nuovo senza cartellino',
    ottime: 'Ottime condizioni', buone: 'Buone condizioni', discrete: 'Condizioni discrete',
  };
  // Punti medi della guida prezzi di Vinted (nuovo 60-80%, ottime 40-60%, buone/discrete 20-40%):
  // 70/50/30 -> 1,00/0,71/0,43. "Nuovo senza cartellino" e buone/discrete separate sono stime.
  const FATTORI = { nuovo_con_cartellino: 1.0, nuovo_senza_cartellino: 0.9, ottime: 0.71, buone: 0.5, discrete: 0.36 };
  const FASCE = { nuovo_con_cartellino: [0.6, 0.8], nuovo_senza_cartellino: [0.6, 0.8], ottime: [0.4, 0.6], buone: [0.2, 0.4], discrete: [0.2, 0.4] };
  const SOGLIE = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 100, 120, 150, 200, 250, 300, 400, 500];

  VS.normCond = function (s) {
    s = String(s || '').trim().toLowerCase();
    if (!s) return 'ottime';
    if (FATTORI[s] !== undefined) return s;
    if (s.includes('cartell') || s.startsWith('nuov')) return s.includes('senza') ? 'nuovo_senza_cartellino' : 'nuovo_con_cartellino';
    if (s.includes('ottim')) return 'ottime';
    if (s.includes('buon')) return 'buone';
    if (s.includes('discret')) return 'discrete';
    return 'ottime';
  };

  VS.eur = v => (v === null || v === undefined || v === '' || !isFinite(+v)) ? '–' : (+v).toFixed(2).replace('.', ',') + ' €';
  const num = v => { if (v === null || v === undefined || v === '') return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
  VS.num = num;

  // ------------------------------------------------------------------ prezzi
  function wq(values, weights, q) { // quantile pesato (come np.interp sui punti medi cumulati)
    const idx = values.map((_, i) => i).sort((a, b) => values[a] - values[b]);
    const v = idx.map(i => values[i]), w = idx.map(i => weights[i]);
    const tot = w.reduce((a, b) => a + b, 0);
    let c = 0; const cw = w.map(x => { c += x; return (c - 0.5 * x) / tot; });
    if (q <= cw[0]) return v[0];
    if (q >= cw[cw.length - 1]) return v[v.length - 1];
    for (let i = 1; i < cw.length; i++) if (q <= cw[i]) { const t = (q - cw[i - 1]) / ((cw[i] - cw[i - 1]) || 1); return v[i - 1] + t * (v[i] - v[i - 1]); }
    return v[v.length - 1];
  }

  VS.arrotonda = function (p, soglie = true) {
    if (!(p > 0)) return 0;
    if (soglie) for (const s of SOGLIE) if (s < p && p <= s * 1.06) return s;
    if (p < (soglie ? 10 : 30)) return Math.round(p * 2) / 2;
    if (p < 100) return Math.round(p);
    return Math.round(p / 5) * 5;
  };

  VS.commissione = function (prezzo, cfg) { // protezione acquisti pagata dal compratore (configurabile)
    const fisso = +cfg.fee_fisso, pct = +cfg.fee_pct, soglia = +cfg.fee_soglia, pctOltre = +cfg.fee_pct_oltre;
    const v = prezzo <= soglia ? fisso + pct * prezzo : fisso + pct * soglia + pctOltre * (prezzo - soglia);
    return Math.round(v * 100) / 100;
  };

  const r2 = x => Math.round(x * 100) / 100;

  VS.calcolaPrezzo = function (righe, condizione, cfg, listino, costo, kCal) {
    const cond = VS.normCond(condizione);
    const r = {
      ok: false, messaggio: '', n_comparabili: 0, n_efficace: 0, affidabilita: 'insufficiente',
      k_correzione: kCal || +cfg.k_richiesto_incassato, k_origine: kCal ? 'calibrata sulle tue vendite' : 'prudente, si calibra dopo 10 vendite',
      rapido: 0, equilibrato: 0, massimo: 0, prezzo_pubblicazione: 0, prezzo_minimo: 0, totale_acquirente: 0,
      mediana_comparabili: 0, dispersione: 0, avvisi: [], piano_ribassi: [], dettaglio: [],
    };
    const stale = +cfg.giorni_annuncio_vecchio || 30;
    const vals = [], ws = [];
    for (const c of righe || []) {
      const p = num(c.p);
      if (!(p > 0)) continue;
      const cc = VS.normCond(c.c);
      const pn = p * FATTORI[cond] / FATTORI[cc];
      let w = (c.m ? 2 : 1) * (c.t ? 1.3 : 1);
      const note = [], gg = num(c.g), pref = num(c.f);
      if (gg !== null && gg > stale) { w *= 0.5; note.push(`online da ${gg} gg: probabilmente troppo caro`); }
      if (pref !== null && pref >= 5 && (gg || 0) <= 14) { w *= 1.2; note.push('molti preferiti in poco tempo'); }
      vals.push(pn); ws.push(w);
      r.dettaglio.push({ prezzo: p, condizione: VS.CONDIZIONI[cc], normalizzato: r2(pn), peso: r2(w), note: note.join('; ') });
    }
    r.n_comparabili = vals.length;
    if (vals.length) {
      const sw = ws.reduce((a, b) => a + b, 0), sw2 = ws.reduce((a, b) => a + b * b, 0);
      r.n_efficace = Math.round(sw * sw / sw2 * 10) / 10;
      r.mediana_comparabili = r2(wq(vals, ws, 0.5));
      r.dispersione = r2((wq(vals, ws, 0.75) - wq(vals, ws, 0.25)) / Math.max(r.mediana_comparabili, 0.01));
    }
    const nMin = +cfg.comparabili_minimi || 4, fascia = FASCE[cond];
    if (!vals.length || r.n_efficace < 3 || vals.length < nMin) {
      if (listino) {
        const lo = listino * fascia[0], hi = listino * fascia[1];
        r.rapido = lo; r.equilibrato = (lo + hi) / 2; r.massimo = hi;
        r.affidabilita = 'bassa (solo guida Vinted sul prezzo da nuovo)';
        r.avvisi.push(`Servono almeno ${nMin} articoli simili per un prezzo di mercato: per ora uso la guida di Vinted sul prezzo da nuovo.`);
      } else {
        r.messaggio = `Dati insufficienti: inserisci almeno ${nMin} articoli simili in vendita (meglio 8-15) oppure il prezzo da nuovo.`;
        return r;
      }
    } else {
      const k = r.k_correzione;
      r.rapido = wq(vals, ws, 0.2) * k; r.equilibrato = wq(vals, ws, 0.45) * k; r.massimo = wq(vals, ws, 0.75) * k;
      r.affidabilita = r.n_efficace >= 12 ? 'buona' : r.n_efficace >= 6 ? 'media' : 'bassa';
      if (r.dispersione > 0.6) r.avvisi.push('Gli articoli simili hanno prezzi molto sparsi: controlla che siano davvero simili (marca, modello, taglia, condizioni).');
      if (listino) {
        const lo = listino * fascia[0], hi = listino * fascia[1];
        if (!(lo * 0.8 <= r.equilibrato && r.equilibrato <= hi * 1.2))
          r.avvisi.push(`Il prezzo di mercato (${Math.round(r.equilibrato)} €) è fuori dalla fascia della guida Vinted (${Math.round(lo)}-${Math.round(hi)} €): conta di più il mercato, ma ricontrolla gli articoli simili.`);
      }
    }
    r.prezzo_pubblicazione = VS.arrotonda(r.equilibrato * (1 + (+cfg.cuscinetto_offerte)));
    r.rapido = r2(r.rapido); r.equilibrato = r2(r.equilibrato); r.massimo = r2(r.massimo);
    let minimo = r.rapido * 0.95;
    if (costo) {
      const mm = +cfg.margine_minimo, minCosto = costo * (1 + mm);
      if (minCosto > r.equilibrato) r.avvisi.push(`Con questi prezzi il margine minimo (${Math.round(mm * 100)}%) non si raggiunge: il tuo minimo (${VS.eur(minCosto)}) supera il prezzo obiettivo. Valuta un'altra piattaforma o un lotto.`);
      minimo = Math.max(minimo, minCosto);
    }
    r.prezzo_minimo = r2(minimo);
    r.totale_acquirente = r2(r.prezzo_pubblicazione + VS.commissione(r.prezzo_pubblicazione, cfg));
    r.piano_ribassi = VS.pianoRibassi(r);
    r.ok = true; r.messaggio = 'ok';
    return r;
  };

  VS.pianoRibassi = function (r) {
    const P = r.prezzo_pubblicazione, eq = r.equilibrato, ra = r.rapido, mn = r.prezzo_minimo, mid = (eq + ra) / 2;
    const passi = [
      { giorno: 0, prezzo: P, azione: 'Pubblica. Rispondi ai messaggi entro poche ore.' },
      { giorno: 7, prezzo: VS.arrotonda(Math.max(eq, mn), false), azione: 'Se ci sono preferiti ma nessuna offerta, proponi uno sconto a chi ti ha scritto; altrimenti scendi al prezzo obiettivo.' },
      { giorno: 14, prezzo: VS.arrotonda(Math.max(mid, mn), false), azione: 'Ribasso intermedio. Ricontrolla foto di copertina e titolo.' },
      { giorno: 21, prezzo: VS.arrotonda(Math.max(ra, mn), false), azione: 'Prezzo rapido. Valuta uno sconto sui lotti.' },
      { giorno: 30, prezzo: VS.arrotonda(Math.max(ra, mn), false), azione: "Revisione: nuova copertina, titolo, stagione giusta? Modifica l'annuncio esistente invece di cancellarlo e ripubblicarlo uguale." },
    ];
    let last = Infinity;
    for (const s of passi) { s.prezzo = Math.min(s.prezzo, last); last = s.prezzo; }
    return passi;
  };

  VS.valutaOfferta = function (offerta, r, gg) {
    const P = r.prezzo_pubblicazione, eq = r.equilibrato, mn = r.prezzo_minimo;
    if (offerta >= eq) return { azione: 'accetta', motivo: "L'offerta raggiunge il tuo prezzo obiettivo." };
    if (offerta >= mn) {
      if (gg >= 21) return { azione: 'accetta', motivo: 'È sopra il tuo minimo e l\'annuncio è online da più di 3 settimane.' };
      return { azione: 'rilancia', prezzo: Math.min(VS.arrotonda(Math.max(eq, (offerta + P) / 2)), P), motivo: 'È tra minimo e obiettivo: rilancia a metà strada, senza scendere sotto l\'obiettivo nelle prime 3 settimane.' };
    }
    return { azione: 'rifiuta', prezzo: VS.arrotonda(mn), motivo: `È sotto il tuo minimo. Rispondi gentilmente proponendo ${VS.eur(VS.arrotonda(mn))}.` };
  };

  VS.calibraK = function (vendite) {
    const rr = vendite.filter(v => v.prezzo_finale && v.mediana_comparabili).map(v => v.prezzo_finale / v.mediana_comparabili).sort((a, b) => a - b);
    if (rr.length < 10) return null;
    const m = rr.length % 2 ? rr[(rr.length - 1) / 2] : (rr[rr.length / 2 - 1] + rr[rr.length / 2]) / 2;
    return Math.min(1.3, Math.max(0.5, m));
  };

  VS.stimaGiorni = function (vendite, posizione) {
    const xs = vendite.filter(v => v.giorni_vendita !== null && v.giorni_vendita !== undefined && v.posizione === posizione).map(v => v.giorni_vendita).sort((a, b) => a - b);
    if (xs.length < 5) return 'stima non ancora disponibile (servono almeno 5 tue vendite in questa fascia di prezzo)';
    return `circa ${xs[Math.floor(xs.length / 2)]} giorni (mediana di ${xs.length} tue vendite)`;
  };

  // ------------------------------------------------------------- vestibilità
  VS.PROFILO_DEFAULT = { altezza_cm: 163, peso_kg: 59, taglia: 'S/M', busto_cm: 88, vita_cm: 70, fianchi_cm: 96,
    interno_gamba_cm: null, lunghezza_braccio_cm: null, spalle_cm: null, misure_stimate: true };

  function prop(p) {
    const h = num(p.altezza_cm) || 163;
    return { spallaTerra: 0.845 * h, vitaTerra: 0.62 * h, ginocchio: 0.285 * h, polpaccio: 0.19 * h, caviglia: 0.045 * h,
      spallaVita: (0.845 - 0.62) * h, spallaFianchi: (0.845 - 0.5) * h,
      gamba: num(p.interno_gamba_cm) || 0.46 * h, braccio: num(p.lunghezza_braccio_cm) || 0.35 * h };
  }
  function agio(capo, corpo, zona) {
    const d = capo - corpo;
    if (zona === 'petto') {
      if (d < 0) return ['stretto sul petto (va bene solo se elasticizzato)', 'tight across the bust, fabric visibly stretched'];
      if (d < 5) return ['aderente sul petto', 'close-fitting across the bust'];
      if (d < 12) return ['regolare sul petto', 'regular fit across the bust'];
      if (d < 22) return ['morbido sul petto', 'relaxed, loose fit across the bust'];
      return ['oversize', 'clearly oversized and boxy, extra fabric around the torso'];
    }
    if (zona === 'vita') {
      if (d < -2) return ['stretto in vita (solo se elasticizzato)', 'tight at the waist'];
      if (d < 3) return ['aderente in vita', 'snug at the waist'];
      if (d < 8) return ['regolare in vita', 'regular at the waist'];
      return ['largo in vita (serve una cintura)', 'loose at the waist with a visible gap'];
    }
    if (d < 0) return ['stretto sui fianchi', 'tight over the hips'];
    if (d < 5) return ['aderente sui fianchi', 'close-fitting over the hips'];
    if (d < 12) return ['regolare sui fianchi', 'regular fit over the hips'];
    return ['morbido sui fianchi', 'loose over the hips'];
  }
  function orlo(daTerra, pr) {
    if (daTerra > pr.ginocchio + 15) return ['mini, ben sopra il ginocchio', 'high above the knee (mini length)'];
    if (daTerra > pr.ginocchio + 4) return ['appena sopra il ginocchio', 'just above the knee'];
    if (daTerra > pr.ginocchio - 6) return ['al ginocchio', 'at the knee'];
    if (daTerra > pr.polpaccio - 4) return ['midi, sotto il ginocchio', 'below the knee, midi length'];
    if (daTerra > pr.caviglia + 3) return ['a metà polpaccio o alla caviglia', 'at mid-calf to ankle (long midi)'];
    return ['lungo (maxi)', 'to the ankle or floor (maxi length)'];
  }

  VS.vestibilita = function (cat, misure, profilo) {
    const p = Object.assign({}, VS.PROFILO_DEFAULT, profilo || {});
    const pr = prop(p), it = [], en = [], avvisi = [];
    misure = misure || {};
    const circ = k => { const v = num(misure[k]); return v ? (PIATTE.has(k) ? v * 2 : v) : null; };
    for (const z of ['petto', 'vita', 'fianchi']) {
      const c = circ(z), corpo = num(p[{ petto: 'busto_cm', vita: 'vita_cm', fianchi: 'fianchi_cm' }[z]]);
      if (c && corpo) { const [a, b] = agio(c, corpo, z); it.push(a); en.push(b); }
    }
    const L = num(misure.lunghezza);
    if (L && ['top', 'camicie', 'maglioni', 'giacche'].includes(cat)) {
      if (L < pr.spallaVita - 4) { it.push('corto (crop, sopra l\'ombelico)'); en.push('cropped length, ending above the navel'); }
      else if (L < pr.spallaFianchi - 3) { it.push('lunghezza in vita'); en.push('ends at the waist'); }
      else if (L < pr.spallaFianchi + 10) { it.push('lunghezza sui fianchi'); en.push('ends at the hips'); }
      else { it.push('lungo, copre il sedere'); en.push('long, covering the bottom'); }
    }
    if (L && ['vestiti', 'giacche', 'tute'].includes(cat)) { const [a, b] = orlo(pr.spallaTerra - L, pr); it.push('orlo ' + a); en.push('hem falls ' + b); }
    if (L && cat === 'gonne') { const [a, b] = orlo(pr.vitaTerra - L, pr); it.push('orlo ' + a); en.push('hem falls ' + b); }
    const ig = num(misure.interno_gamba);
    if (ig && ['pantaloni', 'jeans', 'tute'].includes(cat)) {
      const d = ig - pr.gamba;
      if (d < -8) { it.push('gamba alla caviglia (cropped)'); en.push('cropped leg length, ankle visible'); }
      else if (d < 2) { it.push('lunghezza gamba giusta'); en.push('full leg length ending at the ankle'); }
      else { it.push('gamba lunga, cade sulla scarpa'); en.push('long legs pooling slightly over the shoes'); }
    }
    const m = num(misure.manica);
    if (m) {
      const d = m - pr.braccio;
      if (d < -15) { it.push('manica corta o a tre quarti'); en.push('short or three-quarter sleeves'); }
      else if (d < -3) { it.push('manica leggermente corta'); en.push('sleeves end slightly above the wrist'); }
      else if (d < 4) { it.push('manica giusta'); en.push('sleeves end at the wrist'); }
      else { it.push('manica lunga, copre la mano'); en.push('long sleeves partly covering the hands'); }
    }
    if (p.misure_stimate !== false) avvisi.push('Busto, vita e fianchi sono stimati da una taglia S/M: inserisci le tue misure vere in Impostazioni per una vestibilità affidabile.');
    if (!it.length) avvisi.push('Senza le misure del capo la vestibilità non si può calcolare.');
    return { it, en, avvisi };
  };

  // ------------------------------------------------------------------ annuncio
  const DA = '[DA COMPLETARE]';
  const pulito = s => String(s || '').replace(/\s+/g, ' ').trim();
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  VS.n = v => { const f = num(v); if (f === null) return String(v ?? ''); return Number.isInteger(f) ? String(f) : f.toFixed(1).replace('.', ','); };

  // ------------------------------------------------------------------ testi dell'annuncio
  // Titolo: [Brand] [Tipologia/modello] [Materiale o dettaglio] [Taglia] [Colore] [Condizione]: i primi termini pesano di più.
  const FIBRE = ['cashmere', 'cachemire', 'lana merino', 'merino', 'mohair', 'alpaca', 'angora', 'lana', 'seta', 'lino', 'cotone', 'denim', 'velluto', 'pelle', 'camoscio', 'ecopelle', 'viscosa', 'raso', 'tulle', 'pizzo', 'jersey', 'poliestere', 'poliammide', 'nylon', 'acrilico', 'elastan'];
  VS.fibra = function (mat) {
    const m = String(mat || '').toLowerCase(); if (!m) return '';
    let best = '', perc = -1;
    for (const r of m.matchAll(/(\d{1,3})\s*%\s*([a-zà-ù ]+)/g)) { const p = +r[1], f = FIBRE.find(x => r[2].includes(x)); if (f && p > perc) { perc = p; best = f; } }
    if (best) return best === 'cachemire' ? 'cashmere' : best;
    return FIBRE.find(x => m.includes(x)) || '';
  };
  const COND_TITOLO = { nuovo_con_cartellino: 'nuovo con cartellino', nuovo_senza_cartellino: 'nuovo', ottime: 'ottime condizioni', buone: '', discrete: '' };
  VS.titolo = function (d, max = 80) {
    const tipo = pulito(d.tipo) || VS.cat(d.categoria)[0];
    const fib = VS.fibra(d.materiale), dett = pulito(d.dettaglio_titolo);
    const extra = fib && !tipo.toLowerCase().includes(fib) ? (fib === 'pelle' || fib === 'denim' ? 'in ' + fib : 'in ' + fib) : '';
    // [testo, priorità] : si tolgono prima i termini con priorità più bassa
    const pezzi = [[pulito(d.marca), 9], [tipo, 10], [pulito(d.modello), 6], [extra, 5], [dett && dett.length <= 25 ? dett : '', 3],
      [pulito(d.taglia) ? 'tg ' + pulito(d.taglia) : '', 8], [pulito(d.colore), 7], [COND_TITOLO[VS.normCond(d.condizione)] || '', 2]].filter(p => p[0]);
    const unisci = l => { const out = []; for (const w of l.map(p => p[0]).join(' ').split(/\s+/)) if (!out.length || out[out.length - 1].toLowerCase() !== w.toLowerCase()) out.push(w); return cap(out.join(' ')); };
    let l = pezzi.slice(), t = unisci(l);
    while (t.length > max && l.length > 2) { const min = l.reduce((m, p, i) => p[1] < l[m][1] ? i : m, 0); l.splice(min, 1); t = unisci(l); }
    return t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').slice(0, max).replace(/[\s-]+$/, '');
  };

  const STAGIONE = f => /lana|cashmere|merino|mohair|alpaca|angora|velluto|camoscio/.test(f) ? ['autunno', 'inverno'] : /lino/.test(f) ? ['primavera', 'estate'] : /seta|raso|viscosa/.test(f) ? ['primavera', 'estate'] : /cotone|denim|jersey/.test(f) ? ['mezza stagione'] : [];
  VS.stagione = f => STAGIONE(f);
  const ABBINA = {
    top: 'Sta bene con jeans a vita alta o una gonna midi, e sotto una giacca per l\'ufficio.',
    camicie: 'Si porta aperta su una canotta, infilata nei jeans o sotto un maglione girocollo.',
    maglioni: 'Funziona con jeans dritti e sneakers per tutti i giorni, o con una gonna midi e stivali.',
    giacche: 'Si abbina a jeans e maglieria semplice per tutti i giorni, o sopra un vestito.',
    vestiti: 'Si porta con sneakers bianche di giorno o con sandali e una giacca corta la sera.',
    gonne: 'Sta bene con una maglia infilata in vita e scarpe basse, o con stivali nei mesi freddi.',
    pantaloni: 'Si abbinano a una camicia o a una maglia aderente, con scarpe basse o tacco.',
    jeans: 'Si abbinano a camicie, maglioni o t-shirt semplici, con sneakers o stivaletti.',
    shorts: 'Perfetti con una canotta o una camicia annodata e sandali bassi.',
    tute: 'Si porta da sola con sneakers, o con una giacca corta sopra.',
    sciarpe: 'Rifinisce un cappotto semplice e aggiunge colore a un outfit neutro.',
    cappelli: 'Completa un outfit casual o sportivo.', fasce: 'Completa un outfit semplice e tiene in ordine i capelli.',
    scarpe: 'Si abbinano facilmente a jeans e pantaloni dritti.', borse: 'Comoda per tutti i giorni e facile da abbinare.', altro: '',
  };
  /** parole chiave pertinenti: solo dati veri del capo, mai altri brand */
  VS.paroleChiave = function (d) {
    const out = [], add = w => { w = pulito(w).toLowerCase(); if (w && w.length > 2 && !out.includes(w)) out.push(w); };
    add(d.tipo); add(d.marca); add(d.modello);
    add(VS.cat(d.categoria)[0].toLowerCase().split(/\s+e\s+|,/)[0]);
    add(d.colore); add(VS.fibra(d.materiale));
    String(d.stile || '').split(/[,/]+/).forEach(add);
    STAGIONE(VS.fibra(d.materiale)).forEach(add);
    add('donna');
    if (pulito(d.taglia)) add('taglia ' + pulito(d.taglia));
    return out.slice(0, 12);
  };
  /** Vinted fa scegliere fino a 3 materiali nel modulo: gli altri vanno scritti in descrizione */
  VS.materialiMenu = function (mat) {
    const m = String(mat || '').toLowerCase(), voci = [];
    for (const r of m.matchAll(/(\d{1,3}(?:[.,]\d+)?)\s*%\s*([a-zà-ù][a-zà-ù ]*)/g)) {
      const f = FIBRE.find(x => r[2].includes(x)) || r[2].trim().split(' ')[0];
      const nome = f === 'cachemire' ? 'cashmere' : f, p = VS.num(r[1]);
      const g = voci.find(v => v.nome === nome); if (g) g.perc += p; else voci.push({ nome, perc: p });
    }
    if (!voci.length) FIBRE.forEach(f => { if (m.includes(f) && !voci.some(v => v.nome.includes(f) || f.includes(v.nome))) voci.push({ nome: f === 'cachemire' ? 'cashmere' : f, perc: 0 }); });
    voci.sort((a, b) => b.perc - a.perc);
    return { menu: voci.slice(0, 3).map(v => v.nome), extra: voci.slice(3).map(v => v.nome) };
  };
  /** quando NON togliere i pelucchi: difetti dichiarati che potrebbero somigliare a pelucchi, o tessuti con puntini e riflessi */
  VS.motivoNoPelucchi = function (c) {
    const dif = String(c.difetti || '').toLowerCase();
    if (/pilling|pallin|pelucch|macchi|alon|candeggin|scolor|decolor|sbiadit|buc|strapp|fil[io] tirat|smagliat|sfilacciat|bruciat|peli\b/.test(dif)) return 'nei difetti dichiarati ci sono segni che potrebbero somigliare a pelucchi (pilling, macchie, buchi…)';
    const t = [c.materiale, c.tipo, c.stile, c.dettaglio_titolo, c.note, c.modello, c.colore].join(' ').toLowerCase();
    if (/paillett|strass|lurex|glitter|lam[eé]\b|metallizz|borchi|perlin|brillant|lucid|vernice|raso|satin|pelle|camoscio|m[eé]lange|tweed|bouc|pois|righ|rigat|gessat|stampa|fantasia|ricam|pizzo|pium|pelliccia|\bpelo\b|teddy|ciniglia|strappat|destroyed|distressed|sfilacciat|vissut|maculat|animalier|stellin|puntin|fiocch/.test(t)) return 'il tessuto ha puntini, riflessi o fantasie che si potrebbero scambiare per pelucchi';
    return '';
  };
  VS.notaFoto = function (opz) {
    const t = ['Le foto del capo sono reali: ho uniformato sfondo e luce, etichette e dettagli sono foto originali.'];
    const tipi = [opz.aiProva && 'indossate virtuali', opz.aiManichino && 'su manichino'].filter(Boolean);
    if (opz.dichiaraAI && tipi.length) t.push(`Le immagini ${tipi.join(' e ')} sono generate con AI a scopo indicativo: fanno fede le foto reali e le misure.`);
    return t.join(' ');
  };
  const PACCO = { top: 'Piccola', camicie: 'Piccola', sciarpe: 'Piccola', cappelli: 'Piccola', fasce: 'Piccola', gonne: 'Piccola', shorts: 'Piccola',
    maglioni: 'Media', jeans: 'Media', pantaloni: 'Media', vestiti: 'Media', tute: 'Media', borse: 'Media', scarpe: 'Media', giacche: 'Grande', altro: '' };
  VS.pacco = cat => PACCO[cat] || '';

  VS.campiMancanti = function (d) {
    const obbl = { marca: 'marca (o "senza marca")', taglia: 'taglia', colore: 'colore', materiale: 'materiale' };
    const m = Object.keys(obbl).filter(k => !pulito(d[k])).map(k => obbl[k]);
    for (const k of VS.cat(d.categoria)[2]) if (!pulito((d.misure || {})[k])) m.push('misura: ' + VS.MISURE[k].toLowerCase());
    return m;
  };

  /** descrizione automatica (senza AI): piramide rovesciata, solo dati veri */
  VS.descrizione = function (d, vest, profilo, opz) {
    const cat = d.categoria || 'altro', righe = [], fib = VS.fibra(d.materiale);
    const tipo = pulito(d.tipo) || VS.cat(cat)[0];
    const chi = [cap(tipo), pulito(d.marca), pulito(d.modello)].filter(Boolean).join(' ');
    let apertura = `${chi}${fib ? ' in ' + fib : ''}${pulito(d.colore) ? ', colore ' + pulito(d.colore) : ''}, taglia ${pulito(d.taglia) || DA}.`;
    if (vest && vest.it.length) apertura += ` Veste ${vest.it.join(', ')}.`;
    if (profilo.altezza_cm) apertura += opz.indossateReali ? ` Nelle foto indossate sono io: ${VS.n(profilo.altezza_cm)} cm, porto la ${profilo.taglia || ''}.` : ` Per riferimento: sono alta ${VS.n(profilo.altezza_cm)} cm e porto la ${profilo.taglia || ''}.`;
    righe.push(apertura, '');
    righe.push('Dettagli:');
    if (pulito(d.marca)) righe.push(`- Brand: ${pulito(d.marca)}`);
    righe.push(`- Taglia: ${pulito(d.taglia) || DA}${vest && vest.it.length ? ' (vestibilità stimata dalle misure)' : ''}`);
    righe.push(`- Composizione: ${pulito(d.materiale) || DA}`);
    if (pulito(d.colore)) righe.push(`- Colore: ${pulito(d.colore)}`);
    const req = VS.cat(cat)[2];
    if (req.length) {
      const mis = req.map(k => { const v = (d.misure || {})[k], nome = VS.MISURE[k].split(',')[0].toLowerCase(); return `${nome} ${pulito(v) ? (k === 'taglia_eu' ? v : VS.n(v) + ' cm') : '[__ cm]'}`; });
      righe.push(`- Misure in piano: ${mis.join(', ')}`);
    }
    if (pulito(d.dettaglio_titolo)) righe.push(`- Particolare: ${pulito(d.dettaglio_titolo)}`);
    const cond = VS.normCond(d.condizione), difetti = String(d.difetti || '').split(/[\n;]+/).map(s => s.trim()).filter(Boolean);
    righe.push('', `Stato: ${VS.CONDIZIONI[cond].toLowerCase()}.` + (difetti.length ? ' Segni da sapere, tutti visibili nelle foto:' : (cond === 'buone' || cond === 'discrete' ? ` ${DA}: descrivi i segni d'uso.` : ' Nessun difetto visibile.')));
    difetti.forEach(x => righe.push('- ' + x));
    const st = STAGIONE(fib), ab = ABBINA[cat] || '';
    if (ab || st.length || pulito(d.stile)) righe.push('', [ab, st.length ? `Ideale in ${st.join(' e ')}.` : '', pulito(d.stile) ? `Stile ${pulito(d.stile)}.` : ''].filter(Boolean).join(' '));
    if (pulito(d.note)) righe.push('', pulito(d.note));
    righe.push('', 'Spedisco con cura, piegato e protetto. Valuto proposte ragionevoli e acquisti di più articoli insieme.');
    righe.push('', 'Nota sulle foto: ' + VS.notaFoto(opz));
    const pk = VS.paroleChiave(d);
    if (pk.length) righe.push('', 'Parole chiave: ' + pk.join(', '));
    return righe.join('\n').trim();
  };

  VS.annuncio = function (d, vest, profilo, opz) {
    const desc = VS.descrizione(d, vest, profilo, opz), manc = VS.campiMancanti(d);
    return { titolo: VS.titolo(d), descrizione: desc, categoria_vinted: VS.cat(d.categoria)[3], pacco: VS.pacco(d.categoria), campi_mancanti: manc, pronto: !desc.includes(DA) && !desc.includes('[__') && !manc.length };
  };

  // controlli su qualsiasi testo (automatico, Gemini o scritto a mano)
  const FRASI_FATTE = ['must-have', 'must have', 'imperdibile', 'eleganza senza tempo', 'senza tempo', 'capo versatile', 'non lasciartelo scappare', 'non fartelo scappare', 'perfetto per ogni occasione', 'per ogni occasione', 'pezzo unico', 'affarone', 'bellissim', 'stupend', 'meraviglios', 'favolos', 'mozzafiato', 'iconico', 'da non perdere'];
  const BRAND_NOTI = ['zara', 'h&m', 'shein', 'nike', 'adidas', "levi's", 'levis', 'mango', 'bershka', 'stradivarius', 'pull&bear', 'pull and bear', 'gucci', 'prada', 'chanel', 'louis vuitton', 'dior', 'primark', 'uniqlo', 'benetton', 'calzedonia', 'intimissimi', 'tezenis', 'guess', 'liu jo', 'pinko', 'max mara', 'massimo dutti', 'cos', 'arket', '& other stories', 'tommy hilfiger', 'ralph lauren', 'lacoste', 'calvin klein', 'michael kors', 'converse', 'vans', 'new balance', 'puma', 'the north face', 'patagonia', 'carhartt', 'diesel', 'armani', 'versace', 'fendi', 'balenciaga', 'burberry', 'moncler', 'twinset', 'motivi', 'oviesse', 'ovs', 'terranova', 'subdued', 'brandy melville', 'urban outfitters', 'asos', 'only', 'vero moda', 'sisley', 'kiko'];
  const VAGHI_TITOLO = ['bello', 'bella', 'belli', 'belle', 'carino', 'carina', 'carini', 'carine', 'top', 'super', 'stupendo', 'stupenda', 'perfetto', 'perfetta', 'wow'];
  const FUORI_APP = ['paypal', 'whatsapp', 'telegram', 'bonifico', 'satispay', 'postepay', 'instagram', 'tiktok', 'ebay', 'depop', 'subito.it', 'vestiaire', 'wallapop', 'etsy', 'facebook', 'marketplace'];
  VS.controllaTesto = function (titolo, desc, d, profilo) {
    const avvisi = [], t = String(titolo || ''), x = String(desc || ''), tutto = (t + '\n' + x).toLowerCase();
    if (t.length > 80) avvisi.push(`Titolo lungo (${t.length} caratteri): meglio stare entro 80.`);
    if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t)) avvisi.push('Il titolo contiene emoji: meglio toglierle.');
    if (x.length > 2000) avvisi.push(`Descrizione di ${x.length} caratteri: supera i 2.000.`);
    if (/\[__|\[DA COMPLETARE\]/.test(x)) avvisi.push('Ci sono segnaposto da completare ([__ cm] o [DA COMPLETARE]): compila le misure o i dati mancanti.');
    const ff = FRASI_FATTE.filter(f => tutto.includes(f)); if (ff.length) avvisi.push('Frasi fatte da evitare: ' + ff.join(', ') + '.');
    const vaghi = VAGHI_TITOLO.filter(w => new RegExp('(^|[^a-zà-ù])' + w + '($|[^a-zà-ù])', 'i').test(t));
    if (vaghi.length) avvisi.push('Titolo con parole vaghe (' + vaghi.join(', ') + '): Vinted consiglia dettagli concreti come brand, colore, tipo di capo.');
    if (/(^|\s)#[a-zà-ù0-9_]/i.test(t + '\n' + x)) avvisi.push('Ci sono hashtag (#): Vinted chiede di non usarli nella descrizione. Toglili.');
    if (/https?:\/\/|www\.|\b[a-z0-9.-]+\.(com|it|net|org|eu)\b|@[a-z0-9.-]+\.[a-z]{2,}|(\+39\s?)?\b3\d{2}[\s.]?\d{3}[\s.]?\d{3,4}\b/i.test(x)) avvisi.push('Ci sono link, email o numeri di telefono: non sono ammessi negli annunci. Toglili.');
    const fuori = FUORI_APP.filter(w => new RegExp('(^|[^a-zà-ù])' + w.replace('.', '\\.') + '($|[^a-zà-ù])', 'i').test(tutto));
    if (fuori.length) avvisi.push('Nomina altre piattaforme o pagamenti fuori da Vinted (' + fuori.join(', ') + '): toglili, si vende e si paga solo nell\'app.');
    const pk = x.match(/\n\s*parole chiave\s*:\s*([^\n]*)$/i);
    if (pk && pk[1].split(',').filter(z => z.trim()).length > 12) avvisi.push('Riga "Parole chiave" lunga: tienila a 8-12 termini davvero pertinenti, le liste lunghe sembrano spam.');
    const mm = VS.materialiMenu(d.materiale);
    if (mm.extra.length && !mm.extra.every(f => x.toLowerCase().includes(f))) avvisi.push('Il capo ha più di 3 materiali: nel modulo di Vinted ne scegli 3, gli altri (' + mm.extra.join(', ') + ') scrivili in descrizione.');
    const marca = pulito(d.marca).toLowerCase();
    const altri = BRAND_NOTI.filter(b => b !== marca && !marca.includes(b) && new RegExp('(^|[^a-zà-ù])' + b.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&') + '($|[^a-zà-ù])', 'i').test(tutto));
    if (altri.length) avvisi.push('Nomina brand diversi da quello del capo (' + altri.join(', ') + '): Vinted nasconde gli annunci che citano brand non collegati, toglili.');
    const pr = profilo || {}, misure = Object.values(d.misure || {}).concat([pr.altezza_cm, pr.busto_cm, pr.vita_cm, pr.fianchi_cm]).map(v => VS.num(v)).filter(v => v);
    const cm = [...x.matchAll(/(\d+(?:[.,]\d+)?)\s*cm/gi)].map(m => VS.num(m[1])).filter(v => v && !misure.includes(v));
    if (cm.length) avvisi.push('Misure non presenti nei dati del capo: ' + [...new Set(cm)].map(v => VS.n(v) + ' cm').join(', ') + '. Controlla che siano vere.');
    return avvisi;
  };
  /** impronta dei dati da cui nasce il testo: se cambia, il testo scritto prima va ricontrollato */
  VS.firmaTesto = function (d, opz) {
    const k = ['categoria', 'tipo', 'marca', 'modello', 'taglia', 'colore', 'materiale', 'condizione', 'difetti', 'stile', 'dettaglio_titolo', 'note'];
    const str = JSON.stringify([k.map(x => pulito(d[x])), d.misure || {}, opz ? !!opz.indossateReali : false]);
    let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  };

  // ------------------------------------------------------------------ KPI
  VS.oggi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  VS.giorniTra = (a, b) => { const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 86400000); };

  VS.dac7 = function (vendite, anno) {
    anno = anno || new Date().getFullYear();
    const v = vendite.filter(x => String(x.data).startsWith(String(anno)));
    const n = v.length, tot = v.reduce((a, x) => a + (+x.prezzo_finale || 0), 0);
    const quota = Math.max(n / 30, tot / 2000);
    return { anno, vendite: n, incasso: r2(tot), quota, stato: quota >= 1 ? 'superata' : quota >= 0.8 ? 'attenzione' : 'ok' };
  };

  VS.kpi = function (articoli, vendite, bump) {
    const gg = vendite.map(v => v.giorni_vendita).filter(x => x !== null && x !== undefined).sort((a, b) => a - b);
    const rapp = vendite.filter(v => v.prezzo_equilibrato).map(v => v.prezzo_finale / v.prezzo_equilibrato).sort((a, b) => a - b);
    const oggi = VS.oggi(), pubb = articoli.filter(a => a.data_pubblicazione), perArt = {};
    vendite.forEach(v => { perArt[v.articolo] = v; });
    const st = giorni => {
      const base = pubb.filter(a => VS.giorniTra(a.data_pubblicazione, oggi) >= giorni);
      if (!base.length) return null;
      return base.filter(a => perArt[a.id] && (perArt[a.id].giorni_vendita || 0) <= giorni).length / base.length;
    };
    return {
      vendite: vendite.length, giorni_mediani: gg.length ? gg[Math.floor(gg.length / 2)] : null,
      entro14: st(14), entro30: st(30), su_obiettivo: rapp.length ? r2(rapp[Math.floor(rapp.length / 2)]) : null,
      contestazioni: vendite.length ? vendite.filter(v => v.contestazione).length / vendite.length : null,
      bump_spesa: r2(bump.reduce((a, b) => a + (+b.costo || 0), 0)),
      bump_venduti: bump.length ? `${bump.filter(b => b.venduto_entro_7gg).length}/${bump.length}` : null,
    };
  };
})(typeof self !== 'undefined' ? self : globalThis);
