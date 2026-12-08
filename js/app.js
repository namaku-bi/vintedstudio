/* Vinted Studio — avvio, menu e navigazione tra le pagine. */
(function (g) {
  'use strict';
  const { icon, $, $$ } = UI;
  const V = g.V;
  V.VERSIONE = '1.2.0';

  const MENU = [
    ['', 'home', 'Articoli', 'Articoli'], ['nuovo', 'plus', 'Nuovo articolo', 'Nuovo'], ['collegamenti', 'link', 'Collegamenti', 'Collega'],
    ['impostazioni', 'gear', 'Impostazioni', 'Impostaz.'], ['guida', 'book', 'Guida', 'Guida'],
  ];
  const PAGINE = { '': V.home, nuovo: V.nuovo, importa: V.importa, articolo: V.articolo, collegamenti: V.collegamenti, impostazioni: V.impostazioni, guida: V.guida };
  let corrente = {};

  function menu() {
    $('#nav').innerHTML = MENU.map(([k, i, l]) => `<a href="#/${k}" data-r="${k}" ${k === '' ? 'data-tour="menu"' : ''}>${icon(i)} ${l}</a>`).join('');
    $('#tabbar').innerHTML = MENU.map(([k, i, , c]) => `<a href="#/${k}" data-r="${k}" ${k === '' ? 'data-tour="menu-m"' : ''}>${icon(i)}<span>${c}</span></a>`).join('');
  }

  async function vai() {
    const parti = location.hash.replace(/^#\/?/, '').split('/').filter((x, i) => i === 0 || x);
    let nome = parti[0] || '';
    if (!PAGINE[nome]) nome = '';
    const t = ++V.token;
    UI.Tour.end();
    V.articoloAperto = null; V.aggiornaArticolo = null; g.vsTab = null;
    $$('[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === (nome === 'articolo' ? '' : nome)));
    $('#crumb').innerHTML = nome === 'articolo' ? `<a href="#/">Articoli</a> / #${UI.esc(parti[1] || '')}` : nome === 'importa' ? '<a href="#/">Articoli</a> / Importa cartella' : UI.esc((MENU.find(m => m[0] === nome) || MENU[0])[2]);
    // contenitore nuovo a ogni cambio pagina: se una pagina precedente finisce di caricarsi in ritardo,
    // scrive nel contenitore vecchio (staccato) e non sopra la pagina aperta adesso
    const vecchio = $('#main'), main = vecchio.cloneNode(false);
    vecchio.replaceWith(main);
    const scroll = sessionStorage.getItem('vs_scroll_' + location.hash);
    UI.liberaUrl();
    try {
      main.innerHTML = '';
      const r = await PAGINE[nome](main, parti.slice(1), t);
      if (t !== V.token) return;
      corrente = r || {};
      UI.icone(main);
      // il tour su desktop punta al menu laterale, su telefono alla barra in basso
      if (corrente.tour) corrente.tour.forEach(s => { if (s.sel === '[data-tour=menu]' && matchMedia('(max-width: 900px)').matches) s.sel = '[data-tour=menu-m]'; });
      if (scroll && nome !== 'articolo') scrollTo(0, +scroll); else scrollTo(0, 0);
      if (corrente.tour && !UI.job.attivo) UI.proponiTour(corrente.chiave, corrente.tour);
    } catch (e) {
      console.error(e);
      main.innerHTML = `<div class="card"><h2>Qualcosa non ha funzionato</h2><p class="muted">${UI.esc(e.message || e)}</p><a class="btn" href="#/">Torna agli articoli</a></div>`;
    }
  }
  V.ricarica = () => { sessionStorage.setItem('vs_scroll_' + location.hash, String(scrollY)); vai(); };
  addEventListener('hashchange', () => vai());

  async function avvio() {
    UI.icone(document);
    menu();
    UI.aggiornaTema();
    $('#tema').onclick = UI.cambiaTema;
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', UI.aggiornaTema);
    $('#aiuto').onclick = () => { if (corrente.tour) UI.Tour.start(corrente.tour, corrente.chiave); };
    $('#side-foot').innerHTML = `Versione web ${V.VERSIONE}<br>I dati restano in questo browser.`;
    if (!g.indexedDB) { $('#main').innerHTML = '<div class="card"><h2>Browser non supportato</h2><p>Serve un browser aggiornato (Chrome, Edge, Safari o Firefox) e la navigazione non in incognito.</p></div>'; return; }
    try { await DB.apri(); }
    catch (e) { $('#main').innerHTML = `<div class="card"><h2>Archivio non disponibile</h2><p>${UI.esc(e.message)}</p><p class="small muted">In navigazione privata alcuni browser bloccano l'archivio: apri l'app in una finestra normale.</p></div>`; return; }
    if (!location.hash) history.replaceState(null, '', '#/');
    vai();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    if (location.protocol === 'file:') UI.toast('Stai aprendo il file direttamente dal disco: alcune funzioni (modello, condivisione) richiedono il sito pubblicato su HTTPS.', 'warn', 12000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvio); else avvio();
})(self);
