/* Mi consulta · Bóveda local cifrada.
   Todo vive en IndexedDB de este navegador, cifrado con AES-GCM 256.
   La llave se deriva de la contraseña con PBKDF2-SHA-256 (600.000 iteraciones).
   Nada sale del computador. */
const Boveda = (() => {
  const DB_NOMBRE = 'mi-consulta';
  const ITER = 600000;
  const VERIF = 'mi-consulta-ok';
  const te = new TextEncoder(), td = new TextDecoder();
  let db = null, llave = null, meta = null, cola = Promise.resolve();

  const b64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const deB64 = s => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };

  /* Si el navegador no deja usar IndexedDB (por ejemplo, dentro de un visor de vista previa),
     la app sigue en "modo prueba": todo queda en memoria y se borra al recargar. */
  let memoria = null;
  const usarMemoria = () => { memoria = { meta: new Map(), datos: new Map(), adjuntos: new Map() }; db = 'memoria'; return db; };
  function abrirDB() {
    if (db) return Promise.resolve(db);
    return new Promise(ok => {
      let r;
      try { r = indexedDB.open(DB_NOMBRE, 1); } catch (e) { ok(usarMemoria()); return; }
      r.onupgradeneeded = () => { const d = r.result; ['meta', 'datos', 'adjuntos'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
      r.onsuccess = () => { db = r.result; ok(db); };
      r.onerror = e => { if (e && e.preventDefault) e.preventDefault(); ok(usarMemoria()); };
    });
  }
  function enMem(store) {
    const m = memoria[store], r = result => ({ result });
    return { get: k => r(m.get(k)), put: (v, k) => { m.set(k, v); return r(k); }, delete: k => { m.delete(k); return r(undefined); }, clear: () => { m.clear(); return r(undefined); }, getAllKeys: () => r([...m.keys()]) };
  }
  function tx(store, modo, fn) {
    return abrirDB().then(d => {
      if (memoria) { const q = fn(enMem(store)); return q ? q.result : undefined; }
      return new Promise((ok, mal) => {
        const t = d.transaction(store, modo), s = t.objectStore(store);
        let res; const r = fn(s); if (r) r.onsuccess = () => { res = r.result; };
        t.oncomplete = () => ok(res); t.onerror = () => mal(t.error); t.onabort = () => mal(t.error);
      });
    });
  }
  const get = (store, k) => tx(store, 'readonly', s => s.get(k));
  const put = (store, k, v) => tx(store, 'readwrite', s => s.put(v, k));
  const del = (store, k) => tx(store, 'readwrite', s => s.delete(k));
  const limpiar = store => tx(store, 'readwrite', s => s.clear());

  async function derivar(pass, salt, iter) {
    const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function cifrar(k, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, bytes); return { iv: b64(iv), ct: b64(ct) }; }
  async function descifrar(k, o) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(o.iv) }, k, deB64(o.ct))); }

  return {
    async existe() { meta = await get('meta', 'cfg'); return !!meta; },
    meta: () => meta,
    enMemoria: () => !!memoria,
    abierta: () => !!llave,
    async crear(pass, extra) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const k = await derivar(pass, salt, ITER);
      meta = { formato: 1, salt: b64(salt), iter: ITER, verif: await cifrar(k, te.encode(VERIF)), creada: new Date().toISOString(), ...extra };
      await put('meta', 'cfg', meta); llave = k;
    },
    async abrir(pass) {
      meta = await get('meta', 'cfg'); if (!meta) throw new Error('sin-boveda');
      const k = await derivar(pass, deB64(meta.salt), meta.iter);
      try { const v = td.decode(await descifrar(k, meta.verif)); if (v !== VERIF) throw 0; } catch (e) { throw new Error('clave'); }
      llave = k; return true;
    },
    cerrar() { llave = null; },
    async actualizarMeta(cambios) { meta = { ...meta, ...cambios }; await put('meta', 'cfg', meta); },
    async leerEstado() { const o = await get('datos', 'estado'); if (!o) return null; return JSON.parse(td.decode(await descifrar(llave, o))); },
    guardarEstado(estado) {
      const k = llave; if (!k) return Promise.resolve();
      const json = JSON.stringify(estado);
      cola = cola.then(async () => put('datos', 'estado', await cifrar(k, te.encode(json)))).catch(e => { console.warn('No se pudo guardar', e); throw e; });
      return cola;
    },
    esperar: () => cola.catch(() => {}),
    async guardarAdjunto(id, bytes) { await put('adjuntos', id, await cifrar(llave, bytes)); },
    async leerAdjunto(id) { const o = await get('adjuntos', id); return o ? descifrar(llave, o) : null; },
    borrarAdjunto: id => del('adjuntos', id),
    async idsAdjuntos() { return (await tx('adjuntos', 'readonly', s => s.getAllKeys())) || []; },

    /* Cambiar contraseña: re-cifra todo con una llave nueva. */
    async cambiarClave(actual, nueva) {
      const kOld = await derivar(actual, deB64(meta.salt), meta.iter);
      try { await descifrar(kOld, meta.verif); } catch (e) { throw new Error('clave'); }
      const estado = await this.leerEstado();
      const ids = await this.idsAdjuntos(); const adj = {};
      for (const id of ids) adj[id] = await this.leerAdjunto(id);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const k = await derivar(nueva, salt, ITER);
      llave = k;
      meta = { ...meta, salt: b64(salt), iter: ITER, verif: await cifrar(k, te.encode(VERIF)) };
      await put('meta', 'cfg', meta);
      await put('datos', 'estado', await cifrar(k, te.encode(JSON.stringify(estado))));
      for (const id of ids) await put('adjuntos', id, await cifrar(k, adj[id]));
    },

    /* Respaldo: un archivo JSON con todo cifrado con la misma contraseña. */
    async exportar(estado) {
      await this.esperar();
      const ids = await this.idsAdjuntos(); const adj = {};
      for (const id of ids) { const b = await this.leerAdjunto(id); if (b) adj[id] = b64(b); }
      const plano = te.encode(JSON.stringify({ estado, adjuntos: adj }));
      const c = await cifrar(llave, plano);
      return JSON.stringify({ app: 'mi-consulta', tipo: 'respaldo', formato: 1, creado: new Date().toISOString(), salt: meta.salt, iter: meta.iter, verif: meta.verif, licencia: meta.licencia || null, ...c });
    },
    async leerRespaldo(texto, pass) {
      let f; try { f = JSON.parse(texto); } catch (e) { throw new Error('archivo'); }
      if (f.app !== 'mi-consulta' || f.tipo !== 'respaldo') throw new Error('archivo');
      const k = await derivar(pass, deB64(f.salt), f.iter);
      let plano; try { plano = await descifrar(k, f); } catch (e) { throw new Error('clave'); }
      return { archivo: f, k, contenido: JSON.parse(td.decode(plano)) };
    },
    /* Reemplaza todo lo local por el contenido de un respaldo.
       adoptarClave = true: la contraseña del respaldo pasa a ser la de este computador. */
    async restaurar(r, adoptarClave, extraMeta) {
      if (adoptarClave) {
        llave = r.k;
        meta = { ...(meta || { formato: 1, creada: new Date().toISOString() }), ...extraMeta, salt: r.archivo.salt, iter: r.archivo.iter, verif: r.archivo.verif };
        await put('meta', 'cfg', meta);
      }
      await limpiar('adjuntos');
      for (const [id, s] of Object.entries(r.contenido.adjuntos || {})) await put('adjuntos', id, await cifrar(llave, deB64(s)));
      await put('datos', 'estado', await cifrar(llave, te.encode(JSON.stringify(r.contenido.estado))));
      return r.contenido.estado;
    },
    async borrarTodo() { llave = null; meta = null; await limpiar('meta'); await limpiar('datos'); await limpiar('adjuntos'); }
  };
})();
