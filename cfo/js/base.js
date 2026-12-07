/* Mi CFO · Somos Áncora. Cascarón: utilidades, estado, guardado, diálogos, pantallas de entrada, bloqueo e instalación.
   Globales que ofrece: $, $$, esc, S, guardar, toast, modal, cerrar, confirmar, pedirTexto, descargar,
   elegirArchivos, VISTA, ir, render, estadoNuevo, migrar y el objeto Cas (funciones internas del cascarón). */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let S = null;
let VISTA = 'subir';

const Cas = {
  VERSION: '1.1.0',
  MESES: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  ENTRADA: 'inicio',              // inicio · clave · pass · restaurar
  ACT: { clave: '', lic: null, error: '', ocupada: false },
  RI: { clave: '', lic: null, error: '', ocupada: false },
  BLQ: { error: '' },
  previa: null,                   // estado de la prueba gratis, para no perderlo al activar
  licInactiva: false, licMotivo: '',
  posponer: false,
  hoy() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
  fecha(iso) { if (!iso) return ''; const [a, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} de ${Cas.MESES[m - 1]} de ${a}`; },
  dias(iso) { if (!iso) return Infinity; return Math.floor((Date.now() - new Date(String(iso).slice(0, 10) + 'T12:00:00').getTime()) / 864e5); },
  lic() { return typeof Licencia !== 'undefined' ? Licencia : null; },
  nMovs(st) { const m = (st || S || {}).movs; if (!m) return 0; if (Array.isArray(m)) return m.length; return Object.values(m).reduce((a, v) => a + (Array.isArray(v) ? v.length : 1), 0); },
  ICON: {
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    subir: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    mes: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    anio: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    mas: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
  },
  ic(k, s = 18) { return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Cas.ICON[k]}</svg>`; }
};

/* ---------- estado ---------- */
function estadoNuevo() {
  const m = (typeof Motor !== 'undefined' && Motor.estadoNuevo) ? Motor.estadoNuevo()
    : { nombre: '', pago: null, clientes: [], movs: [], meses: {}, reglas: [], presupuesto: {}, sel: null };
  return { sis: { v: 1, creado: Cas.hoy(), ultimoRespaldo: null, bloqueoMin: 15, guia: { hecha: false, paso: 1 }, prueba: false }, ...m };
}
function migrar() {
  if (!S) return;
  const base = estadoNuevo();
  S.sis = { ...base.sis, ...(S.sis || {}) }; S.sis.guia = { ...base.sis.guia, ...(S.sis.guia || {}) };
  for (const k of Object.keys(base)) if (S[k] === undefined) S[k] = base[k];
  if (typeof Motor !== 'undefined' && typeof Motor.migrar === 'function') { try { Motor.migrar(S); } catch (e) { console.warn('migrar', e); } }
}
function guardar() {
  if (!S || S.sis.prueba || !Boveda.abierta()) return;
  Boveda.guardarEstado(S).catch(() => toast('No se pudo guardar. Revisa el espacio de tu disco y haz un respaldo.'));
}

/* ---------- avisos y diálogos (dentro de la página; nada de alert/confirm/prompt) ---------- */
function toast(m) { const t = $('#toast'); if (!t) return; t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 3600); }
function modal(html, ancho) {
  const m = $('#modal');
  const est = typeof ancho === 'number' ? ` style="max-width:${ancho}px"` : '';
  m.innerHTML = `<div class="caja${ancho === true ? ' ancha' : ''}" role="dialog" aria-modal="true"${est}>${html}</div>`; m.hidden = false;
  const f = m.querySelector('input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]),select,textarea');
  if (f && !('ontouchstart' in window)) f.focus({ preventScroll: true });
}
function cerrar() { const m = $('#modal'); if (!m) return; m.hidden = true; m.innerHTML = ''; }

