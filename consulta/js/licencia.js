/* Mi consulta · Candado de licencia por equipo (Somos Áncora). Mismo servicio que Mi consulta.
 *
 * Script clásico (sin módulos): define el global `Licencia`.
 *
 * PRIVACIDAD:
 *   Solo viajan al servicio dos datos: tu clave de licencia y un código de
 *   equipo al azar generado en este navegador. Nunca salen de tu computador
 *   tus nombres, correos ni las fichas de tus pacientes.
 *
 * ============================================================================
 *  ATENCIÓN ANTES DE PUBLICAR EN PRODUCCIÓN
 *  NO DEJAR ESTA APP EN MODO DEMOSTRACIÓN EN PRODUCCIÓN.
 *  1) Publica el servicio de `mi-cfo/licencias/servicio/` en Cloudflare.
 *  2) Genera el par de llaves con `mi-cfo/licencias/herramientas/generar-llaves.mjs`.
 *  3) Rellena `urlServicio` y `llavePublicaJwk` en la constante CONFIG de abajo.
 *  Mientras `urlServicio` esté vacío (''), la app queda en `Licencia.MODO === 'demo'`
 *  y solo acepta las 3 claves de demostración fijas.
 * ============================================================================
 */
const Licencia = (() => {
  const CONFIG = {
    urlServicio: 'https://ancora-licencias.pamsoljc.workers.dev',
    llavePublicaJwk: {"key_ops": ["verify"], "ext": true, "kty": "EC", "x": "SmvdzvGcsdwW0C8-B6CeVndbIwD-e3Wcrhcd7BOFMSo", "y": "w0dHBqe97L0G_NLNGoFhyz1_qq3gEbnLtSV3XlftmOE", "crv": "P-256"}, // llave pública (no es secreta)
    producto: 'MC',
    diasRevision: 7,
    diasVigencia: 45,
  };

  const MODO = CONFIG.urlServicio ? 'servicio' : 'demo';
  const ALF = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const EDICIONES = {
    E: 'Escritorio',
    F: 'Escritorio · precio de lanzamiento',
    P: 'Escritorio · prueba',
  };

  const CLAVES_DEMO = Object.freeze([

  ]);

  const KEY_EQUIPO = 'ancora_mc_equipo_v1';
  const KEY_LICENCIA = 'ancora_mc_licencia_v1';
  const MS_DIA = 24 * 60 * 60 * 1000;

  // Almacenamiento fuera de la bóveda cifrada, con respaldo en memoria
  // para que nunca falle en visores o iframes que bloquean localStorage.
  const memoria = new Map();
  const Almacen = {
    leer(k) {
      try {
        if (typeof localStorage !== 'undefined') {
          const v = localStorage.getItem(k);
          if (v !== null) return v;
        }
      } catch (_e) {
        // Sin acceso a localStorage: usar memoria
      }
      return memoria.has(k) ? memoria.get(k) : null;
    },
    escribir(k, v) {
      memoria.set(k, v);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(k, v);
        }
      } catch (_e) {
        // Respaldo en memoria ya actualizado
      }
    },
    borrar(k) {
      memoria.delete(k);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(k);
        }
      } catch (_e) {
        // Nada más que borrar
      }
    },
  };

  function leerJsonAlmacen(k) {
    const raw = Almacen.leer(k);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_e) {
      return null;
    }
  }

  function obtenerCodigoEquipo() {
    let id = Almacen.leer(KEY_EQUIPO);
    if (id && /^[a-zA-Z0-9_-]{8,128}$/.test(id)) return id;
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
    id = 'eq_' + hex;
    Almacen.escribir(KEY_EQUIPO, id);
    return id;
  }

  function normalizar(texto) {
    const limpio = String(texto || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (limpio.length === 14 && limpio.startsWith(CONFIG.producto)) {
      return limpio.slice(2);
    }
    if (limpio.length === 12) {
      return limpio;
    }
    return limpio;
  }

  function formato(cuerpo12) {
    const s = String(cuerpo12 || '');
    return `${CONFIG.producto}-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
  }

  function validarFormatoEntrada(texto) {
    const limpio = String(texto || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (limpio.length === 14 && !limpio.startsWith(CONFIG.producto)) {
      return {
        ok: false,
        motivo: 'Esta clave corresponde a otro producto de Somos Áncora, no a Mi consulta.',
      };
    }
    const cuerpo = normalizar(texto);
    if (cuerpo.length !== 12) {
      return {
        ok: false,
        motivo: `La clave tiene 12 letras o números después de «${CONFIG.producto}-».`,
      };
    }
    for (let i = 0; i < cuerpo.length; i++) {
      if (!ALF.includes(cuerpo[i])) {
        return {
          ok: false,
          motivo: 'La clave tiene un carácter que no corresponde. Revisa que la copiaste completa.',
        };
      }
    }
    if (!EDICIONES[cuerpo[0]]) {
      return {
        ok: false,
        motivo: 'Esta clave no corresponde a una edición válida de Mi consulta.',
      };
    }
    return {
      ok: true,
      cuerpo,
      clave: formato(cuerpo),
      codigoEdicion: cuerpo[0],
      edicion: EDICIONES[cuerpo[0]],
    };
  }

  function base64UrlDecode(str) {
    const base64 = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const bin = atob(base64 + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  let cacheLlavePublica = null;
  async function obtenerLlavePublica() {
    if (cacheLlavePublica) return cacheLlavePublica;
    if (!CONFIG.llavePublicaJwk) {
      throw new Error('Falta configurar la llave pública de licencias.');
    }
    cacheLlavePublica = await crypto.subtle.importKey(
      'jwk',
      CONFIG.llavePublicaJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    return cacheLlavePublica;
  }

  async function verificarPermisoFirmado(permiso, equipoEsperado) {
    if (!permiso || typeof permiso.payload !== 'string' || typeof permiso.firma !== 'string') {
      return { ok: false, motivo: 'El permiso guardado está incompleto. Vuelve a activar tu clave.' };
    }
    try {
      const llave = await obtenerLlavePublica();
      const te = new TextEncoder();
      const firmaBytes = base64UrlDecode(permiso.firma);
      const valida = await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        llave,
        firmaBytes,
        te.encode(permiso.payload)
      );
      if (!valida) {
        return { ok: false, motivo: 'El permiso guardado no es válido. Vuelve a activar tu clave.' };
      }
      const textoDatos = new TextDecoder().decode(base64UrlDecode(permiso.payload));
      const datos = JSON.parse(textoDatos);
      if (datos.v !== 1 || datos.producto !== CONFIG.producto) {
        return { ok: false, motivo: 'El permiso guardado no corresponde a Mi consulta.' };
      }
      if (datos.equipo !== equipoEsperado) {
        return { ok: false, motivo: 'Este permiso pertenece a otro computador. Activa tu clave aquí.' };
      }
      const venceMs = Date.parse(datos.vence);
      if (!Number.isFinite(venceMs)) {
        return { ok: false, motivo: 'El permiso guardado tiene una fecha inválida.' };
      }
      return { ok: true, datos, venceMs };
    } catch (_e) {
      return { ok: false, motivo: 'No pudimos verificar tu permiso guardado. Vuelve a activar tu clave.' };
    }
  }

  async function llamarServicio(ruta, cuerpo) {
    const base = CONFIG.urlServicio.replace(/\/+$/, '');
    let resp;
    try {
      resp = await fetch(`${base}${ruta}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      });
    } catch (_e) {
      return { redError: true };
    }
    let json = null;
    try {
      json = await resp.json();
    } catch (_e) {
      json = null;
    }
    return { redError: false, status: resp.status, ok: resp.ok, data: json };
  }

  async function activar(texto, opciones) {
    const mover = Boolean(opciones && opciones.mover);
    const val = validarFormatoEntrada(texto);
    if (!val.ok) return { ok: false, motivo: val.motivo };

    const equipo = obtenerCodigoEquipo();

    if (MODO === 'demo') {
      if (!CLAVES_DEMO.includes(val.clave)) {
        return {
          ok: false,
          motivo: `Estás en modo demostración. Usa una clave de prueba (por ejemplo ${CLAVES_DEMO[0]}).`,
        };
      }
      const ahora = Date.now();
      const vence = new Date(ahora + CONFIG.diasVigencia * MS_DIA).toISOString();
      const registro = {
        modo: 'demo',
        clave: val.clave,
        edicion: 'Demostración',
        equipo,
        emitido: new Date(ahora).toISOString(),
        vence,
        ultimaRevision: ahora,
      };
      Almacen.escribir(KEY_LICENCIA, JSON.stringify(registro));
      return { ok: true, clave: val.clave, edicion: 'Demostración' };
    }

    const r = await llamarServicio('/activar', {
      clave: val.clave,
      equipo,
      mover,
      producto: CONFIG.producto,
    });

    if (r.redError) {
      return {
        ok: false,
        motivo: 'Necesitas conexión a internet para activar tu clave por primera vez. Revisa tu conexión e inténtalo de nuevo.',
      };
    }

    if (!r.ok || !r.data || !r.data.ok) {
      const data = r.data || {};
      const res = {
        ok: false,
        motivo: data.motivo || 'No pudimos activar tu clave en este momento. Inténtalo de nuevo.',
      };
      if (data.ocupada || data.codigo === 'OCUPADA') res.ocupada = true;
      return res;
    }

    const verif = await verificarPermisoFirmado(r.data.permiso, equipo);
    if (!verif.ok) {
      return { ok: false, motivo: verif.motivo };
    }

    const edicionNombre = EDICIONES[verif.datos.edicion] || val.edicion;
    const registro = {
      modo: 'servicio',
      clave: val.clave,
      edicion: edicionNombre,
      permiso: r.data.permiso,
      ultimaRevision: Date.now(),
    };
    Almacen.escribir(KEY_LICENCIA, JSON.stringify(registro));
    return { ok: true, clave: val.clave, edicion: edicionNombre };
  }

  async function estado() {
    const reg = leerJsonAlmacen(KEY_LICENCIA);
    if (!reg) {
      return {
        activa: false,
        clave: null,
        edicion: null,
        motivo: 'Todavía no has activado tu clave de licencia.',
        vence: null,
      };
    }

    const equipo = obtenerCodigoEquipo();

    if (MODO === 'demo') {
      if (reg.modo !== 'demo' || !CLAVES_DEMO.includes(reg.clave) || reg.equipo !== equipo) {
        return {
          activa: false,
          clave: null,
          edicion: null,
          motivo: 'La licencia de demostración no corresponde a este equipo. Vuelve a activarla.',
          vence: null,
        };
      }
      const venceMs = Date.parse(reg.vence);
      if (!Number.isFinite(venceMs) || Date.now() > venceMs) {
        return {
          activa: false,
          clave: reg.clave,
          edicion: 'Demostración',
          motivo: 'El permiso de demostración venció. Actívalo de nuevo para seguir probando.',
          vence: reg.vence || null,
        };
      }
      return {
        activa: true,
        clave: reg.clave,
        edicion: 'Demostración',
        motivo: 'Licencia de demostración activa (solo vista previa).',
        vence: reg.vence,
      };
    }

    // En modo servicio, un permiso de demo NO sirve
    if (reg.modo !== 'servicio' || !reg.permiso) {
      return {
        activa: false,
        clave: null,
        edicion: null,
        motivo: 'Activa tu clave pagada para usar Mi consulta.',
        vence: null,
      };
    }

    const verif = await verificarPermisoFirmado(reg.permiso, equipo);
    if (!verif.ok) {
      return {
        activa: false,
        clave: null,
        edicion: null,
        motivo: verif.motivo,
        vence: null,
      };
    }

    const edicionNombre = EDICIONES[verif.datos.edicion] || reg.edicion || 'Normal';
    if (Date.now() > verif.venceMs) {
      return {
        activa: false,
        clave: reg.clave || verif.datos.claveCorta,
        edicion: edicionNombre,
        motivo: `Pasaron más de ${CONFIG.diasVigencia} días sin revisar tu licencia. Conéctate a internet una vez para seguir usando Mi consulta.`,
        vence: verif.datos.vence,
      };
    }

    return {
      activa: true,
      clave: reg.clave || verif.datos.claveCorta,
      edicion: edicionNombre,
      motivo: 'Licencia activa en este computador.',
      vence: verif.datos.vence,
    };
  }

  async function revisar() {
    const reg = leerJsonAlmacen(KEY_LICENCIA);
    if (!reg) {
      return { activa: false, motivo: 'Todavía no has activado tu clave de licencia.' };
    }

    if (MODO === 'demo') {
      const est = await estado();
      return { activa: est.activa, motivo: est.motivo };
    }

    const equipo = obtenerCodigoEquipo();
    const verif = await verificarPermisoFirmado(reg.permiso, equipo);
    if (!verif.ok) {
      return { activa: false, motivo: verif.motivo };
    }

    const ahora = Date.now();
    const vigenteLocal = ahora <= verif.venceMs;
    const diasDesdeRevision = (ahora - (Number(reg.ultimaRevision) || 0)) / MS_DIA;

    if (vigenteLocal && diasDesdeRevision < CONFIG.diasRevision) {
      return { activa: true, motivo: 'Licencia al día.' };
    }

    const r = await llamarServicio('/revisar', { clave: reg.clave, equipo });

    // Sin internet o error temporal del servidor: no bloquear si el permiso de 45 días sigue vigente
    if (r.redError || r.status >= 500) {
      if (vigenteLocal) {
        return {
          activa: true,
          motivo: 'Sin conexión por ahora. Puedes seguir usando Mi consulta con tu permiso vigente.',
        };
      }
      return {
        activa: false,
        motivo: `Pasaron más de ${CONFIG.diasVigencia} días sin revisar tu licencia. Conéctate a internet una vez para renovarla.`,
      };
    }

    if (r.ok && r.data && r.data.ok && r.data.permiso) {
      const nuevaVerif = await verificarPermisoFirmado(r.data.permiso, equipo);
      if (!nuevaVerif.ok) {
        return { activa: false, motivo: nuevaVerif.motivo };
      }
      reg.permiso = r.data.permiso;
      reg.ultimaRevision = ahora;
      reg.edicion = EDICIONES[nuevaVerif.datos.edicion] || reg.edicion;
      Almacen.escribir(KEY_LICENCIA, JSON.stringify(reg));
      return { activa: true, motivo: 'Licencia renovada.' };
    }

    // Si el servidor indica que se movió a otro equipo, se liberó o se revocó: desactivar localmente
    const codigo = r.data && r.data.codigo;
    if (codigo === 'MOVIDA' || codigo === 'LIBERADA' || codigo === 'REVOCADA' || r.status === 403) {
      Almacen.borrar(KEY_LICENCIA);
      return {
        activa: false,
        motivo: (r.data && r.data.motivo) || 'Tu clave ya no está activa en este computador.',
      };
    }

    if (vigenteLocal) {
      return { activa: true, motivo: 'No pudimos revisar tu licencia ahora, pero tu permiso sigue vigente.' };
    }
    return {
      activa: false,
      motivo: (r.data && r.data.motivo) || 'No pudimos renovar tu licencia. Inténtalo de nuevo.',
    };
  }

  async function liberar() {
    const reg = leerJsonAlmacen(KEY_LICENCIA);
    if (!reg) {
      return { ok: false, motivo: 'No hay ninguna licencia activa en este computador.' };
    }

    if (MODO === 'demo') {
      Almacen.borrar(KEY_LICENCIA);
      return { ok: true, motivo: 'Licencia de demostración liberada en este computador.' };
    }

    const equipo = obtenerCodigoEquipo();
    const r = await llamarServicio('/liberar', { clave: reg.clave, equipo });

    if (r.redError || r.status >= 500) {
      return {
        ok: false,
        motivo: 'No pudimos conectarnos para liberar tu licencia. Revisa tu conexión e inténtalo de nuevo.',
      };
    }

    if (r.ok && r.data && r.data.ok) {
      Almacen.borrar(KEY_LICENCIA);
      return {
        ok: true,
        motivo: r.data.motivo || 'Listo, liberaste tu licencia en este computador. Ahora puedes activarla en otro.',
      };
    }

    return {
      ok: false,
      motivo: (r.data && r.data.motivo) || 'No pudimos liberar la licencia en este momento.',
    };
  }

  return Object.freeze({
    MODO,
    CLAVES_DEMO,
    activar,
    estado,
    revisar,
    liberar,
    normalizar,
    formato,
  });
})();
