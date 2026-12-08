/* Vinted Studio — pagine: articoli, nuovo, collegamenti, impostazioni, guida. La scheda articolo è in articolo.js. */
(function (g) {
  'use strict';
  const { esc, icon, $, $$ } = UI;
  const V = g.V || (g.V = {});
  V.token = 0;

  // ------------------------------------------------------------------ aiuti per i moduli
  const val = v => v === null || v === undefined ? '' : String(v);
  const dec = v => (v === null || v === undefined || v === '') ? '' : String(v).replace('.', ',');
  V.campo = (id, lab, v, attr = '') => `<div><label class="lab" for="${id}">${lab}</label><input type="text" id="${id}" value="${esc(val(v))}" ${attr}></div>`;
  V.numero = (id, lab, v, attr = '') => V.campo(id, lab, dec(v), 'inputmode="decimal" autocomplete="off" ' + attr);
  V.leggi = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };
  V.leggiNum = id => VS.num(V.leggi(id));
  V.opzioni = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join('');
  /** scelta file con testi in italiano (il pulsante nativo usa la lingua del browser) */
  V.fileBtn = (id, lab, opz = {}) => `<div class="filebtn"><label class="btn sec sm">${icon(opz.icona || 'upload')} ${lab}<input type="file" id="${id}" accept="${opz.accept || 'image/*'}" ${opz.multipla === false ? '' : 'multiple'} hidden></label><span class="small muted" data-nf="${id}">${opz.vuoto || 'nessuna foto scelta'}</span></div>`;
  V.fileInfo = root => $$('.filebtn input', root).forEach(i => i.addEventListener('change', () => { const s = root.querySelector(`[data-nf="${i.id}"]`); if (s) s.textContent = i.files.length ? (i.files.length === 1 ? i.files[0].name : `${i.files.length} file scelti`) : 'nessuna foto scelta'; }));
  V.vivo = t => t === V.token;
  V.nomeArticolo = a => { const c = a.campi || {}; return (a.nome && !String(c.tipo || '').trim() && !String(c.marca || '').trim()) ? a.nome : (a.titolo || a.nome || 'Articolo senza titolo'); };
  V.puoCartelle = () => !/Android|iP(hone|ad|od)/.test(navigator.userAgent) && 'webkitdirectory' in document.createElement('input'); // la pagina è ancora quella aperta?
  V.errore = (e, testo) => { console.error(e); UI.toast((testo ? testo + ': ' : '') + ((e && e.message) || e), 'bad'); };

  /** zona per trascinare o scegliere foto, con anteprime */
  V.dropzone = function (el, opz) {
    el.innerHTML = `<label class="drop" tabindex="0">
      ${icon('upload')}<div style="font-weight:650;margin-top:8px">${opz.titolo}</div>
      <div class="small muted">${opz.sotto || 'trascina qui le foto oppure tocca per sceglierle'}</div>
      <input type="file" accept="image/*" ${opz.multipla === false ? '' : 'multiple'}></label><div class="thumbs"></div>`;
    const drop = el.querySelector('.drop'), inp = el.querySelector('input'), th = el.querySelector('.thumbs');
    let files = [];
    const mostra = () => {
      th.innerHTML = files.map((f, i) => `<div><img alt=""><span>${i + 1}</span></div>`).join('');
      [...th.querySelectorAll('img')].forEach((im, i) => { im.src = UI.url(files[i]); });
      opz.cambio && opz.cambio(files);
    };
    const aggiungi = l => { files = files.concat([...l].filter(f => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name))); mostra(); };
    inp.addEventListener('change', () => { aggiungi(inp.files); inp.value = ''; });
    drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
    ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => aggiungi(e.dataTransfer.files));
    return { files: () => files, svuota: () => { files = []; mostra(); } };
  };

  /** stato degli strumenti per la lista "Per iniziare" */
  V.strumenti = async function (cfg) {
    const rif = await S.rif(); let mod = { scaricato: false, webgpu: { ok: false } };
    try { mod = await Scontorno.stato(S.urlModello(cfg)); } catch (e) {}
    const st = { modello: mod.scaricato, webgpu: mod.webgpu.ok, gemini: !!cfg.gemini_api_key, profilo: cfg.profilo.misure_stimate === false && VISTE_OK(rif), rif };
    st.pronto = (st.modello || !st.webgpu) && st.gemini && st.profilo;
    return st;
  };
  const VISTE_OK = rif => S.VISTE.every(v => rif[v]);

  // ================================================================== PUBBLICATI: finestra e monitoraggio
  /** chiede prezzo, data e link (facoltativo) e restituisce i valori, oppure null */
  V.chiediPubblicazione = async function (a) {
    const r = a.prezzo || {}, val = { prezzo: dec(a.prezzo_pubblicato || r.prezzo_pubblicazione || ''), data: a.data_pubblicazione || VS.oggi(), link: a.link_vinted || '' };
    for (;;) {
      const pr = UI.finestra(`<h2>Segna come pubblicato</h2>
        <p class="small muted">"${esc(V.nomeArticolo(a))}" passa in <b>Pubblicati</b>, dove lo segui: giorni online, ribassi, offerte e vendita.</p>
        <div class="grid g2"><div><label class="lab" for="dp-prezzo">Prezzo su Vinted €</label><input id="dp-prezzo" inputmode="decimal" autocomplete="off" value="${esc(val.prezzo)}"></div>
          <div><label class="lab" for="dp-data">Pubblicato il</label><input type="date" id="dp-data" value="${esc(val.data)}"></div></div>
        <label class="lab" for="dp-link" style="margin-top:10px">Link dell'annuncio <span class="muted">(facoltativo: in Vinted › Condividi › Copia link)</span></label>
        <input id="dp-link" type="url" inputmode="url" autocomplete="off" placeholder="https://www.vinted.it/items/…" value="${esc(val.link)}">`,
        [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: 'Pubblicato', v: true }]);
      const d = document.querySelector('dialog.modal[open]');
      ['prezzo', 'data', 'link'].forEach(k => { const el = d && d.querySelector('#dp-' + k); if (el) el.oninput = () => { val[k] = el.value; }; });
      if (!await pr) return null;
      if (val.link.trim() && !S.pulisciLink(val.link)) { UI.toast('Il link non è di Vinted: copialo da Vinted › Condividi › Copia link, oppure lascialo vuoto.', 'warn'); continue; }
      return val;
    }
  };
  /** elenco dei pubblicati: i più urgenti in alto */
  V.monitorHtml = function (vis, offerte) {
    const righe = vis.map(a => ({ a, m: S.statoMonitor(a) || { gg: 0, azione: { tipo: 'attesa', testo: 'data di pubblicazione mancante' }, urgente: false, consiglio: '' } }))
      .sort((x, y) => (y.m.urgente - x.m.urgente) || (y.m.gg - x.m.gg));
    const urg = righe.filter(x => x.m.urgente).length, valore = vis.reduce((s, a) => s + (a.prezzo_pubblicato || 0), 0);
    const gm = righe.length ? Math.round(righe.reduce((s, x) => s + x.m.gg, 0) / righe.length) : 0;
    return `<div class="card mon-sum" style="grid-column:1/-1"><div class="kpis">
        <div class="kpi"><b>${vis.length}</b><span>pubblicati</span></div><div class="kpi"><b>${VS.eur(valore)}</b><span>valore in vendita</span></div>
        <div class="kpi"><b>${gm}</b><span>giorni online in media</span></div><div class="kpi"><b class="${urg ? 'bad-t' : ''}">${urg}</b><span>da sistemare oggi</span></div></div>
        <p class="small muted" style="margin:8px 0 0">L'app non si collega a Vinted: visite e preferiti li copi tu dall'app Vinted quando vuoi, servono per i consigli.</p></div>`
      + righe.map(({ a, m }) => `<div class="mon-r ${m.urgente ? 'urg' : ''}" data-mon="${a.id}">
        <a class="mon-ph" href="#/articolo/${a.id}" aria-label="apri ${esc(V.nomeArticolo(a))}"><div class="ph0" data-cop="${a.id}"></div></a>
        <div class="mon-b">
          <a class="t" href="#/articolo/${a.id}">${esc(V.nomeArticolo(a))}</a>
          <div class="small muted">online da <b>${m.gg}</b> gg${a.data_pubblicazione ? ` · dal ${esc(a.data_pubblicazione.split('-').reverse().join('/'))}` : ''} · <b>${a.prezzo_pubblicato ? VS.eur(a.prezzo_pubblicato) : 'prezzo?'}</b>${offerte(a.id) ? ` · ${offerte(a.id)} offert${offerte(a.id) === 1 ? 'a' : 'e'}` : ''}${a.ultimo_ribasso ? ` · ribassato il ${esc(a.ultimo_ribasso.split('-').reverse().join('/'))}` : ''}</div>
          <div class="small ${m.urgente ? 'bad-t' : ''}">${m.urgente ? '⚠ ' : ''}${esc(m.azione.testo)}</div>
          ${m.consiglio ? `<div class="small muted">${esc(m.consiglio)}</div>` : ''}
          <div class="row mon-num"><label class="small">Visite <input type="number" min="0" inputmode="numeric" data-vis="${a.id}" value="${a.visite ?? ''}"></label>
            <label class="small">Preferiti <input type="number" min="0" inputmode="numeric" data-pref="${a.id}" value="${a.preferiti ?? ''}"></label>
            ${a.monitor_data ? `<span class="small muted">agg. ${esc(a.monitor_data.split('-').reverse().join('/'))}</span>` : ''}</div>
        </div>
        <div class="mon-az">
          ${m.urgente ? `<button class="btn sm" type="button" data-rib="${a.id}" data-p="${m.azione.prezzo}">Fatto: ora è ${VS.eur(m.azione.prezzo)}</button>` : ''}
          ${a.link_vinted ? `<a class="btn sec sm" href="${esc(a.link_vinted)}" target="_blank" rel="noopener">${icon('ext')} Apri su Vinted</a>` : `<button class="btn ghost sm" type="button" data-link="${a.id}">${icon('ext')} Aggiungi link</button>`}
          <a class="btn sec sm" href="#/articolo/${a.id}/vendita">${icon('check')} Offerta o vendita</a>
          <button class="btn ghost sm" type="button" data-rit="${a.id}">Ritirato</button>
        </div></div>`).join('');
  };
  V.monitorEventi = function (box, arts, dopo) {
    const trova = id => arts.find(x => x.id === +id);
    $$('[data-rib]', box).forEach(b => b.onclick = async () => { const a = trova(b.dataset.rib); Object.assign(a, await S.ribasso(a.id, +b.dataset.p)); UI.toast(`Prezzo aggiornato: ${VS.eur(a.prezzo_pubblicato)}.`); dopo(); });
    const num = (attr, campo) => $$(`[${attr}]`, box).forEach(i => i.onchange = async () => { const a = trova(i.getAttribute(attr)); Object.assign(a, await S.monitor(a.id, { [campo]: i.value })); dopo(); });
    num('data-vis', 'visite'); num('data-pref', 'preferiti');
    $$('[data-link]', box).forEach(b => b.onclick = async () => { const a = trova(b.dataset.link), v = await V.chiediPubblicazione(a); if (!v) return; Object.assign(a, await S.pubblicato(a.id, v.prezzo, v.data, v.link)); dopo(); });
    $$('[data-rit]', box).forEach(b => b.onclick = async () => {
      const a = trova(b.dataset.rit);
      if (!await UI.conferma('Ritirato da Vinted?', `"${esc(V.nomeArticolo(a))}" passa in Ritirati. Puoi rimetterlo in bozza quando vuoi.`, 'Ritirato')) return;
      Object.assign(a, await S.ritira(a.id)); dopo();
    });
  };

  // ================================================================== ARTICOLI (home)
  V.home = async function (main, _, t) {
    const [arts, cfg, eventi] = await Promise.all([S.articoli(), S.cfg(), S.tuttiEventi()]);
    const st = await V.strumenti(cfg);
    if (!V.vivo(t)) return {};
    const vendite = eventi.filter(e => e.tipo === 'vendita'), bump = eventi.filter(e => e.tipo === 'bump');
    const dac7 = VS.dac7(vendite), kpi = VS.kpi(arts, vendite, bump);
    arts.sort((a, b) => (b.aggiornato || 0) - (a.aggiornato || 0) || b.id - a.id);
    let filtro = sessionStorage.getItem('vs_filtro') || 'tutti';
    const conta = s => arts.filter(a => s === 'tutti' || a.stato === s).length;
    const SEZIONI = [['tutti', 'Tutti'], ['bozza', 'Bozze'], ['pubblicato', 'Pubblicati'], ['venduto', 'Venduti']].concat(conta('ritirato') ? [['ritirato', 'Ritirati']] : []);
    if (!SEZIONI.some(x => x[0] === filtro)) filtro = 'tutti';
    const offerte = aid => eventi.filter(e => e.articolo === aid && e.tipo === 'offerta').length;
    const passo = (ok, n, titolo, testo, link, lab) => `<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="chip ${ok ? 'ok' : 'warn'}">${ok ? '✓' : n}</span>
      <div><b>${titolo}</b><p class="small muted" style="margin:2px 0 0">${testo} ${ok ? '' : `<a href="${link}">${lab}</a>`}</p></div></div>`;
    main.innerHTML = `
    <div class="spread" style="margin-bottom:18px">
      <div><h1>I tuoi articoli</h1><p class="muted" style="margin:0">Foto su sfondo bianco, prezzo e testo pronti. Tu pubblichi su Vinted, l'app prepara tutto.</p></div>
      <div class="row">${V.puoCartelle() ? `<a class="btn sec" href="#/importa" data-tour="importa">${icon('upload')} Importa cartella</a>` : ''}<a class="btn" href="#/nuovo" data-tour="nuovo">${icon('plus')} Nuovo articolo</a></div>
    </div>
    ${st.pronto ? '' : `<div class="card" data-tour="primi-passi"><h2>Per iniziare</h2><div class="grid g3">
      ${passo(st.modello, 1, 'Modello di scontorno', st.webgpu ? 'Per sfondi precisi (123 MB, una volta).' : 'Questo browser non ha WebGPU: userò lo scontorno di ripiego.', '#/collegamenti', 'Scaricalo')}
      ${passo(st.gemini, 2, 'Gemini (Nano Banana)', 'Per prova virtuale, manichino e lettura etichette.', '#/collegamenti', 'Collega il tuo account')}
      ${passo(st.profilo, 3, 'Le tue misure e 3 foto', 'Per vestibilità e prova virtuale.', '#/impostazioni', 'Completa il profilo')}
    </div></div>`}
    ${arts.length ? `<div class="row" style="margin-bottom:14px" data-tour="filtro"><div class="seg" role="tablist">
      ${SEZIONI.map(([k, l]) => `<button type="button" data-f="${k}" class="${k === filtro ? 'on' : ''}">${l} <span class="muted">${conta(k)}</span></button>`).join('')}
    </div></div>` : ''}
    <div class="items" data-tour="lista" id="items"></div>
    <div class="grid g2" style="margin-top:22px">
      <div class="card" data-tour="dac7">
        <div class="spread"><h2>DAC7 ${dac7.anno}</h2><span class="chip ${{ superata: 'bad', attenzione: 'warn' }[dac7.stato] || 'ok'}">${{ superata: 'soglia superata', attenzione: 'vicina alla soglia' }[dac7.stato] || 'sotto soglia'}</span></div>
        <div class="meter ${{ superata: 'bad', attenzione: 'warn' }[dac7.stato] || ''}"><i style="width:${Math.min(dac7.quota * 100, 100)}%"></i></div>
        <p class="small muted" style="margin-top:8px">${dac7.vendite} di 30 vendite · ${VS.eur(dac7.incasso)} di 2.000 €. Superata una soglia, Vinted comunica i tuoi dati al Fisco: non è una tassa, ma un segnale.</p>
      </div>
      <div class="card" data-tour="kpi"><h2>Come stanno andando le vendite</h2>
        <div class="kpis">
          <div class="kpi"><b>${kpi.vendite}</b><span>vendite registrate</span></div>
          <div class="kpi"><b>${kpi.giorni_mediani ?? '–'}</b><span>giorni medi per vendere</span></div>
          <div class="kpi"><b>${kpi.entro30 === null ? '–' : Math.round(kpi.entro30 * 100) + '%'}</b><span>venduto entro 30 gg</span></div>
          <div class="kpi"><b>${kpi.su_obiettivo === null ? '–' : String(kpi.su_obiettivo).replace('.', ',')}</b><span>incasso / obiettivo</span></div>
        </div>
        <p class="small muted" style="margin:10px 0 0">Registra ogni vendita: dopo 10 vendite i prezzi si calibrano sui tuoi dati.</p>
      </div>
    </div>`;
    const lista = async () => {
      if (!V.vivo(t)) return;
      const box = $('#items'), vis = arts.filter(a => filtro === 'tutti' || a.stato === filtro);
      if (!vis.length) {
        box.innerHTML = `<div class="card empty" style="grid-column:1/-1">${icon('image')}<h2 style="margin-top:10px">${arts.length ? 'Nessun articolo qui' : 'Nessun articolo ancora'}</h2>
          <p class="muted">${arts.length ? 'Cambia filtro.' : 'Inizia scegliendo le foto di un capo: al resto pensa l\'app.'}</p>${arts.length ? '' : `<a class="btn" href="#/nuovo">${icon('plus')} Crea il primo articolo</a>`}</div>`;
        return;
      }
      box.classList.toggle('mon', filtro === 'pubblicato');
      if (filtro === 'pubblicato') box.innerHTML = V.monitorHtml(vis, offerte);
      else box.innerHTML = vis.map(a => `<div class="item">
        <a class="item-link" href="#/articolo/${a.id}">
        <div class="ph0" data-cop="${a.id}"></div>
        <div class="b"><div class="t">${esc(V.nomeArticolo(a))}</div>
          <div class="row small"><span class="chip ${{ venduto: 'ok', pubblicato: 'acc' }[a.stato] || 'warn'}">${esc(a.stato === 'pubblicato' ? 'pubblicato' : a.stato)}</span>${(a.ai_compilati || []).length ? '<span class="chip warn">da controllare</span>' : ''}
          ${a.prezzo_pubblicato ? `<b>${VS.eur(a.prezzo_pubblicato)}</b>` : (a.prezzo && a.prezzo.ok ? `<span class="muted">≈ ${VS.eur(a.prezzo.prezzo_pubblicazione)}</span>` : '')}</div>
          ${S.prossimo(a) ? `<div class="small muted">${esc(S.prossimo(a))}</div>` : ''}</div></a>
        ${a.stato === 'bozza' ? `<div class="az"><button class="btn sec sm" type="button" data-pubq="${a.id}">${icon('check')} Segna come pubblicato</button></div>` : ''}</div>`).join('');
      UI.icone(box);
      $$('[data-pubq]', box).forEach(b => b.onclick = async () => {
        const a = arts.find(x => x.id === +b.dataset.pubq), v = await V.chiediPubblicazione(a);
        if (!v) return;
        const agg = await S.pubblicato(a.id, v.prezzo, v.data, v.link); Object.assign(a, agg);
        UI.toast(`"${V.nomeArticolo(a)}" spostato in Pubblicati.`); aggiornaSezioni(); lista();
      });
      V.monitorEventi(box, arts, () => { aggiornaSezioni(); lista(); });
      for (const a of vis) { // copertine
        const ff = S.fotoFinali(a, await S.foto(a.id));
        if (!V.vivo(t)) return;
        const el = box.querySelector(`[data-cop="${a.id}"]`);
        if (ff.length && el) { const im = document.createElement('img'); im.alt = ''; im.src = UI.url(ff[0].f.mini || ff[0].f.blob); el.replaceWith(im); }
      }
    };
    const aggiornaSezioni = () => $$('[data-f]').forEach(b => { const m = b.querySelector('.muted'); if (m) m.textContent = conta(b.dataset.f); });
    $$('[data-f]').forEach(b => b.onclick = () => { filtro = b.dataset.f; sessionStorage.setItem('vs_filtro', filtro); $$('[data-f]').forEach(x => x.classList.toggle('on', x === b)); lista(); });
    lista();
    return { chiave: 'home', tour: [
      { title: 'Benvenuta in Vinted Studio', text: 'In un minuto ti mostro come funziona. Puoi riaprire il tutorial quando vuoi dal pulsante <b>Tutorial</b> in alto.' },
      { sel: '[data-tour=primi-passi]', title: 'Primi passi', text: 'Tre cose da preparare una volta sola: modello di scontorno, collegamento a Gemini e il tuo profilo. Il riquadro sparisce quando è tutto pronto.' },
      { sel: '[data-tour=nuovo]', title: 'Crea un articolo', text: "Scegli le foto del capo: l'app mette lo sfondo bianco, prepara il testo e calcola il prezzo." },
      { sel: '[data-tour=importa]', title: 'Tante foto insieme', text: 'Dal PC puoi importare una cartella intera (anche quella di Google Drive): ogni sottocartella diventa una bozza.' },
      { sel: '[data-tour=filtro]', title: 'Bozze e pubblicati', text: 'Quando metti un articolo su Vinted premi "Segna come pubblicato" sulla bozza: passa in <b>Pubblicati</b>, dove vedi da quanti giorni è online, quando abbassare il prezzo, offerte e preferiti.' },
      { sel: '[data-tour=lista]', title: 'I tuoi articoli', text: 'Ogni scheda mostra copertina, stato e il prossimo passo, per esempio quando abbassare il prezzo.' },
      { sel: '[data-tour=dac7]', title: 'Soglie fiscali', text: 'Il contatore DAC7 ti avvisa quando ti avvicini a 30 vendite o 2.000 € nell\'anno.' },
      { sel: '[data-tour=menu]', title: 'Menu', text: 'Da qui passi tra articoli, nuovo articolo, collegamenti, impostazioni e guida.' },
      { sel: '[data-tour=tema]', title: 'Tema', text: 'Passa dal tema chiaro caldo a quello scuro. Di base segue l\'impostazione del dispositivo.' },
    ] };
  };

  // ================================================================== NUOVO ARTICOLO
  V.nuovo = async function (main, _, t) {
    const cfg = await S.cfg();
    if (!V.vivo(t)) return {};
    main.innerHTML = `
    <h1>Nuovo articolo</h1><p class="muted">Bastano le foto: sfondo, testo e prezzo si preparano qui. I dettagli li completi dopo.</p>
    ${V.puoCartelle() ? `<div class="note info"><span style="flex:1">Hai tanti articoli già divisi in cartelle (anche su Google Drive)? Importali tutti insieme: diventano bozze.</span><a class="btn sec sm" href="#/importa">${icon('upload')} Importa cartella</a></div>` : ''}
    <div class="card" data-tour="foto-capo"><h2>1 · Foto del capo</h2>
      <p class="small muted">Tutte le foto, comprese etichette e difetti: il capo riceve lo sfondo bianco, etichette e primi piani restano originali (solo più luminosi e nitidi). Meglio luce del giorno, capo steso e intero, una foto per ogni difetto.</p>
      <div id="dz-capo"></div></div>
    <div class="card" data-tour="foto-indossate"><h2>2 · Foto indossate vere <span class="muted small">(facoltative)</span></h2>
      <p class="small muted">Se ti sei fotografata con il capo, la stanza dietro diventa uno sfondo chiaro da studio. Il tuo corpo non viene toccato.</p>
      <div id="dz-ind"></div></div>
    <div class="card" data-tour="base"><h2>3 · Due dati veloci</h2>
      <div class="grid g4">
        <div><label class="lab" for="n_cat">Categoria</label><select id="n_cat">${V.opzioni(VS.CATEGORIE, 'altro')}</select></div>
        <div><label class="lab" for="n_cond">Condizioni</label><select id="n_cond">${V.opzioni(VS.CONDIZIONI, 'ottime')}</select></div>
        ${V.numero('n_costo', "Costo d'acquisto € (reselling)", '')}
        ${V.numero('n_listino', 'Prezzo da nuovo € (se lo sai)', '')}
      </div>
      <label class="check" style="margin-top:12px"><input type="checkbox" id="n_ai" ${cfg.gemini_api_key ? 'checked' : 'disabled'}>
        <span>Fai leggere foto ed etichette a Gemini (marca, taglia, materiale, difetti) ${cfg.gemini_api_key ? '<span class="muted small">· proposte da confermare, costo minimo</span>' : '<span class="muted small">· collega Gemini in Collegamenti</span>'}</span></label>
    </div>
    <div class="row"><button class="btn" id="crea" disabled>${icon('check')} Crea articolo e prepara le foto</button><span class="small muted" id="n_info">Scegli almeno una foto del capo.</span></div>`;
    const capo = V.dropzone($('#dz-capo'), { titolo: 'Foto del capo', cambio: f => { $('#crea').disabled = !f.length; $('#n_info').textContent = f.length ? `${f.length} foto: a tutte verrà sostituito lo sfondo.` : 'Scegli almeno una foto del capo.'; } });
    const ind = V.dropzone($('#dz-ind'), { titolo: 'Foto indossate', sotto: 'facoltative' });
    $('#crea').onclick = async () => {
      const btn = $('#crea'); btn.disabled = true; btn.textContent = 'Salvo le foto…';
      try {
        const id = await S.nuovoArticolo({ categoria: $('#n_cat').value, condizione: $('#n_cond').value }, { costo_acquisto: V.leggiNum('n_costo'), prezzo_listino: V.leggiNum('n_listino') });
        const r1 = await S.aggiungiOriginali(id, capo.files(), 'originale');
        const r2 = await S.aggiungiOriginali(id, ind.files(), 'indossata_orig');
        await S.aggiornaCalcoli(id, a => { a.errori_caricamento = r1.errori.concat(r2.errori); });
        DB.chiediPersistenza();
        const leggi = $('#n_ai').checked;
        location.hash = `#/articolo/${id}/foto`;
        await S.elabora(id).catch(e => V.errore(e, 'Sfondi'));
        V.avvisa(id);
        if (leggi) { await S.precompila(id).catch(e => V.errore(e, 'Gemini')); V.avvisa(id); }
      } catch (e) { V.errore(e); btn.disabled = false; btn.innerHTML = icon('check') + ' Crea articolo e prepara le foto'; }
    };
    return { chiave: 'nuovo', tour: [
      { sel: '[data-tour=foto-capo]', title: 'Le foto del capo', text: 'Trascina o scegli tutte le foto. Dal telefono puoi anche scattarle al momento. Il capo avrà lo sfondo bianco; etichette e dettagli da vicino restano originali.' },
      { sel: '[data-tour=foto-indossate]', title: 'Indossate vere', text: 'Facoltative: se ci sono, cambio solo la stanza dietro di te, non te.' },
      { sel: '[data-tour=base]', title: 'Due dati', text: 'Categoria e condizioni servono a prezzo e misure. Il costo d\'acquisto serve per il margine minimo nel reselling.' },
      { sel: '#crea', title: 'Via!', text: 'Le foto vengono elaborate qui nel browser: non escono dal dispositivo (tranne quelle che mandi tu a Gemini).' },
    ] };
  };
  /** dopo un lavoro: se la scheda di quell'articolo è aperta, la aggiorna */
  V.avvisa = id => { if (V.articoloAperto === id && V.aggiornaArticolo) V.aggiornaArticolo(['foto', 'ai', 'dati', 'prezzo', 'annuncio', 'vendita']); };

  // ================================================================== IMPORTA CARTELLA
  V.importa = async function (main, _, t) {
    const cfg = await S.cfg();
    if (!V.vivo(t)) return {};
    main.innerHTML = `
    <h1>Importa una cartella</h1>
    <p class="muted">Ogni sottocartella diventa una <b>bozza</b>: sfondo bianco sulle foto del capo${cfg.gemini_api_key ? ' e campi letti dalle etichette' : ''}. Tutto resta su questo computer.</p>
    <div class="grid g2">
      <div class="card" data-tour="imp-come"><h2>Come preparare le cartelle</h2>
        <pre class="out" style="font-size:13px">Vinted/
├─ maglione zara 5€/
│   ├─ 1_fronte.jpg     ← "1_" = copertina
│   ├─ retro.jpg
│   ├─ etichetta.jpg    ← resta originale
│   ├─ misure_petto.jpg ← resta originale, in fondo
│   └─ indossate/
│       └─ io.jpg
└─ gonna nera 3,50 euro/
    ├─ 1_gonna.jpg
    └─ ind_1.jpg   ← "ind…" = indossata</pre>
        <ul class="check-list small">
          <li>Una sottocartella per articolo. Il nome è il tuo promemoria; il <b>costo d'acquisto</b> scritto nel nome (5€, 3,50 euro, € 12) va nella bozza.</li>
          <li>Foto indossate: in una cartella <code>indossate</code> oppure con il nome che inizia per <code>ind</code>.</li>
          <li>Copertina: il file che inizia con <code>1_</code> (per esempio <code>1_fronte.jpg</code>).</li>
          <li>Etichette e dettagli restano originali se il nome contiene <code>etichetta</code>, <code>cartellino</code>, <code>dettaglio</code> o <code>difetto</code> (anche come cartella); gli altri primi piani li riconosco da sola.</li>
          <li>Foto delle misure (capo con il metro): nome o cartella con <code>misure</code> o <code>metro</code>. Restano originali e vanno in fondo.</li>
          <li>Dalla parola nel nome capisco la categoria (maglione, gonna, jeans…): puoi cambiarla qui sotto.</li>
          <li>Le cartelle già importate le riconosco e non le rifaccio.</li></ul></div>
      <div class="card" data-tour="imp-drive"><h2>Con Google Drive</h2>
        <p class="small">Installa <b>Google Drive per desktop</b> sul PC: la cartella del tuo Drive compare tra le cartelle del computer (su Windows di solito come un'unità a parte). Scegli da lì la cartella "Vinted".</p>
        <p class="small muted">Le foto vengono lette dal computer: a Vinted Studio non serve nessun permesso sul tuo account Google.</p></div>
    </div>
    <div class="card" data-tour="imp-scegli"><h2>Scegli la cartella</h2>
      ${V.puoCartelle() ? `<div class="filebtn"><label class="btn">${icon('upload')} Scegli la cartella<input type="file" id="imp-input" webkitdirectory directory multiple hidden></label><span class="small muted" id="imp-info">nessuna cartella scelta</span></div>
        <p class="small muted" style="margin:8px 0 0">Il browser potrebbe chiederti di confermare il caricamento dei file: resta tutto su questo computer.</p>`
        : '<div class="note"><span>Su telefono e tablet il browser non permette di scegliere cartelle intere: usa il computer, oppure crea gli articoli uno alla volta da "Nuovo articolo".</span></div>'}
    </div>
    <div id="imp-anteprima"></div>`;
    if (!V.puoCartelle()) return { chiave: 'importa', tour: [] };
    const inp = $('#imp-input'), box = $('#imp-anteprima');
    inp.onchange = async () => {
      const files = [...inp.files]; inp.value = '';
      if (!files.length) return;
      const radice = (files[0].webkitRelativePath || '').split('/')[0];
      const { gruppi, ignorati } = S.raggruppaCartella(files), fatte = await S.cartelleImportate();
      $('#imp-info').textContent = `${radice}: ${files.length} file, ${gruppi.length} ${gruppi.length === 1 ? 'articolo' : 'articoli'}${ignorati ? ` (${ignorati} file non immagine ignorati)` : ''}`;
      if (!gruppi.length) { box.innerHTML = '<div class="note bad"><span>Nessuna foto trovata in questa cartella.</span></div>'; return; }
      const tot = gruppi.reduce((n, g) => n + g.capo.length + g.indossate.length, 0);
      box.innerHTML = `<div class="card" data-tour="imp-anteprima">
        <div class="spread"><h2 style="margin:0">Cosa diventerà bozza</h2><span class="small muted">${tot} foto</span></div>
        <div class="scroll"><table id="imp-tab"><tr><th></th><th>Cartella</th><th class="right">Foto</th><th class="right">Costo</th><th>Categoria</th><th>Stato</th></tr>
        ${gruppi.map((g, i) => { const gia = fatte[g.chiave]; return `<tr>
          <td><input type="checkbox" data-g="${i}" ${gia ? '' : 'checked'} aria-label="importa ${esc(g.nome)}"></td>
          <td><b>${esc(g.titolo)}</b>${g.nome === radice ? '<div class="small muted">foto sciolte nella cartella scelta</div>' : ''}</td>
          <td class="right nowrap">${g.capo.length}${g.indossate.length ? ` + ${g.indossate.length} indossate` : ''}${g.originali ? `<div class="small muted">${g.originali} etichett${g.originali === 1 ? 'a' : 'e'}/dettagli originali</div>` : ''}${g.misure ? `<div class="small muted">${g.misure} foto delle misure</div>` : ''}</td>
          <td class="right nowrap">${g.costo !== null ? VS.eur(g.costo) : '<span class="muted">–</span>'}</td>
          <td><select data-cat="${i}" aria-label="categoria">${V.opzioni(VS.CATEGORIE, g.categoria)}</select></td>
          <td class="small">${gia ? `<span class="chip warn">già importata il ${esc(gia.data)}</span>` : '<span class="chip ok">nuova</span>'}</td></tr>`; }).join('')}
        </table></div>
        <label class="check" style="margin-top:12px"><input type="checkbox" id="imp-ai" ${cfg.gemini_api_key ? 'checked' : 'disabled'}> <span>Fai leggere foto ed etichette a Gemini e compila i campi vuoti ${cfg.gemini_api_key ? '<span class="small muted">· gratis con la tua chiave; i campi compilati restano "da controllare"</span>' : '<span class="small muted">· collega Gemini in Collegamenti</span>'}</span></label>
        <label class="check" style="margin-top:6px"><input type="checkbox" id="imp-aiimg" ${cfg.gemini_api_key ? '' : 'disabled'}> <span>Crea anche le immagini AI (manichino e su di te) ${cfg.gemini_api_key ? '<span class="small muted">· a pagamento con la chiave API: si ferma quando finisce il credito del mese impostato in Collegamenti</span>' : ''}</span></label>
        <label class="check" style="margin-top:6px"><input type="checkbox" id="imp-testi" ${cfg.gemini_api_key ? 'checked' : 'disabled'}> <span>Fai scrivere a Gemini anche titolo e descrizione ${cfg.gemini_api_key ? '<span class="small muted">· gratis con la tua chiave; li rileggi prima di pubblicare</span>' : ''}</span></label>
        <div class="row" style="margin-top:12px"><button class="btn" type="button" id="imp-crea">${icon('check')} Crea le bozze</button><span class="small muted" id="imp-n"></span></div>
      </div>`;
      const conta = () => { const n = $$('[data-g]', box).filter(c => c.checked).length; $('#imp-n').textContent = n ? `${n} ${n === 1 ? 'bozza' : 'bozze'}` : 'nessuna cartella selezionata'; $('#imp-crea').disabled = !n; };
      $$('[data-g]', box).forEach(c => c.onchange = conta); conta();
      $('#imp-crea').onclick = async () => {
        const scelti = $$('[data-g]', box).filter(c => c.checked).map(c => { const g = gruppi[+c.dataset.g]; g.categoria = $(`[data-cat="${c.dataset.g}"]`, box).value; return g; });
        const nFoto = scelti.reduce((n, g) => n + g.capo.length + g.indossate.length, 0);
        if (nFoto > 150 && !await UI.conferma('Tante foto', `Stai importando ${nFoto} foto: la preparazione può richiedere parecchi minuti. Tieni aperta questa scheda finché non finisce.`, 'Continua')) return;
        $('#imp-crea').disabled = true;
        try {
          const r = await S.importaGruppi(scelti, {
            leggi: $('#imp-ai') && $('#imp-ai').checked,
            testi: $('#imp-testi') && $('#imp-testi').checked,
            ai: $('#imp-aiimg') && $('#imp-aiimg').checked,
            dopo: () => { if (location.hash === '#/' || location.hash === '') V.ricarica(); },
            fine: ids => UI.toast(`Bozze pronte: ${ids.length}. Controlla foto e campi, poi aggiungi il prezzo.`),
          });
          if (r.errori.length) UI.toast('Non importate: ' + r.errori.join(' · '), 'bad');
          sessionStorage.setItem('vs_filtro', 'bozza');
          location.hash = '#/';
        } catch (e) { V.errore(e, 'Importazione'); $('#imp-crea').disabled = false; }
      };
    };
    return { chiave: 'importa', tour: [
      { sel: '[data-tour=imp-come]', title: 'Una cartella per articolo', text: 'Ogni sottocartella diventa una bozza. Il costo scritto nel nome va nella bozza; "indossate" o "ind…" segnano le foto indossate.' },
      { sel: '[data-tour=imp-drive]', title: 'Google Drive', text: 'Con Google Drive per desktop la tua cartella Drive è già sul PC: sceglila da lì, senza dare permessi.' },
      { sel: '[data-tour=imp-scegli]', title: 'Scegli e controlla', text: 'Dopo la scelta vedi l\'elenco delle bozze: puoi togliere cartelle e cambiare categoria prima di crearle.' },
    ] };
  };

  // ================================================================== COLLEGAMENTI
  V.collegamenti = async function (main, _, t) {
    const cfg = await S.cfg(), url = S.urlModello(cfg);
    const mod = await Scontorno.stato(url).catch(() => ({ scaricato: false, webgpu: { ok: false, motivo: '' } }));
    const ver = cfg.gemini_verifica;
    const costo = Gemini.costo(cfg, 1, 0);
    if (!V.vivo(t)) return {};
    main.innerHTML = `
    <h1>Collegamenti</h1><p class="muted">Strumenti esterni che l'app usa. Tutto si collega da qui, una volta sola per dispositivo.</p>

    <div class="card" id="scontorno" data-tour="scontorno">
      <div class="spread"><h2 style="margin:0">Scontorno preciso (BiRefNet)</h2>
        <span class="chip ${mod.scaricato && mod.webgpu.ok ? 'ok' : 'warn'}">${mod.scaricato ? (mod.webgpu.ok ? 'pronto' : 'scaricato, ma serve WebGPU') : 'non scaricato'}</span></div>
      <p class="small muted">Modello open source (licenza MIT) che separa il capo dallo sfondo. Gira nel tuo browser: le foto non vengono inviate a nessuno.</p>
      <div class="status"><span class="chip ${mod.webgpu.ok ? 'ok' : 'bad'}">${mod.webgpu.ok ? '✓' : '✕'}</span><div><b>WebGPU</b><div class="small muted">${mod.webgpu.ok ? 'Disponibile su questo dispositivo.' : esc(mod.webgpu.motivo || 'Non disponibile.') + ' Senza WebGPU uso lo scontorno di ripiego (basato sui colori): funziona, ma con bordi meno precisi. Prova con Chrome o Edge aggiornati.'}</div></div></div>
      <div class="status"><span class="chip ${mod.scaricato ? 'ok' : 'warn'}">${mod.scaricato ? '✓' : '!'}</span><div style="flex:1"><b>Modello</b><div class="small muted">${mod.scaricato ? `Salvato in questo browser${mod.mb ? ` (${mod.mb} MB)` : ''}.` : 'Circa 123 MB, si scarica una volta sola (meglio col Wi-Fi).'}${mod.errore ? `<br><span style="color:var(--bad)">Ultimo errore: ${esc(mod.errore)}</span>` : ''}</div>
        <div class="row" style="margin-top:8px">${mod.scaricato ? `<button class="btn sec sm" id="m-del" type="button">${icon('trash')} Elimina dal browser</button>` : `<button class="btn sm" id="m-get" type="button">${icon('download')} Scarica il modello</button>`}</div>
        <div class="meter hidden" id="m-bar" style="margin-top:10px"><i style="width:0"></i></div><div class="small muted" id="m-txt"></div></div></div>
      <label class="check" style="margin-top:10px"><input type="checkbox" id="m-usa" ${cfg.usa_modello !== false ? 'checked' : ''}> Usa il modello quando è disponibile</label>
      <details class="acc" style="margin-top:10px"><summary>Avanzate</summary><div>
        <label class="lab" for="m-url">Indirizzo del modello (ONNX, ingresso 1024×1024)</label><input type="text" id="m-url" value="${esc(cfg.url_modello)}" placeholder="${esc(Scontorno.MODELLO_DEFAULT)}">
        <p class="small muted" style="margin-top:6px">Lascia vuoto per il modello predefinito. Cambialo solo se sai cosa stai facendo.</p>
        <button class="btn sec sm" id="m-salva" type="button">Salva</button></div></details>
    </div>

    <div class="card" data-tour="gemini">
      <div class="spread"><h2 style="margin:0">Gemini · Nano Banana (il tuo account)</h2>
        <span class="chip ${cfg.gemini_api_key ? (ver && ver.ok ? 'ok' : 'warn') : 'bad'}">${cfg.gemini_api_key ? (ver && ver.ok ? 'collegato' : 'da verificare') : 'non collegato'}</span></div>
      <p class="small muted">Serve per prova virtuale, manichino, lettura etichette e screenshot. La chiave resta salvata solo in questo browser e viene inviata solo a Google.</p>
      <ol class="small" style="padding-left:20px;margin:8px 0 14px">
        <li>Apri <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">Google AI Studio › API Keys</a> con il tuo account Google e crea una chiave.</li>
        <li><b>Senza pagare</b>: con la chiave gratuita funzionano "Leggi foto ed etichette", i testi e la lettura degli screenshot. Le <b>immagini</b> (prova virtuale, manichino) via API invece si pagano sempre: Google non ha un piano gratuito per i modelli di immagini via API.</li>
        <li><b>Con Google AI Pro</b>: l'abbonamento include ogni mese un credito Google Cloud (10 $) che vale anche per la Gemini API. In Google AI Studio premi "Claim Google Cloud Credits", collega la fatturazione (Google chiede una ricarica minima di 5 $ per poter usare i crediti) e crea la chiave nello stesso progetto. Poi scrivi qui sotto il credito mensile.</li>
        <li>Incolla qui la chiave e premi "Salva e verifica".</li>
      </ol>
      <label class="lab" for="g-key">Chiave API Gemini</label>
      <div class="row" style="flex-wrap:nowrap"><input type="password" id="g-key" value="${esc(cfg.gemini_api_key)}" autocomplete="off" spellcheck="false" placeholder="AIza…">
        <button class="btn ghost sm" type="button" id="g-show">Mostra</button></div>
      <div class="row" style="margin-top:10px"><button class="btn" id="g-save" type="button">${icon('check')} Salva e verifica</button>
        ${cfg.gemini_api_key ? `<button class="btn ghost sm" id="g-del" type="button">${icon('trash')} Rimuovi chiave</button>` : ''}</div>
      <div id="g-esito" style="margin-top:12px"></div>
      <div class="grid g2" style="margin-top:12px">
        <div><label class="lab" for="g-mod">Modello per le immagini</label><select id="g-mod"></select></div>
        <div><label class="lab" for="g-res">Risoluzione</label><select id="g-res">${['1K', '2K', '4K'].map(r => `<option ${cfg.risoluzione_ai === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
      </div>
      <div class="grid g2" style="margin-top:12px">
        <div>${V.numero('g-cred', 'Credito mensile per le immagini ($)', cfg.credito_mensile_usd || '', 'placeholder="10 con Google AI Pro"')}</div>
        <div><label class="lab">Usato questo mese (stima)</label><p style="margin:8px 0 0"><b id="g-spesa">…</b> <span class="small muted">la cifra vera è in AI Studio</span></p></div>
      </div>
      <label class="check" style="margin-top:10px"><input type="checkbox" id="g-fed" ${cfg.verifica_fedelta !== false ? 'checked' : ''}> <span>Controlla con Gemini che ogni immagine AI mostri davvero il capo delle tue foto <span class="small muted">· consigliato, gratis con la chiave; invia a Google copie piccole delle foto e dell'immagine</span></span></label>
      <p class="small muted" style="margin-top:8px" id="g-costo">${costo !== null ? `Costo indicativo per immagine con questo modello: ${costo.toFixed(2).replace('.', ',')} $ (prezzi pubblicati da Google per Nano Banana Pro: 0,134 $ fino a 2K, 0,24 $ in 4K; verifica sul tuo conto Google).` : 'Costo per immagine di questo modello: da verificare sul listino Google.'}</p>
      <div class="row" style="margin-top:6px"><button class="btn sec sm" id="g-test" type="button" ${cfg.gemini_api_key ? '' : 'disabled'}>${icon('spark')} Prova una generazione (1K, costa circa 0,13 $)</button></div>
      <div id="g-test-out" style="margin-top:10px"></div>
      <details class="acc" style="margin-top:12px"><summary>Sicurezza della chiave</summary><div class="small">
        <p>Chi ha la tua chiave può generare a tue spese. Per ridurre il rischio: in Google AI Studio o nella console Google Cloud limita la chiave alla sola "Gemini API"; imposta un budget con avviso nella fatturazione; non usare questa app su dispositivi condivisi. Il backup esclude la chiave, se non scegli diversamente.</p></div></details>
    </div>

    <div class="card flat" data-tour="vinted"><h2>Vinted</h2>
      <p class="small">L'app <b>non</b> si collega al tuo account Vinted e non pubblica al posto tuo: le regole di Vinted vietano strumenti automatici e bot, e rischieresti la sospensione dell'account. L'app prepara foto, testi e valori dei menu; tu pubblichi dall'app o dal sito Vinted in un paio di minuti.</p></div>`;

    // ---- modello
    const salvaCfg = async m => { const c = await S.cfg(); m(c); await S.salvaCfg(c); };
    $('#m-usa').onchange = e => salvaCfg(c => { c.usa_modello = e.target.checked; });
    $('#m-salva').onclick = async () => { await salvaCfg(c => { c.url_modello = V.leggi('m-url'); }); UI.toast('Salvato.'); V.ricarica(); };
    if ($('#m-get')) $('#m-get').onclick = async () => {
      const b = $('#m-get'), bar = $('#m-bar'), txt = $('#m-txt');
      b.disabled = true; bar.classList.remove('hidden');
      try {
        await Scontorno.scarica(url, (n, tot) => { if (!V.vivo(t)) return; if (tot) bar.firstChild.style.width = Math.round(n / tot * 100) + '%'; txt.textContent = `${Math.round(n / 1e6)} MB${tot ? ' di ' + Math.round(tot / 1e6) + ' MB' : ''}…`; });
        DB.chiediPersistenza();
        txt.textContent = 'Scaricato. Provo ad avviarlo…';
        try { await Scontorno.carica(url); UI.toast('Modello pronto: le prossime foto avranno uno scontorno preciso.'); }
        catch (e) { Scontorno.errore(e); UI.toast('Modello scaricato, ma non si avvia su questo dispositivo: ' + e.message, 'warn'); }
        if (V.vivo(t)) V.ricarica();
      } catch (e) { V.errore(e, 'Download del modello'); b.disabled = false; txt.textContent = ''; bar.classList.add('hidden'); }
    };
    if ($('#m-del')) $('#m-del').onclick = async () => { if (await UI.conferma('Eliminare il modello?', 'Libera circa 123 MB. Potrai riscaricarlo quando vuoi.', 'Elimina', true)) { await Scontorno.rimuovi(url); V.ricarica(); } };

    // ---- Gemini
    const selMod = $('#g-mod');
    const riempiModelli = () => {
      const v = cfg.gemini_verifica, opz = [];
      for (const [id, m] of Object.entries(Gemini.MODELLI)) opz.push([id, `${m.nome}${v && v.modelli ? (v.modelli[id] ? ' ✓' : ' (non disponibile)') : ''}`]);
      for (const id of (v && v.altriImmagine) || []) opz.push([id, id]);
      if (cfg.modello_immagini && !opz.some(o => o[0] === cfg.modello_immagini)) opz.push([cfg.modello_immagini, cfg.modello_immagini]);
      selMod.innerHTML = opz.map(([id, l]) => `<option value="${esc(id)}" ${id === cfg.modello_immagini ? 'selected' : ''}>${esc(l)}</option>`).join('');
    };
    riempiModelli();
    const esito = v => {
      if (!v) return '';
      if (!v.ok) return `<div class="note bad"><span>${esc(v.errore)}</span></div>`;
      const righe = Object.entries(Gemini.MODELLI).map(([id, m]) => `<div class="status"><span class="chip ${v.modelli[id] ? 'ok' : 'warn'}">${v.modelli[id] ? '✓' : '–'}</span><div><b>${m.nome}</b> <span class="small muted">${esc(id)} · ${m.nota}</span></div></div>`).join('');
      return `<div class="note ok" style="display:block"><b>Chiave valida</b> · ${v.n} modelli visibili · verificata il ${esc(v.data)}</div>${righe}
        <div class="status"><span class="chip ${v.testoOk ? 'ok' : 'warn'}">${v.testoOk ? '✓' : '!'}</span><div><b>Lettura etichette e screenshot</b> <span class="small muted">${esc(v.testo || '')}${v.testoOk ? '' : ' · ' + esc(v.testoMsg)}</span></div></div>
        ${v.altriImmagine && v.altriImmagine.length ? `<p class="small muted">Altri modelli di immagini sulla tua chiave: ${v.altriImmagine.map(esc).join(', ')}</p>` : ''}
        <p class="small muted">La disponibilità nell'elenco non garantisce che la generazione sia pagata: se la prova restituisce "limite 0", attiva la fatturazione del progetto.</p>`;
    };
    $('#g-esito').innerHTML = esito(ver);
    $('#g-show').onclick = () => { const k = $('#g-key'); k.type = k.type === 'password' ? 'text' : 'password'; $('#g-show').textContent = k.type === 'password' ? 'Mostra' : 'Nascondi'; };
    $('#g-save').onclick = async () => {
      const b = $('#g-save'); b.disabled = true; b.textContent = 'Verifico…';
      const c = await S.cfg(); c.gemini_api_key = V.leggi('g-key');
      try {
        const v = await Gemini.prova(c); v.data = new Date().toLocaleString('it-IT');
        c.gemini_verifica = v; if (v.testo) c.modello_testo = v.testo;
        if (!v.modelli[c.modello_immagini]) { const primo = Object.keys(v.modelli).find(k => v.modelli[k]); if (primo) c.modello_immagini = primo; }
        await S.salvaCfg(c); UI.toast('Gemini collegato.');
      } catch (e) { c.gemini_verifica = { ok: false, errore: e.message }; await S.salvaCfg(c); UI.toast(e.message, 'bad'); }
      if (V.vivo(t)) V.ricarica();
    };
    if ($('#g-del')) $('#g-del').onclick = async () => { if (await UI.conferma('Rimuovere la chiave?', 'Le funzioni AI si disattivano finché non ne inserisci una nuova.', 'Rimuovi', true)) { await salvaCfg(c => { c.gemini_api_key = ''; c.gemini_verifica = null; }); V.ricarica(); } };
    selMod.onchange = async () => { await salvaCfg(c => { c.modello_immagini = selMod.value; }); V.ricarica(); };
    $('#g-res').onchange = async e => { await salvaCfg(c => { c.risoluzione_ai = e.target.value; }); V.ricarica(); };
    $('#g-fed').onchange = e => salvaCfg(c => { c.verifica_fedelta = e.target.checked; });
    $('#g-cred').onchange = async e => { const v = Math.max(0, VS.num(e.target.value) || 0); await salvaCfg(c => { c.credito_mensile_usd = v; }); UI.toast(v ? `Credito mensile: ${v} $.` : 'Credito mensile tolto.'); };
    S.spesaAI().then(v => { if (V.vivo(t) && $('#g-spesa')) $('#g-spesa').textContent = '≈ ' + v.toFixed(2).replace('.', ',') + ' $' + (cfg.credito_mensile_usd ? ' su ' + cfg.credito_mensile_usd + ' $' : ''); });
    $('#g-test').onclick = async () => {
      if (!await UI.conferma('Prova di generazione', 'Genero una stanza con parquet a 1K con il modello scelto. Costa circa 0,13 $ sul tuo conto Google.', 'Genera')) return;
      const out = $('#g-test-out'); out.innerHTML = '<p class="small muted">Genero… di solito 20-60 secondi.</p>';
      try {
        const c = Object.assign({}, await S.cfg());
        const r = await Gemini.generaImmagine(c, [await Gemini.parteImmagine(await S.scena(c), 1024),
          Gemini.parteTesto('Recreate this empty room as a realistic photo: light grey wooden parquet, off-white wall, white skirting board, soft daylight. No people, no text.')], '3:4', { risoluzione: '1K', tentativi: 1 });
        if (!V.vivo(t)) return;
        out.innerHTML = `<div class="note ok"><span>Funziona: immagine generata con <b>${esc(r.modello)}</b>.</span></div><img alt="prova" style="max-width:260px;border-radius:12px;border:1px solid var(--line)">`;
        out.querySelector('img').src = UI.url(r.blob);
      } catch (e) { if (V.vivo(t)) out.innerHTML = `<div class="note bad"><span>${esc(e.message)}</span></div>`; }
    };
    return { chiave: 'collegamenti', tour: [
      { sel: '[data-tour=scontorno]', title: 'Scontorno preciso', text: 'Scarica il modello una volta: separa il capo dallo sfondo con bordi puliti. Senza, l\'app usa un metodo più semplice.' },
      { sel: '[data-tour=gemini]', title: 'Il tuo account Gemini', text: 'Crea una chiave in Google AI Studio, incollala e verifica. Le immagini si pagano sul tuo conto Google.' },
      { sel: '#g-test', title: 'Prova', text: 'Una generazione di prova a bassa risoluzione ti conferma che fatturazione e modello funzionano.' },
      { sel: '[data-tour=vinted]', title: 'Vinted', text: 'Nessun collegamento automatico a Vinted: è vietato dalle sue regole. Pubblichi tu, con tutto già pronto.' },
    ] };
  };

  // ================================================================== IMPOSTAZIONI
  V.impostazioni = async function (main, _, t) {
    const cfg = await S.cfg(), p = cfg.profilo, rif = await S.rif(), pav = await S.pavimento(), sp = await DB.spazio();
    if (!V.vivo(t)) return {};
    const mb = b => b === null ? '?' : (b / 1e6).toFixed(b > 1e9 ? 0 : 1).replace('.', ',') + ' MB';
    main.innerHTML = `
    <h1>Impostazioni</h1><p class="muted">Tutto resta salvato in questo browser, su questo dispositivo.</p>

    <div class="card" data-tour="profilo"><h2>Il tuo profilo</h2>
      <p class="small muted">Servono a calcolare la vestibilità (scritta nell'annuncio) e a guidare la prova virtuale.</p>
      <div class="grid g4">
        ${V.numero('p_alt', 'Altezza cm', p.altezza_cm)}${V.numero('p_peso', 'Peso kg', p.peso_kg)}${V.campo('p_tg', 'Taglia che porti', p.taglia)}
        ${V.numero('p_busto', 'Busto cm (circonferenza)', p.busto_cm)}${V.numero('p_vita', 'Vita cm', p.vita_cm)}${V.numero('p_fianchi', 'Fianchi cm', p.fianchi_cm)}
        ${V.numero('p_gamba', 'Interno gamba cm', p.interno_gamba_cm, 'placeholder="facoltativo"')}${V.numero('p_braccio', 'Lunghezza braccio cm', p.lunghezza_braccio_cm, 'placeholder="facoltativo"')}
      </div>
      <label class="check" style="margin-top:12px"><input type="checkbox" id="p_vere" ${p.misure_stimate === false ? 'checked' : ''}> Sono le mie misure vere, prese col metro (busto, vita, fianchi)</label>
      <button class="btn" id="p_salva" type="button" style="margin-top:10px">${icon('check')} Salva profilo</button>
    </div>

    <div class="card" data-tour="rif"><h2>Le tue 3 foto per la prova virtuale</h2>
      <p class="small muted">Figura intera, luce buona, abiti aderenti e semplici, tatuaggi ben visibili, viso naturale. Le foto restano in questo browser e vengono inviate solo a Google quando generi.</p>
      <div class="refs">${S.VISTE.map(v => `<div class="ref">${rif[v] ? `<img alt="${v}" data-rif="${v}">` : '<div class="vuota">nessuna foto</div>'}
        <b>${{ fronte: 'Fronte', lato: 'Lato', retro: 'Retro' }[v]}</b>
        <div class="row" style="justify-content:center;margin-top:6px"><label class="btn sec sm">${rif[v] ? 'Cambia' : 'Aggiungi'}<input type="file" accept="image/*" data-up="${v}" hidden></label>
        ${rif[v] ? `<button class="btn ghost sm" type="button" data-del="${v}" aria-label="Rimuovi">${icon('trash')}</button>` : ''}</div></div>`).join('')}</div>
    </div>

    <div class="card" data-tour="sfondo"><h2>Sfondo e luce</h2>
      <div class="grid g2">
        <div><img id="s_prev" alt="anteprima dello sfondo" style="width:100%;border-radius:12px;border:1px solid var(--line);aspect-ratio:3/2;object-fit:cover;background:var(--surface2)">
          <div class="row ${cfg.sfondo === 'parquet' ? '' : 'hidden'}" id="s_seed_box" style="margin-top:8px"><button class="btn sec sm" type="button" id="s_seed">${icon('refresh')} Altra venatura</button>
          <span class="small muted">Stessa venatura su tutte le foto, per un profilo omogeneo.</span></div></div>
        <div>
          <label class="lab">Sfondo delle foto</label>
          <div class="seg" id="s_tipo" role="radiogroup">${[['bianco', 'Bianco'], ['parquet', 'Parquet grigio'], ['foto', 'Il tuo pavimento']].map(([k, l]) => `<button type="button" data-sf="${k}" class="${cfg.sfondo === k ? 'on' : ''}" role="radio" aria-checked="${cfg.sfondo === k}">${l}</button>`).join('')}</div>
          <p class="small muted" style="margin:6px 0 10px">Etichette, cartellini e dettagli da vicino restano sempre con lo sfondo originale (solo luce e nitidezza).</p>
          <div id="s_pav_box" class="${cfg.sfondo === 'foto' ? '' : 'hidden'}" style="margin:0 0 12px">${V.fileBtn('s_pav_up', pav ? 'Cambia foto del pavimento' : 'Scegli foto del pavimento', { multipla: false, vuoto: pav ? 'foto salvata' : 'nessuna foto' })}</div>
          <label class="check"><input type="checkbox" id="s_auto" ${cfg.luminosita_auto ? 'checked' : ''}> Luminosità automatica (consigliata)</label>
          <label class="lab" for="s_ev" style="margin-top:10px">Correzione manuale: <b id="s_ev_v">${(+cfg.ev_manuale).toFixed(1).replace('.', ',')}</b> stop</label>
          <input type="range" id="s_ev" min="-1" max="1" step="0.1" value="${cfg.ev_manuale}" style="width:100%">
          <div class="grid g2" style="margin-top:10px">${V.numero('s_max', 'Schiarita massima (×)', cfg.guadagno_max)}${V.numero('s_ombra', 'Ombra sotto il capo (0-0,6)', cfg.ombra_intensita)}</div>
        </div>
      </div>
      <h3 style="margin:18px 0 6px">Colore, verso e pelucchi</h3>
      <div class="grid g2">
        <div><label class="lab" for="s_wb">Colore fedele (bilanciamento del bianco)</label>
          <select id="s_wb">${[['prudente', 'Automatico prudente (consigliato)'], ['bianco', 'Fotografo su bianco: lenzuolo o cartoncino'], ['spento', 'Spento: colori come scattati']].map(([k, l]) => `<option value="${k}" ${(cfg.bilanciamento || 'prudente') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <p class="small muted" style="margin:6px 0 0">Il riferimento è solo lo sfondo chiaro e liscio della foto, mai il capo. Con un lenzuolo o un cartoncino bianco sotto il capo i colori vengono più fedeli.</p></div>
        <div>
          <label class="check"><input type="checkbox" id="s_radd" ${cfg.raddrizza !== false ? 'checked' : ''}> Raddrizza le foto storte di pochi gradi</label>
          <label class="check"><input type="checkbox" id="s_verso" ${cfg.verso_ai !== false ? 'checked' : ''} ${cfg.gemini_api_key ? '' : 'disabled'}> <span>Gemini controlla se una foto è girata o capovolta ${cfg.gemini_api_key ? '<span class="small muted">· invia solo le foto del capo, piccole</span>' : '<span class="small muted">· collega Gemini</span>'}</span></label>
          <label class="check"><input type="checkbox" id="s_pel" ${cfg.togli_pelucchi !== false ? 'checked' : ''}> Togli pelucchi e fili chiari isolati dai capi scuri</label>
          <p class="small muted" style="margin:6px 0 0">Mai su etichette e dettagli, né se tra i difetti ci sono pilling, macchie o buchi, né su tessuti con puntini, righe o riflessi.</p>
        </div>
      </div>
      <button class="btn" id="s_salva" type="button" style="margin-top:12px">${icon('check')} Salva</button>
      <p class="small muted" style="margin-top:8px">Le nuove impostazioni valgono per le prossime elaborazioni: nella scheda di un articolo usa "Rielabora".</p>
    </div>

    <div class="card" data-tour="prezzi"><h2>Prezzi</h2>
      <div class="grid g3">
        ${V.numero('k_k', 'Correzione annunci → incasso (×)', cfg.k_richiesto_incassato)}
        ${V.numero('k_cusc', 'Margine per le offerte (es. 0,08 = 8%)', cfg.cuscinetto_offerte)}
        ${V.numero('k_marg', 'Margine minimo sul costo (reselling)', cfg.margine_minimo)}
        ${V.numero('k_min', 'Articoli simili minimi', cfg.comparabili_minimi)}
        ${V.numero('k_vecchio', 'Annuncio "vecchio" dopo giorni', cfg.giorni_annuncio_vecchio)}
      </div>
      <details class="acc" style="margin-top:12px"><summary>Protezione acquisti (pagata dal compratore)</summary><div>
        <p class="small muted">Serve solo a mostrarti quanto vedrà il compratore. Controlla le tariffe attuali su Vinted e aggiornale qui.</p>
        <div class="grid g4">${V.numero('f_fisso', 'Quota fissa €', cfg.fee_fisso)}${V.numero('f_pct', 'Percentuale (0,05 = 5%)', cfg.fee_pct)}${V.numero('f_soglia', 'Oltre €', cfg.fee_soglia)}${V.numero('f_oltre', 'Percentuale oltre', cfg.fee_pct_oltre)}</div></div></details>
      <button class="btn" id="k_salva" type="button" style="margin-top:6px">${icon('check')} Salva</button>
    </div>

    <div class="card" data-tour="ai-imp"><h2>Immagini AI</h2>
      <label class="check"><input type="checkbox" id="a_dich" ${cfg.dichiara_ai !== false ? 'checked' : ''}> Dichiara nell'annuncio le immagini AI approvate (consigliato: evita contestazioni)</label>
      <label class="check"><input type="checkbox" id="a_senza" ${cfg.consenti_viste_senza_riferimento ? 'checked' : ''}> Genera anche viste senza la tua foto di quel lato (il modello inventa corpo e tatuaggi: sconsigliato)</label>
      <div class="grid g4" style="margin-top:10px">${V.numero('a_max', 'Foto del capo inviate (max)', cfg.max_foto_capo_ai)}${V.numero('a_soglia', 'Avvisami se il prezzo è sotto €', cfg.soglia_valore_ai)}
        ${V.numero('a_busto', 'Manichino: busto cm', cfg.manichino_misure.busto)}${V.numero('a_vita', 'Manichino: vita cm', cfg.manichino_misure.vita)}${V.numero('a_fianchi', 'Manichino: fianchi cm', cfg.manichino_misure.fianchi)}</div>
      <button class="btn" id="a_salva" type="button" style="margin-top:12px">${icon('check')} Salva</button>
    </div>

    <div class="card" data-tour="backup"><h2>Dati, backup e altri dispositivi</h2>
      <p class="small">Spazio usato: <b>${mb(sp.usato)}</b>${sp.quota ? ` su ${mb(sp.quota)} disponibili` : ''} · archivio ${sp.persistente ? '<span class="chip ok">protetto</span>' : '<span class="chip warn">non protetto</span>'}</p>
      ${sp.persistente ? '' : `<div class="note small"><span>Il browser può cancellare i dati di un sito se serve spazio${/iP(hone|ad)/.test(navigator.userAgent) ? ' (su iPhone anche dopo 7 giorni senza visite, se l\'app non è aggiunta alla schermata Home)' : ''}. Proteggi l'archivio e fai backup regolari.</span></div>
        <button class="btn sec sm" type="button" id="d_pers">Proteggi l'archivio</button>`}
      <h3>Backup</h3>
      <p class="small muted">Un unico file .zip con articoli, foto, vendite e impostazioni. Serve anche per passare i dati dal PC al telefono (o viceversa): esporta qui, apri il file sull'altro dispositivo con "Ripristina".</p>
      <div class="row"><button class="btn" type="button" id="d_exp">${icon('download')} Esporta backup</button>
        <label class="check small" style="margin:0"><input type="checkbox" id="d_key"> includi la chiave Gemini</label></div>
      <div class="row" style="margin-top:10px"><label class="btn sec">${icon('upload')} Ripristina da backup<input type="file" accept=".zip,application/zip" id="d_imp" hidden></label>
        <span class="small muted">sostituisce i dati di questo dispositivo</span></div>
      <h3>Cancella</h3>
      <button class="btn ghost sm" type="button" id="d_del">${icon('trash')} Cancella tutti i dati da questo browser</button>
    </div>`;

    // anteprime
    V.fileInfo(main);
    $$('[data-rif]').forEach(im => { im.src = UI.url(rif[im.dataset.rif]); });
    const prev = async () => {
      try {
        const c = await S.cfg(), b = c.sfondo === 'foto' ? await S.pavimento() : await S.anteprimaParquet(c);
        if (V.vivo(t) && b) $('#s_prev').src = UI.url(b);
      } catch (e) { console.warn(e); }
    };
    prev();
    const salva = async (m, msg) => { const c = await S.cfg(); m(c); await S.salvaCfg(c); UI.toast(msg || 'Salvato.'); };
    const n = (id, d) => { const v = V.leggiNum(id); return v === null ? d : v; };
    $('#p_salva').onclick = () => salva(c => Object.assign(c.profilo, {
      altezza_cm: n('p_alt', 163), peso_kg: n('p_peso', 59), taglia: V.leggi('p_tg') || 'S/M', busto_cm: n('p_busto', null), vita_cm: n('p_vita', null), fianchi_cm: n('p_fianchi', null),
      interno_gamba_cm: n('p_gamba', null), lunghezza_braccio_cm: n('p_braccio', null), misure_stimate: !$('#p_vere').checked,
    }), 'Profilo salvato. Le vestibilità si aggiornano quando riapri un articolo.');
    $$('[data-up]').forEach(inp => inp.onchange = async () => { if (!inp.files[0]) return; try { await S.salvaRif(inp.dataset.up, inp.files[0]); UI.toast('Foto salvata.'); V.ricarica(); } catch (e) { V.errore(e); } });
    $$('[data-del]').forEach(b => b.onclick = async () => { await S.togliRif(b.dataset.del); V.ricarica(); });
    $('#s_seed').onclick = async () => { await salva(c => { c.seed_pavimento = 1 + Math.floor(Math.random() * 99999); }, 'Nuova venatura.'); prev(); };
    $('#s_ev').oninput = e => { $('#s_ev_v').textContent = (+e.target.value).toFixed(1).replace('.', ','); };
    $('#s_pav_up').onchange = async e => { if (!e.target.files[0]) return; try { await S.salvaPavimento(e.target.files[0]); await salva(c => { c.sfondo = 'foto'; }, 'Foto del pavimento salvata e attivata.'); V.ricarica(); } catch (er) { V.errore(er); } };
    $$('[data-sf]').forEach(b => b.onclick = async () => {
      const k = b.dataset.sf;
      if (k === 'foto' && !pav) { $('#s_pav_box').classList.remove('hidden'); UI.toast('Scegli prima una foto del tuo pavimento.', 'warn'); return; }
      await salva(c => { c.sfondo = k; }, k === 'bianco' ? 'Sfondo bianco attivo.' : k === 'parquet' ? 'Sfondo parquet attivo.' : 'Foto del pavimento attiva.');
      $$('[data-sf]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
      $('#s_seed_box').classList.toggle('hidden', k !== 'parquet'); $('#s_pav_box').classList.toggle('hidden', k !== 'foto');
      prev();
    });
    $('#s_salva').onclick = () => salva(c => { c.bilanciamento = $('#s_wb').value; c.raddrizza = $('#s_radd').checked; c.togli_pelucchi = $('#s_pel').checked; if (!$('#s_verso').disabled) c.verso_ai = $('#s_verso').checked; c.luminosita_auto = $('#s_auto').checked; c.ev_manuale = +$('#s_ev').value; c.guadagno_max = Math.min(3, Math.max(1, n('s_max', 1.6))); c.ombra_intensita = Math.min(0.6, Math.max(0, n('s_ombra', 0.3))); });
    $('#k_salva').onclick = () => salva(c => { c.k_richiesto_incassato = n('k_k', 0.88); c.cuscinetto_offerte = n('k_cusc', 0.08); c.margine_minimo = n('k_marg', 0.3); c.comparabili_minimi = Math.max(1, Math.round(n('k_min', 4))); c.giorni_annuncio_vecchio = Math.round(n('k_vecchio', 30)); c.fee_fisso = n('f_fisso', 0.7); c.fee_pct = n('f_pct', 0.05); c.fee_soglia = n('f_soglia', 500); c.fee_pct_oltre = n('f_oltre', 0.02); }, 'Salvato: i prezzi si aggiornano quando ricalcoli un articolo.');
    $('#a_salva').onclick = () => salva(c => { c.dichiara_ai = $('#a_dich').checked; c.consenti_viste_senza_riferimento = $('#a_senza').checked; c.max_foto_capo_ai = Math.min(10, Math.max(1, Math.round(n('a_max', 6)))); c.soglia_valore_ai = n('a_soglia', 25); c.manichino_misure = { busto: n('a_busto', 96), vita: n('a_vita', 74), fianchi: n('a_fianchi', 104) }; });
    if ($('#d_pers')) $('#d_pers').onclick = async () => { const ok = await DB.chiediPersistenza(); UI.toast(ok ? 'Archivio protetto.' : 'Il browser non ha concesso la protezione: aggiungi l\'app alla schermata Home e fai backup regolari.', ok ? 'ok' : 'warn'); V.ricarica(); };
    $('#d_exp').onclick = async () => {
      UI.job.inizia('Preparo il backup…', false);
      try {
        const blob = await S.esporta($('#d_key').checked, f => UI.job.passo('Preparo il backup…', f));
        const nome = `vinted-studio-backup-${VS.oggi()}.zip`, file = new File([blob], nome, { type: 'application/zip' });
        UI.job.fine(`Backup pronto (${mb(blob.size)}).`, true);
        if (/Android|iP(hone|ad)/.test(navigator.userAgent) && UI.puoCondividere([file])) { const r = await UI.condividi([file], nome); if (r === 'ok' || r === 'annullato') return; }
        UI.scarica(blob, nome);
      } catch (e) { UI.job.fine(e.message, false); }
    };
    $('#d_imp').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      if (!await UI.conferma('Ripristinare il backup?', 'Articoli, foto e impostazioni di questo dispositivo verranno <b>sostituiti</b> con quelli del backup.', 'Ripristina', true)) return;
      UI.job.inizia('Ripristino…', false);
      try { const r = await S.importa(f, x => UI.job.passo('Ripristino le foto…', x)); UI.job.fine(`Ripristinati ${r.articoli} articoli e ${r.foto} immagini.`, true); location.hash = '#/'; }
      catch (er) { UI.job.fine(er.message, false); }
    };
    $('#d_del').onclick = async () => {
      if (!await UI.conferma('Cancellare tutto?', 'Elimino da questo browser articoli, foto, vendite, impostazioni e chiave. Non si può annullare: fai prima un backup.', 'Cancella tutto', true)) return;
      await S.cancellaTutto(); UI.toast('Dati cancellati.'); location.hash = '#/';
    };
    return { chiave: 'impostazioni', tour: [
      { sel: '[data-tour=profilo]', title: 'Le tue misure', text: 'Con le misure vere (metro alla mano) la vestibilità nell\'annuncio e nella prova virtuale è affidabile.' },
      { sel: '[data-tour=rif]', title: 'Tre foto tue', text: 'Fronte, lato e retro: Nano Banana le usa per mantenere viso, corpo e tatuaggi identici.' },
      { sel: '[data-tour=sfondo]', title: 'Sfondo e luce', text: 'Parquet generato sempre uguale, oppure una foto vera del tuo pavimento. La luce si alza senza falsare i colori.' },
      { sel: '[data-tour=backup]', title: 'Backup', text: 'I dati stanno solo in questo browser: esporta un backup ogni tanto. Lo stesso file serve per passare tutto sul telefono.' },
    ] };
  };

  // ================================================================== GUIDA
  V.guida = async function (main) {
    const sez = [
      ['Come funziona, in breve', `<ol class="check-list"><li><b>Nuovo articolo</b>: scegli le foto del capo. Ognuna riceve lo sfondo bianco (o quello scelto in Impostazioni); il capo resta quello vero. Etichette e dettagli restano originali.</li>
        <li><b>Dati</b>: completa marca, taglia, materiale, difetti e misure (Gemini può proporli leggendo le etichette).</li>
        <li><b>Prezzo</b>: inserisci 8-15 articoli simili in vendita su Vinted, o carica gli screenshot della ricerca.</li>
        <li><b>Annuncio</b>: titolo e descrizione pronti da copiare. Con Gemini collegato puoi farli scrivere in modo più coinvolgente (gratis) e modificarli a mano.</li>
        <li><b>Immagini AI</b> (facoltative): prova virtuale su di te e manichino, da approvare.</li>
        <li><b>Pubblica e vendi</b>: salvi le foto in ordine, copi i testi e pubblichi dall'app Vinted. Poi registri offerte e vendita.</li></ol>`],
      ['Testi che vendono', `<ul class="check-list">
        <li><b>Titolo</b>: brand, tipo di capo, materiale o dettaglio, taglia, colore, condizione. Le prime parole contano di più. Niente emoji, massimo 80 caratteri.</li>
        <li><b>Descrizione</b>: in alto cosa è e come veste, poi scheda con misure in piano, condizioni oneste, abbinamenti e stagione, spedizione, e in fondo una riga di parole chiave. L'app resta entro 2.000 caratteri; se Vinted dovesse tagliare il testo, accorcia le parole chiave.</li>
        <li><b>Parole chiave</b>: solo termini che descrivono davvero il capo e solo il suo brand. Se citi altri brand, Vinted può nascondere l'annuncio.</li>
        <li>Niente frasi fatte ("imperdibile", "eleganza senza tempo", "bellissimo"): l'app le segnala in giallo.</li>
        <li>Se mancano misure trovi <code>[__ cm]</code>: misura il capo in piano e scrivi il numero, oppure completa la scheda Dati.</li>
        <li>Niente hashtag, link, numeri di telefono o nomi di altre piattaforme: l'app li segnala.</li>
        <li>Pubblica le bozze poche alla volta e con regolarità: Vinted distribuisce in proporzione gli articoli caricati tutti insieme.</li></ul>`],
      ['Usarla sul telefono', `<p>Apri l'indirizzo del tuo sito (quello di Netlify) nel browser del telefono, poi:</p>
        <ul class="check-list"><li><b>iPhone (Safari)</b>: tasto Condividi › "Aggiungi alla schermata Home".</li><li><b>Android (Chrome)</b>: menu ⋮ › "Installa app" o "Aggiungi a schermata Home".</li></ul>
        <p>Così si apre come un'app e il browser protegge meglio i dati. Ogni dispositivo ha il suo archivio: per spostare gli articoli usa Impostazioni › Backup (esporta su un dispositivo, ripristina sull'altro).</p>
        <p class="small muted">Sul telefono lo scontorno preciso richiede WebGPU e molta memoria: se non va, l'app usa lo scontorno di ripiego. Puoi anche preparare le foto sul PC e passare il backup al telefono solo per pubblicare.</p>`],
      ['Il sito: GitHub Pages', `<p>L'app è pubblicata da un repository GitHub con GitHub Pages: ogni modifica caricata nel ramo <code>main</code> va online da sola in un paio di minuti.</p>
        <ul class="check-list"><li>Attivazione (una volta): nel repository, Settings › Pages › Source "Deploy from a branch" › Branch <b>main</b>, cartella <b>/ (root)</b> › Save.</li>
        <li>Dopo un aggiornamento, se vedi ancora la versione vecchia, ricarica la pagina (il browser può tenerla in memoria qualche minuto).</li>
        <li>Il repository è pubblico: si vede il codice, non i tuoi dati, che restano nel browser.</li></ul>`],
      ['In alternativa: Netlify (gratis, senza GitHub)', `<ol class="check-list"><li>Sul PC apri <a href="https://app.netlify.com/drop" target="_blank" rel="noopener">app.netlify.com/drop</a>.</li>
        <li>Trascina nella pagina la cartella <code>VintedStudioWeb</code> (quella che contiene <code>index.html</code>).</li>
        <li>Netlify ti dà subito un indirizzo <code>https://….netlify.app</code>, protetto da una password temporanea. Subito dopo crea un account gratuito con la tua email e "rivendica" (claim) il sito: i siti non rivendicati vengono cancellati in poco tempo.</li>
        <li>In Site configuration puoi cambiare il nome (es. <code>vintedstudio-tuonome.netlify.app</code>).</li>
        <li>Per aggiornare l'app: nella pagina del sito, scheda Deploys, trascina la nuova cartella.</li></ol>
        <p class="small muted">I tuoi articoli non finiscono su Netlify: il sito contiene solo il programma. I dati restano nel browser di ogni dispositivo.</p>`],
      ['Foto che vendono (e niente contestazioni)', `<ul class="check-list"><li>Luce del giorno, niente flash; capo steso, intero e senza pieghe.</li><li>Copertina: capo intero, dritto, centrato.</li>
        <li>Una foto per ogni difetto, da vicino, e scrivilo nella descrizione.</li><li>Foto dell'etichetta di taglia e composizione.</li>
        <li>Controlla sempre "prima / dopo" nel report qualità: i bordi di pizzo, frange e pelo vanno verificati.</li>
        <li>Etichette, cartellini e dettagli da vicino restano con lo sfondo originale (solo luce e nitidezza). Se una foto è stata trattata nel modo sbagliato, usa il pulsante sulla foto: "Tieni originale" oppure "Scontorna".</li>
        <li>Pubblicati: quando hai messo l'articolo su Vinted premi "Segna come pubblicato" (sulla bozza o in alto nella sua scheda). Lo ritrovi in Articoli › Pubblicati: giorni online, prossimo ribasso ("Fatto: ora è …"), offerte, link per aprirlo su Vinted, visite e preferiti che copi dall'app Vinted.</li>
        <li>Immagini AI fedeli: Gemini deve COPIARE il capo dalle foto. Prima di ogni immagine gli chiedo di scrivere una riga con cosa vede (collo, chiusure, maniche, tessuto): se quella riga è sbagliata, ferma tutto e allega di nuovo le foto del capo. Con la chiave collegata l'app confronta ogni immagine con il capo vero e ti avvisa se è diverso.</li>
        <li>Immagini AI gratis con l'app Gemini: nella scheda "Immagini AI" usa "Tutte insieme, in una sola chat". Salvi le foto da allegare, copi le istruzioni, in Gemini scrivi "avanti" dopo ogni immagine, poi le importi tutte insieme e controlli quale è quale.</li>
        <li>Immagini AI in un tocco: nella scheda "Immagini AI" premi "Crea tutte" (manichino e prova su di te, fronte, lato e retro). Con Google AI Pro scrivi in Collegamenti il credito mensile: l'app tiene il conto di quanto usi.</li>
        <li>Ordine delle foto: copertina (il file che inizia con <code>1_</code>), manichino AI fronte/lato/retro, prova AI su di te fronte/lato/retro, altre foto del capo, indossate vere, etichette e dettagli, misure. Vinted accetta fino a 20 foto. Con la stella scegli tu la copertina.</li>
        <li>Foto girate: l'app legge l'orientamento del telefono; con Gemini collegato controlla anche se una foto è di lato o capovolta. Puoi sempre girarla tu con il pulsante ${icon('rotate')} (ogni tocco = 90°).</li>
        <li>Foto storte di pochi gradi: si raddrizzano da sole solo se nella foto ci sono linee nette (pavimento, parete, porta, bordo del capo). I bordi vuoti vengono ritagliati.</li>
        <li>Colore fedele: la luce si regola sul bianco dello sfondo (lenzuolo, cartoncino, parete chiara), mai sul capo. Un capo nero resta nero.</li>
        <li>Pelucchi: sui capi scuri l'app toglie solo pelucchi e fili chiari isolati. Non tocca etichette e dettagli, né i capi con pilling, macchie o buchi dichiarati tra i difetti, né i tessuti con puntini, righe, impunture chiare o riflessi. Controlla sempre "prima / dopo".</li></ul>`],
      ['Prezzo: come leggerlo', `<p><b>Pubblica a</b> include un piccolo margine per le offerte. <b>Obiettivo</b> è quanto vuoi incassare; <b>minimo</b> è sotto cui non scendere. Il piano ribassi ti dice quando abbassare.</p>
        <p class="small muted">Gli annunci in vendita costano più dei prezzi a cui si vende davvero: per questo si applica una correzione (×0,88 all'inizio), che dopo 10 vendite registrate si calibra sui tuoi dati.</p>`],
      ['Importare una cartella (anche da Google Drive)', `<p>Dal computer: <b>Articoli › Importa cartella</b>. Ogni sottocartella diventa una bozza, con lo sfondo già fatto. Scrivi il costo d'acquisto nel nome della cartella (per esempio <code>maglione zara 5€</code>); metti le foto indossate in una cartella <code>indossate</code> o chiamale <code>ind…</code>.</p>
        <p>Per usare Google Drive installa <b>Google Drive per desktop</b>: la cartella del Drive compare sul PC e la scegli da lì. Le cartelle già importate vengono riconosciute.</p>
        <p class="small muted">Non funziona da telefono: il browser dell'iPhone non permette di scegliere cartelle intere.</p>`],
      ['Immagini AI senza pagare', `<p>Via API Google fa pagare tutte le immagini. Gratis puoi usare l'app Gemini a mano: nella scheda <b>Immagini AI</b> di un articolo, riquadro "Gratis con l'app Gemini", scegli cosa generare, salvi le foto da allegare, copi le istruzioni, generi in Gemini e importi il risultato. Poi lo approvi come le altre e l'annuncio lo dichiara.</p>
        <p class="small muted">Qualità più bassa (spesso 1K) e limiti giornalieri decisi da Google. Controlla sempre volto, tatuaggi e capo prima di approvare.</p>`],
      ['Offerte', `<p>Nella scheda "Pubblica e vendi" scrivi l'importo ricevuto: ti dico se accettare, rilanciare (e a quanto) o rifiutare con una controproposta.</p>`],
      ['Spedizione senza sorprese', `<ul class="check-list"><li>Prima di imballare: foto e breve video del capo da ogni lato, difetti compresi.</li><li>Video continuo dell'imballaggio fino alla chiusura del pacco.</li>
        <li>Foto del pacco con l'etichetta di spedizione. Conserva tutto finché la vendita è chiusa.</li></ul>`],
      ['DAC7 e fisco', `<p>Superate 30 vendite o 2.000 € in un anno, Vinted comunica i tuoi dati all'Agenzia delle Entrate. Non è una tassa: vendere le proprie cose usate di norma non genera reddito, mentre il reselling abituale può essere attività commerciale. Per il tuo caso chiedi a un commercialista.</p>
        <p>Attenzione anche alle regole di Vinted: i profili privati sono pensati per vendere le proprie cose; chi compra per rivendere in modo abituale dovrebbe valutare un profilo professionale (Vinted Pro).</p>`],
      ['Privacy: dove finiscono i dati', `<ul class="check-list"><li>Articoli, foto, vendite e chiave: solo nel browser di questo dispositivo.</li><li>Elaborazione degli sfondi: nel browser, le foto non escono.</li>
        <li>Gemini: ricevono le foto solo quando usi una funzione AI (le tue 3 foto, le foto del capo, gli screenshot).</li><li>Il primo uso scarica dal web il motore di calcolo e il modello di scontorno (CDN jsDelivr e Hugging Face).</li></ul>`],
      ['Limiti onesti', `<ul class="check-list"><li>Le immagini AI sono ricostruzioni: nessun modello garantisce al 100% viso, tatuaggi e vestibilità identici. Approva solo dopo il confronto e lasciale dichiarate.</li>
        <li>Lo scontorno può sbagliare su pizzo, frange, pelo e trasparenze: controlla il "prima / dopo".</li>
        <li>I prezzi dipendono dagli articoli simili che inserisci: se sono pochi o diversi, l'affidabilità è bassa e te lo dico.</li>
        <li>Se cancelli i dati del browser perdi gli articoli: fai backup.</li></ul>`],
    ];
    main.innerHTML = `<h1>Guida</h1><p class="muted">Tutto quello che serve, in breve. Il pulsante <b>Tutorial</b> in alto ti guida pagina per pagina.</p>
      ${sez.map(([t, h], i) => `<details class="acc" ${i === 0 ? 'open' : ''} data-tour="g${i}"><summary>${t}</summary><div>${h}</div></details>`).join('')}
      <p class="small muted" style="margin-top:16px">Vinted Studio · versione web ${esc(V.VERSIONE || '')}</p>`;
    return { chiave: 'guida', tour: [
      { sel: '[data-tour=g0]', title: 'Guida', text: 'Apri una sezione per leggerla. Qui trovi anche come pubblicare il sito su Netlify e come installarlo sul telefono.' },
    ] };
  };
})(self);