function _dialogo(html, alAbrir) {
  let d = $('#dlg');
  if (!d) { d = document.createElement('div'); d.id = 'dlg'; d.className = 'modal dlg'; document.body.appendChild(d); }
  d.innerHTML = `<div class="caja" role="alertdialog" aria-modal="true">${html}</div>`; d.hidden = false;
  alAbrir && alAbrir(d);
  return d;
}
function confirmar(texto, o = {}) {
  return new Promise(ok => {
    const d = _dialogo(`${o.titulo ? `<h2>${esc(o.titulo)}</h2>` : ''}<p class="dlg-txt">${o.html ? texto : esc(texto)}</p>
      <div class="acciones"><button class="btn ghost" data-r="0">${esc(o.no || 'Cancelar')}</button><button class="btn${o.peligro ? ' peligro' : ''}" data-r="1">${esc(o.si || 'Aceptar')}</button></div>`);
    const fin = v => { d.hidden = true; d.innerHTML = ''; removeEventListener('keydown', tecla, true); ok(v); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(false); } };
    addEventListener('keydown', tecla, true);
    d.onclick = e => { const b = e.target.closest('[data-r]'); if (b) fin(b.dataset.r === '1'); else if (e.target === d) fin(false); };
    $('[data-r="1"]', d).focus();
  });
}
function pedirTexto(titulo, o = {}) {
  return new Promise(ok => {
    const d = _dialogo(`<form class="dlg-form"><h2>${esc(titulo)}</h2>${o.ayuda ? `<p class="dlg-txt">${esc(o.ayuda)}</p>` : ''}
      <label class="field"><span class="sr">${esc(titulo)}</span><input type="${o.tipo === 'password' ? 'password' : 'text'}" id="dlg-in" value="${esc(o.valor || '')}" placeholder="${esc(o.placeholder || '')}" autocomplete="${o.tipo === 'password' ? 'current-password' : 'off'}" spellcheck="false"></label>
      <div class="acciones"><button type="button" class="btn ghost" data-r="0">Cancelar</button><button type="submit" class="btn${o.peligro ? ' peligro' : ''}">${esc(o.boton || 'Aceptar')}</button></div></form>`);
    const fin = v => { d.hidden = true; d.innerHTML = ''; removeEventListener('keydown', tecla, true); ok(v); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(null); } };
    addEventListener('keydown', tecla, true);
    $('form', d).onsubmit = e => { e.preventDefault(); fin($('#dlg-in').value); };
    d.onclick = e => { if (e.target.closest('[data-r="0"]') || e.target === d) fin(null); };
    $('#dlg-in').focus();
  });
}

/* ---------- archivos ---------- */
function descargar(nombre, contenido, tipo) {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo || 'application/octet-stream' });
  const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
function elegirArchivos(accept, multiple) {
  return new Promise(ok => {
    const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.multiple = !!multiple; i.hidden = true;
    let listo = false; const fin = v => { if (listo) return; listo = true; i.remove(); ok(v); };
    i.addEventListener('change', () => fin([...(i.files || [])]));
    i.addEventListener('cancel', () => fin([]));
    document.body.appendChild(i); i.click();
  });
}

/* ---------- navegación ---------- */
function ir(v) { VISTA = v; cerrar(); Cas.cerrarMenu(); render(); try { window.scrollTo(0, 0); } catch (e) { /* visor */ } }
Cas.vistaInicial = () => Cas.nMovs() ? 'mes' : 'subir';
Cas.menu = () => { const m = $('#menu-mas'), b = $('#btn-mas'); if (!m) return; m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden)); };
Cas.cerrarMenu = () => { const m = $('#menu-mas'); if (m && !m.hidden) { m.hidden = true; $('#btn-mas').setAttribute('aria-expanded', 'false'); } };
document.addEventListener('click', e => { if (!e.target.closest('.mas')) Cas.cerrarMenu(); });

