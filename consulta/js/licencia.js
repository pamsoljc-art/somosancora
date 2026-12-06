/* Mi consulta · Clave de licencia MC-XXXX-XXXX-XXXX, validada sin internet.
   12 caracteres del alfabeto ALF (sin 0, 1, O ni I para no confundirse):
   - 1.º: edición (E = Escritorio, F = Fundadora, P = Prueba)
   - 2.º al 7.º: número de serie al azar
   - 8.º al 12.º: sello = primeros 25 bits de HMAC-SHA-256(SECRETO, "MC1|" + los 7 primeros)
   Ver LICENCIAS.md. El generador está en herramientas/generar-claves.mjs */
const Licencia = (() => {
  const ALF = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const SECRETO = 'ancora-mi-consulta-2026-v1·Kq7#rW2zP9';
  const EDICIONES = { E: 'Escritorio', F: 'Escritorio · precio fundadora', P: 'Escritorio · prueba' };
  function normalizar(txt) {
    let s = String(txt || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (s.startsWith('MC')) s = s.slice(2);
    return s;
  }
  function formato(s) { return `MC-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`; }
  async function sello(siete) {
    const te = new TextEncoder();
    const k = await crypto.subtle.importKey('raw', te.encode(SECRETO), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, te.encode('MC1|' + siete)));
    let bits = 0, n = 0, out = '';
    for (let i = 0; out.length < 5; i++) { bits = (bits << 8) | h[i]; n += 8; while (n >= 5 && out.length < 5) { out += ALF[(bits >> (n - 5)) & 31]; n -= 5; } }
    return out;
  }
  async function validar(txt) {
    const s = normalizar(txt);
    if (s.length !== 12) return { ok: false, motivo: 'La clave tiene 12 letras o números después de «MC-».' };
    if ([...s].some(c => !ALF.includes(c))) return { ok: false, motivo: 'La clave tiene un carácter que no corresponde. Revisa que la copiaste completa.' };
    if (!EDICIONES[s[0]]) return { ok: false, motivo: 'Esta clave no corresponde a Mi consulta.' };
    if (await sello(s.slice(0, 7)) !== s.slice(7)) return { ok: false, motivo: 'La clave no es válida. Cópiala de nuevo desde tu correo de compra.' };
    return { ok: true, clave: formato(s), edicion: EDICIONES[s[0]] };
  }
  return { validar, formato, normalizar };
})();
