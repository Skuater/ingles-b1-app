'use strict';
/* db.js — Almacenamiento local en IndexedDB. Todo se guarda en el móvil. */
const DB = (() => {
  const NOMBRE = 'inglesB2';
  const ANTIGUA = 'inglesB1'; // datos del plan B1 (abandonado): se borran una sola vez
  const STORES = {
    dias: 'fecha',   // un registro por día: bloques hechos, modo mínimo, Anki nuevas, nota
    errores: 'id',   // cuaderno de errores (mismas columnas que el Excel)
    medidas: 'id',   // Write & Improve, Part 4, simulacros
    ajustes: 'k',    // última copia, fecha de prueba…
  };
  let db = null;

  function abrirBD(nombre, version, alCrear) {
    return new Promise((res, rej) => {
      const r = version ? indexedDB.open(nombre, version) : indexedDB.open(nombre);
      if (alCrear) r.onupgradeneeded = () => alCrear(r.result);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function abrir() {
    db = await abrirBD(NOMBRE, 1, (d) => {
      for (const [s, key] of Object.entries(STORES)) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: key });
    });
  }
  function tx(store, modo, fn) {
    return new Promise((res, rej) => {
      const t = db.transaction(store, modo);
      const out = fn(t.objectStore(store));
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  }
  /* Sustituye todos los almacenes en UNA sola transacción: si algo falla, no cambia nada. */
  function reemplazar(datos) {
    return new Promise((res, rej) => {
      const nombres = Object.keys(STORES);
      const t = db.transaction(nombres, 'readwrite');
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Importación cancelada'));
      try {
        for (const s of nombres) {
          const o = t.objectStore(s);
          o.clear();
          for (const x of datos[s] || []) o.put(x);
        }
      } catch (err) { t.abort(); rej(err); }
    });
  }

  /* ---- Datos del plan B1 ---- */
  async function hayAntigua() {
    if (!indexedDB.databases) return false;
    const lista = await indexedDB.databases();
    return lista.some((d) => d.name === ANTIGUA);
  }
  /* Lee todo lo que había en la base del B1 para poder descargarlo antes de borrarlo */
  async function leerAntigua() {
    const d = await abrirBD(ANTIGUA);
    const out = { app: 'ingles-b1', version: 1, exportado: new Date().toISOString() };
    for (const s of d.objectStoreNames) {
      out[s] = await new Promise((res, rej) => {
        const r = d.transaction(s, 'readonly').objectStore(s).getAll();
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    }
    d.close();
    return out;
  }
  function borrarAntigua() {
    return new Promise((res, rej) => {
      const r = indexedDB.deleteDatabase(ANTIGUA);
      r.onsuccess = () => res(); r.onerror = () => rej(r.error); r.onblocked = () => res();
    });
  }

  return {
    STORES, abrir, reemplazar, hayAntigua, leerAntigua, borrarAntigua,
    todos: (s) => tx(s, 'readonly', (o) => o.getAll()),
    poner: (s, obj) => tx(s, 'readwrite', (o) => o.put(obj)),
    borrar: (s, key) => tx(s, 'readwrite', (o) => o.delete(key)),
    vaciar: (s) => tx(s, 'readwrite', (o) => o.clear()),
  };
})();