Cas.franja = () => S && S.sis.prueba ? `<div class="franja-prueba" role="note"><span><b>Prueba gratis:</b> no se guarda nada. Con tu clave se guarda en tu computador.</span><button class="btn sm" onclick="Cas.desdePrueba()">Activar mi clave</button></div>` : '';
Cas.avisoMemoria = () => Boveda.enMemoria() && !(S && S.sis.prueba) ? `<div class="franja-memoria" role="note"><b>Modo prueba.</b> Este navegador no deja guardar aquí: lo que hagas se borra al recargar o cerrar la pestaña. Abierta desde su dirección definitiva, Mi CFO guarda todo.</div>` : '';
Cas.cabecera = tab => {
  const t = (k, l) => `<button class="tab${tab === k ? ' on' : ''}" ${tab === k ? 'aria-current="page"' : ''} onclick="ir('${k}')">${Cas.ic(k, 17)}<span>${l}</span></button>`;
  const p = S.sis.prueba;
  return `<header class="cab"><div class="cab-in">
    <button class="marca" onclick="ir('${Cas.vistaInicial()}')" aria-label="Mi CFO, inicio">Mi CFO<span>por Somos Áncora</span></button>
    <nav class="tabs" aria-label="Principal">${t('subir', 'Subir')}${t('mes', 'Mi mes')}${t('anio', 'Mi año')}</nav>
    <div class="mas"><button class="btn ghost sm" id="btn-mas" aria-haspopup="true" aria-expanded="false" onclick="Cas.menu()">${Cas.ic('mas', 16)}<span>Más</span></button>
      <div class="menu" id="menu-mas" hidden>
        <button class="${tab === 'respaldo' ? 'on' : ''}" onclick="ir('respaldo')">Respaldo</button>
        <button class="${tab === 'ajustes' ? 'on' : ''}" onclick="ir('ajustes')">Ajustes</button>
        <button class="${tab === 'ayuda' ? 'on' : ''}" onclick="ir('ayuda')">Ayuda</button>
        <hr>${p ? `<button onclick="Cas.salirPrueba()">Salir de la prueba</button>` : `<button onclick="Cas.cerrarConLlave()">${Cas.ic('lock', 15)} Cerrar con llave</button>`}
      </div></div></div></header>`;
};
Cas.recordatorio = () => {
  if (S.sis.prueba || Cas.posponer || VISTA === 'respaldo') return '';
  const u = S.sis.ultimoRespaldo, n = Cas.nMovs();
  let txt = '';
  if (!u && S.sis.guia.respaldoPendiente) txt = 'Te queda el último paso de la guía: <b>hacer tu primer respaldo</b>. Tus datos viven solo en este computador.';
  else if (!u && n) txt = 'Aún no haces tu primer respaldo. Tus datos viven solo en este computador: si se pierde o se daña, el respaldo es lo único que los recupera.';
  else if (u && Cas.dias(u) >= 30) txt = `Tu último respaldo fue el ${Cas.fecha(u)}. Haz el de este mes.`;
  if (!txt) return '';
  return `<div class="recordar" role="note"><div class="recordar-in"><span>${txt}</span><span class="recordar-b"><button class="btn sm" onclick="Cas.hacerRespaldo()">Hacer respaldo</button><button class="link" onclick="Cas.posponer=true;render()">Después</button></span></div></div>`;
};

function render() {
  const app = $('#app'); if (!app) return;
  if (!S) { app.innerHTML = Cas.avisoMemoria() + (Boveda.meta() ? Cas.vBloqueo() : Cas.vEntrada()); Cas.enfocar(); return; }
  if (Cas.licInactiva && !S.sis.prueba) { app.innerHTML = Cas.avisoMemoria() + Cas.vLicInactiva(); return; }
  if (!S.sis.guia.hecha) { app.innerHTML = Cas.franja() + Cas.avisoMemoria() + Cas.vGuia(); Cas.enfocar(); return; }
  const motor = ['subir', 'revisar', 'mes', 'anio'].includes(VISTA);
  const propias = { respaldo: Cas.vRespaldo, ajustes: Cas.vAjustes, ayuda: Cas.vAyuda };
  if (!motor && !propias[VISTA]) VISTA = Cas.vistaInicial();
  const tab = VISTA === 'revisar' ? 'subir' : VISTA;
  const hayVistas = typeof Vistas !== 'undefined' && Vistas && Vistas[VISTA];
  let cuerpo;
  try {
    cuerpo = motor ? (hayVistas ? Vistas[VISTA].html() : `<div class="card"><p class="muted">Esta sección se está preparando.</p></div>`) : propias[VISTA]();
  } catch (e) { console.error(e); cuerpo = `<div class="card"><h2>Algo no salió bien</h2><p class="muted">No se pudo mostrar esta pantalla. Tus datos no se tocaron. Prueba recargar la página.</p></div>`; }
  app.innerHTML = Cas.franja() + Cas.avisoMemoria() + Cas.cabecera(tab) + Cas.recordatorio() + `<main id="vista" class="vista-${VISTA}">${cuerpo}</main>`
    + `<footer class="pie"><p>Mi CFO entrega estimaciones. No reemplaza a tu contador ni al SII.</p></footer>`;
  if (motor && hayVistas && typeof Vistas[VISTA].alMontar === 'function') { try { Vistas[VISTA].alMontar(); } catch (e) { console.error(e); } }
}
Cas.enfocar = () => { const f = $('#app [autofocus]'); if (f && !('ontouchstart' in window)) f.focus({ preventScroll: true }); };

/* ---------- instalación (PWA) ---------- */
Cas.promptInstalar = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); Cas.promptInstalar = e; });
window.addEventListener('appinstalled', () => { Cas.promptInstalar = null; toast('Mi CFO quedó instalada en este computador.'); });
Cas.instalada = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
Cas.esSafari = () => /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
Cas.esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
Cas.instalar = async () => {
  if (Cas.promptInstalar) { Cas.promptInstalar.prompt(); const r = await Cas.promptInstalar.userChoice; Cas.promptInstalar = null; if (r.outcome === 'accepted') toast('Instalando…'); render(); return; }
  Cas.verInstalar();
};
Cas.textoInstalar = () => `<ol class="pasos">
  <li><b>Chrome o Edge (Windows o Mac):</b> pulsa el ícono de instalar que aparece a la derecha de la barra de direcciones. Si no lo ves, abre el menú de los tres puntos y busca la opción <b>Instalar</b>.</li>
  <li><b>Safari en Mac:</b> menú <b>Archivo → Agregar al Dock</b>. Hazlo sí o sí: si usas Safari como pestaña normal, puede borrar los datos de sitios que no abres en una semana.</li>
  <li><b>Safari en iPhone o iPad:</b> botón <b>Compartir → Agregar a inicio</b>.</li>
  <li>Desde ahí, abre Mi CFO desde su ícono, como cualquier programa. Funciona sin internet.</li></ol>`;
