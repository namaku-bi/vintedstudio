/* Vinted Studio — collegamento al TUO account Gemini (Nano Banana) direttamente dal browser.
   La chiave API resta salvata solo su questo dispositivo e viene inviata solo a Google. */
(function (g) {
  'use strict';
  const BASE = 'https://generativelanguage.googleapis.com/v1beta';

  const MODELLI = {
    'gemini-3-pro-image': { nome: 'Nano Banana Pro', riserva: ['gemini-3-pro-image-preview'], nota: 'qualità massima, segue meglio istruzioni complesse come la vestibilità' },
    'gemini-nano-banana-2.1': { nome: 'Nano Banana 2.1', riserva: ['gemini-3.1-flash-image'], nota: 'più veloce ed economico (sostituisce Nano Banana 2, dismesso da Google)' },
  };
  // modelli di testo (lettura etichette e screenshot), dal più recente: si usa il primo disponibile
  const TESTO = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash', 'gemini-2.5-flash'];
  const unici = a => a.filter((x, i) => x && a.indexOf(x) === i);
  const nomeModello = id => (MODELLI[id] || {}).nome || Object.keys(MODELLI).filter(k => (MODELLI[k].riserva || []).includes(id)).map(k => MODELLI[k].nome)[0] || id;
  // prezzi verificati (USD per immagine generata): Nano Banana Pro 0,134 $ fino a 2K, 0,24 $ in 4K
  // dollari per immagine, listino Gemini API (Standard): Nano Banana Pro 0,134 $ fino a 2K e 0,24 $ in 4K
  const COSTI = { 'gemini-3-pro-image': { '1K': 0.134, '2K': 0.134, '4K': 0.24 }, 'gemini-nano-banana-2.1': { '1K': 0.0336, '2K': 0.0504, '4K': 0.1134 } };

  class ErroreAI extends Error {}

  function base(cfg) { return (cfg.api_base || BASE).replace(/\/$/, ''); }

  async function blobBase64(blob) {
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  }

  /** immagine ridimensionata (lato lungo max) in JPEG, come parte della richiesta */
  async function parteImmagine(blob, lato = 2048) {
    let bmp; try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) { bmp = await createImageBitmap(blob); }
    const s = Math.min(1, lato / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h); bmp.close && bmp.close();
    const jpg = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
    return { inlineData: { mimeType: 'image/jpeg', data: await blobBase64(jpg) } };
  }
  const parteTesto = t => ({ text: t });

  const attesa = ms => new Promise(r => setTimeout(r, ms));

  async function genera(cfg, modelli, parti, genConfig, opz = {}) {
    const key = String(cfg.gemini_api_key || '').trim();
    if (!key) throw new ErroreAI('Manca la chiave Gemini: inseriscila in Collegamenti.');
    const corpo = JSON.stringify({ contents: [{ role: 'user', parts: parti }], generationConfig: genConfig });
    let ultimo = '';
    for (const m of modelli.filter(Boolean)) {
      for (let t = 0; t < (opz.tentativi || 3); t++) {
        let r;
        try {
          r = await fetch(`${base(cfg)}/models/${encodeURIComponent(m)}:generateContent`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: corpo, signal: opz.signal });
        } catch (e) {
          if (e.name === 'AbortError') throw new ErroreAI('Annullato.');
          ultimo = 'Connessione con Google non riuscita: controlla internet.'; await attesa(2000 * (t + 1)); continue;
        }
        const testo = await r.text();
        if (r.status === 404) { ultimo = `Il modello "${m}" non è disponibile per la tua chiave.`; break; }
        if (r.status === 429 && /limit: 0|free_tier|FreeTier/i.test(testo))
          throw new ErroreAI(`Il modello "${m}" non è incluso nel piano gratuito della tua chiave (limite 0). Attiva la fatturazione del progetto su Google AI Studio (con Google AI Pro/Ultra puoi usare i crediti Cloud mensili) oppure scegli un altro modello.`);
        if ([429, 500, 502, 503, 504].includes(r.status)) { ultimo = `Google è occupato o hai raggiunto un limite (${r.status}).`; await attesa(4000 * (t + 1)); continue; }
        if ([400, 401, 403].includes(r.status)) {
          let msg = testo.slice(0, 300); try { msg = JSON.parse(testo).error.message; } catch (e) {}
          throw new ErroreAI(`Google ha rifiutato la richiesta (${r.status}): ${msg}`);
        }
        if (!r.ok) { ultimo = `Errore ${r.status}.`; continue; }
        const dati = JSON.parse(testo); dati._modello = m; return dati;
      }
    }
    throw new ErroreAI(ultimo || 'Generazione non riuscita.');
  }

  function estrai(dati) {
    const fb = dati.promptFeedback || {};
    if (fb.blockReason) throw new ErroreAI(`Richiesta bloccata dai filtri di Google (${fb.blockReason}).`);
    const c = (dati.candidates || [])[0];
    if (!c) throw new ErroreAI('Google non ha restituito risultati.');
    const imm = [], testi = [];
    for (const p of ((c.content || {}).parts || [])) {
      const d = p.inlineData || p.inline_data;
      if (d && d.data) imm.push(d);
      else if (p.text && !p.thought) testi.push(p.text);
    }
    if (!imm.length && c.finishReason && !['STOP', 'MAX_TOKENS'].includes(c.finishReason))
      throw new ErroreAI(`Immagine non generata (motivo: ${c.finishReason}). ${testi.join(' ').slice(0, 200)}`);
    return { imm, testo: testi.join('\n') };
  }

  function b64Blob(d) {
    const bin = atob(d.data), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Blob([u], { type: d.mimeType || d.mime_type || 'image/png' });
  }

  async function generaImmagine(cfg, parti, aspetto = '3:4', opz = {}) {
    const mid = cfg.modello_immagini || 'gemini-3-pro-image';
    const modelli = [mid, ...((MODELLI[mid] || {}).riserva || [])];
    const dati = await genera(cfg, modelli, parti, { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: aspetto, imageSize: opz.risoluzione || cfg.risoluzione_ai || '2K' } }, opz);
    const { imm, testo } = estrai(dati);
    if (!imm.length) throw new ErroreAI('Il modello ha risposto senza immagine: ' + testo.slice(0, 200));
    return { blob: b64Blob(imm[imm.length - 1]), testo, modello: dati._modello };
  }

  async function generaJSON(cfg, parti, gen) {
    const dati = await genera(cfg, unici([cfg.modello_testo, ...TESTO]), parti, Object.assign({ responseMimeType: 'application/json', temperature: 0.1 }, gen || {}));
    let t = estrai(dati).testo.trim().replace(/^```json/, '').replace(/```$/, '').trim();
    try { return JSON.parse(t); } catch (e) { throw new ErroreAI('Risposta non leggibile dal modello.'); }
  }

  async function elencoModelli(cfg) {
    const key = String(cfg.gemini_api_key || '').trim();
    if (!key) throw new ErroreAI('Manca la chiave.');
    let r;
    try { r = await fetch(`${base(cfg)}/models?pageSize=1000`, { headers: { 'x-goog-api-key': key } }); }
    catch (e) { throw new ErroreAI('Nessuna connessione con Google.'); }
    const testo = await r.text();
    if ([400, 401, 403].includes(r.status)) { let msg = ''; try { msg = JSON.parse(testo).error.message; } catch (e) {} throw new ErroreAI('Chiave non valida o non abilitata. ' + msg); }
    if (!r.ok) throw new ErroreAI(`Risposta inattesa da Google (${r.status}).`);
    return (JSON.parse(testo).models || []).filter(m => (m.supportedGenerationMethods || ['generateContent']).includes('generateContent')).map(m => String(m.name).replace(/^models\//, ''));
  }

  /** verifica la chiave: quali modelli Nano Banana e quale modello di testo puoi usare */
  async function prova(cfg) {
    const nomi = await elencoModelli(cfg), disp = {};
    for (const [id, info] of Object.entries(MODELLI)) disp[id] = nomi.includes(id) || info.riserva.some(r => nomi.includes(r));
    // altri modelli di immagini presenti sulla tua chiave (per esempio versioni uscite dopo questa app)
    const altriImmagine = nomi.filter(n => /image|banana/i.test(n) && !/imagen|embedding|lite/i.test(n) && !MODELLI[n] && !Object.values(MODELLI).some(m => m.riserva.includes(n)));
    const testo = TESTO.find(t => nomi.includes(t)) || nomi.find(n => /^gemini-.*flash$/.test(n) && !/image|lite|live|tts|audio/.test(n)) || '';
    let testoOk = false, testoMsg = '';
    if (testo) {
      try { await genera(cfg, [testo], [parteTesto('Rispondi solo: ok')], { temperature: 0 }, { tentativi: 1 }); testoOk = true; }
      catch (e) { testoMsg = e.message; }
    } else testoMsg = 'Nessun modello di testo adatto trovato sulla tua chiave.';
    return { ok: true, modelli: disp, altriImmagine, testo, testoOk, testoMsg, n: nomi.length };
  }

  function costo(cfg, nOut, nIn) {
    const t = COSTI[cfg.modello_immagini]; if (!t) return null;
    const o = t[cfg.risoluzione_ai || '2K']; if (o === undefined) return null;
    return Math.round(nOut * (o + nIn * 0.0011) * 100) / 100;
  }

  // ------------------------------------------------------------- prompt
  const VISTE = {
    fronte: 'FRONT view: she faces the camera directly, arms relaxed at her sides.',
    lato: 'SIDE view: true 90-degree profile (her left side towards the camera), standing naturally.',
    retro: 'BACK view: she faces away from the camera; her face is not visible.',
  };
  const SCENA_PARQUET = 'SCENE (match the scene reference image exactly): light grey wooden parquet floor, plain off-white wall, white skirting board, bright soft diffuse daylight, realistic soft shadow on the floor. No props, no furniture, no text, no logos, no watermark. Real smartphone/camera photo look, natural colours, no beauty filter.';
  const SCENA_BIANCO = 'SCENE (match the scene reference image exactly): seamless clean white photo studio (white wall and white floor, no visible corner line), bright soft diffuse light, realistic soft shadow on the floor under the subject. No props, no furniture, no text, no logos, no watermark. Real camera photo look, natural colours, no beauty filter.';
  const SCENA = sf => sf === 'parquet' ? SCENA_PARQUET : SCENA_BIANCO;
  const n = v => (VS.n ? VS.n(v) : v);

  // il capo si COPIA dalle foto: il testo serve solo a riconoscerlo (un testo come "maglioncino grigio Zara" da solo fa inventare un capo "tipico")
  function bloccoCapo(item, vest) {
    const difetti = String(item.difetti || '').trim(), fit = vest && vest.en.length ? vest.en.join('; ') : '', sch = item._scheda_en;
    const r = ['GARMENT: copy it EXACTLY from the garment photos. The photos are the only source of truth.',
      '- It must be the very same garment as in the garment photos: same silhouette, collar/neckline type, closures (or no closures: never add zips, buttons, snaps or plackets that are not in the photos), sleeves and cuffs, hem, length, fabric and knit/weave texture, colour, print, logo and seams. Do not redesign it and do not replace it with a similar or more typical garment.'];
    if (sch) r.push(`- What the garment photos show (checked description): ${sch}.`);
    r.push(`- Text hint only, the photos win if anything differs: ${item.tipo || VS.cat(item.categoria)[0]}${item.marca ? ', brand ' + item.marca : ''}${item.colore ? ', colour ' + item.colore : ''}${item.taglia ? ', size label ' + item.taglia : ''}.`);
    r.push('- Show its REAL condition, do not make it look new.' + (difetti ? ` Visible defects that must remain visible: ${difetti.replace(/\n+/g, '; ')}.` : ''));
    if (fit) r.push(`- FIT computed from the real measurements (render it honestly, do NOT tailor the garment to flatter the body): ${fit}.`);
    return r.join('\n');
  }

  function promptProva(item, vest, prof, vista, nRif, nCapo, sfondo) {
    return [
      'Create ONE photorealistic, honest photo for a second-hand clothing listing.',
      `Show the SAME real woman from the person reference images (images 1-${nRif}) wearing the garment from the garment images (images ${nRif + 1}-${nRif + nCapo}).`,
      '', 'IDENTITY (highest priority, must be preserved exactly):',
      '- Same face and facial features, skin tone and skin texture, hair colour/length/style, body shape, proportions and weight as in the person references. Do not slim, reshape, beautify, smooth skin, change age or change body proportions.',
      '- TATTOOS: reproduce every tattoo visible from this viewpoint in the references, same position, size, design and colour. Never add tattoos that are not in the references and never remove existing ones. If the garment covers a tattoo area, it is simply hidden.',
      `- Body data: height ${n(prof.altezza_cm || 163)} cm, weight ${n(prof.peso_kg || 59)} kg, usual size ${prof.taglia || 'S/M'}.`,
      '- Keep the rest of her outfit neutral and as in the references (simple basics), shoes neutral.',
      '', bloccoCapo(item, vest), '',
      `POSE AND FRAMING: ${VISTE[vista]} Full body from head to feet in frame (for the back view the head is seen from behind), camera at chest height, natural relaxed pose, no fashion posing.`,
      SCENA(sfondo), 'Output: a single portrait 3:4 photo. No collage, no split screen, no text.',
    ].join('\n');
  }

  const MANICHINI = {
    intero: 'a full-body white matte female display mannequin with a curvy figure (full bust, defined waist, wide rounded hips), standing on a discreet base, head without face details',
    busto: 'a white matte female dress-form torso (from neck to upper thighs) with a curvy figure (full bust, defined waist, wide hips), on a slim stand, no head, no arms',
    testa: 'a white matte female mannequin head with neck and shoulders, smooth featureless face',
  };
  const INQ_MAN = {
    fronte: 'FRAMING: front view, the whole mannequin and garment visible and centred, camera at mid height.',
    lato: 'FRAMING: side view, a true 90-degree profile of the mannequin (its left side towards the camera), the whole mannequin and garment visible and centred, camera at mid height. Show sleeves, side seams and length exactly as in the garment photos.',
    retro: 'FRAMING: back view, the mannequin seen from behind, the whole mannequin and garment visible and centred, camera at mid height. Reproduce the BACK of the garment only from the garment photos that show it. If no photo shows the back, keep the back plain and do NOT add prints, logos, pockets, zips or any detail you cannot see.',
  };
  const INQ_MAN_IT = {
    fronte: 'INQUADRATURA: vista frontale, manichino e capo interi, visibili e centrati, fotocamera a metà altezza.',
    lato: 'INQUADRATURA: vista di profilo, laterale vera a 90 gradi (il lato sinistro del manichino verso la fotocamera), manichino e capo interi e centrati, fotocamera a metà altezza. Maniche, cuciture laterali e lunghezza esattamente come nelle foto del capo.',
    retro: 'INQUADRATURA: vista da dietro, il manichino visto di schiena, manichino e capo interi e centrati, fotocamera a metà altezza. Riproduci il RETRO del capo solo dalle foto che lo mostrano. Se nessuna foto mostra il retro, lascialo semplice e NON aggiungere stampe, loghi, tasche, zip o dettagli che non vedi.',
  };
  function promptManichino(item, vest, tipo, nCapo, mm, sfondo, vista) {
    return [
      'Create ONE photorealistic, honest product photo for a second-hand clothing listing.',
      `Put the garment from the garment images (images 1-${nCapo}) on ${MANICHINI[tipo]}.`,
      `Mannequin measurements: bust ${n(mm.busto)} cm, waist ${n(mm.vita)} cm, hips ${n(mm.fianchi)} cm. The garment must drape according to its real measurements on this mannequin (do not resize the garment to fit).`,
      '', bloccoCapo(item, vest), '',
      INQ_MAN[vista] || INQ_MAN.fronte,
      SCENA(sfondo), 'Output: a single portrait 3:4 photo. No people, no collage, no text.',
    ].join('\n');
  }

  // ------------------------------------------------------------- prompt per l'app Gemini (uso manuale, gratuito)
  // Nell'app l'ordine degli allegati non è garantito: le immagini si descrivono per contenuto, non per numero.
  const VISTE_IT = {
    fronte: 'Vista di FRONTE: guarda la fotocamera, braccia rilassate lungo i fianchi.',
    lato: 'Vista di PROFILO: laterale vera a 90 gradi (il suo lato sinistro verso la fotocamera), in piedi in modo naturale.',
    retro: 'Vista di SCHIENA: è girata, il viso non si vede.',
  };
  const SCENA_IT = sf => sf === 'parquet'
    ? 'SCENA (come nella foto della stanza vuota): parquet in legno grigio chiaro, parete bianco sporco, battiscopa bianco, luce del giorno morbida e diffusa, ombra realistica sul pavimento. Niente oggetti, mobili, testo, loghi o filigrane. Aspetto di una vera foto da smartphone, colori naturali, nessun filtro di bellezza.'
    : 'SCENA (come nella foto dello studio vuoto): studio fotografico bianco senza stacchi (parete e pavimento bianchi, nessuno spigolo visibile), luce morbida e luminosa, ombra realistica sul pavimento sotto il soggetto. Niente oggetti, mobili, testo, loghi o filigrane. Aspetto di una vera foto, colori naturali, nessun filtro di bellezza.';
  const STANZA_IT = sf => sf === 'parquet' ? 'la foto di una stanza vuota con il parquet' : 'la foto di uno studio fotografico bianco vuoto';
  function bloccoCapoIt(item, vest) {
    const difetti = String(item.difetti || '').trim(), fit = vest && vest.it && vest.it.length ? vest.it.join('; ') : '', sch = item._scheda_it;
    const r = ['CAPO: copialo ESATTAMENTE dalle foto del capo. Le foto sono l\'unica fonte di verità.',
      '- Deve essere proprio il capo delle foto: stessa forma, stesso collo o scollo, stesse chiusure (o nessuna chiusura: non aggiungere mai zip, bottoni, automatici o abbottonature che nelle foto non ci sono), stesse maniche e polsini, stesso orlo, stessa lunghezza, stesso tessuto e stessa lavorazione, stesso colore, stampa, logo e cuciture. Non ridisegnarlo e non sostituirlo con un capo simile o più "tipico".'];
    if (sch) r.push(`- Cosa mostrano le foto del capo (descrizione controllata): ${sch}.`);
    r.push(`- Solo come aiuto a riconoscerlo, le foto valgono di più se qualcosa non torna: ${item.tipo || VS.cat(item.categoria)[0]}${item.marca ? ', marca ' + item.marca : ''}${item.colore ? ', colore ' + item.colore : ''}${item.taglia ? ', taglia in etichetta ' + item.taglia : ''}.`);
    r.push('- Mostra le sue condizioni REALI, non farlo sembrare nuovo.' + (difetti ? ` Difetti che devono restare visibili: ${difetti.replace(/\n+/g, '; ')}.` : ''));
    if (fit) r.push(`- VESTIBILITÀ calcolata dalle misure reali (rendila con onestà, NON adattare il capo per lusingare il corpo): ${fit}.`);
    return r.join('\n');
  }
  const PRIMA_GUARDA = 'PRIMA di creare l\'immagine scrivi UNA riga con cosa vedi nelle foto del capo: tipo di capo, collo, chiusure (zip, bottoni o nessuna), maniche, orlo, tessuto, colore. Così controllo che tu stia copiando il capo giusto.';
  function promptProvaApp(item, vest, prof, vista, sfondo) {
    return [
      'Crea UNA foto realistica e onesta per un annuncio di vestiti usati.', PRIMA_GUARDA,
      `Tra le immagini allegate ci sono: una o due foto di una donna vera, alcune foto di un capo d'abbigliamento e ${STANZA_IT(sfondo)}.`,
      `Mostra LA STESSA donna delle sue foto mentre indossa il capo delle foto del capo, nello stesso ambiente della ${STANZA_IT(sfondo).replace('la foto di ', 'foto di ')}.`,
      '', 'IDENTITÀ (la cosa più importante, va mantenuta esattamente):',
      '- Stesso viso e lineamenti, stesso colore e grana della pelle, stessi capelli (colore, lunghezza, acconciatura), stessa corporatura, proporzioni e peso delle sue foto. Non snellire, non rimodellare, non abbellire, non levigare la pelle, non cambiare età né proporzioni.',
      '- TATUAGGI: riproduci ogni tatuaggio visibile da questo punto di vista, nella stessa posizione, dimensione, disegno e colore. Non aggiungere tatuaggi che non ci sono e non toglierne. Se il capo copre una zona tatuata, semplicemente non si vede.',
      `- Dati del corpo: altezza ${n(prof.altezza_cm || 163)} cm, peso ${n(prof.peso_kg || 59)} kg, taglia abituale ${prof.taglia || 'S/M'}.`,
      '- Il resto dell\'abbigliamento resta neutro e semplice, come nelle sue foto; scarpe neutre.',
      '', bloccoCapoIt(item, vest), '',
      `POSA E INQUADRATURA: ${VISTE_IT[vista]} Figura intera dalla testa ai piedi (nella vista di schiena la testa si vede da dietro), fotocamera all'altezza del petto, posa naturale e rilassata, niente pose da sfilata.`,
      SCENA_IT(sfondo), 'Risultato: una sola foto verticale in formato 3:4. Niente collage, niente immagini affiancate, niente testo. Rispondi solo con l\'immagine.',
    ].join('\n');
  }
  const MANICHINI_IT = {
    intero: 'un manichino da vetrina femminile intero, bianco opaco, dalla figura formosa (seno pieno, vita definita, fianchi larghi e arrotondati), su una base discreta, testa senza lineamenti',
    busto: 'un busto da sartoria femminile bianco opaco (dal collo all\'inizio delle cosce), dalla figura formosa (seno pieno, vita definita, fianchi larghi), su un sostegno sottile, senza testa e senza braccia',
    testa: 'una testa da manichino femminile bianca opaca con collo e spalle, viso liscio senza lineamenti',
  };
  function promptManichinoApp(item, vest, tipo, mm, sfondo, vista) {
    return [
      'Crea UNA foto prodotto realistica e onesta per un annuncio di vestiti usati.', PRIMA_GUARDA,
      `Tra le immagini allegate ci sono alcune foto di un capo d'abbigliamento e ${STANZA_IT(sfondo)}.`,
      `Fai indossare il capo delle foto a ${MANICHINI_IT[tipo]}.`,
      `Misure del manichino: seno ${n(mm.busto)} cm, vita ${n(mm.vita)} cm, fianchi ${n(mm.fianchi)} cm. Il capo deve cadere secondo le sue misure reali su questo manichino (non ridimensionare il capo per farlo stare bene).`,
      '', bloccoCapoIt(item, vest), '',
      INQ_MAN_IT[vista] || INQ_MAN_IT.fronte,
      SCENA_IT(sfondo), 'Risultato: una sola foto verticale in formato 3:4. Niente persone, niente collage, niente testo. Rispondi solo con l\'immagine.',
    ].join('\n');
  }

  // ------------------------------------------------------------- una sola chat nell'app Gemini per tutte le immagini
  const VISTA_BREVE = { fronte: 'di fronte', lato: 'di profilo', retro: 'di schiena' };
  function identitaIt(prof) {
    return ['IDENTITÀ DELLA DONNA (la cosa più importante, va mantenuta esattamente in ogni foto):',
      '- Stesso viso e lineamenti, stesso colore e grana della pelle, stessi capelli (colore, lunghezza, acconciatura), stessa corporatura, proporzioni e peso delle sue foto. Non snellire, non rimodellare, non abbellire, non levigare la pelle, non cambiare età né proporzioni.',
      '- TATUAGGI: riproduci ogni tatuaggio visibile da quel punto di vista, nella stessa posizione, dimensione, disegno e colore. Non aggiungere tatuaggi e non toglierne. Se il capo copre una zona tatuata, semplicemente non si vede.',
      `- Dati del corpo: altezza ${n(prof.altezza_cm || 163)} cm, peso ${n(prof.peso_kg || 59)} kg, taglia abituale ${prof.taglia || 'S/M'}.`,
      "- Il resto dell'abbigliamento resta neutro e semplice, come nelle sue foto; scarpe neutre."].join('\n');
  }
  /** piano: [{ chiave, man, tipo, vista }] nell'ordine in cui vanno create */
  function promptSessioneApp(item, vest, prof, piano, mm, sfondo) {
    const N = piano.length, conPersona = piano.some(x => !x.man);
    const desc = x => x.man
      ? `il capo indossato da ${MANICHINI_IT[x.tipo]} (misure del manichino: seno ${n(mm.busto)} cm, vita ${n(mm.vita)} cm, fianchi ${n(mm.fianchi)} cm; il capo cade secondo le sue misure reali). ${INQ_MAN_IT[x.vista]}`
      : `la STESSA donna delle sue foto che indossa il capo. ${VISTE_IT[x.vista]} Figura intera dalla testa ai piedi${x.vista === 'retro' ? ' (la testa si vede da dietro)' : ''}, fotocamera all'altezza del petto, posa naturale e rilassata.${x.vista === 'retro' ? ' Il retro del capo va ripreso solo dalle foto che lo mostrano: se nessuna lo mostra, lascialo semplice e non inventare dettagli.' : ''}`;
    const titolo = x => `${x.man ? 'MANICHINO' : 'SU DI LEI'} ${VISTA_BREVE[x.vista]}`;
    const allegati = [conPersona ? 'alcune foto di una donna vera (di fronte, di profilo, di schiena)' : '', "alcune foto di un capo d'abbigliamento", STANZA_IT(sfondo)].filter(Boolean).join(', ');
    const principale = [
      `Devi creare ${N} foto realistiche e oneste per un annuncio di vestiti usati, UNA PER MESSAGGIO, nell'ordine dell'elenco qui sotto.`,
      `Tra le immagini allegate ci sono: ${allegati}.`,
      `PRIMA di tutto scrivi UNA riga con cosa vedi nelle foto del capo (tipo di capo, collo, chiusure: zip, bottoni o nessuna, maniche, orlo, tessuto, colore): così controllo che tu stia copiando il capo giusto. Poi crea SUBITO la foto 1 e fermati: ogni volta che scrivo "avanti" crea la foto successiva dell'elenco, senza fare domande. Se scrivo "rifai" rifai l'ultima, più fedele alle foto del capo.`,
      '', 'REGOLE PER TUTTE LE FOTO', bloccoCapoIt(item, vest), conPersona ? identitaIt(prof) : '', SCENA_IT(sfondo),
      "Ogni foto: una sola immagine verticale in formato 3:4. Niente collage, niente immagini affiancate, niente testo o scritte. Rispondi solo con l'immagine.",
      '', 'ELENCO DELLE FOTO', ...piano.map((x, i) => `${i + 1}. ${titolo(x)}: ${desc(x)}`),
    ].join('\n').replace(/\n{3,}/g, '\n\n');
    const passi = piano.map((x, i) => `Foto ${i + 1} di ${N}, ${titolo(x)}: ${desc(x)} Segui tutte le REGOLE PER TUTTE LE FOTO del primo messaggio. Una sola immagine verticale 3:4, niente testo.`);
    return { principale, passi };
  }
  const PROMPT_SCHEDA = `Guarda SOLO le foto del capo qui sopra (ignora sfondo, persone, etichette in primo piano).
Descrivi il capo in modo oggettivo e verificabile, massimo 50 parole: tipo di capo, collo o scollo, chiusure (zip, bottoni, automatici, oppure nessuna), maniche e polsini, orlo, lunghezza, tessuto e lavorazione (es. maglia fine, coste, felpa garzata, jeans), colore, stampe o loghi visibili, dettagli particolari.
Non indovinare quello che non si vede: se una parte non è visibile, non nominarla.
Rispondi solo con JSON: {"it": "descrizione in italiano", "en": "same description in English"}`;
  const PROMPT_FEDELTA = `Le prime immagini sono foto VERE di un capo. L'ultima immagine è stata GENERATA da un modello AI per mostrare lo stesso capo (su un manichino o indossato).
Il capo nell'immagine generata è lo STESSO capo delle foto vere? Confronta solo il capo: tipo, forma, collo o scollo, chiusure (zip, bottoni o nessuna), maniche e polsini, orlo, lunghezza, tessuto e lavorazione, colore, stampe, loghi, difetti visibili. Ignora sfondo, manichino, persona e posa.
Sii severa: un capo "simile" non è lo stesso capo.
Rispondi solo con JSON: {"stesso_capo": true, "punteggio": 0-100, "differenze": ["differenza breve in italiano"]}`;
  const PROMPT_RICONOSCI = `Per ciascuna immagine numerata qui sopra dimmi:
- "soggetto": "manichino" se il capo è su un manichino, "persona" se lo indossa una persona, "altro" in tutti gli altri casi;
- "vista": "fronte", "lato" o "retro" (di schiena), secondo come è ripreso il soggetto.
Rispondi solo con JSON: {"immagini":[{"n":1,"soggetto":"manichino","vista":"fronte"}]}`;

  const PROMPT_ATTRIBUTI = `You see photos of ONE second-hand item (and maybe its labels).
Return JSON with these keys: categoria (one of: top, camicie, maglioni, giacche, vestiti, gonne, pantaloni, jeans, shorts, tute, sciarpe, cappelli, fasce, scarpe, borse, altro), tipo (short Italian noun phrase, e.g. "maglione girocollo"), marca, modello, colore (Italian), taglia, materiale (exactly as written on the care label, Italian), difetti_visibili (Italian, list), stile (1-3 Italian keywords).
STRICT RULES: use null for anything you cannot READ or SEE clearly. Never guess brand, size or material from style. Add a key "fonti" mapping each non-null field to "etichetta" or "foto".`;

  const PROMPT_COMPARABILI = `These are screenshots of second-hand marketplace search results taken by the user.
Extract every listing visible. Return JSON: {"annunci": [{"prezzo": number (item price, WITHOUT the buyer protection fee if both are shown), "condizione": Italian condition text if visible else null, "taglia": text or null, "marca": text or null, "titolo": short text, "preferiti": integer or null}]}.
Use null when not readable. Do not invent listings.`;

  /** testi dell'annuncio: Gemini riceve solo i dati veri del capo (niente foto) e scrive titolo e descrizione */
  function promptTesti(fatti, lim) {
    return `Sei una venditrice italiana esperta di Vinted che scrive i propri annunci di abbigliamento. Scrivi TITOLO e DESCRIZIONE per l'articolo descritto nei DATI qui sotto.

DATI (JSON, l'unica fonte di verità):
${JSON.stringify(fatti, null, 1)}

REGOLE ASSOLUTE
- Usa SOLO informazioni presenti nei DATI. Non inventare misure, tessuti, fodere, tasche, chiusure, difetti, provenienza, anni, storie personali o occasioni in cui è stato indossato.
- Se una misura richiesta vale null scrivi il segnaposto [__ cm] al posto del numero. Se la taglia o la composizione mancano scrivi [DA COMPLETARE].
- Nessun brand diverso da "marca" (nemmeno per confronto, "stile X" o tag): Vinted nasconde gli annunci che citano brand non collegati. Se marca è vuota non nominare brand.
- Vietate le frasi fatte e gli aggettivi vuoti: must-have, imperdibile, eleganza senza tempo, capo versatile, perfetto per ogni occasione, pezzo unico, bellissimo, stupendo, meraviglioso, favoloso, iconico, da non perdere, non fartelo scappare.
- Niente emoji nel titolo; al massimo 2 emoji sobrie in tutta la descrizione (meglio nessuna). Niente maiuscolo urlato, niente punti esclamativi a raffica.
- Non scrivere nulla sulle foto né sull'AI: la nota sulle foto la aggiungo io in fondo.
- I difetti vanno detti in modo chiaro e onesto, con le parole dei DATI. Se nei DATI ci sono riparazioni, modifiche sartoriali, etichetta del brand mancante o odori, dillo.
- Regole di Vinted: niente hashtag (#); niente link, email, numeri di telefono, nomi di altre piattaforme o inviti a pagare fuori dall'app; titolo con dettagli concreti, mai parole vaghe come bello, carino, top, super.
- Se "materiali_extra" non è vuoto, nella scheda tecnica scrivi la composizione completa (nel menu di Vinted si scelgono solo i primi 3 materiali).

TITOLO (massimo 80 caratteri, ideale 55-75): formula [Brand] [Tipologia/modello esatto] [Materiale o dettaglio chiave] [Taglia] [Colore reale] [Condizione]. I primi termini pesano di più nella ricerca. Parole che una persona scriverebbe davvero cercando il capo. Puoi partire da questa proposta e migliorarla: "${fatti.titolo_proposto}".

DESCRIZIONE: tra ${lim.min} e ${lim.max} caratteri spazi inclusi (MAI oltre ${lim.max}), tono umano, concreto e caldo, in prima persona, frasi brevi, adatta al telefono. Struttura a piramide rovesciata, paragrafi separati da una riga vuota, senza titoli in grassetto o markdown:
1. Apertura (2-3 frasi): cos'è, come veste davvero (usa "vestibilita" e il profilo della venditrice se presenti) e il suo punto di forza oggettivo. Deve far venire voglia di continuare a leggere, senza esagerare.
2. Scheda tecnica: elenco con trattini: brand, taglia di etichetta e vestibilità, composizione e come si presenta il tessuto (solo se deducibile dalla composizione, es. lana = calda), colore, misure in piano in cm, dettagli presenti nei DATI.
3. Condizioni: stato reale e difetti, con trasparenza.
4. Styling e stagione: 2-3 abbinamenti realistici, stagioni adatte, stile/estetica solo se pertinente (es. minimal, vintage, streetwear, y2k, quiet luxury, office).
5. Spedizione: spedisco con cura, piegato e protetto; aperta a proposte ragionevoli e a lotti con altri articoli del mio armadio.
6. Ultima riga: "Parole chiave:" seguita da 8-12 termini separati da virgola, senza #, tutti pertinenti al 100% (tipologia e sinonimi, taglio, materiale, colore e tonalità, stile, stagione, occasione, taglia, donna). Solo il brand reale.

Rispondi solo con JSON: {"titolo": "...", "descrizione": "..."}`;
  }

  const PROMPT_VERSO = `Per ciascuna foto numerata qui sopra indica di quanti gradi va ruotata IN SENSO ORARIO perché appaia dritta a chi la guarda: abiti con il collo o la vita in alto, pantaloni con la vita in alto, scarpe e borse nella loro posizione naturale, scritte di etichette e cartellini leggibili da sinistra a destra.
Le foto dall'alto di capi stesi contano come dritte se il collo o la vita è in alto. Ignora le piccole inclinazioni di pochi gradi.
Se la foto è già dritta, oppure non sei sicura, rispondi 0 con "sicuro": false.
Rispondi solo con JSON: {"foto":[{"n":1,"ruota":0,"sicuro":true}]} con "ruota" uguale a 0, 90, 180 o 270.`;

  g.Gemini = { PROMPT_SCHEDA, PROMPT_FEDELTA, promptSessioneApp, PROMPT_RICONOSCI, PROMPT_VERSO, promptTesti, MODELLI, COSTI, TESTO, nomeModello, ErroreAI, parteImmagine, parteTesto, generaImmagine, generaJSON, elencoModelli, prova, costo,
    promptProva, promptManichino, promptProvaApp, promptManichinoApp, PROMPT_ATTRIBUTI, PROMPT_COMPARABILI, URL_APP: 'https://gemini.google.com/app' };
})(self);
