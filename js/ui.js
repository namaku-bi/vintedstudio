/* Vinted Studio — pezzi d'interfaccia: icone, messaggi, finestre, barra lavori, tutorial, copia, condivisione. */
(function (g) {
  'use strict';
  const P = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6"/><path d="M12 17h.01"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.6L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.6L20 16"/><path d="M20 20v-4h-4"/>',
    hanger: '<path d="M12 7.5a2 2 0 1 1 2-2"/><path d="M12 7.5v1.5L3 15.5a1.5 1.5 0 0 0 .9 2.7h16.2a1.5 1.5 0 0 0 .9-2.7L12 9"/>',
    share: '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    rotate: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4h-4"/>',
    tag: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8a1.5 1.5 0 0 1 0 2.1l-6.9 6.9a1.5 1.5 0 0 1-2.1 0z"/><circle cx="8" cy="8" r="1.4"/>',
    cut: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5 20 17M8 16.5 20 7"/>',
  };
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => [...(el || document).querySelectorAll(sel)];
  const icone = el => $$('[data-i]', el).forEach(e => { if (!e.firstChild) e.innerHTML = icon(e.dataset.i); });

  function toast(msg, tipo = 'ok', ms) {
    const box = $('#toasts'), d = document.createElement('div');
    d.className = tipo; d.textContent = msg; box.appendChild(d);
    while (box.children.length > 3) box.firstChild.remove(); // al massimo 3 messaggi insieme
    setTimeout(() => d.remove(), ms || (tipo === 'bad' ? 9000 : 4500));
  }

  /** finestra di dialogo; restituisce il valore del pulsante premuto (o null) */
  function finestra(html, bottoni) {
    return new Promise(res => {
      const d = document.createElement('dialog'); d.className = 'modal';
      d.innerHTML = `<div class="mb">${html}</div><div class="mf">${bottoni.map((b, i) => `<button class="btn ${b.cls || ''}" data-k="${i}" type="button">${esc(b.t)}</button>`).join('')}</div>`;
      document.body.appendChild(d);
      let val = null;
      d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { val = bottoni[+b.dataset.k].v; d.close(); });
      d.addEventListener('close', () => { d.remove(); res(val); });
      d.showModal();
      const p = d.querySelector('.mf .btn:last-child'); if (p) p.focus();
    });
  }
  const conferma = (titolo, testo, ok = 'Sì', pericolo) => finestra(`<h2>${esc(titolo)}</h2><p>${testo}</p>`,
    [{ t: 'Annulla', v: false, cls: 'ghost' }, { t: ok, v: true, cls: pericolo ? 'bad' : '' }]);

  function lightbox(src, alt) {
    const d = document.createElement('dialog'); d.className = 'lb';
    d.innerHTML = `<button class="btn sec icon x" type="button" aria-label="Chiudi">${icon('x')}</button><img alt="${esc(alt || '')}">`;
    d.querySelector('img').src = src;
    document.body.appendChild(d);
    d.onclick = () => d.close();
    d.addEventListener('close', () => d.remove());
    d.showModal();
  }

  // ---------------------------------------------------------------- barra dei lavori
  const job = {
    attivo: false, ctrl: null,
    inizia(testo, annullabile) {
      this.attivo = true; this.ctrl = annullabile ? new AbortController() : null;
      const bar = $('#jobbar');
      bar.style.display = 'block'; bar.style.background = ''; bar.style.color = '';
      bar.innerHTML = `<div class="row"><span id="jb-t" style="flex:1"></span>${annullabile ? '<button class="btn ghost sm" id="jb-x" type="button">Annulla</button>' : ''}</div><div class="pbar"><i id="jb-p"></i></div>`;
      if (annullabile) $('#jb-x').onclick = () => { this.ctrl.abort(); $('#jb-t').textContent = 'Annullo…'; };
      this.passo(testo, null);
      return this.ctrl ? this.ctrl.signal : null;
    },
    passo(testo, frazione) {
      const t = $('#jb-t'), p = $('#jb-p'); if (!t) return;
      t.textContent = '⏳ ' + testo;
      p.parentElement.style.display = frazione === null || frazione === undefined ? 'none' : 'block';
      if (frazione !== null && frazione !== undefined) p.style.width = Math.round(Math.max(0, Math.min(1, frazione)) * 100) + '%';
    },
    fine(msg, ok = true) {
      this.attivo = false; this.ctrl = null;
      const bar = $('#jobbar');
      bar.innerHTML = esc((ok ? '✓ ' : '⚠ ') + msg);
      bar.style.background = ok ? 'var(--ok)' : 'var(--bad)'; bar.style.color = '#fff';
      clearTimeout(this._t); this._t = setTimeout(() => { if (!this.attivo) bar.style.display = 'none'; }, ok ? 3500 : 9000);
    },
  };
  addEventListener('beforeunload', e => { if (job.attivo) { e.preventDefault(); e.returnValue = ''; } });

  // ---------------------------------------------------------------- copia e condivisione
  function copia(testo, btn) {
    const ok = () => { if (!btn) return; const lab = btn.dataset.l || btn.innerHTML; btn.dataset.l = lab; btn.textContent = 'Copiato ✓'; setTimeout(() => btn.innerHTML = lab, 1600); };
    const ripiego = () => {
      const ta = document.createElement('textarea'); ta.value = testo; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('Copia non riuscita: seleziona il testo e copialo a mano.', 'warn'); } ta.remove();
    };
    if (navigator.clipboard && g.isSecureContext) navigator.clipboard.writeText(testo).then(ok, ripiego); else ripiego();
  }

  function scarica(blob, nome) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 20000);
  }

  const puoCondividere = files => !!(navigator.canShare && navigator.share && navigator.canShare({ files }));
  async function condividi(files, titolo) {
    if (!puoCondividere(files)) return 'no';
    try { await navigator.share({ files, title: titolo }); return 'ok'; }
    catch (e) { return e.name === 'AbortError' ? 'annullato' : 'errore:' + e.message; }
  }

  // ---------------------------------------------------------------- URL temporanei delle immagini
  let urls = [];
  const url = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
  const liberaUrl = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };

  // ---------------------------------------------------------------- tema
  const root = document.documentElement;
  const scuro = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  function aggiornaTema() {
    $$('.i-sun').forEach(e => e.style.display = scuro() ? 'inline-flex' : 'none');
    $$('.i-moon').forEach(e => e.style.display = scuro() ? 'none' : 'inline-flex');
    $$('meta[name=theme-color]').forEach(m => { if (root.dataset.theme) { m.content = scuro() ? '#1b1917' : '#f2ede5'; m.removeAttribute('media'); } });
  }
  function cambiaTema() {
    root.classList.add('senza-transizioni'); // cambio netto, senza colori intermedi
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('senza-transizioni')));
    root.dataset.theme = scuro() ? 'light' : 'dark';
    try { localStorage.setItem('vs_tema', root.dataset.theme); } catch (e) {}
    aggiornaTema();
  }

  // ---------------------------------------------------------------- tutorial guidato
  const Tour = (() => {
    let steps = [], i = 0, veil, hole, tip, chiave = '';
    const target = s => {
      if (!s.sel) return null;
      const e = document.querySelector(s.sel); if (!e) return null;
      const r = e.getBoundingClientRect(); return (r.width || r.height) ? e : null;
    };
    const place = () => {
      if (!tip) return;
      const s = steps[i], e = target(s), pad = 8, vw = innerWidth, vh = innerHeight;
      if (!e) {
        Object.assign(hole.style, { left: vw / 2 + 'px', top: vh / 2 + 'px', width: '0px', height: '0px', outlineWidth: '0' });
        Object.assign(tip.style, { left: Math.max(12, (vw - tip.offsetWidth) / 2) + 'px', top: Math.max(12, (vh - tip.offsetHeight) / 2) + 'px' });
        return;
      }
      const r = e.getBoundingClientRect();
      Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px', outlineWidth: '2px' });
      const tw = tip.offsetWidth, th = tip.offsetHeight, gap = pad + 12;
      let top, left;
      if (r.bottom + gap + th <= vh - 12) { top = r.bottom + gap; left = r.left; }
      else if (r.top - gap - th >= 12) { top = r.top - gap - th; left = r.left; }
      else if (r.right + gap + tw <= vw - 12) { left = r.right + gap; top = Math.max(12, Math.min(r.top, vh - th - 12)); }
      else if (r.left - gap - tw >= 12) { left = r.left - gap - tw; top = Math.max(12, Math.min(r.top, vh - th - 12)); }
      else { top = vh - th - 16; left = (vw - tw) / 2; }
      left = Math.min(Math.max(12, left), vw - tw - 12);
      Object.assign(tip.style, { left: left + 'px', top: top + 'px' });
    };
    const show = () => {
      const s = steps[i];
      if (s.tab && g.vsTab) g.vsTab(s.tab);
      const e = target(s);
      if (e) e.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const dots = steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
      tip.innerHTML = `<h4>${s.title}</h4><p>${s.text}</p>
        <div class="spread"><div class="dots">${dots}</div><div class="row">
        <button class="btn ghost sm" data-a="end">Chiudi</button>
        ${i > 0 ? '<button class="btn sec sm" data-a="prev">Indietro</button>' : ''}
        <button class="btn sm" data-a="next">${i === steps.length - 1 ? 'Fine' : 'Avanti'}</button></div></div>`;
      tip.querySelectorAll('button').forEach(b => b.onclick = () => ({ end, prev, next })[b.dataset.a]());
      setTimeout(place, 340); place();
      tip.querySelector('[data-a=next]').focus({ preventScroll: true });
    };
    const next = () => { if (i < steps.length - 1) { i++; show(); } else end(); };
    const prev = () => { if (i > 0) { i--; show(); } };
    const key = ev => { if (ev.key === 'Escape') end(); if (ev.key === 'ArrowRight') next(); if (ev.key === 'ArrowLeft') prev(); };
    const end = () => {
      [veil, hole, tip].forEach(x => x && x.remove()); veil = hole = tip = null;
      document.removeEventListener('keydown', key); removeEventListener('resize', place); removeEventListener('scroll', place, true);
      try { localStorage.setItem('vs_tour_' + chiave, '1'); } catch (e) {}
    };
    const start = (list, k) => {
      if (tip) end();
      chiave = k || 'x';
      steps = (list || []).filter(s => !s.sel || s.tab || document.querySelector(s.sel));
      if (!steps.length) return;
      i = 0;
      const mk = c => { const d = document.createElement('div'); d.className = c; document.body.appendChild(d); return d; };
      veil = mk('tour-veil'); hole = mk('tour-hole'); tip = mk('tour-tip');
      veil.onclick = end;
      document.addEventListener('keydown', key); addEventListener('resize', place); addEventListener('scroll', place, true);
      show();
    };
    const attivo = () => !!tip;
    return { start, end: () => tip && end(), attivo };
  })();

  /** alla prima visita di una pagina propone il tour (una volta sola) */
  function proponiTour(k, steps) {
    let visto = '1';
    try { visto = localStorage.getItem('vs_tour_' + k); } catch (e) {}
    const vecchio = document.querySelector('.toast'); if (vecchio) vecchio.remove();
    if (visto || !steps.length) return;
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = '<b>Prima volta su questa pagina?</b><p class="small muted" style="margin:6px 0 12px">Un tour di un minuto ti mostra cosa fare. Lo ritrovi sempre col pulsante "Tutorial" in alto.</p><div class="row"><button class="btn sm" data-a="si" type="button">Fai il tour</button><button class="btn ghost sm" data-a="no" type="button">No, grazie</button></div>';
    document.body.appendChild(t);
    t.querySelector('[data-a=si]').onclick = () => { t.remove(); Tour.start(steps, k); };
    t.querySelector('[data-a=no]').onclick = () => { t.remove(); try { localStorage.setItem('vs_tour_' + k, '1'); } catch (e) {} };
  }

  g.UI = { icon, esc, $, $$, icone, toast, finestra, conferma, lightbox, job, copia, scarica, condividi, puoCondividere, url, liberaUrl, aggiornaTema, cambiaTema, Tour, proponiTour };
})(self);