Cas.bloqueInstalar = () => {
  if (Cas.instalada()) return `<div class="note ok">Mi CFO está instalada en este computador y funciona sin internet.</div>`;
  if (Cas.promptInstalar) return `<div class="note"><p>Instálala y queda como un programa más, con su ícono. Funciona sin internet.</p><button class="btn sm" onclick="Cas.instalar()">Instalar Mi CFO</button></div>`;
  return `<div class="note"><p>Instálala y queda como un programa más, con su ícono. Funciona sin internet. ${Cas.esSafari() ? (Cas.esIOS() ? 'En iPhone: <b>Compartir → Agregar a inicio</b>.' : 'En Safari: menú <b>Archivo → Agregar al Dock</b>.') : 'En Chrome o Edge: ícono de instalar a la derecha de la barra de direcciones.'}</p><button class="link" onclick="Cas.verInstalar()">Ver cómo instalarla</button></div>`;
};
Cas.verInstalar = () => modal(`<h2>Instalar Mi CFO</h2><p class="muted">Se instala desde el navegador, sin descargar programas.</p>${Cas.textoInstalar()}
  <p class="small muted">Tus datos quedan en ese navegador y ese computador. No borres los «datos de sitios» del navegador: si lo haces, se borra también Mi CFO, y solo tu respaldo lo recupera.</p>
  <div class="acciones"><button class="btn" onclick="cerrar()">Entendido</button></div>`);

/* ---------- pantallas de entrada ---------- */
Cas.topEntrada = extra => `<header class="top-entrada"><div class="envoltura"><div class="marca-fija">Mi CFO<span>por Somos Áncora</span></div><div class="small muted">${extra || ''}</div></div></header>`;
Cas.PASOS = ['Activar tu clave', 'Tu contraseña', 'Tu nombre', 'Cómo te pagan', 'Tu cartola', 'Tu primer mes', 'Tu respaldo'];
Cas.barraPasos = n => `<div class="pasos-barra" aria-label="Paso ${n} de 7"><div class="pb-seg">${Cas.PASOS.map((x, k) => `<i class="${k + 1 < n ? 'ok' : k + 1 === n ? 'on' : ''}${S && S.sis.prueba && k < 2 ? ' salto' : ''}" title="${x}"></i>`).join('')}</div><p class="pb-txt">Paso ${n} de 7 · ${Cas.PASOS[n - 1]}</p></div>`;

Cas.vEntrada = () => {
  if (Cas.ENTRADA === 'clave') return Cas.vClave();
  if (Cas.ENTRADA === 'pass') return Cas.vPass();
  if (Cas.ENTRADA === 'restaurar') return Cas.vRestaurarInicio();
  return `${Cas.topEntrada()}<div class="envoltura entrada">
    <h1>Tu plata en orden, <span class="acento">mes a mes</span>.</h1>
    <p class="lead">Sube la cartola de tu banco, ordena tus movimientos y mira cuánto apartar para impuestos. Hecha para quienes trabajan con boleta de honorarios. Todo queda cifrado en este computador: Somos Áncora no recibe tus datos.</p>
    <div class="opciones">
      <button class="card opcion" onclick="Cas.ENTRADA='clave';Cas.ACT.error='';render()"><h2>Tengo mi clave</h2><p class="muted">Me llegó por correo al comprar. Activo Mi CFO en este computador.</p><span class="btn">Empezar</span></button>
      <button class="card opcion" onclick="Cas.probarGratis()"><h2>Probar gratis, sin clave</h2><p class="muted">Pruebo con mi cartola. No se guarda nada al cerrar.</p><span class="btn ghost">Probar ahora</span></button>
      <button class="card opcion" onclick="Cas.ENTRADA='restaurar';Cas.RI.error='';render()"><h2>Ya la uso en otro computador</h2><p class="muted">Tengo mi archivo de respaldo y mi contraseña. Recupero todo aquí.</p><span class="btn ghost">Restaurar un respaldo</span></button>
    </div>
    <p class="small muted pie-entrada">Mi CFO ${Cas.VERSION} · Funciona sin internet una vez abierta. <button class="link" onclick="Cas.verInstalar()">Cómo instalarla</button></p></div>`;
};
Cas.probarGratis = () => { S = estadoNuevo(); S.sis.prueba = true; S.sis.guia.paso = 3; Cas.posponer = true; render(); try { window.scrollTo(0, 0); } catch (e) { /* visor */ } };
Cas.desdePrueba = () => { Cas.previa = S; S = null; Cas.ENTRADA = 'clave'; Cas.ACT = { clave: '', lic: null, error: '', ocupada: false }; render(); try { window.scrollTo(0, 0); } catch (e) { /* visor */ } };
Cas.salirPrueba = async () => {
  if (!await confirmar('Lo que hiciste en la prueba se borra. Si quieres guardarlo, activa tu clave primero.', { titulo: '¿Salir de la prueba?', si: 'Salir', no: 'Seguir probando' })) return;
  S = null; Cas.previa = null; Cas.ENTRADA = 'inicio'; cerrar(); render();
};

