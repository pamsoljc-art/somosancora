/* Mi consulta · Escritorio v1 · Somos Áncora. Base: utilidades, estado, guardado, entrada. */
const VERSION = '1.2.1';
const DN = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const DNL = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const MN = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const MNL = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIAIDX = { Lun: 1, Mar: 2, Mié: 3, Jue: 4, Vie: 5, Sáb: 6 };
const RET = 0.1525;
const FERIADOS_FIJOS = { '01-01': 'Año Nuevo', '05-01': 'Día del Trabajo', '05-21': 'Glorias Navales', '08-15': 'Asunción de la Virgen', '09-18': 'Fiestas Patrias', '09-19': 'Glorias del Ejército', '12-08': 'Inmaculada Concepción', '12-25': 'Navidad' };
const $ = s => document.querySelector(s);
const clp = n => '$' + Math.round(n || 0).toLocaleString('es-CL');
const pad = n => String(n).padStart(2, '0');
const isoL = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
const hoy = () => isoL(new Date());
const d = s => new Date(s + 'T12:00:00');
const sumarDias = (s, n) => { const x = d(s); x.setDate(x.getDate() + n); return isoL(x); };
const lunesDe = s => { const x = d(s); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return isoL(x); };
const fCorta = s => `${DN[d(s).getDay()]} ${d(s).getDate()} ${MN[d(s).getMonth()]}`;
const fLarga = s => `${DNL[d(s).getDay()]} ${d(s).getDate()} de ${MNL[d(s).getMonth()]}`;
const fFull = s => `${d(s).getDate()} de ${MNL[d(s).getMonth()]} de ${d(s).getFullYear()}`;
const fNum = s => `${pad(d(s).getDate())}-${pad(d(s).getMonth() + 1)}-${d(s).getFullYear()}`;
const horaAhora = () => new Date().toTimeString().slice(0, 5);
const feriado = s => FERIADOS_FIJOS[s.slice(5)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ini = n => String(n || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
const primerNombre = n => String(n || '').replace(/^(ps\.?|psic\.?|dra?\.?)\s+/i, '').trim().split(/\s+/)[0] || '';
const nid = () => { S.uid = (S.uid || 1000) + 1; return S.uid; };
const sinTildes = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/* RUT chileno */
function rutLimpio(r) { return String(r || '').toUpperCase().replace(/[^0-9K]/g, ''); }
function rutValido(r) {
  const s = rutLimpio(r); if (s.length < 2) return false;
  const cuerpo = s.slice(0, -1), dv = s.slice(-1); if (!/^\d+$/.test(cuerpo)) return false;
  let suma = 0, m = 2; for (let i = cuerpo.length - 1; i >= 0; i--) { suma += +cuerpo[i] * m; m = m === 7 ? 2 : m + 1; }
  const r11 = 11 - (suma % 11); const esp = r11 === 11 ? '0' : r11 === 10 ? 'K' : String(r11);
  return esp === dv;
}
function rutFormato(r) {
  const s = rutLimpio(r); if (s.length < 2) return String(r || '').trim();
  const cuerpo = s.slice(0, -1).replace(/^0+/, ''), dv = s.slice(-1);
  return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + dv;
}
/* Teléfono para WhatsApp (Chile por defecto) */
function telWA(t) {
  let s = String(t || '').replace(/\D/g, '');
  if (!s) return '';
  if (s.startsWith('00')) s = s.slice(2);
  if (s.length === 9 && s[0] === '9') s = '56' + s;
  else if (s.length === 8) s = '569' + s;
  return s.length >= 10 ? s : '';
}

const ICON = {
  ayuda: '<path d="M4 5h11a3 3 0 0 1 3 3v12H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
  hoy: '<path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/><circle cx="12" cy="12" r="4"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pacientes: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c1.8.7 3 2.5 3.5 5.4"/>',
  cobros: '<rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="M2.5 10h19M6.5 15h4"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1.3z"/>',
  como: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5v.01"/>',
  supervisiones: '<path d="M4 5.5h7a2 2 0 0 1 2 2V19a2 2 0 0 0-2-2H4z"/><path d="M20 5.5h-5a2 2 0 0 0-2 2V19a2 2 0 0 1 2-2h5z"/><path d="M7 9h3M7 12h3M16 9h1.5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  wa: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c.3 2 2.2 4.1 4.5 4.6l1.1-1.1 1.6.8c-.3 1-1.1 1.6-2.1 1.5-3-.4-5.6-3-6-6-.1-1 .5-1.8 1.5-2.1l.8 1.6z"/>'
};
const ic = (k, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- estado ---------- */
const CONSENT_BASE = `Acepto iniciar un proceso de atención psicológica con {profesional}. Sé que las sesiones duran {duracion} minutos y que su valor es {valor}.

# Confidencialidad
Lo que digo en sesión es confidencial. Las únicas excepciones son las que fija la ley, como un riesgo grave para mi vida o la de otras personas.

# Ficha clínica
La psicóloga lleva una ficha con mis datos y notas de sesión. Es reservada y se guarda al menos 15 años, como exige la Ley 20.584. Puedo pedir una copia de mis datos.

# Datos personales
Mis datos de salud son datos sensibles. Solo se usan para mi atención y no se comparten con terceros sin mi autorización, conforme a la ley de protección de datos personales.

# Cancelaciones
Si cancelo con menos de {cancelacion} horas de anticipación, la sesión se cobra.

# Recordatorios
Acepto recibir recordatorios de mis sesiones por WhatsApp o correo.

Puedo terminar el proceso cuando quiera.`;

function estadoNuevo() {
  return {
    v: 1, uid: 1000, creado: hoy(),
    pro: { nombre: '', titulo: 'Psicóloga clínica', precio: 40000, duracion: 50, cancel: 24, rec: '24', modalidad: 'Presencial y en línea', dias: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'], desde: '09:00', hasta: '19:00', almuerzo: true, transfer: '', bloqueo: 15 },
    consent: { version: 1, fecha: hoy(), texto: CONSENT_BASE },
    pacientes: [], citas: [], accesos: [], supervisiones: [],
    guia: { horario: false, consent: false, pacientes: false, recordatorio: false, boleta: false, respaldo: false },
    respaldo: { ultimo: null, donde: 'pendrive' },
    wizard: { paso: 2, listo: false, plan: 'xlsx' },
    ejemplo: false
  };
}
let S = null;
let guardadoOk = true;
function guardar() {
  if (!S) return;
  Boveda.guardarEstado(S).then(() => { guardadoOk = true; }).catch(() => { guardadoOk = false; toast('No se pudo guardar. Revisa el espacio de tu disco y haz un respaldo.'); });
}
const pac = id => S.pacientes.find(p => p.id === +id);
function log(acc, pid) { S.accesos.unshift({ t: `${hoy()} ${horaAhora()}`, quien: S.pro.nombre || 'Tú', acc, pid }); if (S.accesos.length > 20000) S.accesos.length = 20000; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 3200); }
function modal(html, ancho) { const m = $('#modal'); m.innerHTML = `<div class="box${ancho ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; const f = m.querySelector('input:not([type=hidden]):not([type=file]),select,textarea'); if (f && !('ontouchstart' in window)) f.focus({ preventScroll: true }); }
function cerrar() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
function descargar(nombre, contenido, tipo) {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo || 'application/octet-stream' });
  const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
function elegirArchivo(accept) {
  return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => ok(i.files[0] || null); i.click(); });
}

/* ---------- WhatsApp ---------- */
function abrirWA(tel, texto) {
  const n = telWA(tel);
  const url = n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : `https://wa.me/?text=${encodeURIComponent(texto)}`;
  window.open(url, '_blank', 'noopener');
  if (!n) toast('Este paciente no tiene un teléfono válido: WhatsApp te dejará elegir el contacto.');
}

/* ---------- instalación (PWA) ---------- */
let promptInstalar = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalar = e; if (typeof render === 'function' && Boveda.abierta()) render(); });
window.addEventListener('appinstalled', () => { promptInstalar = null; toast('Mi consulta quedó instalada en este computador.'); });
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esSafari = () => /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
async function instalar() {
  if (promptInstalar) { promptInstalar.prompt(); const r = await promptInstalar.userChoice; promptInstalar = null; if (r.outcome === 'accepted') toast('Instalando…'); render(); return; }
  location.hash = '#/ayuda/instalar';
}
function bloqueInstalar() {
  if (instalada()) return `<div class="aviso-f ok">Mi consulta está instalada en este computador y funciona sin internet.</div>`;
  if (promptInstalar) return `<div class="sepbox"><h3>Instálala en este computador</h3><p class="small muted" style="margin:4px 0 10px">Queda como un programa más, con su ícono, y funciona sin internet.</p><button class="btn sm solid" onclick="instalar()">Instalar Mi consulta</button></div>`;
  return `<div class="sepbox"><h3>Instálala en este computador</h3><p class="small muted" style="margin-top:4px">${esSafari() ? 'En Safari: menú <b>Archivo → Agregar al Dock</b>. Es importante: así Safari no borra tus datos.' : 'En Chrome o Edge: pulsa el ícono de instalar <b>⊕</b> a la derecha de la barra de direcciones, o el menú <b>⋮ → Instalar Mi consulta</b>.'} <a href="#/ayuda/instalar">Ver la guía</a>.</p></div>`;
}

/* ---------- pantallas de entrada (antes de abrir la bóveda) ---------- */
function topAncora(extra) {
  return `<header class="anc-top"><div class="anc-wrap"><div class="logo" style="color:var(--tinta)">Mi consulta<b>.</b> <span class="small muted" style="font-family:var(--sans)">de Somos Áncora</span></div><div class="small muted">${extra || ''}</div></div></header>`;
}
const WP = ['Activar', 'Tu consulta', 'Tu horario', 'Consentimiento', 'Recordatorios', 'Tus pacientes', 'Listo'];
function pasosWz(n) { return `<div class="wz">${WP.map((x, k) => `<span class="${k + 1 === n ? 'on' : k + 1 < n ? 'ok' : ''}">${x}</span>`).join('')}</div>`; }
let ENTRADA = 'inicio';
function vEntrada() {
  if (ENTRADA === 'activar') return vActivar();
  if (ENTRADA === 'restaurar') return vRestaurarInicio();
  return `${topAncora()}<div class="anc-wrap entrada">
    <div class="eyebrow">Bienvenida</div>
    <h1 style="font-size:50px;max-width:720px">Tu consulta en orden, <i>y tus fichas solo en tu computador</i>.</h1>
    <p class="muted" style="max-width:600px;margin:14px 0 30px">Mi consulta guarda tu agenda, tus fichas, los consentimientos y los cobros cifrados en este computador. Nada se envía a internet: ni Somos Áncora puede verlos.</p>
    <div class="grid g2" style="max-width:860px">
      <button class="card opcion" onclick="ENTRADA='activar';render()"><h2>Es mi primera vez</h2><p class="small muted">Tengo mi clave de licencia (MC-…) del correo de compra. Unos 15 minutos.</p><span class="btn solid sm">Empezar</span></button>
      <button class="card opcion" onclick="ENTRADA='restaurar';render()"><h2>Ya la uso en otro computador</h2><p class="small muted">Tengo mi archivo de respaldo y mi contraseña. Recupero todo aquí.</p><span class="btn sm">Restaurar un respaldo</span></button>
    </div>
    <p class="tiny muted" style="margin-top:30px">Mi consulta Escritorio ${VERSION} · Funciona sin internet una vez abierta por primera vez.</p></div>`;
}
let ACT = { clave: '', p1: '', p2: '', resp: 'pendrive', acepta: false, error: '' };
function vActivar() {
  return `${topAncora('Configuración inicial · paso 1 de 7')}<div class="anc-wrap" style="max-width:760px;padding-top:30px">${pasosWz(1)}
    <div class="card" style="padding:28px"><h2>Activa y crea tu contraseña</h2><p class="small muted" style="margin-bottom:14px">Pega la clave que te llegó por correo y crea la contraseña con la que abrirás Mi consulta.</p>
    <label class="f"><span>Clave de licencia</span><input type="text" id="aclave" autocomplete="off" spellcheck="false" placeholder="MC-XXXX-XXXX-XXXX" value="${esc(ACT.clave)}" style="font-family:ui-monospace,monospace;text-transform:uppercase"></label>
    <label class="f"><span>Contraseña para abrir Mi consulta (mínimo 8 caracteres)</span><input type="password" id="ap1" autocomplete="new-password" value="${esc(ACT.p1)}"></label>
    <label class="f"><span>Repite la contraseña</span><input type="password" id="ap2" autocomplete="new-password" value="${esc(ACT.p2)}"></label>
    <div class="aviso-f">Con esta contraseña se cifran tus fichas. <b>Anótala en papel y guárdala en un lugar seguro.</b> Si la olvidas, nadie puede recuperarla, ni Somos Áncora.</div>
    <label class="f"><span>¿Dónde guardarás tu respaldo mensual?</span><select id="aresp"><option value="pendrive" ${ACT.resp === 'pendrive' ? 'selected' : ''}>En un pendrive o disco externo</option><option value="nube" ${ACT.resp === 'nube' ? 'selected' : ''}>En mi nube personal (iCloud, Google Drive, OneDrive)</option></select></label>
    <label class="check"><input type="checkbox" id="aacep" ${ACT.acepta ? 'checked' : ''}> Acepto la licencia de uso. Mis fichas quedan solo en este computador y yo soy la responsable de guardarlas y respaldarlas.</label>
    ${ACT.error ? `<div class="aviso-f bad" role="alert">${esc(ACT.error)}</div>` : ''}
    ${ACT.ocupada ? `<div class="aviso-f">Si desde ahora la usarás en este computador, puedes moverla aquí. El otro computador deja de abrir Mi consulta hasta que la actives allá de nuevo; antes, haz un respaldo allá. Puedes moverla hasta 3 veces en 12 meses.<div style="margin-top:10px"><button class="btn sm" onclick="activar(true)">Moverla a este computador</button></div></div>` : ''}
    <div class="row" style="margin-top:18px"><button class="btn ghost" onclick="ENTRADA='inicio';ACT.error='';ACT.ocupada=false;render()">Atrás</button><button class="btn solid" id="abtn" onclick="activar()">Activar y continuar</button></div></div></div>`;
}
async function activar(mover) {
  ACT = { clave: $('#aclave').value.trim(), p1: $('#ap1').value, p2: $('#ap2').value, resp: $('#aresp').value, acepta: $('#aacep').checked, error: '', ocupada: false };
  if (!ACT.clave) ACT.error = 'Pega la clave que te llegó por correo.';
  else if (ACT.p1.length < 8) ACT.error = 'La contraseña debe tener al menos 8 caracteres.';
  else if (ACT.p1 !== ACT.p2) ACT.error = 'Las dos contraseñas no coinciden.';
  else if (!ACT.acepta) ACT.error = 'Para seguir, marca que aceptas la licencia de uso.';
  if (ACT.error) { render(); return; }
  $('#abtn').disabled = true; $('#abtn').textContent = 'Revisando la clave…';
  let lic; try { lic = await Licencia.activar(ACT.clave, mover ? { mover: true } : undefined); } catch (e) { lic = { ok: false, motivo: 'No se pudo revisar la clave. Revisa tu conexión a internet e intenta de nuevo.' }; }
  if (!lic.ok) { ACT.error = lic.motivo; ACT.ocupada = Boolean(lic.ocupada); render(); return; }
  $('#abtn').textContent = 'Cifrando…';
  await Boveda.crear(ACT.p1, { licencia: lic.clave, edicion: lic.edicion, activada: hoy() });
  S = estadoNuevo(); S.respaldo.donde = ACT.resp; guardar();
  ACT = { clave: '', p1: '', p2: '', resp: 'pendrive', acepta: false, error: '' };
  pedirPersistencia(); iniciarBloqueo(); location.hash = '#/hoy'; render();
}
let RI = { clave: '', error: '' };
function vRestaurarInicio() {
  return `${topAncora('Cambio de computador')}<div class="anc-wrap" style="max-width:720px;padding-top:40px">
    <div class="card" style="padding:28px"><h2>Restaurar un respaldo</h2><p class="small muted" style="margin-bottom:14px">Elige tu archivo de respaldo (termina en <b>.micons</b>) y escribe la contraseña que usabas. Esa misma contraseña será la de este computador.</p>
    <label class="f"><span>Clave de licencia</span><input type="text" id="rclave" placeholder="MC-XXXX-XXXX-XXXX" value="${esc(RI.clave)}" style="font-family:ui-monospace,monospace;text-transform:uppercase"></label>
    <label class="f"><span>Contraseña del respaldo</span><input type="password" id="rpass" autocomplete="current-password"></label>
    ${RI.error ? `<div class="aviso-f bad" role="alert">${esc(RI.error)}</div>` : ''}
    ${RI.ocupada ? `<div class="aviso-f">Si dejas de usar el otro computador, puedes mover la clave a este. El otro deja de abrir Mi consulta hasta que la actives allá de nuevo. Puedes moverla hasta 3 veces en 12 meses.<div style="margin-top:10px"><button class="btn sm" onclick="restaurarInicio(true)">Moverla a este computador</button></div></div>` : ''}
    <div class="row" style="margin-top:16px;flex-wrap:wrap"><button class="btn ghost" onclick="ENTRADA='inicio';RI.error='';render()">Atrás</button><button class="btn solid" id="rbtn" onclick="restaurarInicio()">Elegir archivo y restaurar</button></div></div></div>`;
}
async function restaurarInicio(mover) {
  if (!mover || !RI.pass) { RI.clave = $('#rclave').value.trim(); RI.pass = $('#rpass').value; }
  const pass = RI.pass; RI.ocupada = false;
  if (!pass) { RI.error = 'Escribe la contraseña del respaldo.'; render(); return; }
  let lic; try { lic = await Licencia.activar(RI.clave, mover ? { mover: true } : undefined); } catch (e) { lic = { ok: false, motivo: 'No se pudo revisar la clave. Revisa tu conexión a internet e intenta de nuevo.' }; }
  if (!lic.ok) { RI.error = lic.motivo; RI.ocupada = Boolean(lic.ocupada); render(); return; }
  const f = await elegirArchivo('.micons,application/json'); if (!f) return;
  $('#rbtn').disabled = true; $('#rbtn').textContent = 'Descifrando…';
  try {
    const r = await Boveda.leerRespaldo(await f.text(), pass);
    S = await Boveda.restaurar(r, true, { licencia: lic.clave, edicion: lic.edicion, activada: hoy() });
    migrar(); log('Restauró un respaldo', 0); guardar(); RI = { clave: '', error: '' };
    pedirPersistencia(); iniciarBloqueo(); location.hash = '#/hoy'; render(); toast(`Respaldo restaurado: ${S.pacientes.length} pacientes.`);
  } catch (e) { RI.error = e.message === 'clave' ? 'La contraseña no abre este respaldo.' : 'Ese archivo no es un respaldo de Mi consulta.'; render(); }
}
let BLQ = { error: '' };
function vBloqueo() {
  return `<div class="bloqueo"><div class="card" style="padding:32px;max-width:420px;width:100%">
    <div class="logo" style="color:var(--tinta);padding:0">Mi consulta<b>.</b></div><div class="small muted" style="margin:4px 0 22px">${ic('lock', 14)} Tus datos están cifrados en este computador.</div>
    <form onsubmit="event.preventDefault();desbloquear()"><label class="f"><span>Contraseña</span><input type="password" id="bpass" autocomplete="current-password" autofocus></label>
    ${BLQ.error ? `<div class="aviso-f bad" role="alert">${esc(BLQ.error)}</div>` : ''}
    <button class="btn solid" id="bbtn" style="width:100%;justify-content:center;margin-top:6px">Abrir</button></form>
    <button class="tiny muted linklike" style="margin-top:16px" onclick="olvide()">¿Olvidaste tu contraseña?</button></div></div>`;
}
async function desbloquear() {
  const p = $('#bpass').value; if (!p) return;
  $('#bbtn').disabled = true; $('#bbtn').textContent = 'Abriendo…';
  try { await Boveda.abrir(p); S = await Boveda.leerEstado() || estadoNuevo(); migrar(); BLQ.error = ''; iniciarBloqueo(); await verLic(); render(); revisarLic(); }
  catch (e) { BLQ.error = 'Contraseña incorrecta.'; Boveda.cerrar(); render(); setTimeout(() => $('#bpass') && $('#bpass').focus(), 30); }
}
function olvide() {
  modal(`<h2>Si olvidaste tu contraseña</h2><p class="small muted" style="margin-bottom:12px">Tus datos están cifrados con ella y no hay forma de abrirlos sin la contraseña: así nadie más puede leerlos. Prueba con calma las que sueles usar, y revisa el papel donde la anotaste.</p>
    <p class="small muted" style="margin-bottom:16px">Si no la recuerdas, puedes borrar Mi consulta de este computador y empezar de nuevo, o restaurar un respaldo del que sí recuerdes la contraseña.</p>
    <div class="row" style="flex-wrap:wrap"><button class="btn ghost" onclick="cerrar()">Volver</button><button class="btn sm bad" onclick="borrarTodoConfirmar()">Borrar todo de este computador</button></div>`);
}
function borrarTodoConfirmar() {
  modal(`<h2>¿Borrar todo?</h2><p class="small muted" style="margin-bottom:12px">Se borran de este computador todas las fichas, la agenda y los cobros. No se puede deshacer. Tus archivos de respaldo no se tocan.</p>
    <label class="f"><span>Escribe BORRAR para confirmar</span><input type="text" id="bconf"></label>
    <div class="row"><button class="btn ghost" onclick="cerrar()">Cancelar</button><button class="btn sm bad" onclick="if($('#bconf').value.trim().toUpperCase()==='BORRAR'){Boveda.borrarTodo().then(()=>{S=null;cerrar();ENTRADA='inicio';location.hash='';render();toast('Mi consulta quedó vacía en este computador.')})}else toast('Escribe BORRAR para confirmar')">Borrar todo</button></div>`);
}
function cerrarConLlave() { if (!S) return; Boveda.esperar().then(() => { Boveda.cerrar(); S = null; cerrar(); render(); }); }

/* bloqueo automático por inactividad */
let ultimaActividad = Date.now(), relojBloqueo = null;
['click', 'keydown', 'pointermove', 'touchstart'].forEach(ev => addEventListener(ev, () => { ultimaActividad = Date.now(); }, { passive: true }));
function iniciarBloqueo() {
  clearInterval(relojBloqueo); ultimaActividad = Date.now();
  relojBloqueo = setInterval(() => { if (S && S.pro.bloqueo > 0 && Date.now() - ultimaActividad > S.pro.bloqueo * 60000) { cerrarConLlave(); } }, 20000);
}
async function pedirPersistencia() { try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {} }

/* Ajustes de versión de datos */
function migrar() {
  const base = estadoNuevo();
  S.pro = { ...base.pro, ...S.pro }; S.guia = { ...base.guia, ...S.guia }; S.respaldo = { ...base.respaldo, ...S.respaldo };
  S.wizard = { ...base.wizard, ...S.wizard }; S.consent = S.consent || base.consent; S.supervisiones = S.supervisiones || [];
  S.pacientes.forEach(p => { p.notas = p.notas || []; p.adjuntos = p.adjuntos || []; p.consent = p.consent || { estado: 'pendiente' }; });
}

// Candado de licencia: una clave en un computador a la vez (ver js/licencia.js).
let LIC = { inactiva: false, motivo: '', liberado: false };
async function verLic() {
  try { const e = await Licencia.estado(); LIC.inactiva = !(e && e.activa); LIC.motivo = (e && e.motivo) || ''; }
  catch (e) { LIC.inactiva = false; }
}
async function revisarLic() {
  try { const r = await Licencia.revisar(); if (r && r.activa === false && Boveda.abierta()) { LIC.inactiva = true; LIC.motivo = r.motivo || ''; cerrar(); render(); } }
  catch (e) { /* sin internet: se revisa la próxima vez */ }
}
function vLicInactiva() {
  return `${topAncora('Tu licencia')}<div class="anc-wrap" style="max-width:720px;padding-top:40px"><div class="card" style="padding:28px">
    <h2>${LIC.liberado ? 'Este computador quedó liberado' : 'Activa tu clave en este computador'}</h2>
    <p class="small muted" style="margin:8px 0 16px">${LIC.motivo && !LIC.liberado ? esc(LIC.motivo) + ' ' : ''}Tus fichas siguen aquí, cifradas. Para seguir usando Mi consulta en este computador, activa tu clave aquí. Si la usas en otro computador, ese deja de abrir Mi consulta hasta que la actives allá de nuevo; antes, haz un respaldo allá.</p>
    <div class="row" style="flex-wrap:wrap"><button class="btn solid" onclick="reactivarLic()">Activar la clave aquí</button><button class="btn ghost" onclick="hacerRespaldo()">Hacer un respaldo</button><button class="btn ghost" onclick="cerrarConLlave()">Cerrar con llave</button></div></div></div>`;
}
async function reactivarLic() {
  let clave = (Boveda.meta() && Boveda.meta().licencia) || '';
  try { const e = await Licencia.estado(); if (e && e.clave) clave = e.clave; } catch (e) { /* sigue */ }
  if (!clave) { toast('No encontramos tu clave. Escríbenos a contacto@somosancora.cl.'); return; }
  let r; try { r = await Licencia.activar(clave, { mover: true }); } catch (e) { r = { ok: false, motivo: 'No se pudo revisar la clave. Revisa tu conexión a internet.' }; }
  if (!r || !r.ok) { toast((r && r.motivo) || 'No se pudo activar la clave.'); return; }
  LIC = { inactiva: false, motivo: '', liberado: false }; render(); toast('Listo. Tu clave quedó activa en este computador.');
}
async function liberarLic() {
  if (!confirm('Al liberar este computador, Mi consulta deja de abrirse aquí hasta que vuelvas a activar la clave. Haz un respaldo antes. ¿Liberar?')) return;
  let r; try { r = await Licencia.liberar(); } catch (e) { r = { ok: false, motivo: 'No se pudo liberar. Revisa tu conexión a internet.' }; }
  if (!r || !r.ok) { toast((r && r.motivo) || 'No se pudo liberar.'); return; }
  LIC = { inactiva: true, motivo: '', liberado: true }; render(); toast(r.motivo || 'Computador liberado.');
}
