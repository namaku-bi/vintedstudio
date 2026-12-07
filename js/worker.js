/* Lavora le foto in background, così la pagina resta reattiva. */
importScripts('immagini.js');
self.onmessage = async e => {
  const { id, op, args } = e.data;
  try {
    let res;
    if (op === 'prova') res = { ok: typeof OffscreenCanvas !== 'undefined' && !!new OffscreenCanvas(4, 4).getContext('2d') };
    else if (op === 'processa') res = await VSImg.processa(args);
    else if (op === 'stanza') res = await VSImg.immagineStanza(args.w, args.h, args.cfg);
    else if (op === 'parquet') res = await VSImg.immagineParquet(args.w, args.h, args.cfg);
    else throw new Error('operazione sconosciuta');
    self.postMessage({ id, ok: true, res });
  } catch (err) {
    self.postMessage({ id, ok: false, err: String((err && err.message) || err) });
  } finally {
    if (args && args.bitmap && args.bitmap.close) args.bitmap.close();
    if (args && args.pavimento && args.pavimento.close) args.pavimento.close();
  }
};