Cas.vClave = () => {
  const A = Cas.ACT, L = Cas.lic();
  const demo = L && L.MODO === 'demo' && L.CLAVES_DEMO && L.CLAVES_DEMO.length ? `<div class="note">Versión de demostración: puedes usar la clave <b class="mono">${esc(L.CLAVES_DEMO[0])}</b>.</div>` : '';
  return `${Cas.topEntrada('Primeros pasos')}<div class="envoltura angosta">${Cas.barraPasos(1)}
    <form class="card paso" onsubmit="event.preventDefault();Cas.activarClave()"><h2>Activa tu clave</h2>
    <p class="muted">Pega la clave que te llegó por correo al comprar Mi CFO. Queda activa en este computador.</p>
    <label class="field"><span>Tu clave</span><input type="text" id="aclave" autocomplete="off" spellcheck="false" placeholder="CF-XXXX-XXXX-XXXX" value="${esc(A.clave)}" class="mono mayus" autofocus></label>
    ${demo}
    ${A.error ? `<div class="note bad" role="alert">${esc(A.error)}</div>` : ''}
    ${A.ocupada ? `<div class="note"><p>Si la vas a usar en este computador desde ahora, puedes moverla. El otro computador deja de abrir Mi CFO hasta que la actives allá de nuevo; antes, haz un respaldo allá.</p><button type="button" class="btn sm" onclick="Cas.activarClave(true)">Moverla a este computador</button></div>` : ''}
    <div class="acciones"><button type="button" class="btn ghost" onclick="Cas.volverDeClave()">Atrás</button><button class="btn" id="abtn">Activar y seguir</button></div></form></div>`;
};
Cas.volverDeClave = () => { Cas.ACT.error = ''; if (Cas.previa) { S = Cas.previa; Cas.previa = null; } else Cas.ENTRADA = 'inicio'; render(); };
Cas.activarClave = async mover => {
  const A = Cas.ACT, L = Cas.lic(); A.clave = $('#aclave').value.trim(); A.error = ''; A.ocupada = false;
  if (!A.clave) { A.error = 'Pega tu clave para seguir.'; render(); return; }
  if (!L) { A.error = 'No se pudo cargar la revisión de claves. Recarga la página.'; render(); return; }
  const b = $('#abtn'); b.disabled = true; b.textContent = 'Revisando…';
  let r; try { r = await L.activar(A.clave, mover ? { mover: true } : undefined); } catch (e) { r = { ok: false, motivo: 'No se pudo revisar la clave. Revisa tu conexión a internet e intenta de nuevo.' }; }
  if (!r || !r.ok) { A.error = (r && r.motivo) || 'La clave no es válida.'; A.ocupada = !!(r && r.ocupada); render(); return; }
  A.lic = r; A.clave = r.clave || A.clave; Cas.ENTRADA = 'pass'; Cas.PASS = { error: '', acepta: false }; render();
};
Cas.PASS = { error: '', acepta: false };
Cas.vPass = () => `${Cas.topEntrada('Primeros pasos')}<div class="envoltura angosta">${Cas.barraPasos(2)}
  <form class="card paso" onsubmit="event.preventDefault();Cas.crearPass()"><h2>Crea tu contraseña</h2>
  <p class="muted">Con ella se cifran tus datos en este computador y la pedirá Mi CFO cada vez que la abras.</p>
  <input type="text" autocomplete="username" value="Mi CFO" hidden>
  <label class="field"><span>Contraseña (mínimo 8 caracteres)</span><input type="password" id="ap1" autocomplete="new-password" autofocus></label>
  <label class="field"><span>Repite la contraseña</span><input type="password" id="ap2" autocomplete="new-password"></label>
  <div class="note"><b>Anótala en papel y guárdala en un lugar seguro.</b> Si la pierdes, no hay forma de recuperarla: ni Somos Áncora puede, porque nunca la recibe. Por eso Mi CFO te pide hacer respaldos.</div>
  <label class="check"><input type="checkbox" id="aacep" ${Cas.PASS.acepta ? 'checked' : ''}> <span>Entiendo que si olvido mi contraseña no se puede recuperar.</span></label>
  ${Cas.PASS.error ? `<div class="note bad" role="alert">${esc(Cas.PASS.error)}</div>` : ''}
  <div class="acciones"><button type="button" class="btn ghost" onclick="Cas.ENTRADA='clave';render()">Atrás</button><button class="btn" id="pbtn">Crear contraseña y seguir</button></div></form></div>`;
