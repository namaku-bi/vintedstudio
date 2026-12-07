/* Vinted Studio — archivio nel browser (IndexedDB).
   Tutto resta su questo dispositivo: articoli, foto, vendite, impostazioni, chiave Gemini. */
(function (g) {
  'use strict';
  const NOME = 'vinted-studio', VER = 1;
  let dbp = null;

  function apri() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(NOME, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('articoli')) db.createObjectStore('articoli', { keyPath: 'id', autoIncrement: true });
        if (!db.objectStoreNames.contains('foto')) db.createObjectStore('foto', { keyPath: 'id', autoIncrement: true }).createIndex('articolo', 'articolo');
        if (!db.objectStoreNames.contains('eventi')) db.createObjectStore('eventi', { keyPath: 'id', autoIncrement: true }).createIndex('articolo', 'articolo');
        if (!db.objectStoreNames.contains('config')) db.createObjectStore('config');
      };
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => db.close(); res(db); };
      r.onerror = () => rej(r.error || new Error('Archivio del browser non disponibile'));
      r.onblocked = () => rej(new Error("Chiudi le altre schede di Vinted Studio e ricarica."));
    });
    return dbp;
  }

  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  async function store(nome, modo) { const db = await apri(); return db.transaction(nome, modo).objectStore(nome); }

  const DB = {
    apri,
    async get(s, k) { return req((await store(s, 'readonly')).get(k)); },
    async put(s, v, k) { return req((await store(s, 'readwrite')).put(v, k)); },
    async add(s, v) { return req((await store(s, 'readwrite')).add(v)); },
    async del(s, k) { return req((await store(s, 'readwrite')).delete(k)); },
    async tutti(s) { return req((await store(s, 'readonly')).getAll()); },
    async perArticolo(s, id) { return req((await store(s, 'readonly')).index('articolo').getAll(id)); },
    async svuota(s) { return req((await store(s, 'readwrite')).clear()); },
    async eliminaArticolo(id) {
      const db = await apri();
      await new Promise((res, rej) => {
        const t = db.transaction(['articoli', 'foto', 'eventi'], 'readwrite');
        t.objectStore('articoli').delete(id);
        for (const s of ['foto', 'eventi']) {
          const c = t.objectStore(s).index('articolo').openKeyCursor(IDBKeyRange.only(id));
          c.onsuccess = () => { const cur = c.result; if (cur) { t.objectStore(s).delete(cur.primaryKey); cur.continue(); } };
        }
        t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
      });
    },
    async spazio() {
      try {
        const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
        const p = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
        return { usato: e ? e.usage : null, quota: e ? e.quota : null, persistente: p };
      } catch (e) { return { usato: null, quota: null, persistente: false }; }
    },
    async chiediPersistenza() {
      try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; }
    },
  };
  g.DB = DB;
})(self);
