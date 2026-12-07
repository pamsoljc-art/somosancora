/* Guías de estudio · Candado de licencia por equipo (Somos Áncora)
 *
 * Mismo candado que Mi CFO: una clave sirve en un solo computador a la vez.
 * Una persona puede tener varias claves (por ejemplo, la guía 1 y luego la 2).
 *   Todas las claves empiezan con GE. Cada clave trae la lista de guías que abre,
 *   así sirven para cualquier guía, autor o colección nueva sin tocar este archivo.
 *
 * PRIVACIDAD:
 *   Al servicio solo viajan la clave y un código de equipo al azar.
 *   El nombre y el correo que la persona escribe para la marca de agua
 *   quedan solo en este computador.
 *
 * ============================================================================
 *  ANTES DE VENDER: NO DEJAR ESTE LECTOR EN MODO DEMOSTRACIÓN.
 *  Ver guias/lector/LECTOR.md, sección "Pasar a ventas reales".
 *  Mientras `urlServicio` esté vacío, el lector queda en modo demostración
 *  y solo acepta las claves de prueba de CLAVES_DEMO.
 * ============================================================================
 */
const Licencia = (() => {
  const CONFIG = {
    urlServicio: 'https://ancora-licencias.pamsoljc.workers.dev', // vacío = modo demostración
    llavePublicaJwk: {"key_ops": ["verify"], "ext": true, "kty": "EC", "x": "SmvdzvGcsdwW0C8-B6CeVndbIwD-e3Wcrhcd7BOFMSo", "y": "w0dHBqe97L0G_NLNGoFhyz1_qq3gEbnLtSV3XlftmOE", "crv": "P-256"}, // llave pública (no es secreta)
    diasRevision: 7,
    diasVigencia: 45,
  };
  const MODO = CONFIG.urlServicio ? 'servicio' : 'demo';
  const ALF = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const EDICIONES = { E: 'Normal', F: 'Precio de lanzamiento', P: 'Prueba' };
  const PRODUCTO = 'GE';
  // Solo pruebas: qué guías abre cada clave de prueba.
  const CLAVES_DEMO = Object.freeze({
    'GE-P234-5678-9ABC': ['freud-narcisismo', 'freud-pulsiones', 'freud-represion'],
    'GE-P7KM-4N8R-3W5X': ['freud-narcisismo'],
    'GE-P9TQ-6V2Y-8H4Z': ['freud-pulsiones'],
  });
  const nombreDe = (guias) => (guias.length === 1 ? '1 guía' : `${guias.length} guías`);
  const KEY_EQUIPO = 'ancora_ge_equipo_v1';
  const KEY_LICENCIAS = 'ancora_ge_licencias_v2';
  const KEY_PERSONA = 'ancora_ge_persona_v1';
  const MS_DIA = 864e5;

  const memoria = new Map();
  const Almacen = {
    leer(k) { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch (_e) {} return memoria.has(k) ? memoria.get(k) : null; },
    escribir(k, v) { memoria.set(k, v); try { localStorage.setItem(k, v); } catch (_e) {} },
    borrar(k) { memoria.delete(k); try { localStorage.removeItem(k); } catch (_e) {} },
  };
  const leerJson = (k, def) => { try { const v = Almacen.leer(k); return v ? JSON.parse(v) : def; } catch (_e) { return def; } };

  function equipo() {
    let id = Almacen.leer(KEY_EQUIPO);
    if (id && /^[a-zA-Z0-9_-]{8,128}$/.test(id)) return id;
    const b = crypto.getRandomValues(new Uint8Array(16));
    id = 'eq_' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    Almacen.escribir(KEY_EQUIPO, id);
    return id;
  }

  function validarFormato(texto) {
    const l = String(texto || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (l.length !== 14) return { ok: false, motivo: 'La clave tiene la forma GE-XXXX-XXXX-XXXX. Revisa que la copiaste completa.' };
    const producto = l.slice(0, 2), cuerpo = l.slice(2);
    if (producto !== PRODUCTO) return { ok: false, motivo: 'Esta clave no es de las guías de estudio. Si es de otro producto de Somos Áncora, úsala en ese producto.' };
    for (const c of cuerpo) if (!ALF.includes(c)) return { ok: false, motivo: 'La clave tiene un carácter que no corresponde. Revisa que la copiaste completa.' };
    if (!EDICIONES[cuerpo[0]]) return { ok: false, motivo: 'Esta clave no corresponde a una edición válida.' };
    return { ok: true, producto, clave: `${producto}-${cuerpo.slice(0, 4)}-${cuerpo.slice(4, 8)}-${cuerpo.slice(8, 12)}` };
  }

  const b64u = (s) => { const t = String(s).replace(/-/g, '+').replace(/_/g, '/'); const p = t.length % 4 ? '='.repeat(4 - (t.length % 4)) : ''; return Uint8Array.from(atob(t + p), (c) => c.charCodeAt(0)); };
  let llavePub = null;
  async function verificarPermiso(permiso, eq) {
    try {
      llavePub = llavePub || await crypto.subtle.importKey('jwk', CONFIG.llavePublicaJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, llavePub, b64u(permiso.firma), new TextEncoder().encode(permiso.payload));
      if (!ok) return { ok: false, motivo: 'El permiso guardado no es válido. Vuelve a activar tu clave.' };
      const d = JSON.parse(new TextDecoder().decode(b64u(permiso.payload)));
      if (d.v !== 1 || d.producto !== PRODUCTO || !Array.isArray(d.guias)) return { ok: false, motivo: 'El permiso guardado no corresponde a las guías de estudio.' };
      if (d.equipo !== eq) return { ok: false, motivo: 'Este permiso pertenece a otro computador. Activa tu clave aquí.' };
      const vence = Date.parse(d.vence);
      if (!Number.isFinite(vence)) return { ok: false, motivo: 'El permiso guardado tiene una fecha inválida.' };
      return { ok: true, datos: d, vence };
    } catch (_e) { return { ok: false, motivo: 'No pudimos comprobar tu permiso. Vuelve a activar tu clave.' }; }
  }

  async function servicio(ruta, cuerpo) {
    try {
      const r = await fetch(CONFIG.urlServicio.replace(/\/+$/, '') + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
      let data = null; try { data = await r.json(); } catch (_e) {}
      return { red: true, ok: r.ok, data };
    } catch (_e) { return { red: false }; }
  }

  const registros = () => leerJson(KEY_LICENCIAS, []);
  const guardar = (lista) => Almacen.escribir(KEY_LICENCIAS, JSON.stringify(lista));

  async function activar(texto, opciones) {
    const v = validarFormato(texto);
    if (!v.ok) return v;
    const eq = equipo();
    const lista = registros().filter((r) => r.clave !== v.clave);
    let reg;
    if (MODO === 'demo') {
      const guias = CLAVES_DEMO[v.clave];
      if (!guias) return { ok: false, motivo: 'Estás en el modo de prueba. Usa una clave de prueba, por ejemplo GE-P234-5678-9ABC.' };
      const llaves = {};
      for (const g of guias) llaves[g] = (window.LLAVES_DEMO || {})[g];
      reg = { modo: 'demo', clave: v.clave, producto: v.producto, guias: [...guias], edicion: 'Prueba', equipo: eq, llaves, vence: Date.now() + CONFIG.diasVigencia * MS_DIA, revisado: Date.now() };
    } else {
      const r = await servicio('/activar', { clave: v.clave, equipo: eq, mover: Boolean(opciones && opciones.mover) });
      if (!r.red) return { ok: false, motivo: 'Necesitas internet para activar tu clave la primera vez. Revisa tu conexión y vuelve a intentar.' };
      if (!r.ok || !r.data || !r.data.ok) {
        const d = r.data || {};
        return { ok: false, motivo: d.motivo || 'No pudimos activar tu clave ahora. Vuelve a intentar.', ocupada: d.codigo === 'OCUPADA' || Boolean(d.ocupada) };
      }
      const p = await verificarPermiso(r.data.permiso, eq);
      if (!p.ok) return p;
      reg = { modo: 'servicio', clave: v.clave, producto: p.datos.producto, guias: p.datos.guias, edicion: EDICIONES[p.datos.edicion] || '', permiso: r.data.permiso, llaves: r.data.llaves || {}, vence: p.vence, revisado: Date.now() };
    }
    lista.push(reg);
    guardar(lista);
    return { ok: true, clave: v.clave, producto: reg.producto, nombre: nombreDe(reg.guias) };
  }

  // Revisa cada clave guardada. Devuelve solo las vigentes en este computador.
  async function vigentes() {
    const eq = equipo();
    const lista = registros();
    const buenas = [];
    let cambio = false;
    for (const reg of lista) {
      if (reg.modo !== MODO) { cambio = true; continue; }
      if (MODO === 'demo') {
        if (reg.equipo === eq && CLAVES_DEMO[reg.clave]) buenas.push(reg); else cambio = true;
        continue;
      }
      const p = await verificarPermiso(reg.permiso, eq);
      if (!p.ok) { cambio = true; continue; }
      if (Date.now() - (reg.revisado || 0) > CONFIG.diasRevision * MS_DIA) {
        const r = await servicio('/revisar', { clave: reg.clave, equipo: eq });
        if (r.red && r.data && r.data.ok) {
          const p2 = await verificarPermiso(r.data.permiso, eq);
          if (p2.ok) { reg.permiso = r.data.permiso; reg.guias = p2.datos.guias; reg.vence = p2.vence; reg.revisado = Date.now(); if (r.data.llaves) reg.llaves = r.data.llaves; cambio = true; }
        } else if (r.red && r.data && r.data.ok === false) {
          cambio = true; continue; // la clave se movió a otro computador o fue revocada
        }
      }
      if (Date.now() > reg.vence) { reg.vencida = true; buenas.push(reg); continue; }
      reg.vencida = false;
      buenas.push(reg);
    }
    if (cambio) guardar(buenas);
    return buenas;
  }

  async function liberar(clave) {
    const eq = equipo();
    if (MODO === 'servicio') {
      const r = await servicio('/liberar', { clave, equipo: eq });
      if (!r.red) return { ok: false, motivo: 'Necesitas internet para liberar la clave.' };
      if (!r.ok || !r.data || !r.data.ok) return { ok: false, motivo: (r.data && r.data.motivo) || 'No pudimos liberar la clave ahora.' };
    }
    guardar(registros().filter((r) => r.clave !== clave));
    return { ok: true };
  }

  const persona = () => leerJson(KEY_PERSONA, null);
  function guardarPersona(nombre, correo) {
    nombre = String(nombre || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    correo = String(correo || '').trim().toLowerCase().slice(0, 120);
    if (nombre.length < 3) return { ok: false, motivo: 'Escribe tu nombre y apellido.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { ok: false, motivo: 'Revisa tu correo.' };
    Almacen.escribir(KEY_PERSONA, JSON.stringify({ nombre, correo }));
    return { ok: true };
  }

  const corta = (clave) => clave.slice(0, 4) + '***-****-' + clave.slice(-4);

  return { MODO, nombreDe, activar, vigentes, liberar, persona, guardarPersona, corta, CLAVES_DEMO: Object.keys(CLAVES_DEMO) };
})();