Cas.crearPass = async () => {
  const p1 = $('#ap1').value, p2 = $('#ap2').value, P = Cas.PASS; P.acepta = $('#aacep').checked; P.error = '';
  if (p1.length < 8) P.error = 'La contraseña debe tener al menos 8 caracteres.';
  else if (p1 !== p2) P.error = 'Las dos contraseñas no coinciden.';
  else if (!P.acepta) P.error = 'Para seguir, marca que entiendes que la contraseña no se puede recuperar.';
  if (P.error) { render(); return; }
  const b = $('#pbtn'); b.disabled = true; b.textContent = 'Cifrando…';
  const lic = Cas.ACT.lic || {};
  await Boveda.crear(p1, { licencia: lic.clave || Cas.ACT.clave, edicion: lic.edicion || '', activada: Cas.hoy() });
  if (Cas.previa) { S = Cas.previa; Cas.previa = null; S.sis.prueba = false; S.sis.creado = Cas.hoy(); if (!S.sis.guia.hecha) S.sis.guia.paso = Math.max(3, S.sis.guia.paso || 3); }
  else { S = estadoNuevo(); S.sis.guia.paso = 3; }
  migrar(); guardar();
  Cas.ACT = { clave: '', lic: null, error: '', ocupada: false }; Cas.PASS = { error: '', acepta: false }; Cas.ENTRADA = 'inicio'; Cas.posponer = false;
  Cas.pedirPersistencia(); Cas.iniciarBloqueo(); VISTA = Cas.vistaInicial(); render();
  toast(S.sis.guia.hecha ? 'Listo: desde ahora Mi CFO guarda todo en este computador.' : 'Contraseña creada. Sigamos.');
};

Cas.vRestaurarInicio = () => {
  const R = Cas.RI;
  return `${Cas.topEntrada('Cambio de computador')}<div class="envoltura angosta">
  <form class="card paso" onsubmit="event.preventDefault();Cas.restaurarInicio()"><h2>Restaurar un respaldo</h2>
  <p class="muted">Necesitas tu clave, tu archivo de respaldo (termina en <b>.micfo</b>) y la contraseña que usabas. Esa misma contraseña será la de este computador.</p>
  <label class="field"><span>Tu clave</span><input type="text" id="rclave" placeholder="CF-XXXX-XXXX-XXXX" value="${esc(R.clave)}" class="mono mayus" autocomplete="off" spellcheck="false" ${R.lic ? 'disabled' : 'autofocus'}></label>
  ${R.lic ? `<div class="note ok">Clave activada en este computador.</div>` : ''}
  <label class="field"><span>Contraseña del respaldo</span><input type="password" id="rpass" autocomplete="current-password" ${R.lic ? 'autofocus' : ''}></label>
  ${R.error ? `<div class="note bad" role="alert">${esc(R.error)}</div>` : ''}
  ${R.ocupada ? `<div class="note"><p>Si dejas de usar el otro computador, puedes mover la clave a este. El otro deja de abrir Mi CFO hasta que la actives allá de nuevo.</p><button type="button" class="btn sm" onclick="Cas.restaurarInicio(true)">Moverla a este computador</button></div>` : ''}
  <div class="acciones"><button type="button" class="btn ghost" onclick="Cas.ENTRADA='inicio';Cas.RI={clave:'',lic:null,error:'',ocupada:false};render()">Atrás</button><button class="btn" id="rbtn">Elegir archivo y restaurar</button></div></form></div>`;
};
Cas.restaurarInicio = async mover => {
  const R = Cas.RI, L = Cas.lic(); if (!R.lic) R.clave = $('#rclave').value.trim();
  const pass = $('#rpass').value; R.error = ''; R.ocupada = false;
  if (!R.clave) { R.error = 'Pega tu clave.'; render(); return; }
  if (!pass) { R.error = 'Escribe la contraseña del respaldo.'; render(); $('#rpass') && $('#rpass').focus(); return; }
  if (!R.lic) {
    if (!L) { R.error = 'No se pudo cargar la revisión de claves. Recarga la página.'; render(); return; }
    let r; try { r = await L.activar(R.clave, mover ? { mover: true } : undefined); } catch (e) { r = { ok: false, motivo: 'No se pudo revisar la clave. Revisa tu conexión a internet e intenta de nuevo.' }; }
    if (!r || !r.ok) { R.error = (r && r.motivo) || 'La clave no es válida.'; R.ocupada = !!(r && r.ocupada); render(); return; }
    R.lic = r; R.clave = r.clave || R.clave;
  }
  const [f] = await elegirArchivos('.micfo,application/json'); if (!f) { render(); return; }
  const b = $('#rbtn'); if (b) { b.disabled = true; b.textContent = 'Descifrando…'; }
  try {
    const r = await Boveda.leerRespaldo(await f.text(), pass);
    S = await Boveda.restaurar(r, true, { licencia: R.lic.clave || R.clave, edicion: R.lic.edicion || '', activada: Cas.hoy() });
    migrar(); S.sis.prueba = false; guardar(); Cas.RI = { clave: '', lic: null, error: '', ocupada: false }; Cas.ENTRADA = 'inicio';
    Cas.pedirPersistencia(); Cas.iniciarBloqueo(); VISTA = Cas.vistaInicial(); render(); toast(Cas.nMovs() ? `Respaldo restaurado: ${Cas.nMovs()} movimientos.` : "Respaldo restaurado.");
  } catch (e) { R.error = e.message === 'clave' ? 'Esa contraseña no abre este respaldo.' : 'Ese archivo no es un respaldo de Mi CFO.'; render(); }
};

