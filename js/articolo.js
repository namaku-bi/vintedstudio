/* Vinted Studio — scheda articolo: Foto, Dati, Prezzo, Annuncio, Immagini AI, Pubblica e vendi. */
(function (g) {
  'use strict';
  const { esc, icon, $, $$ } = UI;
  const V = g.V;
  const TABS = [['foto', 'Foto'], ['dati', 'Dati'], ['prezzo', 'Prezzo'], ['annuncio', 'Annuncio'], ['ai', 'Immagini AI'], ['vendita', 'Pubblica e vendi']];

  V.articolo = async function (main, args, t) {
    const id = +args[0];
    let st = await carica(id);
    if (!V.vivo(t)) return {};
    if (!st.a) { main.innerHTML = `<div class="card empty"><h2>Articolo non trovato</h2><p class="muted">Forse è stato eliminato.</p><a class="btn" href="#/">Torna agli articoli</a></div>`; return {}; }
    V.articoloAperto = id;
    const iniziale = TABS.some(x => x[0] === args[1]) ? args[1] : null;

    main.innerHTML = `<div id="a-head"></div><nav class="steps" data-tour="passi" id="a-steps"></nav>
      ${TABS.map(([k]) => `<section class="pane" id="p-${k}"></section>`).join('')}`;

    let tab = iniziale || scelta(st);
    g.vsTab = name => {
      if (!TABS.some(x => x[0] === name)) name = 'foto';
      tab = name;
      TABS.forEach(([k]) => $('#p-' + k).classList.toggle('on', k === name));
      $$('#a-steps a').forEach(x => x.classList.toggle('on', x.dataset.tab === name));
      const h = `#/articolo/${id}/${name}`;
      if (location.hash !== h) history.replaceState(null, '', h);
    };

    const render = { foto: pFoto, dati: pDati, prezzo: pPrezzo, annuncio: pAnnuncio, ai: pAI, vendita: pVendita };
    // Quando un pannello viene ridisegnato (Approva, Rifiuta, ruota…) lo schermo resta fermo:
    // l'elemento che avevi davanti torna alla stessa altezza, invece di saltare in cima alla pagina.
    const INPUT = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    const fotografaVista = () => {
      const pane = $('#p-' + tab), y = scrollY;
      const el = pane && $$('[data-fermo]', pane).find(e => e.getBoundingClientRect().bottom > 0);
      const v = { y, chiave: el ? el.dataset.fermo : '', top: el ? el.getBoundingClientRect().top : 0, tu: false };
      v.segna = () => { v.tu = true; }; // hai scrollato o toccato tu: da qui in poi non ti sposto
      INPUT.forEach(e => addEventListener(e, v.segna, { capture: true, passive: true }));
      return v;
    };
    const rimettiVista = v => {
      const pane = $('#p-' + tab);
      const el = v.chiave && pane && $$('[data-fermo]', pane).find(e => e.dataset.fermo === v.chiave);
      const sistema = () => {
        if (v.tu) return;
        if (el && el.isConnected) { const d = el.getBoundingClientRect().top - v.top; if (Math.abs(d) > 1) scrollBy(0, d); }
        else if (Math.abs(scrollY - v.y) > 1) scrollTo(0, v.y);
      };
      sistema();
      // alcune parti (avvisi, kit per Gemini) arrivano un attimo dopo: per poco più di un secondo ricorreggo
      const ro = window.ResizeObserver && pane ? new ResizeObserver(sistema) : null;
      if (ro) ro.observe(pane);
      setTimeout(() => { if (ro) ro.disconnect(); INPUT.forEach(e => removeEventListener(e, v.segna, true)); }, 1500);
    };
    // Un ridisegno alla volta: se ne arrivano altri mentre lavora (fine elaborazione, risposta di Gemini, un tuo clic)
    // li unisco e li faccio dopo, con i dati più recenti. Prima potevano sovrapporsi e vinceva quello con i dati vecchi.
    let catena = Promise.resolve(), inCoda = null;
    V.aggiornaArticolo = quali => {
      const q = quali || Object.keys(render);
      if (inCoda) { q.forEach(k => inCoda.add(k)); return catena; }
      inCoda = new Set(q);
      catena = catena.then(() => { const s = [...inCoda]; inCoda = null; return ridisegna(s); }).catch(e => console.error(e));
      return catena;
    };
    const ridisegna = async (quali) => {
      if (!V.vivo(t)) return;
      st = await carica(id); if (!st.a || !V.vivo(t)) return;
      const vista = fotografaVista(), pannelli = [];
      head(); steps();
      for (const k of quali || Object.keys(render)) {
        const el = $('#p-' + k); pannelli.push(el);
        el.style.minHeight = el.offsetHeight + 'px'; // la pagina non si accorcia mentre il pannello si ricostruisce
        el.innerHTML = ''; UI.icone(el); await render[k](el); UI.icone(el);
      }
      g.vsTab(tab);
      pannelli.forEach(el => { el.style.minHeight = ''; });
      if (V.vivo(t)) rimettiVista(vista);
    };
    const ctx = () => ({ st, id, t, agg: V.aggiornaArticolo });

    function head() {
      const a = st.a, r = a.prezzo || {};
      $('#a-head').innerHTML = `<div class="spread"><div><h1>${esc(V.nomeArticolo(a))}</h1>
        <div class="row small"><span class="chip ${{ venduto: 'ok', pubblicato: 'acc' }[a.stato] || 'warn'}">${a.stato === 'pubblicato' ? 'pubblicato' : esc(a.stato)}</span>
        ${(a.ai_compilati || []).length ? '<span class="chip warn">campi da controllare</span>' : ''}
        ${r.ok ? `<span class="muted">pubblica a <b>${VS.eur(r.prezzo_pubblicazione)}</b></span>` : ''}
        ${S.prossimo(a) ? `<span class="muted">· ${esc(S.prossimo(a))}</span>` : ''}</div></div>
        <div class="row">
          ${a.stato === 'bozza' || a.stato === 'ritirato' ? `<button class="btn" type="button" id="a-pub">${icon('check')} Segna come pubblicato</button>` : ''}
          ${a.stato === 'pubblicato' && a.link_vinted ? `<a class="btn sec" href="${esc(a.link_vinted)}" target="_blank" rel="noopener">${icon('ext')} Apri su Vinted</a>` : ''}
          <button class="btn sec" type="button" id="a-zip">${icon('download')} Foto + testo (.zip)</button></div></div>`;
      if ($('#a-pub')) $('#a-pub').onclick = async () => {
        const v = await V.chiediPubblicazione(st.a); if (!v) return;
        await S.pubblicato(id, v.prezzo, v.data, v.link); sessionStorage.setItem('vs_filtro', 'pubblicato');
        UI.toast('Spostato in Pubblicati: lo trovi in Articoli › Pubblicati.');
        V.aggiornaArticolo(['vendita']);
      };
      $('#a-zip').onclick = async () => {
        try { const b = await S.zipArticolo(st.a, st.lista); UI.scarica(b, `vinted-${id}-${(st.a.titolo || 'articolo').replace(/[^\w]+/g, '_').slice(0, 40)}.zip`); }
        catch (e) { V.errore(e); }
      };
    }
    function steps() {
      const f = fatto(st);
      $('#a-steps').innerHTML = TABS.map(([k, l], i) => `<a href="#/articolo/${id}/${k}" data-tab="${k}" class="${f[k] ? 'done' : ''} ${k === tab ? 'on' : ''}"><span class="d">${f[k] ? '✓' : i + 1}</span>${l}${k === 'ai' ? ' <span class="muted small">(facoltativo)</span>' : ''}</a>`).join('');
      $$('#a-steps a').forEach(x => x.addEventListener('click', e => { e.preventDefault(); g.vsTab(x.dataset.tab); x.scrollIntoView({ inline: 'center', block: 'nearest' }); }));
    }

    async function pFoto(el) { return V.paneFoto(el, ctx()); }
    async function pDati(el) { return V.paneDati(el, ctx()); }
    async function pPrezzo(el) { return V.panePrezzo(el, ctx()); }
    async function pAnnuncio(el) { return V.paneAnnuncio(el, ctx()); }
    async function pAI(el) { return V.paneAI(el, ctx()); }
    async function pVendita(el) { return V.paneVendita(el, ctx()); }

    head(); steps();
    for (const k of Object.keys(render)) { if (!V.vivo(t)) return {}; await render[k]($('#p-' + k)); }
    if (!V.vivo(t)) return {};
    g.vsTab(tab);

    // se ci sono foto mai elaborate e nessun lavoro in corso, le elaboro
    if (S.daElaborare(st.lista).length && !S.inAttesa.has(id) && !S.prenotati.has(id) && !st.lista.some(f => f.sorgente)) {
      S.elabora(id).then(() => V.avvisa(id)).catch(e => V.errore(e, 'Sfondi'));
    }

    return { chiave: 'articolo', tour: [
      { sel: '[data-tour=passi]', title: "Le tappe dell'articolo", text: 'Sei schede in ordine. Il segno ✓ indica quelle complete: segui i numeri e non ti perdi nulla.' },
      { tab: 'foto', sel: '[data-tour=galleria]', title: '1 · Foto', text: 'Le foto con lo sfondo nuovo (etichette e dettagli restano originali), numerate nell\'ordine per Vinted. La stella sceglie la copertina; tocca una foto per vederla grande.' },
      { tab: 'foto', sel: '[data-tour=qa]', title: 'Controllo qualità', text: 'Per ogni foto ti dico cosa guardare. Apri "prima / dopo" e verifica che bordi e difetti siano intatti.' },
      { tab: 'dati', sel: '[data-tour=ai-dati]', title: '2 · Dati', text: 'Gemini legge foto ed etichette e propone marca, taglia, materiale e difetti. Li confermi tu.' },
      { tab: 'dati', sel: '[data-tour=campi]', title: 'Campi e misure', text: 'Misure prese col capo steso: servono all\'annuncio e a calcolare la vestibilità.' },
      { tab: 'prezzo', sel: '[data-tour=comparabili]', title: '3 · Prezzo', text: 'Inserisci 8-15 articoli simili in vendita su Vinted: calcolo prezzo di pubblicazione, minimo e piano ribassi.' },
      { tab: 'prezzo', sel: '[data-tour=screenshot]', title: 'Più veloce: screenshot', text: 'Carica gli screenshot della ricerca su Vinted e Gemini estrae i prezzi.' },
      { tab: 'annuncio', sel: '[data-tour=testi]', title: '4 · Annuncio', text: 'Titolo, descrizione e valori dei menu di Vinted, da copiare con un tocco.' },
      { tab: 'ai', sel: '[data-tour=prova]', title: '5 · Immagini AI', text: 'Nano Banana crea la prova su di te (fronte, lato, retro) e il manichino. Ogni immagine aspetta la tua approvazione.' },
      { tab: 'ai', sel: '[data-tour=app-gemini]', title: 'Senza pagare', text: 'Con l\'app Gemini generi tu le immagini gratis: qui prepari foto e istruzioni, poi importi il risultato e lo approvi.' },
      { tab: 'vendita', sel: '[data-tour=pubblica]', title: '6 · Pubblica', text: 'Sul telefono: "Salva tutte le foto" le mette nella galleria in ordine; poi copi i testi e pubblichi dall\'app Vinted.' },
      { tab: 'vendita', sel: '[data-tour=offerta]', title: 'Offerte e vendita', text: 'Scrivi l\'offerta ricevuta e ti dico come rispondere. Quando vendi registra l\'incasso: i prezzi futuri imparano dalle tue vendite.' },
    ] };
  };

  async function carica(id) {
    const [a, lista, cfg, rif, eventi] = await Promise.all([S.articolo(id), S.foto(id), S.cfg(), S.rif(), S.eventi(id)]);
    if (a) S.ricalcola(a, cfg, await S.vendite(), lista); // sempre aggiornato con profilo e impostazioni correnti
    return { a, lista, cfg, rif, eventi };
  }
  function fatto(st) {
    const a = st.a, ann = a.annuncio || {};
    return {
      foto: st.lista.some(f => f.tipo === 'sfondo') && !S.daElaborare(st.lista).length,
      dati: ann.campi_mancanti && !ann.campi_mancanti.length, prezzo: !!(a.prezzo && a.prezzo.ok), annuncio: !!ann.pronto,
      ai: st.lista.some(f => f.tipo === 'ai' && f.stato === 'approvata'), vendita: ['pubblicato', 'venduto'].includes(a.stato),
    };
  }
  function scelta(st) {
    const f = fatto(st);
    if (!f.foto) return 'foto';
    if (!f.dati) return 'dati';
    if (!f.prezzo) return 'prezzo';
    return st.a.stato !== 'bozza' ? 'vendita' : 'annuncio';
  }

  // ================================================================== FOTO
  V.paneFoto = async function (el, { st, id, t, agg }) {
    const a = st.a, ff = S.fotoFinali(a, st.lista), da = S.daElaborare(st.lista);
    const sorg = new Map(st.lista.map(f => [f.id, f]));
    const originale = x => (x.f.report && x.f.report.dettaglio) || ((sorg.get(S.chiaveFoto(x.f)) || {}).trattamento === 'originale');
    const num = v => String(Math.round(v * 10) / 10).replace('.', ',');
    const ritocchi = (f, r) => {
      const src = sorg.get(f.sorgente) || {}, sid = f.sorgente, righe = [], bt = [];
      if (r.rotazione) righe.push(`girata ${r.rotazione}°${src.rotazione_auto && !src.rotazione_manuale ? ' (Gemini)' : ''}`);
      if (r.raddrizzata) righe.push(`raddrizzata ${num(Math.abs(r.raddrizzata))}°`);
      if (!r.dettaglio && r.sfondo_sostituito) righe.push(r.bianco ? `colore: luce ${r.bianco.tipo} corretta ${r.bianco.forza}%` : r.riferimento ? 'colore: già neutro' : 'colore: come scattato (nessun bianco di riferimento)');
      if (r.pelucchi) righe.push(`pelucchi tolti: ${r.pelucchi}`);
      else if (r.pelucchi_motivo && r.pelucchi_motivo !== 'capo non scuro' && !r.dettaglio) righe.push(`<span class="muted">pelucchi: non tolti (${esc(r.pelucchi_motivo)})</span>`);
      if (src.rotazione_auto && !src.rotazione_manuale && r.rotazione) bt.push(`<button class="btn ghost sm" type="button" data-fo="${sid}|rotazione_annulla">annulla rotazione</button>`);
      if (src.raddrizza === false) bt.push(`<button class="btn ghost sm" type="button" data-fo="${sid}|raddrizza|null">raddrizza</button>`);
      else if (r.raddrizzata) bt.push(`<button class="btn ghost sm" type="button" data-fo="${sid}|raddrizza|false">non raddrizzare</button>`);
      if (src.pelucchi === false) bt.push(`<button class="btn ghost sm" type="button" data-fo="${sid}|pelucchi|null">togli pelucchi</button>`);
      else if (r.pelucchi) bt.push(`<button class="btn ghost sm" type="button" data-fo="${sid}|pelucchi|false">lascia i pelucchi</button>`);
      return (righe.map(t => `<div>${t}</div>`).join('') || '<span class="muted">nessuno</span>') + (bt.length ? `<div class="row" style="gap:4px;margin-top:4px">${bt.join('')}</div>` : '');
    };
    const etichetta = x => x.tipo === 'articolo' ? (x.n === 1 ? 'pronta' : 'capo') : x.tipo;
    const rep = st.lista.filter(f => (f.tipo === 'sfondo' || f.tipo === 'indossata') && f.report).sort((x, y) => (x.ordine - y.ordine));
    const avv = rep.filter(f => f.report.avvisi.length).length;
    el.innerHTML = `
    ${(a.errori_caricamento || []).length ? `<div class="note bad" style="display:block"><b>Foto non caricate</b> (il browser non riesce a leggerle: rifalle o esportale in JPEG)${a.errori_caricamento.map(e => `<div class="small">• ${esc(e)}</div>`).join('')}</div>` : ''}
    ${(a.errori_foto || []).length ? `<div class="note bad" style="display:block"><b>Foto non elaborate</b> (premi "Elabora ora" per riprovare)${a.errori_foto.map(e => `<div class="small">• ${esc(e)}</div>`).join('')}</div>` : ''}
    ${da.length ? `<div class="note info"><span style="flex:1">${da.length} foto ${da.length === 1 ? 'deve' : 'devono'} ancora ricevere lo sfondo.</span><button class="btn sm" type="button" id="f-ora">${icon('refresh')} Elabora ora</button></div>` : ''}
    ${a.scontorno === 'ripiego' && a.motivo_ripiego ? `<div class="note small"><span>Scontorno di ripiego (${esc(a.motivo_ripiego)}). Per bordi più precisi: <a href="#/collegamenti">Collegamenti › Scontorno</a>, poi "Rielabora".</span></div>` : ''}
    <div class="card">
      <div class="spread"><h2 style="margin:0">Foto finali, nell'ordine per Vinted</h2>
        <button class="btn sec sm" type="button" id="f-rifai" ${st.lista.some(f => f.tipo === 'originale' || f.tipo === 'indossata_orig') ? '' : 'disabled'}>${icon('refresh')} Rielabora tutte</button></div>
      <p class="small muted">Ordine: copertina (il file che inizia con <code>1_</code>), manichino AI fronte/lato/retro, prova AI su di te fronte/lato/retro, altre foto del capo, indossate vere, etichette e dettagli, misure. Il capo è quello vero: cambia solo lo sfondo. Etichette, dettagli e misure restano originali. Tocca una foto per vederla grande; la stella la mette in copertina; ${icon('tag')} la lascia originale, ${icon('cut')} la scontorna.</p>
      ${ff.length > 20 ? `<div class="note warn" style="margin:8px 0"><span>Ci sono ${ff.length} foto, ma Vinted ne accetta al massimo 20: le ultime ${ff.length - 20} (di solito misure o etichette) resterebbero fuori. Togli qualche foto o qualche immagine AI.</span></div>` : ''}
      <div class="gal" data-tour="galleria">${ff.length ? ff.map(x => `<div class="ph" data-fermo="ph-${x.f.id}">
        <img data-mini="${x.f.id}" alt="foto ${x.n}" loading="lazy">
        <span class="n">${x.n}${x.n === 1 ? ' · copertina' : ''}</span>
        ${x.n !== 1 && x.f.tipo !== 'ai' && !x.grezza ? `<button class="btn sec icon sm cover" type="button" data-cop="${S.chiaveFoto(x.f)}" title="Usa come copertina" aria-label="Usa come copertina">${icon('star')}</button>` : ''}
        ${x.grezza ? '<span class="chip warn badge">da elaborare</span>' : originale(x) && x.f.tipo !== 'ai' ? '<span class="chip acc badge">originale</span>' : ''}
        <div class="bar"><span class="muted">${esc(etichetta(x))}</span><span class="row" style="gap:4px">
          ${x.f.tipo !== 'ai' && (x.f.tipo === 'sfondo' || x.f.tipo === 'originale') ? (originale(x)
            ? `<button class="btn ghost icon sm" type="button" data-tr="${S.chiaveFoto(x.f)}:scontorna" aria-label="Scontorna" title="Scontorna: sfondo nuovo">${icon('cut')}</button>`
            : `<button class="btn ghost icon sm" type="button" data-tr="${S.chiaveFoto(x.f)}:originale" aria-label="Tieni originale" title="Tieni originale (etichetta o dettaglio)">${icon('tag')}</button>`) : ''}
          ${x.f.tipo !== 'ai' ? `<button class="btn ghost icon sm" type="button" data-rot="${S.chiaveFoto(x.f)}" aria-label="Ruota di 90 gradi" title="Ruota di 90° (ogni tocco)">${icon('rotate')}</button>` : ''}
          <button class="btn ghost icon sm" type="button" data-dl="${x.f.id}" aria-label="Scarica" title="Scarica">${icon('download')}</button>
          <button class="btn ghost icon sm" type="button" data-rm="${x.f.tipo === 'ai' ? x.f.id : S.chiaveFoto(x.f)}" aria-label="Elimina" title="Elimina">${icon('trash')}</button></span></div>
      </div>`).join('') : '<p class="muted">Nessuna foto: aggiungile qui sotto.</p>'}</div>
    </div>
    ${rep.length ? `<div class="card" data-tour="qa">
      <div class="spread"><h2 style="margin:0">Controllo qualità</h2><span class="chip ${avv ? 'warn' : 'ok'}">${avv ? avv + ' da guardare' : 'tutto ok'}</span></div>
      <p class="small muted">Apri "prima / dopo" per controllare che bordi e difetti siano intatti.</p>
      <div class="scroll"><table><tr><th>Foto</th><th>Sfondo</th><th class="right">Luce</th><th>Ritocchi</th><th>Cosa controllare</th><th></th></tr>
      ${rep.map(f => { const r = f.report; return `<tr data-fermo="qa-${f.id}"><td>${esc(f.nome)}<div class="small muted">${esc(r.risoluzione)} · ${r.scontorno === 'BiRefNet' ? 'modello' : r.scontorno === 'nessuno' ? 'senza scontorno' : 'ripiego'}</div></td>
        <td>${r.dettaglio ? '<span class="chip acc">originale</span>' : r.sfondo_sostituito ? '<span class="chip ok">sostituito</span>' : '<span class="chip bad">no</span>'}</td>
        <td class="right mono">×${String(r.guadagno).replace('.', ',')}</td>
        <td class="small">${ritocchi(f, r)}</td>
        <td class="small">${r.avvisi.length ? r.avvisi.map(w => `<div>• ${esc(w)}</div>`).join('') : '<span class="muted">niente</span>'}</td>
        <td class="nowrap">${f.confronto ? `<button class="btn ghost sm" type="button" data-pd="${f.id}">prima / dopo</button>` : ''}</td></tr>`; }).join('')}
      </table></div>
      <p class="small muted" style="margin-top:10px">Foto troppo chiare o scure? Regola la luce in <a href="#/impostazioni">Impostazioni › Sfondo e luce</a> e premi "Rielabora tutte".</p></div>` : ''}
    <div class="card flat"><h2>Aggiungi foto</h2>
      <div class="grid g2"><div><label class="lab">Altre foto dell'articolo</label>${V.fileBtn('f-add-capo', 'Scegli foto')}</div>
        <div><label class="lab">Foto indossate vere</label>${V.fileBtn('f-add-ind', 'Scegli foto')}</div></div>
      <p style="margin:12px 0 0"><button class="btn sec sm" type="button" id="f-add">${icon('upload')} Carica ed elabora</button></p></div>`;

    V.fileInfo(el);
    const perId = new Map(st.lista.map(f => [f.id, f]));
    $$('[data-mini]', el).forEach(im => { const f = perId.get(+im.dataset.mini); im.src = UI.url(f.mini || f.blob); im.onclick = () => UI.lightbox(UI.url(f.blob), f.nome); });
    $$('[data-pd]', el).forEach(b => b.onclick = () => { const f = perId.get(+b.dataset.pd); UI.lightbox(UI.url(f.confronto), 'prima / dopo'); });
    $$('[data-dl]', el).forEach(b => b.onclick = () => { const f = perId.get(+b.dataset.dl); UI.scarica(f.blob, f.nome); });
    $$('[data-cop]', el).forEach(b => b.onclick = async () => { await S.aggiornaCalcoli(id, x => { x.copertina = +b.dataset.cop; }); agg(['foto', 'vendita']); });
    $$('[data-rm]', el).forEach(b => b.onclick = async () => {
      if (!await UI.conferma('Eliminare la foto?', 'Elimino la foto e la sua versione con lo sfondo.', 'Elimina', true)) return;
      await S.eliminaFoto(id, +b.dataset.rm); await S.aggiornaCalcoli(id); agg(['foto', 'ai', 'vendita', 'annuncio']);
    });
    $$('[data-tr]', el).forEach(b => b.onclick = () => {
      const [src, val] = b.dataset.tr.split(':');
      S.impostaTrattamento(id, +src, val).then(() => agg(['foto', 'vendita', 'ai'])).catch(e => V.errore(e, 'Foto'));
    });
    $$('[data-fo]', el).forEach(b => b.onclick = () => {
      const [src, campo, v] = b.dataset.fo.split('|');
      const mod = campo === 'rotazione_annulla' ? { rotazione: 0, rotazione_manuale: true } : { [campo]: v === 'null' ? undefined : v === 'true' };
      b.disabled = true;
      S.impostaFoto(id, { [src]: mod }).then(() => agg(['foto', 'vendita', 'ai'])).catch(e => V.errore(e, 'Foto'));
    });
    // rotazione: ogni tocco gira l'anteprima di 90°, l'elaborazione parte quando smetti di toccare
    const giri = {}; let tGiri = null;
    $$('[data-rot]', el).forEach(b => b.onclick = () => {
      const src = b.dataset.rot; giri[src] = (giri[src] || 0) + 90;
      $$(`[data-rot="${src}"]`, el).forEach(x => { const im = x.closest('.ph').querySelector('img'); if (im) { im.style.transition = 'transform .2s'; im.style.transform = `rotate(${giri[src]}deg)`; } });
      clearTimeout(tGiri);
      tGiri = setTimeout(() => {
        const r = {}; for (const k in giri) if (giri[k] % 360) r[k] = giri[k] % 360;
        for (const k in giri) delete giri[k];
        if (!Object.keys(r).length) { agg(['foto']); return; }
        S.ruotaFoto(id, r).then(() => agg(['foto', 'vendita', 'ai'])).catch(e => V.errore(e, 'Foto'));
      }, 1200);
    });
    const lancia = opz => { S.elabora(id, opz).then(() => agg(['foto', 'vendita', 'annuncio', 'ai'])).catch(e => V.errore(e, 'Sfondi')); };
    if ($('#f-ora', el)) $('#f-ora', el).onclick = () => lancia({ ids: da.map(f => f.id) });
    $('#f-rifai', el).onclick = () => lancia({});
    $('#f-add', el).onclick = async () => {
      const c = $('#f-add-capo', el).files, i = $('#f-add-ind', el).files;
      if (!c.length && !i.length) { UI.toast('Scegli prima le foto.', 'warn'); return; }
      const r1 = await S.aggiungiOriginali(id, c, 'originale'), r2 = await S.aggiungiOriginali(id, i, 'indossata_orig');
      const err = r1.errori.concat(r2.errori);
      await S.aggiornaCalcoli(id, x => { x.errori_caricamento = err; });
      if (err.length) UI.toast('Non caricate: ' + err.join(' · '), 'bad');
      agg(['foto']);
      lancia({ ids: r1.nuovi.concat(r2.nuovi) });
    };
  };

  // ================================================================== DATI
  V.paneDati = async function (el, { st, id, agg }) {
    const a = st.a, c = a.campi || {}, cfg = st.cfg, sg = a.suggerimenti;
    const sugg = sg && Object.entries(sg).filter(([k, v]) => k !== 'fonti' && v && (!Array.isArray(v) || v.length));
    el.innerHTML = `
    ${(a.ai_compilati || []).length ? `<div class="note" style="display:block"><b>Compilati da Gemini, da controllare:</b> ${esc(a.ai_compilati.join(', '))}.
      <div class="small">Li ha letti da foto ed etichette: verifica soprattutto taglia, materiale e difetti prima di pubblicare.</div>
      <button class="btn sec sm" type="button" id="d-ok-ai" style="margin-top:8px">${icon('check')} Ho controllato</button></div>` : ''}
    ${a.nome ? `<p class="small muted">Cartella: <b>${esc(a.cartella || a.nome)}</b>${a.costo_acquisto ? ` · costo d'acquisto ${VS.eur(a.costo_acquisto)}` : ''}</p>` : ''}
    <div class="card" data-tour="ai-dati">
      <div class="spread"><div><h2 style="margin:0">Compila con l'AI</h2><p class="small muted" style="margin:4px 0 0">Gemini legge foto ed etichette e propone i campi. Li confermi tu: nulla viene salvato da solo.</p></div>
        <button class="btn sec" type="button" id="d-ai" ${cfg.gemini_api_key ? '' : 'disabled title="Collega Gemini in Collegamenti"'}>${icon('spark')} Leggi foto ed etichette</button></div>
      ${sugg && sugg.length ? `<div class="note info" style="display:block;margin-top:12px"><b>Proposte da controllare</b>
        ${sugg.map(([k, v]) => `<div class="small">${esc(k.replace(/_/g, ' '))}: <b>${esc(Array.isArray(v) ? v.join(', ') : v)}</b>${sg.fonti && sg.fonti[k] ? ` <span class="muted">(da ${esc(sg.fonti[k])})</span>` : ''}</div>`).join('')}
        <button class="btn sm" type="button" id="d-applica" style="margin-top:10px">Inserisci nei campi qui sotto</button></div>` : ''}
    </div>
    <div class="card" data-tour="campi">
      <div class="grid g4">
        <div><label class="lab" for="d_cat">Categoria</label><select id="d_cat">${V.opzioni(VS.CATEGORIE, c.categoria || 'altro')}</select></div>
        ${V.campo('d_tipo', 'Tipo', c.tipo, 'placeholder="maglione girocollo"')}
        ${V.campo('d_marca', 'Marca', c.marca, 'placeholder="o &quot;senza marca&quot;"')}
        ${V.campo('d_modello', 'Modello / linea', c.modello)}
        ${V.campo('d_colore', 'Colore', c.colore)}
        ${V.campo('d_taglia', 'Taglia (da etichetta)', c.taglia)}
        <div><label class="lab" for="d_cond">Condizioni</label><select id="d_cond">${V.opzioni(VS.CONDIZIONI, VS.normCond(c.condizione))}</select></div>
        ${V.campo('d_mat', 'Materiale (da etichetta)', c.materiale, 'placeholder="100% cotone"')}
      </div>
      <div class="grid g2" style="margin-top:14px">
        <div><label class="lab" for="d_dif">Difetti, uno per riga (essere onesti evita le contestazioni)</label><textarea id="d_dif" placeholder="leggero pilling sotto le maniche (foto 4)">${esc(c.difetti || '')}</textarea></div>
        <div><label class="lab" for="d_note">Note aggiuntive per l'annuncio</label><textarea id="d_note">${esc(c.note || '')}</textarea></div>
      </div>
      <div class="grid g4" style="margin-top:14px">
        ${V.campo('d_stile', 'Stile / parole chiave', c.stile, 'placeholder="minimal, y2k"')}
        ${V.campo('d_dett', 'Dettaglio per il titolo', c.dettaglio_titolo, 'placeholder="bottoni dorati"')}
        ${V.numero('d_costo', "Costo d'acquisto € (reselling)", a.costo_acquisto)}
        ${V.numero('d_listino', 'Prezzo da nuovo € (se lo sai)', a.prezzo_listino)}
      </div>
      <h3>Misure del capo steso, in cm</h3>
      <div class="grid g4" id="d_mis">${Object.entries(VS.MISURE).map(([k, l]) => `<div class="misura" data-k="${k}">${k === 'taglia_eu' ? V.campo('m_' + k, l, (c.misure || {})[k]) : V.numero('m_' + k, l, (c.misure || {})[k])}</div>`).join('')}</div>
      <p style="margin:16px 0 0"><button class="btn" type="button" id="d-salva">${icon('check')} Salva e aggiorna annuncio</button></p>
    </div>`;
    if ($('#d-ok-ai', el)) $('#d-ok-ai', el).onclick = async () => { await salva(false); await S.aggiornaCalcoli(id, x => { x.ai_compilati = []; }); agg(['dati']); V.aggiornaArticolo && V.aggiornaArticolo([]); };
    const mostra = () => { const req = VS.cat($('#d_cat', el).value)[2]; $$('.misura', el).forEach(e => e.style.display = req.includes(e.dataset.k) ? '' : 'none'); };
    $('#d_cat', el).onchange = mostra; mostra();
    $('#d-ai', el).onclick = async () => {
      await salva(false); // non perdere quello che hai già scritto
      S.precompila(id).then(() => agg(['dati'])).catch(e => V.errore(e, 'Gemini'));
    };
    if ($('#d-applica', el)) $('#d-applica', el).onclick = () => {
      const set = (sel, v) => { const e = $(sel, el); if (e && v) { e.value = Array.isArray(v) ? v.join(', ') : v; e.style.borderColor = 'var(--acc)'; } };
      if (sg.categoria && VS.CATEGORIE[sg.categoria]) { $('#d_cat', el).value = sg.categoria; mostra(); }
      set('#d_tipo', sg.tipo); set('#d_marca', sg.marca); set('#d_modello', sg.modello); set('#d_colore', sg.colore);
      set('#d_taglia', sg.taglia); set('#d_mat', sg.materiale); set('#d_stile', sg.stile);
      if (sg.difetti_visibili && [].concat(sg.difetti_visibili).length) { const e = $('#d_dif', el); e.value = (e.value ? e.value + '\n' : '') + [].concat(sg.difetti_visibili).join('\n'); e.style.borderColor = 'var(--acc)'; }
      $('#d-applica', el).textContent = 'Inseriti: controlla i campi evidenziati e salva';
    };
    async function salva(avvisa) {
      const req = VS.cat($('#d_cat', el).value)[2], mis = {};
      for (const k of Object.keys(VS.MISURE)) { const v = V.leggi('m_' + k); if (v && req.includes(k)) mis[k] = k === 'taglia_eu' ? v : VS.num(v); }
      const campi = { categoria: $('#d_cat', el).value, tipo: V.leggi('d_tipo'), marca: V.leggi('d_marca'), modello: V.leggi('d_modello'), colore: V.leggi('d_colore'), taglia: V.leggi('d_taglia'),
        condizione: $('#d_cond', el).value, materiale: V.leggi('d_mat'), difetti: $('#d_dif', el).value.trim(), note: $('#d_note', el).value.trim(), stile: V.leggi('d_stile'), dettaglio_titolo: V.leggi('d_dett'), misure: mis };
      const a2 = await S.aggiornaCalcoli(id, x => { x.campi = campi; x.costo_acquisto = V.leggiNum('d_costo'); x.prezzo_listino = V.leggiNum('d_listino'); });
      if (!avvisa) return;
      const manc = (a2.annuncio || {}).campi_mancanti || [];
      UI.toast(manc.length ? `Salvato. Manca ancora: ${manc.join(', ')}.` : 'Salvato: annuncio aggiornato.', manc.length ? 'warn' : 'ok');
      agg(['annuncio', 'prezzo', 'ai', 'vendita']);
    }
    $('#d-salva', el).onclick = () => salva(true);
  };

  // ================================================================== PREZZO
  V.panePrezzo = async function (el, { st, id, agg }) {
    const a = st.a, r = a.prezzo || {}, cfg = st.cfg, prop = a.comparabili_proposti || [];
    el.innerHTML = `
    ${r.ok ? `<div class="card" data-tour="prezzi">
      <div class="price">
        <div><span class="small muted">Vendita rapida</span><b>${VS.eur(r.rapido)}</b><span class="small muted">incasso atteso</span></div>
        <div class="main"><span class="small">Pubblica a</span><b>${VS.eur(r.prezzo_pubblicazione)}</b><span class="small">obiettivo ${VS.eur(r.equilibrato)} · minimo ${VS.eur(r.prezzo_minimo)}</span></div>
        <div><span class="small muted">Massimo</span><b>${VS.eur(r.massimo)}</b><span class="small muted">più lento</span></div>
      </div>
      <p class="small muted" style="margin-top:12px">Il compratore vedrà circa <b>${VS.eur(r.totale_acquirente)}</b> con la protezione acquisti · affidabilità <b>${esc(r.affidabilita)}</b> (${r.n_comparabili} articoli simili) · correzione ×${String(r.k_correzione).replace('.', ',')} (${esc(r.k_origine)}).</p>
      ${r.avvisi.map(w => `<div class="note small"><span>${esc(w)}</span></div>`).join('')}
      <h3>Piano ribassi</h3>
      <div class="scroll"><table>${r.piano_ribassi.map(s => `<tr><td class="nowrap">Giorno ${s.giorno}</td><td class="right nowrap"><b>${VS.eur(s.prezzo)}</b></td><td class="small">${esc(s.azione)}</td></tr>`).join('')}</table></div>
    </div>` : `<div class="note"><span>${esc(r.messaggio || 'Aggiungi qui sotto gli articoli simili in vendita su Vinted.')}</span></div>`}
    <div class="card" data-tour="comparabili">
      <div class="spread"><h2 style="margin:0">Articoli simili in vendita</h2><span class="small muted">meglio 8-15</span></div>
      <p class="small muted">Cerca su Vinted lo stesso articolo (o molto simile) e inserisci il prezzo <b>senza</b> la protezione acquisti. Costo d'acquisto e prezzo da nuovo si inseriscono nella scheda Dati.</p>
      <div class="scroll"><table class="comps" id="tc"><tr><th>Prezzo €</th><th>Condizioni</th><th>Stesso modello</th><th>Stessa taglia</th><th>Giorni online</th><th>Preferiti</th><th></th></tr></table></div>
      <div class="row" style="margin-top:10px"><button class="btn sec sm" type="button" id="c-add">${icon('plus')} Aggiungi riga</button>
        <button class="btn ghost sm" type="button" id="c-incolla">Incolla da testo</button></div>
      <div id="c-box"></div>
      <p style="margin:14px 0 0"><button class="btn" type="button" id="c-calc">${icon('check')} Calcola il prezzo</button></p>
    </div>
    <div class="card" data-tour="screenshot"><h2>Oppure: leggi gli articoli da screenshot</h2>
      <p class="small muted">Fai screenshot dei risultati di ricerca su Vinted e caricali: Gemini estrae i prezzi, tu controlli e aggiungi.</p>
      ${prop.length ? `<div class="note info" style="display:block"><b>Letti dagli screenshot (${prop.length})</b>
        <div class="scroll"><table class="small" style="margin-top:6px"><tr><th></th><th class="right">Prezzo</th><th>Condizioni</th><th>Preferiti</th><th>Annuncio</th></tr>
        ${prop.map((x, i) => `<tr><td><input type="checkbox" data-pp="${i}" checked aria-label="usa"></td><td class="right">${VS.eur(x.p)}</td><td>${esc(x.c)}</td><td>${esc(x.f)}</td><td>${esc(x.testo)}</td></tr>`).join('')}</table></div>
        <button class="btn sm" type="button" id="c-prop" style="margin-top:8px">Aggiungi i selezionati alla tabella</button></div>` : ''}
      <div class="row"><div style="flex:1">${V.fileBtn('c-shot', 'Scegli screenshot')}</div>
        <button class="btn sec" type="button" id="c-estrai" ${cfg.gemini_api_key ? '' : 'disabled title="Collega Gemini in Collegamenti"'}>${icon('spark')} Estrai</button></div>
    </div>
    ${r.dettaglio && r.dettaglio.length ? `<details class="acc"><summary>Come ho calcolato (dettaglio)</summary><div><div class="scroll"><table>
      <tr><th class="right">Prezzo</th><th>Condizioni</th><th class="right">Riportato alle tue</th><th class="right">Peso</th><th>Note</th></tr>
      ${r.dettaglio.map(d => `<tr><td class="right">${VS.eur(d.prezzo)}</td><td>${esc(d.condizione)}</td><td class="right">${VS.eur(d.normalizzato)}</td><td class="right">${String(d.peso).replace('.', ',')}</td><td class="small">${esc(d.note)}</td></tr>`).join('')}
      </table></div><p class="small muted">Gli annunci in vendita sovrastimano il prezzo reale: quelli giusti spariscono in fretta. Per questo si applica una correzione, che si calibra sulle tue vendite.</p></div></details>` : ''}`;

    V.fileInfo(el);
    const tb = $('#tc', el);
    const riga = (x = {}) => {
      const tr = tb.insertRow();
      tr.innerHTML = `<td><input type="text" inputmode="decimal" class="p" style="width:90px" aria-label="prezzo"></td>
        <td><select class="c" aria-label="condizioni">${V.opzioni(VS.CONDIZIONI, VS.normCond(x.c))}</select></td>
        <td><input type="checkbox" class="m" aria-label="stesso modello"></td><td><input type="checkbox" class="t" aria-label="stessa taglia"></td>
        <td><input type="text" inputmode="numeric" class="g" style="width:76px" aria-label="giorni online"></td><td><input type="text" inputmode="numeric" class="f" style="width:76px" aria-label="preferiti"></td>
        <td class="x"><button type="button" class="btn ghost icon sm" aria-label="Rimuovi">×</button></td>`;
      tr.querySelector('.p').value = x.p != null && x.p !== '' ? String(x.p).replace('.', ',') : '';
      tr.querySelector('.m').checked = !!x.m; tr.querySelector('.t').checked = !!x.t;
      tr.querySelector('.g').value = x.g ?? ''; tr.querySelector('.f').value = x.f ?? '';
      tr.querySelector('button').onclick = () => tr.remove();
    };
    const si = v => /^(si|sì|s|y|yes|1|x|true|vero)$/i.test(String(v || '').trim());
    const testo = s => s.split(/\n+/).map(r => r.split(/[;\t]/)).filter(r => /\d/.test(r[0] || ''))
      .map(r => ({ p: (r[0] || '').trim().replace(/[€\s]/g, ''), c: r[1], m: si(r[2]), t: si(r[3]), g: (r[4] || '').trim(), f: (r[5] || '').trim() }));
    const righe = () => [...tb.rows].slice(1).map(tr => ({ p: VS.num(tr.querySelector('.p').value.replace(/[€\s]/g, '')), c: tr.querySelector('.c').value,
      m: tr.querySelector('.m').checked, t: tr.querySelector('.t').checked, g: VS.num(tr.querySelector('.g').value), f: VS.num(tr.querySelector('.f').value) })).filter(x => x.p > 0);
    const iniziali = a.comparabili || [];
    (iniziali.length ? iniziali : [{}, {}, {}]).forEach(riga);
    $('#c-add', el).onclick = () => riga();
    $('#c-incolla', el).onclick = () => {
      const box = $('#c-box', el);
      box.innerHTML = `<div class="note info" style="display:block;margin-top:10px"><label class="lab" for="c-txt">Una riga per annuncio: prezzo; condizioni; stesso modello si/no; stessa taglia si/no; giorni; preferiti</label><textarea id="c-txt"></textarea><button type="button" class="btn sm" style="margin-top:8px">Aggiungi</button></div>`;
      box.querySelector('button').onclick = () => { testo($('#c-txt', el).value).forEach(riga); box.innerHTML = ''; };
    };
    if ($('#c-prop', el)) $('#c-prop', el).onclick = () => {
      // tolgo le righe vuote iniziali
      [...tb.rows].slice(1).forEach(tr => { if (!tr.querySelector('.p').value.trim()) tr.remove(); });
      $$('[data-pp]', el).forEach(c => { if (c.checked) riga(prop[+c.dataset.pp]); });
      $('#c-prop', el).textContent = 'Aggiunti ✓ (segna modello e taglia, poi Calcola)';
    };
    $('#c-calc', el).onclick = async () => {
      const rr = righe();
      await S.aggiornaCalcoli(id, x => { x.comparabili = rr; });
      UI.toast(rr.length ? `Prezzo calcolato su ${rr.length} articoli simili.` : 'Nessun prezzo inserito.', rr.length ? 'ok' : 'warn');
      agg(['prezzo', 'annuncio', 'ai', 'vendita']);
    };
    $('#c-estrai', el).onclick = async () => {
      const f = $('#c-shot', el).files; if (!f.length) { UI.toast('Scegli prima gli screenshot.', 'warn'); return; }
      await S.aggiornaCalcoli(id, x => { x.comparabili = righe(); }); // non perdere le righe già scritte
      S.screenshot(id, f).then(() => agg(['prezzo', 'annuncio', 'vendita'])).catch(e => V.errore(e, 'Gemini'));
    };
  };

  // ================================================================== ANNUNCIO
  V.paneAnnuncio = async function (el, { st, id, t, agg }) {
    const a = st.a, ann = a.annuncio || {}, c = a.campi || {}, r = a.prezzo || {}, cfg = st.cfg;
    const FONTI = { automatico: ['testo automatico', ''], gemini: ['scritto con Gemini', 'acc'], gemini_modificato: ['Gemini + tue modifiche', 'acc'], manuale: ['modificato da te', 'ok'] };
    const fonte = FONTI[ann.fonte] || FONTI.automatico, gem = !!cfg.gemini_api_key, custom = ann.fonte && ann.fonte !== 'automatico';
    const menu = [['Categoria', ann.categoria_vinted], ['Marca', c.marca], ['Taglia', c.taglia], ['Condizioni', VS.CONDIZIONI[VS.normCond(c.condizione)]], ['Colore', c.colore], ['Materiale (max 3)', VS.materialiMenu(c.materiale).menu.join(', ') || c.materiale],
      ['Dimensione pacco', ann.pacco ? ann.pacco + ' (indicativa)' : ''], ['Prezzo', r.ok ? String(r.prezzo_pubblicazione).replace('.', ',') : '']];
    el.innerHTML = `<div class="card" data-tour="testi">
      <div class="spread"><h2 style="margin:0">Testo dell'annuncio</h2><span class="chip ${fonte[1]}" id="t_fonte">${fonte[0]}</span></div>
      ${(ann.campi_mancanti || []).length ? `<div class="note" style="margin-top:12px"><span>Da completare nella scheda Dati: ${esc(ann.campi_mancanti.join(', '))}</span></div>` : ''}
      ${custom && ann.superato ? `<div class="note warn" id="t_sup" style="margin-top:12px"><span>Hai cambiato i dati del capo dopo questo testo: ${gem ? 'riscrivilo con Gemini oppure ' : ''}controllalo e conferma.</span>
        <span class="row" style="gap:6px">${gem ? `<button class="btn sm" type="button" data-gem>${icon('spark')} Riscrivi</button>` : ''}<button class="btn sec sm" type="button" id="t_ok">Va bene così</button></span></div>` : ''}
      <div class="copyrow" style="margin-top:12px"><label for="t_tit"><b>Titolo</b> <span class="small muted" id="t_nt"></span></label><button class="btn sec sm" type="button" data-copia="t">${icon('copy')} Copia</button></div>
      <textarea id="t_tit" rows="2" maxlength="120" spellcheck="true" style="min-height:0;resize:none"></textarea>
      <div class="copyrow" style="margin-top:12px"><label for="t_desc"><b>Descrizione</b> <span class="small muted" id="t_nd"></span></label><button class="btn sec sm" type="button" data-copia="d">${icon('copy')} Copia</button></div>
      <textarea id="t_desc" rows="16" spellcheck="true" style="min-height:320px"></textarea>
      <div class="small muted" id="t_stato" style="min-height:1.4em;margin-top:4px"></div>
      <div id="t_avv"></div>
      ${((a.vestibilita || {}).avvisi || []).map(w => `<div class="note small"><span>${esc(w)}</span></div>`).join('')}
      <div class="row" style="margin-top:10px">
        ${gem ? `<button class="btn" type="button" data-gem>${icon('spark')} ${custom && /gemini/.test(ann.fonte) ? 'Riscrivi con Gemini' : 'Scrivi con Gemini'}</button>` : `<a class="btn sec" href="#/collegamenti">${icon('spark')} Collega Gemini per testi migliori</a>`}
        ${custom ? `<button class="btn ghost" type="button" id="t_auto">${icon('refresh')} Torna al testo automatico</button>` : ''}
      </div>
      <p class="small muted" style="margin:10px 0 0">${gem ? 'Gemini riceve solo i dati della scheda (niente foto) e non può inventare misure: dove mancano scrive [__ cm]. Con la chiave gratuita Google può usare i testi inviati per migliorare i suoi prodotti. ' : ''}Puoi modificare titolo e descrizione qui: le modifiche si salvano da sole. Rileggi sempre prima di pubblicare.</p>
    </div>
    <div class="card"><h2>Valori da scegliere nei menu di Vinted</h2>
      <dl class="kv">${menu.map(([k, v], i) => `<dt>${k}</dt><dd>${v ? esc(v) : '<span class="muted">–</span>'}</dd><dd>${v ? `<button class="btn ghost sm" type="button" data-mv="${i}">${icon('copy')}</button>` : ''}</dd>`).join('')}</dl>
      <p class="small muted" style="margin-top:10px">Il percorso di categoria è indicativo: Vinted cambia i menu ogni tanto, scegli la voce più vicina. Più campi compili (marca, taglia, colore, materiali, condizioni), più ricerche filtrate ti trovano. La dimensione del pacco è una stima per categoria: se il capo è pesante o voluminoso scegli quella più grande.</p></div>
    <div class="card"><h2>Prima di pubblicare</h2>
      <ul class="check-list">
        <li>Prima foto: il capo intero, senza collage. Poi etichetta, dettagli e ogni difetto, con foto reali.</li>
        <li>Condizioni: nel dubbio scegli il livello inferiore.</li>
        <li>Materiali: nel menu al massimo 3; gli altri restano scritti in descrizione.</li>
        <li>Niente hashtag, link, contatti o brand diversi da quello del capo.</li>
        ${(ann.opz || {}).aiProva || (ann.opz || {}).aiManichino ? '<li>Hai immagini create con l\'AI: devono mostrare il capo com\'è davvero. Se nel modulo di Vinted trovi l\'opzione per segnalare le foto generate con l\'AI, attivala.</li>' : ''}
        <li>Pubblica pochi articoli alla volta e con regolarità, invece di caricarli tutti insieme.</li>
      </ul></div>`;
    const tit = $('#t_tit', el), desc = $('#t_desc', el);
    tit.value = ann.titolo || ''; desc.value = ann.descrizione || '';
    let salvato = [tit.value, desc.value], timer = null, fonteOra = ann.fonte || 'automatico';
    const conta = () => {
      const nt = tit.value.length, nd = desc.value.length;
      $('#t_nt', el).innerHTML = `<span class="${nt > 80 ? 'bad-t' : ''}">${nt}/80</span>`;
      $('#t_nd', el).innerHTML = `<span class="${nd > 2000 ? 'bad-t' : ''}">${nd.toLocaleString('it-IT')}/2.000</span>`;
      $('#t_avv', el).innerHTML = VS.controllaTesto(tit.value, desc.value, c, cfg.profilo).map(w => `<div class="note small warn"><span>${esc(w)}</span></div>`).join('');
    };
    const salva = async () => {
      clearTimeout(timer); timer = null;
      if (tit.value === salvato[0] && desc.value === salvato[1]) return;
      const val = [tit.value, desc.value];
      try {
        const a2 = await S.salvaTesto(id, val[0], val[1]); salvato = val;
        if (!V.vivo(t)) return;
        fonteOra = (a2.annuncio || {}).fonte || 'manuale';
        const f = FONTI[fonteOra] || FONTI.manuale, ch = $('#t_fonte', el);
        if (ch) { ch.textContent = f[0]; ch.className = 'chip ' + f[1]; }
        const ts = $('#t_stato', el); if (ts) ts.textContent = 'Modifiche salvate.'; // il pannello può essere stato ridisegnato nel frattempo
        agg(['vendita']);
      } catch (e) { V.errore(e); }
    };
    tit.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
    [tit, desc].forEach(x => { x.oninput = () => { if (x === tit && /\n/.test(tit.value)) tit.value = tit.value.replace(/\s*\n\s*/g, ' '); conta(); $('#t_stato', el).textContent = ''; clearTimeout(timer); timer = setTimeout(salva, 900); }; x.onblur = () => { if (timer) salva(); }; });
    conta();
    $$('[data-copia]', el).forEach(b => b.onclick = () => { if (timer) salva(); UI.copia(b.dataset.copia === 't' ? tit.value : desc.value, b); });
    $$('[data-mv]', el).forEach(b => b.onclick = () => UI.copia(String(menu[+b.dataset.mv][1]).replace(' (indicativa)', ''), b));
    $$('[data-gem]', el).forEach(b => b.onclick = async () => {
      if (timer) await salva();
      if (/manuale|modificato/.test(fonteOra) && !await UI.conferma('Riscrivere il testo?', 'Il testo attuale contiene tue modifiche: Gemini lo sostituisce con uno nuovo.', 'Riscrivi')) return;
      $$('[data-gem]', el).forEach(x => x.disabled = true);
      try { await S.scriviTesti(id); agg(['annuncio', 'vendita']); }
      catch (e) { $$('[data-gem]', el).forEach(x => x.disabled = false); V.errore(e, 'Gemini'); }
    });
    const auto = $('#t_auto', el);
    if (auto) auto.onclick = async () => {
      if (!await UI.conferma('Tornare al testo automatico?', 'Il testo scritto con Gemini e le tue modifiche verranno sostituiti dal testo generato dai dati.', 'Sostituisci')) return;
      clearTimeout(timer); timer = null;
      await S.testoAutomatico(id); agg(['annuncio', 'vendita']);
    };
    const ok = $('#t_ok', el);
    if (ok) ok.onclick = async () => { if (timer) await salva(); await S.confermaTesto(id); agg(['annuncio']); };
  };

  // ================================================================== IMMAGINI AI
  V.paneAI = async function (el, { st, id, t, agg }) {
    const a = st.a, cfg = st.cfg, rif = st.rif, r = a.prezzo || {};
    const ai = st.lista.filter(f => f.tipo === 'ai').sort((x, y) => x.ordine - y.ordine);
    const nCapo = Math.min(st.lista.filter(f => f.tipo === 'sfondo').length || st.lista.filter(f => f.tipo === 'originale').length, +cfg.max_foto_capo_ai || 6);
    const nRif = S.VISTE.filter(v => rif[v]).length;
    const cP = Gemini.costo(cfg, 3, nRif + nCapo + 1), cM = Gemini.costo(cfg, 3, nCapo + 1);
    const usd = v => v === null ? 'da verificare' : '≈ ' + v.toFixed(2).replace('.', ',') + ' $';
    const man = VS.cat((a.campi || {}).categoria)[1], nome = Gemini.nomeModello(cfg.modello_immagini);
    const capo0 = st.lista.filter(f => f.tipo === 'sfondo').sort((x, y) => x.ordine - y.ordine)[0] || st.lista.find(f => f.tipo === 'originale');
    const pi = await S.pianoAI(id), eur = v => v.toFixed(2).replace('.', ',');
    const oltre = pi.credito && pi.costo !== null && pi.spesa + pi.costo > pi.credito;
    const cosa = [pi.tipo ? `manichino ${pi.tipo}: fronte, lato, retro` : '', pi.viste.length ? `su di te: ${pi.viste.join(', ')}` : ''].filter(Boolean).join(' · ');
    el.innerHTML = `
    ${a.ai_saltate ? `<div class="note warn"><span>${esc(a.ai_saltate)}.</span></div>` : ''}
    <div class="card" data-tour="crea-tutte">
      <div class="spread"><h2 style="margin:0">Crea tutte le immagini</h2>${pi.credito ? `<span class="chip ${pi.spesa >= pi.credito ? 'bad' : 'ok'}">questo mese ≈ ${eur(pi.spesa)} $ su ${pi.credito} $</span>` : ''}</div>
      <p class="small muted" style="margin:6px 0 10px">Un solo tocco, direttamente con la tua chiave Gemini: ${cosa ? esc(cosa) : 'niente da creare (aggiungi le tue foto in Impostazioni o scegli una categoria con manichino)'}. Le immagini arrivano qui sotto da approvare, una per una.</p>
      <div class="grid g2">
        <div><label class="lab" for="ct-res">Qualità</label><select id="ct-res">
          <option value="2K" ${pi.risoluzione === '2K' ? 'selected' : ''}>2K · alta qualità (consigliata, stesso prezzo dell'1K)</option>
          <option value="4K" ${pi.risoluzione === '4K' ? 'selected' : ''}>4K · massima (costa circa l'80% in più)</option>
          ${pi.risoluzione === '1K' ? '<option value="1K" selected>1K</option>' : ''}</select></div>
        <div><label class="lab">Costo stimato</label><p style="margin:8px 0 0"><b>${pi.costo === null ? 'da verificare' : '≈ ' + eur(pi.costo) + ' $'}</b> <span class="small muted">per ${pi.n} immagini</span></p></div>
      </div>
      ${oltre ? `<div class="note small warn" style="margin-top:10px"><span>Supera il credito del mese: la parte in più la paghi dal saldo prepagato del tuo conto Google.</span></div>` : ''}
      ${!pi.credito && cfg.gemini_api_key ? '<p class="small muted" style="margin:8px 0 0">Hai Google AI Pro? Scrivi il credito mensile in <a href="#/collegamenti">Collegamenti</a>: l\'app tiene il conto di quanto usi.</p>' : ''}
      <button class="btn" type="button" id="ct-go" style="margin-top:12px" ${cfg.gemini_api_key && pi.n && pi.nCapo ? '' : 'disabled'}>${icon('spark')} Crea tutte (${pi.n})</button>
    </div>

    <div class="note"><span><b>Queste non sono foto vere:</b> il modello ricostruisce te e il capo, e nessun modello garantisce al 100% volto, tatuaggi e vestibilità identici. Approva solo dopo il confronto. Quelle approvate vengono dichiarate nell'annuncio.</span></div>
    ${cfg.gemini_api_key ? '' : '<div class="note bad"><span>Gemini non è collegato. <a href="#/collegamenti">Collega il tuo account</a> per usare Nano Banana.</span></div>'}
    ${r.ok && cP !== null && cM !== null && r.equilibrato < cfg.soglia_valore_ai ? `<div class="note small"><span>Prezzo atteso ${VS.eur(r.equilibrato)}: le 6 immagini (3 su di te + 3 manichino) costano circa ${(cP + cM).toFixed(2).replace('.', ',')} $. Valuta se ne vale la pena.</span></div>` : ''}
    <div class="grid g2">
      <div class="card" data-tour="prova"><h2>Prova virtuale su di te</h2>
        <div class="row">${S.VISTE.map(v => `<label class="check"><input type="checkbox" data-v="${v}" ${rif[v] ? 'checked' : ''}> ${v}${rif[v] ? '' : ' <span class="chip bad">manca la tua foto</span>'}</label>`).join('')}</div>
        ${nRif < 3 ? '<p class="small"><a href="#/impostazioni">Aggiungi le tue foto in Impostazioni</a></p>' : ''}
        <p class="small muted">${esc(nome)} · ${esc(cfg.risoluzione_ai)} · costo stimato ${usd(cP)}</p>
        <button class="btn" type="button" id="ai-prova" ${cfg.gemini_api_key && rif.fronte ? '' : 'disabled'}>${icon('spark')} Genera le viste</button></div>
      <div class="card" data-tour="manichino"><h2>Manichino bianco formoso</h2>
        <label class="lab" for="ai-tipo">Tipo</label>
        <select id="ai-tipo"><option value="">automatico (${man || 'non previsto per questa categoria'})</option><option value="intero">intero</option><option value="busto">busto</option><option value="testa">testa</option></select>
        <div class="row" style="margin-top:10px">${S.VISTE.map(v => `<label class="check"><input type="checkbox" data-mvista="${v}" checked> ${v}</label>`).join('')}</div>
        <p class="small muted" style="margin-top:6px">${esc(nome)} · 3 viste · costo stimato ${usd(cM)}</p>
        <button class="btn" type="button" id="ai-man" ${cfg.gemini_api_key ? '' : 'disabled'}>${icon('spark')} Genera il manichino</button></div>
    </div>
    <div class="card" data-tour="app-gemini">
      <div class="spread"><h2 style="margin:0">Gratis con l'app Gemini (a mano)</h2><span class="chip ok">0 €</span></div>
      <p class="small muted">Nessun costo: generi tu l'immagine nell'app Gemini con il tuo account Google e poi la importi qui, dove la approvi come le altre. Di solito la qualità è più bassa (spesso 1K) e Google decide i limiti giornalieri.</p>
      <div class="drop-zona" id="as-zona">
      <h3 style="margin-top:14px">Tutte insieme, in una sola chat <span class="chip ok">più veloce</span></h3>
      <p class="small muted" style="margin:4px 0 8px">Allegati e istruzioni una volta sola; in Gemini scrivi <b>avanti</b> dopo ogni immagine. Poi le importi tutte in un colpo: l'app capisce quale è quale e tu controlli.</p>
      <ol class="check-list">
        <li><b>Salva le foto da allegare</b> <span class="small muted" id="as-n"></span>
          <div class="row" style="margin-top:6px"><button class="btn sm" type="button" id="as-share">${icon('share')} Salva / condividi le foto</button>
          <button class="btn ghost sm" type="button" id="as-zip">${icon('download')} Scarica .zip</button></div></li>
        <li><b>Copia le istruzioni</b>
          <div class="row" style="margin-top:6px"><button class="btn sm" type="button" id="as-copia">${icon('copy')} Copia istruzioni</button>
          <button class="btn ghost sm" type="button" id="as-avanti">${icon('copy')} Copia "avanti"</button></div>
          <details class="acc" style="margin-top:8px"><summary>Leggi le istruzioni · frasi di riserva per ogni foto</summary><div>
            <pre class="out" id="as-testo" style="max-height:220px;overflow:auto"></pre>
            <p class="small muted" style="margin:8px 0 4px">Se Gemini si confonde o salta una foto, incolla la frase di quella foto:</p>
            <div id="as-passi" class="row" style="gap:6px"></div></div></details></li>
        <li><b>In Gemini</b>: nuova chat, allega <b>tutte</b> le foto, incolla le istruzioni e invia. Dopo ogni immagine scrivi <b>avanti</b>. Salva ogni immagine sul telefono o sul computer (dall'immagine: scarica, oppure condividi › salva).
          <div class="row" style="margin-top:6px"><a class="btn sec sm" href="${esc(Gemini.URL_APP)}" target="_blank" rel="noopener">${icon('ext')} Apri Gemini</a></div></li>
        <li><b>Importa tutte le immagini</b> (anche trascinandole qui): ${cfg.gemini_api_key ? 'Gemini riconosce manichino e viste, tu confermi.' : 'scegline tante insieme, nell\'ordine in cui le hai create; poi controlli.'}
          <div class="row" style="margin-top:6px"><label class="btn sm">${icon('upload')} Importa tutte<input type="file" accept="image/*" id="as-file" multiple hidden></label></div></li>
      </ol>
      <div id="as-avvisi"></div>
      </div>
      <h3 style="margin-top:16px">Una immagine alla volta</h3>
      <label class="lab" for="ag-scelta">Cosa vuoi generare</label>
      <select id="ag-scelta"><optgroup label="Su di te">${S.VISTE.map(v => `<option value="${v}" ${!rif[v] && !cfg.consenti_viste_senza_riferimento ? 'disabled' : ''}>su di te · ${v}${rif[v] ? '' : ' (manca la tua foto)'}</option>`).join('')}</optgroup>
        ${['busto', 'intero', 'testa'].map(t => `<optgroup label="Manichino ${t}${t === man ? ' (consigliato)' : ''}">${S.VISTE.map(v => `<option value="manichino_${t}_${v}" ${t === man && v === 'fronte' ? 'selected' : ''}>manichino ${t} · ${v}</option>`).join('')}</optgroup>`).join('')}</select>
      <ol class="check-list" style="margin-top:12px">
        <li><b>Salva le foto da allegare</b> <span class="small muted" id="ag-n"></span>
          <div class="row" style="margin-top:6px"><button class="btn sec sm" type="button" id="ag-share">${icon('share')} Salva / condividi le foto</button>
          <button class="btn ghost sm" type="button" id="ag-zip">${icon('download')} Scarica .zip</button></div></li>
        <li><b>Copia le istruzioni</b>
          <div class="row" style="margin-top:6px"><button class="btn sec sm" type="button" id="ag-copia">${icon('copy')} Copia istruzioni</button></div>
          <details class="acc" style="margin-top:8px"><summary>Leggi le istruzioni</summary><div><pre class="out" id="ag-testo" style="max-height:260px;overflow:auto"></pre></div></details></li>
        <li><b>Apri Gemini</b>, nuova chat: allega le foto, incolla le istruzioni e invia. Se c'è la scelta, usa il modello per le immagini più nuovo. Poi scarica l'immagine.
          <div class="row" style="margin-top:6px"><a class="btn sec sm" href="${esc(Gemini.URL_APP)}" target="_blank" rel="noopener">${icon('ext')} Apri Gemini</a></div></li>
        <li><b>Importa qui l'immagine</b>: la trovi nell'elenco qui sotto, da approvare.
          <div class="row" style="margin-top:6px"><label class="btn sm">${icon('upload')} Importa immagine<input type="file" accept="image/*" id="ag-file" hidden></label></div></li>
      </ol>
      <div id="ag-avvisi"></div>
      <p class="small muted" style="margin:8px 0 0">Nell'app Gemini valgono le regole sulla privacy del tuo account Google: lì carichi le tue foto tu.</p>
    </div>
    <div id="ai-lista">${ai.map(x => `<div class="card" data-fermo="ai-${x.id}">
      <div class="spread"><h2 style="margin:0">${esc(String(x.vista).replace(/_/g, ' '))}</h2>
        <span class="chip ${{ approvata: 'ok', rifiutata: 'bad', errore: 'bad' }[x.stato] || 'warn'}">${esc(String(x.stato).replace(/_/g, ' '))}</span></div>
      ${(x.avvisi || []).map(w => `<div class="note small"><span>${esc(w)}</span></div>`).join('')}
      ${x.fedelta ? `<div class="note small ${S.fedeltaBassa(x.fedelta) ? 'bad' : x.fedelta.punteggio >= 80 ? 'ok' : ''}" style="display:block"><b>Fedeltà al capo vero: ${x.fedelta.punteggio}/100</b>${x.fedelta.stesso ? '' : ' · secondo Gemini <b>non è lo stesso capo</b>'}${S.fedeltaBassa(x.fedelta) ? ' · non approvarla' : ''}
        ${x.fedelta.differenze.length ? `<div>${x.fedelta.differenze.map(d => '• ' + esc(d)).join('<br>')}</div>` : ''}<div class="muted" style="margin-top:4px">È un controllo automatico, può sbagliare: decidi tu guardando il confronto.</div></div>` : ''}
      ${x.blob ? `<div class="side-by" style="margin-top:12px">
        <figure><figcaption>${x.manuale ? 'Importata' : 'Generata'} · ${x.w}×${x.h} · ${esc(x.modello || '')}</figcaption><img data-ai="${x.id}" alt="immagine generata"></figure>
        <figure><figcaption>Da confrontare</figcaption><img data-cf="${x.id}" alt="riferimento"></figure></div>
      <p class="small" style="margin-top:10px">Controlla: volto · ogni tatuaggio · corporatura · colore e stampa del capo · difetti · lunghezza.</p>
      <div class="row">
        ${x.stato !== 'approvata' ? `<button class="btn sm" type="button" data-st="approvata" data-id="${x.id}">${icon('check')} Approva</button>` : ''}
        ${x.stato !== 'rifiutata' ? `<button class="btn sec sm" type="button" data-st="rifiutata" data-id="${x.id}">Rifiuta</button>` : ''}
        <button class="btn ghost sm" type="button" data-png="${x.id}">${icon('download')} PNG</button>
        ${cfg.gemini_api_key ? `<button class="btn ghost sm" type="button" data-fed="${x.id}">${icon('check')} ${x.fedelta ? 'Ricontrolla fedeltà' : 'Controlla fedeltà'}</button>` : ''}
        ${x.manuale ? `<button class="btn ghost sm" type="button" data-sost="${esc(x.vista)}">${icon('upload')} Sostituisci</button>` : `<button class="btn ghost sm" type="button" data-rigen="${esc(x.vista)}">${icon('refresh')} Rigenera</button>`}</div>` : `<div class="row" style="margin-top:8px"><button class="btn ghost sm" type="button" data-rigen="${esc(x.vista)}">${icon('refresh')} Riprova</button></div>`}
    </div>`).join('')}</div>`;
    const perId = new Map(ai.map(f => [f.id, f]));
    $$('[data-ai]', el).forEach(im => { const f = perId.get(+im.dataset.ai); im.src = UI.url(f.mini || f.blob); im.onclick = () => UI.lightbox(UI.url(f.blob)); });
    $$('[data-cf]', el).forEach(im => {
      const f = perId.get(+im.dataset.cf), b = rif[f.vista] || (capo0 && (capo0.mini || capo0.blob));
      if (b) { im.src = UI.url(b); im.onclick = () => UI.lightbox(UI.url(rif[f.vista] || capo0.blob)); } else im.replaceWith(Object.assign(document.createElement('p'), { className: 'muted small', textContent: 'nessun riferimento' }));
    });
    $$('[data-st]', el).forEach(b => b.onclick = async () => {
      const f = perId.get(+b.dataset.id);
      if (b.dataset.st === 'approvata' && f && S.fedeltaBassa(f.fedelta) && !await UI.conferma('Approvarla lo stesso?', `Il controllo automatico dice che il capo è diverso da quello vero (${f.fedelta.punteggio}/100). Su Vinted le immagini devono mostrare il capo com'è davvero.`, 'Approva lo stesso', true)) return;
      await S.statoAI(id, +b.dataset.id, b.dataset.st); agg(['ai', 'foto', 'annuncio', 'vendita']);
    });
    $$('[data-fed]', el).forEach(b => b.onclick = async () => {
      b.disabled = true; UI.toast('Gemini confronta l\'immagine con il capo vero…');
      try { const r = await S.verificaFedelta(id, +b.dataset.fed); if (!r) UI.toast('Controllo non riuscito: riprova più tardi.', 'warn'); agg(['ai']); }
      catch (e) { b.disabled = false; V.errore(e, 'Controllo fedeltà'); }
    });
    $$('[data-png]', el).forEach(b => b.onclick = () => { const f = perId.get(+b.dataset.png); UI.scarica(f.blob, `${f.vista}.${/png/.test(f.blob.type) ? 'png' : 'jpg'}`); });
    $('#ct-res', el).onchange = async e => { const c = await S.cfg(); c.risoluzione_ai = e.target.value; await S.salvaCfg(c); agg(['ai']); };
    $('#ct-go', el).onclick = async () => {
      if (oltre && !await UI.conferma('Superi il credito del mese', `Questo mese hai usato circa ${eur(pi.spesa)} $ su ${pi.credito} $: queste ${pi.n} immagini costano circa ${eur(pi.costo)} $. La parte in più la paga il saldo prepagato del tuo conto Google.`, 'Crea comunque')) return;
      $('#ct-go', el).disabled = true;
      S.creaTutto(id).then(() => agg(['ai', 'foto', 'annuncio', 'vendita'])).catch(e => { V.errore(e, 'Immagini AI'); agg(['ai']); });
    };
    const prova = viste => S.prova(id, viste).then(() => agg(['ai'])).catch(e => V.errore(e, 'Prova virtuale'));
    const mani = (tipo, viste) => S.manichino(id, tipo, viste).then(() => agg(['ai'])).catch(e => V.errore(e, 'Manichino'));
    $('#ai-prova', el).onclick = () => { const v = $$('[data-v]', el).filter(c => c.checked).map(c => c.dataset.v); if (!v.length) { UI.toast('Scegli almeno una vista.', 'warn'); return; } prova(v); };
    $('#ai-man', el).onclick = () => { const v = $$('[data-mvista]', el).filter(c => c.checked).map(c => c.dataset.mvista); if (!v.length) { UI.toast('Scegli almeno una vista.', 'warn'); return; } mani($('#ai-tipo', el).value || null, v); };
    $$('[data-rigen]', el).forEach(b => b.onclick = () => { const v = b.dataset.rigen, pv = S.vistaAI(v); pv.manichino ? mani(pv.tipo, [pv.vista]) : prova([v]); });

    // via gratuita con l'app Gemini
    const sel = $('#ag-scelta', el), fileIn = $('#ag-file', el);
    if (!sel.value || (sel.selectedOptions[0] && sel.selectedOptions[0].disabled)) sel.value = 'manichino_' + (man || 'busto') + '_fronte';
    let kit = null, kitPer = null, destinazione = null;
    // presi adesso: se il pannello viene ridisegnato mentre preparo, scrivo su questi (staccati) e non sul vuoto
    const agN = $('#ag-n', el), agTesto = $('#ag-testo', el), agAvv = $('#ag-avvisi', el);
    const prepara = async () => {
      if (kit && kitPer === sel.value) return kit;
      agN.textContent = '(preparo…)';
      const per = sel.value;
      try {
        const k = await S.kitApp(id, per);
        if (per !== sel.value) return prepara(); // nel frattempo hai cambiato scelta: vale l'ultima
        kit = k; kitPer = per;
        agN.textContent = `(${kit.files.length} foto: ${kit.files.map(f => f.name).join(', ')})`;
        agTesto.textContent = kit.prompt;
        agAvv.innerHTML = kit.avvisi.map(w => `<div class="note small"><span>${esc(w)}</span></div>`).join('');
      } catch (e) { if (per !== sel.value) return prepara(); kit = null; agN.textContent = ''; if (agN.isConnected) V.errore(e); }
      return kit;
    };
    sel.onchange = () => { kit = null; prepara(); };
    prepara();
    $('#ag-share', el).onclick = async () => {
      const k = await prepara(); if (!k) return;
      const r = await UI.condividi(k.files, 'Foto per Gemini');
      if (r === 'no' || r.startsWith('errore')) { UI.toast('Questo browser non può condividere le foto: scarico lo .zip.', 'warn'); UI.scarica(await S.zipFile(k.files), `foto-per-gemini-${sel.value}.zip`); }
    };
    $('#ag-zip', el).onclick = async () => { const k = await prepara(); if (k) UI.scarica(await S.zipFile(k.files), `foto-per-gemini-${sel.value}.zip`); };
    $('#ag-copia', el).onclick = async () => { const k = await prepara(); if (k) UI.copia(k.prompt, $('#ag-copia', el)); };
    $$('[data-sost]', el).forEach(b => b.onclick = () => { destinazione = b.dataset.sost; fileIn.click(); });

    // ---- tutte insieme, in una sola chat
    let kitS = null;
    const asN = $('#as-n', el), asTesto = $('#as-testo', el), asPassi = $('#as-passi', el), asAvv = $('#as-avvisi', el);
    const preparaS = async () => {
      if (kitS) return kitS;
      try {
        kitS = await S.kitSessione(id);
        if (!V.vivo(t)) return kitS;
        asN.textContent = `(${kitS.files.length} foto per ${kitS.piano.length} immagini: ${kitS.piano.map((x, i) => (i + 1) + ' ' + S.nomeSlot(x.chiave)).join(', ')})`;
        asTesto.textContent = kitS.prompt;
        asPassi.innerHTML = kitS.passi.map((p, i) => `<button class="btn ghost sm" type="button" data-passo="${i}">${icon('copy')} foto ${i + 1}</button>`).join('');
        $$('[data-passo]', asPassi).forEach(b => b.onclick = () => UI.copia(kitS.passi[+b.dataset.passo], b));
        asAvv.innerHTML = kitS.avvisi.map(w => `<div class="note small"><span>${esc(w)}</span></div>`).join('');
      } catch (e) { kitS = null; asN.textContent = '(' + e.message + ')'; }
      return kitS;
    };
    preparaS();
    $('#as-share', el).onclick = async () => {
      const k = await preparaS(); if (!k) return;
      const r = await UI.condividi(k.files, 'Foto per Gemini');
      if (r === 'no' || r.startsWith('errore')) { UI.toast('Questo browser non può condividere le foto: scarico lo .zip.', 'warn'); UI.scarica(await S.zipFile(k.files), 'foto-per-gemini-tutte.zip'); }
    };
    $('#as-zip', el).onclick = async () => { const k = await preparaS(); if (k) UI.scarica(await S.zipFile(k.files), 'foto-per-gemini-tutte.zip'); };
    $('#as-copia', el).onclick = async () => { const k = await preparaS(); if (k) UI.copia(k.prompt, $('#as-copia', el)); };
    $('#as-avanti', el).onclick = () => UI.copia('avanti', $('#as-avanti', el));
    const importaTutte = async lista => {
      const files = [...lista].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
      if (!files.length) return;
      files.sort((p, q) => (p.lastModified - q.lastModified) || p.name.localeCompare(q.name, 'it', { numeric: true }));
      const piano = await S.pianoApp(id);
      if (!piano.length) { UI.toast('Niente da importare: non ci sono viste previste per questo articolo.', 'warn'); return; }
      let scelte = null, da = 'ordine';
      if (cfg.gemini_api_key) {
        UI.toast('Gemini riconosce le immagini…');
        try { scelte = await S.riconosciAI(files, piano); da = 'gemini'; } catch (e) { console.warn(e); }
      }
      // senza riconoscimento (o per quelle non riconosciute): nell'ordine di creazione
      const usate = new Set((scelte || []).filter(Boolean)), liberi = piano.map(x => x.chiave).filter(k => !usate.has(k));
      scelte = files.map((f, i) => (scelte && scelte[i]) || liberi.shift() || '');
      const urls = files.map(f => URL.createObjectURL(f));
      const opz = sel => `<option value="">non importare</option>` + piano.map(x => `<option value="${x.chiave}" ${x.chiave === sel ? 'selected' : ''}>${esc(S.nomeSlot(x.chiave))}</option>`).join('');
      const pr = UI.finestra(`<h2>Quale immagine è quale?</h2>
        <p class="small muted">${da === 'gemini' ? 'Le ha riconosciute Gemini: controlla e correggi se serve.' : 'Le ho messe nell\'ordine in cui le hai create: controlla e correggi se serve.'}</p>
        <div class="assegna">${files.map((f, i) => `<figure><img src="${urls[i]}" alt="immagine ${i + 1}"><select data-ass="${i}" aria-label="posizione immagine ${i + 1}">${opz(scelte[i])}</select></figure>`).join('')}</div>`,
        [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: `Importa ${files.length === 1 ? "l'immagine" : 'le immagini'}`, v: true }]);
      document.querySelectorAll('dialog.modal [data-ass]').forEach(s => s.onchange = () => { scelte[+s.dataset.ass] = s.value; });
      const okk = await pr; urls.forEach(u => URL.revokeObjectURL(u));
      if (!okk) return;
      const dup = scelte.filter(Boolean).filter((k, i, a) => a.indexOf(k) !== i);
      try {
        const n = await S.importaTanteAI(id, files.map((f, i) => ({ file: f, chiave: scelte[i] })));
        UI.toast(`${n} immagin${n === 1 ? 'e importata' : 'i importate'}${dup.length ? ' (per le posizioni doppie vale l\'ultima)' : ''}: confrontale e approva solo quelle fedeli.`);
        agg(['ai', 'foto', 'annuncio', 'vendita']);
      } catch (e) { V.errore(e, 'Importazione'); }
    };
    const fileS = $('#as-file', el);
    fileS.onchange = () => { const l = [...fileS.files]; fileS.value = ''; importaTutte(l); };
    const zona = $('#as-zona', el);
    zona.addEventListener('dragover', e => { e.preventDefault(); zona.classList.add('su'); });
    zona.addEventListener('dragleave', () => zona.classList.remove('su'));
    zona.addEventListener('drop', e => { e.preventDefault(); zona.classList.remove('su'); importaTutte(e.dataTransfer.files); });
    fileIn.onchange = async () => {
      const f = fileIn.files[0], dove = destinazione || sel.value; destinazione = null; fileIn.value = '';
      if (!f) return;
      try { await S.importaAI(id, dove, f); UI.toast('Immagine importata: confrontala e approvala solo se è fedele.'); agg(['ai', 'foto', 'annuncio', 'vendita']); }
      catch (e) { V.errore(e, 'Importazione'); }
    };
  };

  // ================================================================== PUBBLICA E VENDI
  V.paneVendita = async function (el, { st, id, agg }) {
    const a = st.a, r = a.prezzo || {}, ann = a.annuncio || {};
    const ff = S.fotoFinali(a, st.lista).filter(x => !x.grezza);
    const offerte = st.eventi.filter(e => e.tipo === 'offerta').sort((x, y) => y.id - x.id);
    const vendita = st.eventi.find(e => e.tipo === 'vendita');
    const files = () => ff.map(x => new File([x.f.blob], `${String(x.n).padStart(2, '0')}_${x.f.nome}`.replace(/[^\w.-]+/g, '_'), { type: x.f.blob.type || 'image/jpeg' }));
    const tel = /Android|iP(hone|ad)/.test(navigator.userAgent) || matchMedia('(max-width: 900px)').matches;
    el.innerHTML = `
    <div class="card" data-tour="pubblica"><h2>Pubblica</h2>
      ${ann.pronto ? '' : '<div class="note small"><span>L\'annuncio non è ancora completo: guarda la scheda Annuncio.</span></div>'}
      <div class="big-actions">
        <button class="btn" type="button" id="v-share" ${ff.length ? '' : 'disabled'}>${icon('share')} ${tel ? 'Salva tutte le foto sul telefono' : 'Condividi le foto'} (${ff.length})</button>
        <button class="btn sec" type="button" id="v-zip" ${ff.length ? '' : 'disabled'}>${icon('download')} Scarica foto + testo (.zip)</button>
        <button class="btn sec" type="button" data-cp="t">${icon('copy')} Copia titolo</button>
        <button class="btn sec" type="button" data-cp="d">${icon('copy')} Copia descrizione</button>
      </div>
      <ol class="small check-list" style="margin-top:14px">
        <li>${tel ? 'Tocca "Salva tutte le foto" e scegli <b>Salva immagini</b> (iPhone) o la Galleria: finiscono in ordine.' : 'Scarica lo .zip, oppure apri questa app dal telefono per salvare le foto direttamente in galleria.'}</li>
        <li>Apri l'app Vinted › <b>Vendi</b> e scegli le foto nell'ordine numerato (la 1 è la copertina).</li>
        <li>Incolla titolo e descrizione; scegli i valori dei menu (li trovi nella scheda Annuncio).</li>
        <li>Prezzo: <b>${r.ok ? VS.eur(r.prezzo_pubblicazione) : 'calcolalo nella scheda Prezzo'}</b>. Poi torna qui e premi "L'ho pubblicato".</li></ol>
      <p class="small muted">Le foto si possono anche salvare una alla volta dalla scheda Foto.</p>
    </div>
    <div class="grid g3">
      <div class="card" data-tour="pubblicato"><h2>1 · L'ho pubblicato</h2>
        ${V.numero('v_prezzo', 'Prezzo pubblicato €', a.prezzo_pubblicato || r.prezzo_pubblicazione || '')}
        <div style="margin-top:10px"><label class="lab" for="v_data">Data</label><input type="date" id="v_data" value="${esc(a.data_pubblicazione || VS.oggi())}"></div>
        <div style="margin-top:10px"><label class="lab" for="v_link">Link su Vinted <span class="muted">(facoltativo)</span></label><input type="url" id="v_link" inputmode="url" placeholder="https://www.vinted.it/items/…" value="${esc(a.link_vinted || '')}"></div>
        <p style="margin:12px 0 0"><button class="btn sm" type="button" id="v-pub">Salva</button></p></div>
      <div class="card" data-tour="offerta"><h2>2 · Offerta ricevuta</h2>
        ${V.numero('v_off', 'Importo offerto €', '')}
        <p style="margin:12px 0 8px"><button class="btn sm" type="button" id="v-offb">Cosa rispondo?</button></p>
        <div id="v-off-esito"></div>
        ${offerte.slice(0, 4).map(o => `<div class="small muted">${esc(o.data)} · ${VS.eur(o.importo)} → ${esc(o.consiglio)}</div>`).join('')}</div>
      <div class="card" data-tour="venduto"><h2>3 · Venduto</h2>
        ${vendita ? `<div class="note ok small"><span>Venduto il ${esc(vendita.data)} a ${VS.eur(vendita.prezzo_finale)}${vendita.giorni_vendita !== null ? ` dopo ${vendita.giorni_vendita} giorni` : ''}.</span></div>` : ''}
        ${V.numero('v_fin', 'Incasso finale €', vendita ? vendita.prezzo_finale : '')}
        <div class="note small" style="display:block"><b>Prima di spedire</b>: foto e video del capo da ogni lato, video continuo dell'imballaggio, foto del pacco con l'etichetta. Conserva tutto finché la vendita è chiusa.</div>
        <label class="check"><input type="checkbox" id="v_doc" ${vendita && vendita.spedizione_documentata ? 'checked' : ''}> ho documentato la spedizione</label>
        <label class="check"><input type="checkbox" id="v_cont" ${vendita && vendita.contestazione ? 'checked' : ''}> c'è stata una contestazione</label>
        <p style="margin:10px 0 0"><button class="btn sm" type="button" id="v-vend">${vendita ? 'Aggiorna vendita' : 'Registra vendita'}</button></p></div>
    </div>
    <details class="acc"><summary>Ho messo in evidenza l'annuncio (bump)</summary><div>
      <div class="grid g4">${V.numero('b_costo', 'Costo €', '')}${V.numero('b_prima', 'Visite prima', '')}${V.numero('b_dopo', 'Visite dopo', '')}
        <div><label class="check" style="margin-top:26px"><input type="checkbox" id="b_7"> venduto entro 7 gg</label></div></div>
      <button class="btn sec sm" type="button" id="b-salva" style="margin-top:10px">Salva</button></div></details>
    <div class="row" style="margin-top:20px">
      ${a.stato === 'pubblicato' ? `<button class="btn ghost sm" type="button" id="v-ritira">Ritirato da Vinted</button>` : ''}
      ${a.stato === 'pubblicato' || a.stato === 'ritirato' ? `<button class="btn ghost sm" type="button" id="v-bozza">Rimetti in bozza</button>` : ''}
      <button class="btn ghost sm" type="button" id="v-del">${icon('trash')} Elimina articolo</button></div>`;

    $('#v-share', el).onclick = async () => {
      const fl = files();
      const res = await UI.condividi(fl, a.titolo || 'Foto Vinted');
      if (res === 'no') { UI.toast('Questo browser non può condividere più file: scarico lo .zip.', 'warn'); $('#v-zip', el).click(); }
      else if (res.startsWith('errore')) {
        // alcuni telefoni rifiutano molti file insieme: provo a gruppi
        try { for (let i = 0; i < fl.length; i += 5) await navigator.share({ files: fl.slice(i, i + 5) }); }
        catch (e) { if (e.name !== 'AbortError') UI.toast('Condivisione non riuscita: ' + e.message + '. Usa lo .zip o salva le foto una alla volta.', 'bad'); }
      }
    };
    $('#v-zip', el).onclick = async () => { try { UI.scarica(await S.zipArticolo(a, st.lista), `vinted-${id}.zip`); } catch (e) { V.errore(e); } };
    $$('[data-cp]', el).forEach(b => b.onclick = () => UI.copia(b.dataset.cp === 't' ? ann.titolo || '' : ann.descrizione || '', b));
    $('#v-pub', el).onclick = async () => {
      const l = V.leggi('v_link');
      if (l && !S.pulisciLink(l)) { UI.toast('Il link non è di Vinted: copialo da Vinted › Condividi › Copia link, oppure lascialo vuoto.', 'warn'); return; }
      await S.pubblicato(id, V.leggi('v_prezzo'), V.leggi('v_data'), l); sessionStorage.setItem('vs_filtro', 'pubblicato');
      UI.toast('Spostato in Pubblicati: ti ricorderò quando abbassare il prezzo.'); agg(['vendita']);
    };
    $('#v-offb', el).onclick = async () => {
      const imp = V.leggiNum('v_off'); if (!(imp > 0)) { UI.toast('Scrivi l\'importo offerto.', 'warn'); return; }
      try {
        const v = await S.offerta(id, imp);
        $('#v-off-esito', el).innerHTML = `<div class="note ${{ accetta: 'ok', rilancia: 'info', rifiuta: 'bad' }[v.azione]}" style="display:block"><b>${esc(v.testo)}</b><div class="small">${esc(v.motivo)}</div></div>`;
      } catch (e) { V.errore(e); }
    };
    // Se in home stai guardando una sezione precisa, la home segue l'articolo nella sua nuova sezione.
    const segui = stato => { const f = sessionStorage.getItem('vs_filtro'); if (f && f !== 'tutti') sessionStorage.setItem('vs_filtro', stato); };
    $('#v-vend', el).onclick = async () => {
      const p = V.leggiNum('v_fin'); if (!(p > 0)) { UI.toast("Scrivi l'incasso finale.", 'warn'); return; }
      await S.vendita(id, { prezzo_finale: p, contestazione: $('#v_cont', el).checked, spedizione_documentata: $('#v_doc', el).checked });
      segui('venduto'); UI.toast('Vendita registrata. Complimenti!'); agg(['vendita']);
    };
    $('#b-salva', el).onclick = async () => { await S.bump(id, { costo: V.leggiNum('b_costo'), visite_prima: V.leggiNum('b_prima'), visite_dopo: V.leggiNum('b_dopo'), venduto_entro_7gg: $('#b_7', el).checked }); UI.toast('Salvato.'); };
    if ($('#v-ritira', el)) $('#v-ritira', el).onclick = async () => { await S.ritira(id); segui('ritirato'); agg(['vendita']); };
    if ($('#v-bozza', el)) $('#v-bozza', el).onclick = async () => { await S.rimettiInBozza(id); segui('bozza'); UI.toast('Rimesso tra le bozze.'); agg(['vendita']); };
    $('#v-del', el).onclick = async () => {
      if (!await UI.conferma('Eliminare l\'articolo?', 'Elimino articolo, foto ed eventi da questo browser. Non si può annullare.', 'Elimina', true)) return;
      await DB.eliminaArticolo(id); UI.toast('Articolo eliminato.'); location.hash = '#/';
    };
  };
})(self);