/* ---------- desbloqueo ---------- */
Cas.vBloqueo = () => `<div class="centrado"><form class="card bloqueo" onsubmit="event.preventDefault();Cas.desbloquear()">
  <div class="marca-fija">Mi CFO<span>por Somos Áncora</span></div>
  <p class="small muted bl-sub">${Cas.ic('lock', 14)} Tus datos están cifrados en este computador.</p>
  <input type="text" autocomplete="username" value="Mi CFO" hidden>
  <label class="field"><span>Contraseña</span><input type="password" id="bpass" autocomplete="current-password" autofocus></label>
  ${Cas.BLQ.error ? `<div class="note bad" role="alert">${esc(Cas.BLQ.error)}</div>` : ''}
  <button class="btn ancho" id="bbtn">Abrir</button>
  <button type="button" class="link bl-olvide" onclick="Cas.olvide()">¿Olvidaste tu contraseña?</button></form></div>`;
Cas.desbloquear = async () => {
  const p = $('#bpass').value; if (!p) return;
  const b = $('#bbtn'); b.disabled = true; b.textContent = 'Abriendo…';
  try { await Boveda.abrir(p); S = await Boveda.leerEstado() || estadoNuevo(); }
  catch (e) { Boveda.cerrar(); S = null; Cas.BLQ.error = 'Contraseña incorrecta.'; render(); return; }
  migrar(); S.sis.prueba = false; Cas.BLQ.error = ''; Cas.posponer = false; VISTA = Cas.vistaInicial();
  Cas.iniciarBloqueo(); Cas.pedirPersistencia();
  await Cas.verLicencia(); render(); Cas.revisarLicencia();
};
Cas.verLicencia = async () => {
  const L = Cas.lic(); if (!L) return;
  try { const e = await L.estado(); Cas.licInactiva = !(e && e.activa); Cas.licMotivo = (e && e.motivo) || ''; if (e && e.clave && Boveda.meta() && Boveda.meta().licencia !== e.clave) Boveda.actualizarMeta({ licencia: e.clave, edicion: e.edicion || '' }).catch(() => {}); }
  catch (e) { Cas.licInactiva = false; }
};
Cas.revisarLicencia = async () => {
  const L = Cas.lic(); if (!L || !L.revisar) return;
  try { const r = await L.revisar(); if (r && r.activa === false && S && !S.sis.prueba) { Cas.licInactiva = true; Cas.licMotivo = r.motivo || ''; cerrar(); render(); } }
  catch (e) { /* sin internet: se revisa la próxima vez */ }
};
Cas.vLicInactiva = () => `${Cas.topEntrada()}<div class="envoltura angosta"><div class="card paso">
  <h2>${Cas.liberado ? 'Este computador quedó liberado' : 'Esta clave se está usando en otro equipo'}</h2>
  <p class="muted">${Cas.licMotivo && !Cas.liberado ? esc(Cas.licMotivo) + ' ' : ''}Tus datos siguen aquí, cifrados. Para seguir usando Mi CFO en este computador, vuelve a activar tu clave aquí. Si prefieres seguir en el otro, haz antes un respaldo de lo que tienes acá.</p>
  <div class="acciones izq"><button class="btn" onclick="Cas.reactivar()">Volver a activarla aquí</button><button class="btn ghost" onclick="Cas.hacerRespaldo()">Hacer un respaldo</button><button class="link" onclick="Cas.cerrarConLlave()">Cerrar con llave</button></div></div></div>`;
Cas.reactivar = async () => {
  const L = Cas.lic(); if (!L) return;
  let clave = (Boveda.meta() && Boveda.meta().licencia) || '';
  try { const e = await L.estado(); if (e && e.clave) clave = e.clave; } catch (e) { /* sigue */ }
  if (!clave) { clave = await pedirTexto('Tu clave', { ayuda: 'Pega la clave que te llegó por correo.', placeholder: 'CF-XXXX-XXXX-XXXX', boton: 'Activar' }); if (!clave) return; }
  if (!await confirmar('Al activarla aquí, el otro computador deja de abrir Mi CFO hasta que la actives allá de nuevo.', { titulo: '¿Activar la clave en este computador?', si: 'Activar aquí' })) return;
  let r; try { r = await L.activar(clave, { mover: true }); } catch (e) { r = { ok: false, motivo: 'No se pudo revisar la clave. Revisa tu conexión a internet.' }; }
  if (!r || !r.ok) { toast((r && r.motivo) || 'No se pudo activar la clave.'); return; }
  Cas.licInactiva = false; Cas.liberado = false; Cas.licMotivo = ''; Boveda.actualizarMeta({ licencia: r.clave || clave, edicion: r.edicion || '' }).catch(() => {});
  render(); toast('Clave activada en este computador.');
};
Cas.olvide = () => modal(`<h2>Si olvidaste tu contraseña</h2><p class="muted">Tus datos están cifrados con ella y no hay forma de abrirlos sin la contraseña: así nadie más puede leerlos. Prueba con calma las que sueles usar y revisa el papel donde la anotaste.</p>
  <p class="muted">Si no la recuerdas, puedes restaurar un respaldo del que sí recuerdes la contraseña, o borrar Mi CFO de este computador y empezar de nuevo.</p>
  <div class="acciones"><button class="btn ghost" onclick="cerrar()">Volver</button><button class="btn peligro" onclick="Cas.borrarTodoConfirmar()">Borrar todo de este computador</button></div>`);
Cas.borrarTodoConfirmar = async () => {
  cerrar();
  const t = await pedirTexto('¿Borrar todo?', { ayuda: 'Se borran de este computador todos tus movimientos, meses y ajustes. No se puede deshacer. Tus archivos de respaldo no se tocan. Escribe BORRAR para confirmar.', boton: 'Borrar todo', peligro: true, placeholder: 'BORRAR' });
  if (t === null) return;
  if (t.trim().toUpperCase() !== 'BORRAR') { toast('No se borró nada: escribe BORRAR para confirmar.'); return; }
  await Boveda.borrarTodo(); S = null; Cas.licInactiva = false; Cas.ENTRADA = 'inicio'; Cas.BLQ.error = ''; clearInterval(Cas.reloj); render(); toast('Mi CFO quedó vacía en este computador.');
};
Cas.cerrarConLlave = () => {
  if (!S) return; if (S.sis.prueba) { Cas.salirPrueba(); return; }
  Boveda.esperar().then(() => { Boveda.cerrar(); S = null; Cas.licInactiva = false; clearInterval(Cas.reloj); cerrar(); const d = $('#dlg'); if (d) { d.hidden = true; d.innerHTML = ''; } render(); });
};

/* ---------- cierre automático por inactividad ---------- */
Cas.ultimaActividad = Date.now(); Cas.reloj = null;
['click', 'keydown', 'pointermove', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, () => { Cas.ultimaActividad = Date.now(); }, { passive: true }));
Cas.iniciarBloqueo = () => {
  clearInterval(Cas.reloj); Cas.ultimaActividad = Date.now();
  Cas.reloj = setInterval(() => { if (S && !S.sis.prueba && S.sis.bloqueoMin > 0 && Date.now() - Cas.ultimaActividad > S.sis.bloqueoMin * 60000) Cas.cerrarConLlave(); }, 15000);
};
Cas.pedirPersistencia = async () => { try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* sin permiso */ } };
