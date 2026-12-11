/* Mi consulta · consentimiento en PDF, importación, respaldo, ajustes, ayuda, guía inicial y arranque. */

/* ---------- consentimiento ---------- */
function textoConsent() {
  return (S.consent.texto || CONSENT_BASE).replace(/\{profesional\}/g, S.pro.nombre || 'la psicóloga tratante').replace(/\{duracion\}/g, S.pro.duracion).replace(/\{valor\}/g, clp(S.pro.precio)).replace(/\{cancelacion\}/g, S.pro.cancel);
}
function bloquesConsent() {
  return textoConsent().split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const l = b.split('\n'); if (l[0].startsWith('# ')) return { titulo: l[0].slice(2).trim(), texto: l.slice(1).join(' ').trim() };
    return { titulo: '', texto: b.replace(/\n/g, ' ') };
  });
}
function docConsent() {
  return `<div class="doc"><h4>Consentimiento informado para atención psicológica</h4>
    ${bloquesConsent().map(b => `<p>${b.titulo ? `<b>${esc(b.titulo)}.</b> ` : ''}${esc(b.texto)}</p>`).join('')}
    <p class="tiny muted">Versión ${S.consent.version} · ${fFull(S.consent.fecha)}. Te recomendamos que un abogado revise tu texto final.</p></div>`;
}
const pdfTxt = s => String(s || '').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x00-\xFF]/g, '');
function pdfConsent(pid) {
  const p = pac(pid); const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const M = 22, W = 210 - 2 * M; let y = 24;
  const salto = h => { if (y + h > 272) { doc.addPage(); y = 24; } };
  const parrafo = (t, size = 10.5, estilo = 'normal', fuente = 'helvetica', gap = 2.2) => { doc.setFont(fuente, estilo); doc.setFontSize(size); const ls = doc.splitTextToSize(pdfTxt(t), W); ls.forEach(l => { salto(size * 0.5); doc.text(l, M, y); y += size * 0.45; }); y += gap; };
  doc.setTextColor(44, 43, 39);
  doc.setFont('times', 'normal'); doc.setFontSize(12); doc.text(pdfTxt(S.pro.nombre || ''), M, y); y += 5;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(92, 90, 82); doc.text(pdfTxt([S.pro.titulo, S.pro.modalidad].filter(Boolean).join(' · ')), M, y); y += 12; doc.setTextColor(44, 43, 39);
  parrafo('Consentimiento informado para atención psicológica', 17, 'normal', 'times', 4);
  doc.setDrawColor(227, 225, 217); doc.line(M, y - 2, M + W, y - 2); y += 4;
  parrafo(`Paciente: ${p.nombre}${p.rut ? '  ·  RUT: ' + p.rut : ''}`, 10.5, 'bold', 'helvetica', 1);
  parrafo(`Fecha: ${p.consent.estado === 'firmado' ? fFull(p.consent.fecha) : '____ / ____ / ________'}`, 10.5, 'normal', 'helvetica', 5);
  bloquesConsent().forEach(b => { if (b.titulo) { salto(12); parrafo(b.titulo, 11, 'bold', 'helvetica', 0.5); } parrafo(b.texto); });
  y += 4;
  if (p.consent.estado === 'firmado') {
    salto(30); doc.setFillColor(238, 240, 234); doc.roundedRect(M, y, W, 24, 2, 2, 'F'); y += 7;
    parrafo('Registro de firma', 10.5, 'bold', 'helvetica', 0.5);
    parrafo(`Firmado el ${fFull(p.consent.fecha)} a las ${p.consent.hora || '--:--'}. ${p.consent.via}. Texto versión ${p.consent.version}.`, 10, 'normal', 'helvetica', 6);
  } else {
    salto(46); y += 14; doc.setDrawColor(44, 43, 39);
    doc.line(M, y, M + 75, y); doc.line(M + W - 75, y, M + W, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text('Firma del paciente', M, y); doc.text(pdfTxt('Firma ' + (S.pro.nombre || 'profesional')), M + W - 75, y); y += 14;
    doc.line(M, y, M + 75, y); y += 5; doc.text('Nombre y RUT del paciente (o de su representante)', M, y);
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(92, 90, 82); doc.text(pdfTxt(`Generado con Mi consulta · texto versión ${S.consent.version} · página ${i} de ${n}`), M, 287); }
  const nombre = `Consentimiento - ${p.nombre}${p.consent.estado === 'firmado' ? ' (firmado)' : ''}.pdf`;
  descargar(nombre, doc.output('blob'), 'application/pdf');
  log(p.consent.estado === 'firmado' ? 'Descargó el consentimiento con registro de firma' : 'Descargó el consentimiento para firmar', pid); guardar();
  toast('PDF descargado.');
}

/* ---------- importar pacientes (Excel / CSV), todo local ---------- */
const CAMPOS = { ignorar: 'No importar', nombre: 'Nombre', apellido: 'Apellidos', rut: 'RUT', correo: 'Correo', tel: 'Teléfono', dom: 'Domicilio', comuna: 'Comuna', prevision: 'Previsión', inicio: 'Fecha de inicio' };
const SINONIMOS = {
  nombre: ['nombre', 'nombres', 'nombre completo', 'nombre y apellido', 'nombre y apellidos', 'paciente', 'name', 'nombre paciente'],
  apellido: ['apellido', 'apellidos', 'apellido paterno', 'primer apellido', 'last name'],
  rut: ['rut', 'run', 'rut paciente', 'cedula', 'cedula de identidad', 'ci', 'documento', 'dni'],
  correo: ['correo', 'email', 'e-mail', 'mail', 'correo electronico', 'e mail'],
  tel: ['telefono', 'tel', 'celular', 'fono', 'whatsapp', 'movil', 'phone', 'numero', 'contacto'],
  dom: ['domicilio', 'direccion', 'address', 'calle'],
  comuna: ['comuna', 'ciudad'],
  prevision: ['prevision', 'isapre', 'fonasa', 'salud', 'sistema de salud', 'seguro'],
  inicio: ['inicio', 'fecha inicio', 'fecha de inicio', 'ingreso', 'fecha ingreso', 'desde', 'primera sesion']
};
function adivinarCampo(h) {
  const n = sinTildes(h).replace(/\.(?=\S)/g, '').replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ').trim(); if (!n) return 'ignorar';
  for (const [k, l] of Object.entries(SINONIMOS)) if (l.includes(n)) return k;
  for (const [k, l] of Object.entries(SINONIMOS)) if (l.some(s => s.length > 3 && n.includes(s))) return k;
  return 'ignorar';
}
function leerCSV(txt) {
  const linea = txt.split(/\r?\n/).find(l => l.trim()) || '';
  const sep = [';', ',', '\t'].map(s => [s, linea.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const filas = []; let f = [], c = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { f.push(c); c = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; f.push(c); filas.push(f); f = []; c = ''; } else c += ch;
  }
  if (c || f.length) { f.push(c); filas.push(f); }
  return filas;
}
function cargarScript(src) { return new Promise((ok, mal) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); }); }
let IMP = null;
async function importar() {
  const f = await elegirArchivo('.xlsx,.xls,.csv,.txt,.ods,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv');
  if (!f) return;
  let filas;
  try {
    if (/\.(csv|txt)$/i.test(f.name)) {
      const buf = new Uint8Array(await f.arrayBuffer()); let txt;
      try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { txt = new TextDecoder('windows-1252').decode(buf); }
      filas = leerCSV(txt.replace(/^\ufeff/, ''));
    } else {
      await cargarScript('vendor/xlsx.mini.min.js');
      const wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), { type: 'array', cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      filas = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd' });
    }
  } catch (e) { console.warn(e); toast('No pude leer ese archivo. Guárdalo como Excel (.xlsx) o CSV y prueba de nuevo.'); return; }
  filas = filas.map(r => r.map(x => String(x ?? '').trim())).filter(r => r.some(Boolean));
  if (filas.length < 2) { toast('La planilla está vacía o solo tiene encabezados.'); return; }
  let hi = filas.slice(0, 5).findIndex(r => r.some(h => adivinarCampo(h) === 'nombre')); if (hi < 0) hi = 0;
  const enc = filas[hi], datos = filas.slice(hi + 1);
  IMP = { archivo: f.name, enc, datos, mapa: enc.map(adivinarCampo) };
  if (!IMP.mapa.includes('nombre')) IMP.mapa[0] = 'nombre';
  vistaImport();
}
function filasImport() {
  const ex = new Set(S.pacientes.map(p => rutLimpio(p.rut)).filter(Boolean)), exN = new Set(S.pacientes.map(p => sinTildes(p.nombre)));
  return IMP.datos.map(r => {
    const o = {}; IMP.mapa.forEach((k, i) => { if (k !== 'ignorar' && r[i]) o[k] = o[k] ? o[k] + ' ' + r[i] : r[i]; });
    const nombre = [o.nombre, o.apellido].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    const pv = sinTildes(o.prevision); const prevision = /isapre|banmedica|colmena|consalud|cruz blanca|vida tres|nueva masvida|esencial/.test(pv) ? 'isapre' : /fonasa/.test(pv) ? 'fonasa' : 'particular';
    let inicio = hoy(); const fi = String(o.inicio || '');
    let m; if ((m = fi.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) inicio = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; else if ((m = fi.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) inicio = `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(m[2])}-${pad(m[1])}`;
    if (isNaN(d(inicio))) inicio = hoy();
    const rut = o.rut ? rutFormato(o.rut) : '';
    const dup = (rut && ex.has(rutLimpio(rut))) || exN.has(sinTildes(nombre));
    return { nombre, rut, rutOk: !rut || rutValido(rut), correo: o.correo || '', tel: o.tel || '', dom: o.dom || '', comuna: o.comuna || '', prevision, inicio, dup };
  }).filter(x => x.nombre);
}
function vistaImport() {
  const fs = filasImport(), nuevos = fs.filter(x => !x.dup), dups = fs.length - nuevos.length, malos = nuevos.filter(x => !x.rutOk).length;
  modal(`<div class="eyebrow">Importar pacientes</div><h2 style="margin-top:6px">${esc(IMP.archivo)}</h2>
    <p class="small muted" style="margin-bottom:12px">${IMP.datos.length} filas. El archivo se leyó aquí, en tu computador: no se envió a ninguna parte. Revisa que cada columna calce.</p>
    <div class="tablewrap"><table class="imp"><thead><tr>${IMP.enc.map((h, i) => `<th><div class="tiny muted" style="text-transform:none;letter-spacing:0">${esc(h || 'Columna ' + (i + 1))}</div><select onchange="IMP.mapa[${i}]=this.value;vistaImport()" aria-label="Columna ${esc(h)}">${Object.entries(CAMPOS).map(([k, l]) => `<option value="${k}" ${IMP.mapa[i] === k ? 'selected' : ''}>${l}</option>`).join('')}</select></th>`).join('')}</tr></thead>
    <tbody>${IMP.datos.slice(0, 4).map(r => `<tr>${IMP.enc.map((_, i) => `<td class="small ${IMP.mapa[i] === 'ignorar' ? 'muted' : ''}">${esc(r[i] || '')}</td>`).join('')}</tr>`).join('')}${IMP.datos.length > 4 ? `<tr><td colspan="${IMP.enc.length}" class="tiny muted">y ${IMP.datos.length - 4} más…</td></tr>` : ''}</tbody></table></div>
    <ul class="inc" style="margin:14px 0">${[`${nuevos.length} pacientes nuevos para importar`, dups ? `${dups} ya estaban en Mi consulta (mismo RUT o nombre): se saltan` : '', malos ? `${malos} con RUT que no calza: se importan igual y quedan marcados para revisar` : ''].filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>
    <p class="tiny muted" style="margin-bottom:12px">Solo se importan datos de contacto. Las notas clínicas no van en la planilla. El consentimiento queda pendiente para cada uno.</p>
    <div class="row"><button class="btn solid" ${nuevos.length ? '' : 'disabled'} onclick="importarOk()">Importar ${nuevos.length} pacientes</button><button class="btn ghost" onclick="IMP=null;cerrar()">Cancelar</button></div>`, true);
}
function importarOk() {
  const nuevos = filasImport().filter(x => !x.dup);
  nuevos.forEach(x => { const id = nid(); const { rutOk, dup, ...datos } = x; S.pacientes.push({ id, ...datos, consent: { estado: 'pendiente' }, notas: [], adjuntos: [], estadoTrat: 'En curso', motivo: '' }); log('Creó la ficha (importada)', id); });
  S.guia.pacientes = true; IMP = null; guardar(); cerrar();
  if (!S.wizard.listo) { S.wizard.importados = (S.wizard.importados || 0) + nuevos.length; render(); } else { location.hash = '#/pacientes'; render(); }
  toast(`${nuevos.length} pacientes importados en tu computador.`);
}

/* ---------- respaldo ---------- */
async function hacerRespaldo() {
  const nombre = `mi-consulta-respaldo-${hoy()}.micons`;
  const txt = await Boveda.exportar(S);
  let guardadoEn = 'Descargas';
  if (window.showSaveFilePicker && window.top === window) {
    try {
      const h = await showSaveFilePicker({ suggestedName: nombre, types: [{ description: 'Respaldo de Mi consulta', accept: { 'application/octet-stream': ['.micons'] } }] });
      const w = await h.createWritable(); await w.write(txt); await w.close(); guardadoEn = 'la carpeta que elegiste';
    } catch (e) { if (e.name === 'AbortError') return; descargar(nombre, txt, 'application/octet-stream'); }
  } else descargar(nombre, txt, 'application/octet-stream');
  S.respaldo.ultimo = hoy(); S.guia.respaldo = true; log('Hizo un respaldo cifrado', 0); guardar(); render();
  modal(`<h2>Respaldo listo</h2><p class="small muted" style="margin-bottom:12px">Se guardó <b>${esc(nombre)}</b> en ${guardadoEn}. Está cifrado con tu contraseña: sin ella nadie puede abrirlo.</p>
    <ol class="mini small" style="margin-bottom:14px">${guardadoEn === 'Descargas' ? '<li>Abre tu carpeta Descargas.</li>' : ''}<li>${S.respaldo.donde === 'nube' ? 'Súbelo a tu nube personal (iCloud, Google Drive u OneDrive).' : 'Cópialo a tu pendrive o disco externo.'}</li><li>Guarda los respaldos de cada mes: la ley pide conservar las fichas por al menos 15 años.</li></ol>
    <button class="btn solid sm" onclick="cerrar()">Entendido</button>`);
}
let RST = null;
function restaurarAjustes() {
  modal(`<h2>Restaurar un respaldo</h2><p class="small muted" style="margin-bottom:12px">Reemplaza todo lo que hay en este computador por el contenido del respaldo. Si tienes datos nuevos, haz antes un respaldo de ellos.</p>
    <label class="f"><span>Contraseña con que se hizo el respaldo</span><input type="password" id="rsp"></label>
    <div class="row"><button class="btn solid sm" onclick="restaurarElegir()">Elegir archivo</button><button class="btn ghost sm" onclick="cerrar()">Cancelar</button></div>`);
}
async function restaurarElegir() {
  const pass = $('#rsp').value; if (!pass) { toast('Escribe la contraseña del respaldo'); return; }
  const f = await elegirArchivo('.micons,application/json'); if (!f) return;
  try { RST = await Boveda.leerRespaldo(await f.text(), pass); }
  catch (e) { toast(e.message === 'clave' ? 'La contraseña no abre este respaldo.' : 'Ese archivo no es un respaldo de Mi consulta.'); return; }
  const e = RST.contenido.estado;
  modal(`<h2>¿Reemplazar todo?</h2><p class="small muted" style="margin-bottom:12px">Respaldo del ${fFull(RST.archivo.creado.slice(0, 10))}: ${e.pacientes.length} pacientes y ${e.citas.filter(c => c.pid).length} sesiones. Lo que hay ahora en este computador se reemplaza.</p>
    <div class="row"><button class="btn solid sm" onclick="restaurarOk()">Reemplazar y restaurar</button><button class="btn ghost sm" onclick="RST=null;cerrar()">Cancelar</button></div>`);
}
async function restaurarOk() { S = await Boveda.restaurar(RST, false); RST = null; migrar(); log('Restauró un respaldo', 0); guardar(); fichaAbierta = null; cerrar(); location.hash = '#/hoy'; render(); toast(`Respaldo restaurado: ${S.pacientes.length} pacientes.`); }

/* ---------- AJUSTES ---------- */
function setPro(k, v) { S.pro[k] = v; guardar(); }
function vAjustes() {
  const m = Boveda.meta() || {}; const hasta = m.activada ? `${d(m.activada).getDate()} de ${MNL[d(m.activada).getMonth()]} de ${d(m.activada).getFullYear() + 1}` : '';
  return shell('ajustes', `<div class="head"><div><div class="eyebrow">Configuración</div><h1>Ajustes</h1></div></div>
    <div class="grid g2"><div class="card"><h2>Tu consulta</h2>
      <label class="f"><span>Nombre que ven los pacientes</span><input type="text" value="${esc(S.pro.nombre)}" onchange="setPro('nombre',this.value.trim())"></label>
      <label class="f"><span>Descripción breve</span><input type="text" value="${esc(S.pro.titulo)}" onchange="setPro('titulo',this.value.trim())"></label>
      <div class="grid g2b"><label class="f"><span>Valor de la sesión</span><input type="number" value="${S.pro.precio}" step="1000" onchange="setPro('precio',+this.value)"></label>
      <label class="f"><span>Duración (minutos)</span><input type="number" value="${S.pro.duracion}" onchange="setPro('duracion',+this.value)"></label></div>
      <label class="f"><span>Cancelación sin cobro hasta (horas antes)</span><input type="number" value="${S.pro.cancel}" onchange="setPro('cancel',+this.value)"></label>
      <label class="f"><span>Datos de transferencia (para el mensaje de cobro)</span><textarea style="min-height:84px" placeholder="Nombre · RUT · Banco · Tipo y N° de cuenta · correo" onchange="setPro('transfer',this.value.trim())">${esc(S.pro.transfer)}</textarea></label></div>
    <div class="card"><h2>Horario</h2>
      <div class="chips">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(x => `<button class="${S.pro.dias.includes(x) ? 'on' : ''}" onclick="S.pro.dias=S.pro.dias.includes('${x}')?S.pro.dias.filter(y=>y!=='${x}'):[...S.pro.dias,'${x}'];S.guia.horario=true;guardar();render()">${x}</button>`).join('')}</div>
      <div class="grid g2b" style="margin-top:14px"><label class="f"><span>Primera sesión</span><select onchange="setPro('desde',this.value);render()">${['07:00', '08:00', '09:00', '10:00', '11:00', '12:00'].map(h => `<option ${S.pro.desde === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
      <label class="f"><span>Última sesión</span><select onchange="setPro('hasta',this.value);render()">${['16:00', '17:00', '18:00', '19:00', '20:00', '21:00'].map(h => `<option ${S.pro.hasta === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label></div>
      <label class="check"><input type="checkbox" ${S.pro.almuerzo ? 'checked' : ''} onchange="setPro('almuerzo',this.checked)"> Pausa de almuerzo de 13:00 a 15:00</label>
      <h2 style="margin-top:22px">Recordatorios</h2>
      <label class="f"><span>Te aviso que envíes el recordatorio</span><select onchange="setPro('rec',this.value)"><option ${S.pro.rec === '24' ? 'selected' : ''} value="24">24 horas antes</option><option ${S.pro.rec === '48' ? 'selected' : ''} value="48">48 horas antes</option></select></label>
      <p class="small muted">En Hoy aparecen las sesiones que necesitan recordatorio. Un clic abre WhatsApp con el mensaje listo; tú lo envías.</p></div>
    <div class="card" id="consentimiento"><h2>Consentimiento informado</h2><p class="small muted" style="margin-bottom:10px">Versión ${S.consent.version}. Puedes usar <b>{profesional}</b>, <b>{duracion}</b>, <b>{valor}</b> y <b>{cancelacion}</b>, que se completan solos. Una línea que empieza con <b>#</b> es un subtítulo.</p>
      <textarea id="ctxt" style="min-height:260px;font-size:14px">${esc(S.consent.texto)}</textarea>
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn sm solid" onclick="guardarConsent()">Guardar texto</button><button class="btn sm ghost" onclick="verConsent()">Vista previa</button><button class="btn sm ghost" onclick="if(confirm('¿Volver a la plantilla original?')){$('#ctxt').value=CONSENT_BASE}">Usar la plantilla original</button></div>
      <p class="tiny muted" style="margin-top:10px">La plantilla es un punto de partida. Te recomendamos que la revise un abogado.</p></div>
    <div class="card" id="respaldo"><h2>Respaldo</h2><dl class="kv" style="margin-bottom:12px"><dt>Último respaldo</dt><dd>${S.respaldo.ultimo ? fFull(S.respaldo.ultimo) : 'Nunca'}</dd><dt>Dónde lo guardas</dt><dd><select style="width:auto" onchange="S.respaldo.donde=this.value;guardar()"><option value="pendrive" ${S.respaldo.donde === 'pendrive' ? 'selected' : ''}>Pendrive o disco externo</option><option value="nube" ${S.respaldo.donde === 'nube' ? 'selected' : ''}>Mi nube personal</option></select></dd></dl>
      <p class="small muted" style="margin-bottom:12px">Tus fichas viven solo en este computador. Si se pierde o se daña, el respaldo es lo único que las recupera. Mi consulta te lo recuerda cada mes.</p>
      <div class="row" style="flex-wrap:wrap"><button class="btn sm solid" onclick="hacerRespaldo()">Hacer respaldo ahora</button><button class="btn sm ghost" onclick="restaurarAjustes()">Restaurar un respaldo</button></div>
      <h2 style="margin-top:22px">Seguridad</h2>
      <label class="f"><span>Cerrar con llave si no la uso por</span><select onchange="setPro('bloqueo',+this.value);iniciarBloqueo()">${[[5, '5 minutos'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora'], [0, 'Nunca (no recomendado)']].map(([v, l]) => `<option value="${v}" ${S.pro.bloqueo === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="row" style="flex-wrap:wrap"><button class="btn sm ghost" onclick="cambiarClave()">Cambiar contraseña</button><button class="btn sm ghost" onclick="cerrarConLlave()">Cerrar con llave ahora</button></div></div>
    <div class="card"><h2>Tu plan</h2><dl class="kv" style="margin-bottom:12px"><dt>Licencia</dt><dd>${esc(m.edicion || 'Escritorio')} · <span style="font-family:ui-monospace,monospace">${esc(m.licencia || '')}</span></dd><dt>Actualizaciones</dt><dd>${hasta ? 'Incluidas hasta el ' + hasta : '—'}</dd><dt>Agenda en línea</dt><dd>Próximamente: reservas de pacientes y recordatorios automáticos</dd><dt>Versión</dt><dd>${VERSION}</dd></dl>
      <p class="small muted" style="margin-bottom:12px">Tu clave sirve en un computador a la vez. Si cambias de computador, haz un respaldo y libera este; también puedes moverla desde el nuevo, hasta 3 veces en 12 meses.</p><div class="row" style="flex-wrap:wrap;margin-bottom:12px"><button class="btn sm ghost" onclick="liberarLic()">Liberar este computador</button></div>
      ${bloqueInstalar()}</div>
    <div class="card"><h2>Datos de ejemplo</h2>${S.ejemplo ? `<p class="small muted" style="margin-bottom:12px">Tienes pacientes de ejemplo cargados. Bórralos antes de agregar a tus pacientes reales.</p><button class="btn sm" onclick="borrarEjemplo()">Borrar pacientes de ejemplo</button>` : `<p class="small muted" style="margin-bottom:12px">Carga pacientes ficticios para conocer Mi consulta. Puedes borrarlos después con un clic.</p><button class="btn sm ghost" onclick="cargarEjemplo();render();toast('Pacientes de ejemplo cargados.')">Cargar datos de ejemplo</button>`}
      <h2 style="margin-top:22px">Empezar de cero</h2><p class="small muted" style="margin-bottom:12px">Borra todo de este computador. Haz un respaldo antes.</p><button class="btn sm bad" onclick="borrarTodoConfirmar()">Borrar todo</button></div>
    </div>`);
}
function guardarConsent() {
  const t = $('#ctxt').value.trim(); if (!t) { toast('El texto está vacío'); return; }
  if (t !== S.consent.texto) { S.consent = { version: S.consent.version + 1, fecha: hoy(), texto: t }; log('Cambió el texto del consentimiento a la versión ' + S.consent.version, 0); }
  S.guia.consent = true; guardar(); render(); toast(`Consentimiento guardado (versión ${S.consent.version}).`);
}
function verConsent() { const prev = S.consent.texto; S.consent.texto = $('#ctxt').value; const h = docConsent(); S.consent.texto = prev; modal(`${h}<button class="btn ghost sm" style="margin-top:12px" onclick="cerrar()">Cerrar</button>`, true); S.guia.consent = true; guardar(); }
function cambiarClave() {
  modal(`<h2>Cambiar contraseña</h2><label class="f"><span>Contraseña actual</span><input type="password" id="cc0"></label><label class="f"><span>Nueva contraseña (mínimo 8)</span><input type="password" id="cc1"></label><label class="f"><span>Repite la nueva</span><input type="password" id="cc2"></label>
    <p class="tiny muted" style="margin-bottom:12px">Tus respaldos antiguos se siguen abriendo con la contraseña con que se hicieron.</p>
    <div class="row"><button class="btn solid sm" id="ccb" onclick="cambiarClaveOk()">Cambiar</button><button class="btn ghost sm" onclick="cerrar()">Cancelar</button></div>`);
}
async function cambiarClaveOk() {
  const a = $('#cc0').value, b = $('#cc1').value, c = $('#cc2').value;
  if (b.length < 8) { toast('La nueva contraseña debe tener al menos 8 caracteres.'); return; }
  if (b !== c) { toast('Las contraseñas nuevas no coinciden.'); return; }
  $('#ccb').disabled = true; $('#ccb').textContent = 'Cifrando…';
  try { await Boveda.esperar(); await Boveda.cambiarClave(a, b); log('Cambió la contraseña', 0); guardar(); cerrar(); toast('Contraseña cambiada. Haz un respaldo nuevo.'); }
  catch (e) { $('#ccb').disabled = false; $('#ccb').textContent = 'Cambiar'; toast(e.message === 'clave' ? 'La contraseña actual no es correcta.' : 'No se pudo cambiar la contraseña.'); }
}

/* ---------- datos de ejemplo ---------- */
function cargarEjemplo() {
  const P = [['Valentina Soto Ruiz', '15.482.331-K', '+56 9 8123 4401', 'Lun', '10:00', 'particular', 'Av. Italia 1420, depto 52', 'Providencia'], ['Tomás Herrera Díaz', '18.903.442-3', '+56 9 7712 0932', 'Lun', '16:00', 'particular', 'Los Leones 880', 'Providencia'], ['Camila Fuentes Paz', '13.276.580-4', '+56 9 6611 2290', 'Mar', '09:00', 'particular', 'Pedro de Valdivia 3310', 'Ñuñoa'], ['Diego Morales Vera', '16.554.120-0', '+56 9 9902 1187', 'Mar', '18:00', 'isapre', 'Irarrázaval 2890, depto 1104', 'Ñuñoa'], ['Antonia Reyes León', '19.887.014-5', '+56 9 8890 7716', 'Mié', '11:00', 'particular', 'Santa Isabel 455', 'Santiago'], ['Martín Castro Ibáñez', '12.340.987-6', '+56 9 7345 6612', 'Jue', '15:00', 'isapre', 'Apoquindo 5600', 'Las Condes']];
  const textos = ['Retoma lo dicho la sesión anterior sobre el padre. Aparece por primera vez un recuerdo de la casa de la infancia; queda abierto.', 'Sesión de pocas palabras. Llega tarde y lo atribuye al tráfico. Señalo el retraso; responde con ironía.', 'Habla del trabajo y de la exigencia de «no fallar». Lapsus: dice «mi madre» por «mi jefa». Lo puntúo y corto la sesión.', 'Trae un sueño: una escalera que no termina. Asocia con la mudanza.'];
  const L = lunesDe(hoy());
  P.forEach((x, i) => {
    const id = nid(); const inicio = sumarDias(L, -7 * (6 + i));
    const p = { id, nombre: x[0], rut: x[1], correo: sinTildes(x[0].split(' ')[0][0] + x[0].split(' ')[1]) + '@correo.cl', tel: x[2], prevision: x[5], dom: x[6], comuna: x[7], inicio, estadoTrat: 'En curso', motivo: 'Consulta por angustia persistente y dificultad para sostener decisiones.', notas: [], adjuntos: [], ej: true,
      consent: i === 5 ? { estado: 'pendiente' } : { estado: 'firmado', fecha: inicio, hora: '09:4' + i, version: S.consent.version, via: 'Firmó en papel en la consulta' } };
    S.pacientes.push(p);
    for (let w = -5; w <= 1; w++) {
      const f = sumarDias(L, 7 * w + DIAIDX[x[3]] - 1); if (f < inicio) continue;
      const pasada = f < hoy();
      const debe = pasada && ((i === 1 && w >= -2) || (i === 4 && w === -1));
      S.citas.push({ id: nid(), pid: id, fecha: f, hora: x[4], estado: pasada ? 'realizada' : i === 3 ? 'por confirmar' : 'confirmada', pago: pasada ? (debe ? 'pendiente' : 'pagado') : null, medio: pasada && !debe ? 'Transferencia' : '', boleta: pasada && !debe && w < -1, monto: S.pro.precio, rec: pasada ? 'enviado' : 'no', ej: true });
      if (pasada && w >= -3) p.notas.unshift({ id: nid(), fecha: f, texto: textos[(i + w + 8) % textos.length], t: f + ' 20:00', versiones: [] });
    }
  });
  S.ejemplo = true; guardar();
}
function borrarEjemplo() {
  if (!confirm('¿Borrar los pacientes de ejemplo y sus sesiones?')) return;
  const ids = new Set(S.pacientes.filter(p => p.ej).map(p => p.id));
  S.pacientes = S.pacientes.filter(p => !p.ej); S.citas = S.citas.filter(c => !c.ej && !ids.has(c.pid)); S.accesos = S.accesos.filter(a => !ids.has(a.pid));
  S.ejemplo = false; fichaAbierta = null; guardar(); render(); toast('Pacientes de ejemplo borrados.');
}

/* ---------- AYUDA ---------- */
const AYUDA = {
  instalar: ['Instalar Mi consulta en tu computador', 'Mi consulta se instala desde el navegador, sin descargar programas. Queda con su ícono y funciona sin internet.', [
    '<b>En Windows o Mac con Chrome o Edge:</b> abre el enlace de Mi consulta y pulsa el ícono de instalar ⊕ a la derecha de la barra de direcciones (o el menú ⋮ → «Instalar Mi consulta»).',
    '<b>En Mac con Safari (versión 17 o más nueva):</b> menú Archivo → «Agregar al Dock». Hazlo sí o sí: si usas Safari sin instalarla, Safari puede borrar los datos de sitios que no visitas en una semana.',
    'Desde ese momento ábrela desde su ícono, como cualquier programa. No necesitas internet.',
    'Tus datos quedan en ese navegador y ese computador. No borres los «datos de sitios» del navegador; si lo haces, se borran también tus fichas, y solo tu respaldo las recupera.'], 'Volver a Ajustes', "location.hash='#/ajustes'"],
  pacientes: ['Agregar a tus pacientes actuales', 'Tú subes tus pacientes en tu computador. Nadie de Somos Áncora ve ni recibe ese archivo.', [
    'Abre tu Excel o Google Sheets con tus pacientes. Basta una fila por paciente con nombre, RUT, correo y teléfono. Desde Google Sheets: Archivo → Descargar → Excel o CSV.',
    'Ve a Pacientes y pulsa «Importar planilla». Elige el archivo.',
    'Mi consulta reconoce las columnas sola. Revisa la vista previa, corrige lo que no calce y pulsa «Importar».',
    'Los que ya firmaron el consentimiento en papel: entra a su ficha, pestaña Consentimiento, y pulsa «Registrar firma».',
    '¿Fichas anteriores? No hace falta traspasarlas. Si quieres, sube el PDF o una foto en la ficha del paciente, en «Antecedentes».'], 'Importar planilla', 'importar()'],
  whatsapp: ['Recordatorios por WhatsApp', 'Mi consulta no envía mensajes sola, porque funciona sin internet y no guarda nada fuera de tu computador. Te deja el mensaje escrito y tú lo envías con un clic.', [
    'En Hoy, en «Pendientes», aparecen las sesiones que necesitan recordatorio (24 o 48 horas antes, lo eliges en Ajustes).',
    'Pulsa «WhatsApp». Se abre WhatsApp (la app o WhatsApp Web) con el chat del paciente y el mensaje listo.',
    'Revisa y pulsa enviar. Mi consulta lo marca como enviado.',
    'Cuando el paciente responda 1, abre la sesión en la agenda y pulsa «Confirmó».'], 'Ir a Hoy', "location.hash='#/hoy'"],
  consentimiento: ['Tu consentimiento informado', 'Partes de una plantilla. Puedes usarla tal cual o editarla.', [
    'Lee y ajusta el texto en Ajustes → Consentimiento informado. Tu valor, duración y política de cancelación se completan solos.',
    'En la ficha de cada paciente, pestaña Consentimiento, descarga el PDF con sus datos para firmar.',
    'Cuando lo firme, pulsa «Registrar firma» y, si quieres, adjunta la foto o el escaneo. Queda con fecha, hora y versión del texto.',
    'Después puedes descargar el PDF con el registro de la firma cuando lo necesites.'], 'Ir al texto', "location.hash='#/ajustes/consentimiento'"],
  boleta: ['Emitir tu primera boleta', 'Las boletas se emiten en el SII, que no permite hacerlo desde otros programas. Mi consulta te deja cada dato listo para copiar y te guía en siete pasos.', [
    'Ve a Cobros y boletas. Junto a cada paciente con sesiones pagadas aparece «Emitir boleta».',
    'Pulsa «Abrir el SII». Se abre la página oficial en otra pestaña; entra con tu RUT y clave.',
    'Sigue los pasos y copia cada dato con su botón.',
    'Al terminar, escribe el número de la boleta y pulsa «Ya la emití».'], 'Ir a Cobros y boletas', "location.hash='#/cobros'"],
  respaldo: ['Respaldar o cambiar de computador', 'Tus fichas viven en tu computador. El respaldo es tu seguro.', [
    'Cada mes Mi consulta te recuerda hacer tu respaldo. Pulsa «Hacer respaldo ahora» en Ajustes → Respaldo.',
    'Se guarda un archivo que termina en .micons, cifrado con tu contraseña. Guárdalo en tu pendrive o tu nube personal. Sin tu contraseña nadie puede abrirlo.',
    'Si cambias de computador: abre Mi consulta en el nuevo, elige «Ya la uso en otro computador», pega tu clave de licencia, escribe tu contraseña y elige el respaldo.',
    'Guarda tus respaldos: la ley pide conservar las fichas por al menos 15 años.'], 'Ir a Respaldo', "location.hash='#/ajustes/respaldo'"],
  seguridad: ['Tu contraseña y la seguridad', 'Todo lo que guardas se cifra con tu contraseña antes de escribirse en el disco.', [
    'Sin la contraseña no se pueden leer las fichas, ni siquiera copiando los archivos del computador.',
    'Si te alejas del computador, pulsa «Cerrar con llave». También se cierra sola si no la usas por un rato (lo eliges en Ajustes).',
    'Anota tu contraseña en papel y guárdala en un lugar seguro. Si la olvidas, nadie puede recuperarla.',
    'Cada vez que abres o cambias una ficha queda registrado en su «Registro de accesos».'], 'Ir a Ajustes', "location.hash='#/ajustes'"]
};
function vAyuda(k) {
  if (k && AYUDA[k]) {
    const [t, intro, pasos, cta, act] = AYUDA[k];
    return shell('ayuda', `<a href="#/ayuda" class="small muted" style="text-decoration:none">← Ayuda</a>
      <div class="head" style="margin-top:10px"><div><div class="eyebrow">Guía</div><h1>${t}</h1></div></div>
      <div class="card" style="max-width:760px"><p class="muted" style="margin-bottom:16px">${intro}</p>
      <ol class="pasos">${pasos.map(x => `<li>${x}</li>`).join('')}</ol>
      ${k === 'instalar' ? `<div style="margin-top:16px">${bloqueInstalar()}</div>` : ''}
      <button class="btn solid" style="margin-top:18px" onclick="${act}">${cta}</button></div>`);
  }
  return shell('ayuda', `<div class="head"><div><div class="eyebrow">Ayuda</div><h1>Todo lo haces <i>tú</i>, en minutos.</h1></div></div>
    <div class="grid g3">${Object.entries(AYUDA).map(([key, v]) => `<a class="card hl" href="#/ayuda/${key}"><h3 style="margin-bottom:6px">${v[0]}</h3><p class="small muted">${v[1]}</p></a>`).join('')}</div>`);
}

/* ---------- CÓMO FUNCIONA ---------- */
function vComo() {
  return shell('como', `<div class="head"><div><div class="eyebrow">El recorrido completo</div><h1>Cómo funciona <i>Mi consulta</i></h1></div></div>
    <div class="flow" style="margin-bottom:22px">
      <div><b>Agenda</b>Anotas cada sesión, o la dejas repetida cada semana. Ves tus horas libres de un vistazo.</div>
      <div><b>Consentimiento</b>Descargas el PDF con los datos del paciente, lo firma y lo registras en su ficha.</div>
      <div><b>Recordatorio</b>Mi consulta te avisa a quién recordarle. Un clic abre WhatsApp con el mensaje listo.</div>
      <div><b>Sesión y nota</b>Escribes tu nota en la ficha. Es reservada y queda registro de cada acceso.</div>
      <div><b>Cobro</b>Marcas si pagó o si quedó debiendo. Le recuerdas el pago con un clic.</div>
      <div><b>Boleta y mes</b>Ves qué boletas faltan, cuánto apartar para impuesto y descargas el mes.</div>
    </div>
    <div class="grid g3">
      <div class="card"><h2>Dónde están tus datos</h2><p class="small muted">Solo en este computador, cifrados con tu contraseña (AES de 256 bits). No hay servidor: Somos Áncora no recibe nada. Por eso el respaldo mensual es tan importante.</p></div>
      <div class="card"><h2>Qué cubre de la ley</h2><p class="small muted">Ficha por paciente, reservada y conservada (Ley 20.584). Consentimiento registrado con fecha y versión. Datos sensibles cifrados y con registro de accesos (Ley 21.719).</p></div>
      <div class="card"><h2>Qué no hace todavía</h2><p class="small muted">No emite boletas en el SII (eso solo se puede en el SII), no cobra con tarjeta y no envía recordatorios solo. La Agenda en línea, con reservas y recordatorios automáticos, viene después.</p></div>
    </div>`);
}

/* ---------- GUÍA INICIAL (pasos 2 a 7) ---------- */
function wz(n) { S.wizard.paso = n; guardar(); render(); window.scrollTo(0, 0); }
function vBienvenida() {
  const W = S.wizard, n = W.paso; let b = '';
  if (n === 2) b = `<h2>Tu consulta</h2><p class="small muted" style="margin-bottom:14px">Así apareces en los recordatorios, el consentimiento y los mensajes de cobro.</p>
    <label class="f"><span>Tu nombre profesional</span><input type="text" id="w-nombre" value="${esc(S.pro.nombre)}" placeholder="Ps. Nombre Apellido"></label>
    <label class="f"><span>Descripción breve</span><input type="text" id="w-titulo" value="${esc(S.pro.titulo)}"></label>
    <div class="grid g2b"><label class="f"><span>Valor de la sesión</span><input type="number" step="1000" id="w-precio" value="${S.pro.precio}"></label>
    <label class="f"><span>Duración (min)</span><input type="number" id="w-dur" value="${S.pro.duracion}"></label></div>
    <label class="f"><span>Modalidad</span><select id="w-mod">${['Presencial y en línea', 'Solo presencial', 'Solo en línea'].map(x => `<option ${S.pro.modalidad === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
  if (n === 3) b = `<h2>¿Cuándo atiendes?</h2><p class="small muted" style="margin-bottom:14px">Así tu agenda te muestra tus horas libres. Puedes cambiarlo y bloquear horas después.</p>
    <div class="chips">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(x => `<button class="${S.pro.dias.includes(x) ? 'on' : ''}" onclick="S.pro.dias=S.pro.dias.includes('${x}')?S.pro.dias.filter(y=>y!=='${x}'):[...S.pro.dias,'${x}'];guardar();render()">${x}</button>`).join('')}</div>
    <div class="grid g2b" style="margin-top:14px"><label class="f"><span>Primera sesión</span><select onchange="setPro('desde',this.value)">${['07:00', '08:00', '09:00', '10:00', '11:00', '12:00'].map(h => `<option ${S.pro.desde === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
    <label class="f"><span>Última sesión</span><select onchange="setPro('hasta',this.value)">${['16:00', '17:00', '18:00', '19:00', '20:00', '21:00'].map(h => `<option ${S.pro.hasta === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" ${S.pro.almuerzo ? 'checked' : ''} onchange="setPro('almuerzo',this.checked)"> Pausa de almuerzo de 13:00 a 15:00</label>`;
  if (n === 4) b = `<h2>Tu consentimiento informado</h2><p class="small muted" style="margin-bottom:14px">Partimos de una plantilla con tu valor, duración y política de cancelación. Puedes editarla ahora o después en Ajustes.</p>${docConsent()}
    <label class="f" style="margin-top:12px"><span>Cancelación sin cobro hasta (horas antes)</span><input type="number" value="${S.pro.cancel}" onchange="setPro('cancel',+this.value);render()" style="max-width:140px"></label>`;
  if (n === 5) b = `<h2>Recordatorios</h2><p class="small muted" style="margin-bottom:14px">Mi consulta funciona sin internet, así que no envía mensajes sola. Te avisa a quién recordarle y, con un clic, abre WhatsApp con el mensaje ya escrito.</p>
    <div class="wa"><div class="b">Hola Valentina, te recuerdo tu sesión con ${esc(S.pro.nombre || 'tu psicóloga')} el martes 15 de diciembre a las 10:00.\n\nResponde 1 para confirmar o 2 si necesitas cambiarla.</div><div class="t">Lo envías tú, con un clic</div></div>
    <label class="f" style="margin-top:14px"><span>Avisarme</span><select onchange="setPro('rec',this.value)"><option value="24" ${S.pro.rec === '24' ? 'selected' : ''}>24 horas antes</option><option value="48" ${S.pro.rec === '48' ? 'selected' : ''}>48 horas antes</option></select></label>
    <div class="sepbox" style="margin-top:16px"><h3>¿Quieres que salgan solos?</h3><p class="small muted">Viene la Agenda en línea: tus pacientes reservan solos y los recordatorios salen automáticos. Te avisaremos cuando esté disponible.</p></div>`;
  if (n === 6) b = `<h2>Tus pacientes actuales</h2><p class="small muted" style="margin-bottom:14px">Los subes tú. El archivo se lee aquí, en tu computador, y no sale de él: nadie de Somos Áncora lo ve ni lo recibe.</p>
    ${W.importados ? `<div class="aviso-f ok">${W.importados} pacientes importados en tu computador. Puedes revisarlos en Pacientes.</div>` : ''}
    <div class="opt ${W.plan === 'xlsx' ? 'on' : ''}" onclick="S.wizard.plan='xlsx';render()"><b>Subir mi planilla</b><span class="small muted">Excel o CSV. Mi consulta reconoce las columnas sola: nombre, RUT, correo, teléfono.</span></div>
    ${W.plan === 'xlsx' ? `<button class="btn sm" style="margin:-2px 0 12px" onclick="importar()">Elegir archivo…</button>` : ''}
    <div class="opt ${W.plan === 'mano' ? 'on' : ''}" onclick="S.wizard.plan='mano';render()"><b>Los agrego de a uno</b><span class="small muted">Desde Pacientes → Nuevo paciente. Nombre y teléfono bastan.</span></div>
    <div class="opt ${W.plan === 'cero' ? 'on' : ''}" onclick="S.wizard.plan='cero';render()"><b>Parto de cero</b><span class="small muted">Agrego a cada paciente cuando llegue.</span></div>
    <div class="opt ${W.plan === 'ejemplo' ? 'on' : ''}" onclick="S.wizard.plan='ejemplo';render()"><b>Primero quiero probar con pacientes de ejemplo</b><span class="small muted">Datos ficticios que después borras con un clic desde Ajustes.</span></div>
    <div class="sepbox" style="margin-top:18px"><h3>¿Y las fichas que ya tienes?</h3><p class="small muted">No hace falta traspasarlas. Si quieres tenerlas a mano, en la ficha de cada paciente adjuntas el PDF o una foto de la ficha anterior, en «Antecedentes». Si están en papel, puedes seguir guardándolas en papel: la ley pide conservarlas, no digitalizarlas.</p></div>`;
  if (n === 7) b = `<h2>Tu consulta está lista.</h2><p class="muted" style="margin-bottom:16px">Todo quedó guardado y cifrado en este computador.</p>
    <ul class="inc" style="margin-top:8px"><li>Horario: ${S.pro.dias.join(', ')} · ${S.pro.desde} a ${S.pro.hasta}</li><li>Sesión de ${S.pro.duracion} min · ${clp(S.pro.precio)}</li><li>Consentimiento listo (versión ${S.consent.version})</li><li>Recordatorios: te avisamos ${S.pro.rec} h antes y los envías con un clic</li><li>Respaldo: cada mes te recordamos guardarlo ${S.respaldo.donde === 'nube' ? 'en tu nube personal' : 'en tu pendrive'}</li></ul>
    <div style="margin-top:16px">${bloqueInstalar()}</div>
    <button class="btn solid big" style="margin-top:18px" onclick="terminarGuia()">Ir a mi consulta</button>`;
  const sig = n === 2 ? `if(!$('#w-nombre').value.trim()){toast('Escribe tu nombre profesional');return}S.pro.nombre=$('#w-nombre').value.trim();S.pro.titulo=$('#w-titulo').value.trim();S.pro.precio=+$('#w-precio').value||40000;S.pro.duracion=+$('#w-dur').value||50;S.pro.modalidad=$('#w-mod').value;wz(3)` :
    n === 3 ? `if(!S.pro.dias.length){toast('Elige al menos un día');return}wz(4)` : n === 6 ? `if(S.wizard.plan==='ejemplo'&&!S.ejemplo)cargarEjemplo();wz(7)` : `wz(${n + 1})`;
  return `${topAncora('Configuración inicial · paso ' + n + ' de 7')}<div class="anc-wrap" style="max-width:760px;padding-top:30px">${pasosWz(n)}
    <div class="card" style="padding:28px">${b}
    ${n < 7 ? `<div class="row" style="margin-top:22px">${n > 2 ? `<button class="btn ghost" onclick="wz(${n - 1})">Atrás</button>` : ''}<button class="btn solid" onclick="${sig}">Continuar</button></div>` : ''}</div></div>`;
}
function terminarGuia() { S.wizard.listo = true; S.guia.horario = true; S.guia.consent = true; if (S.pacientes.length) S.guia.pacientes = true; guardar(); location.hash = '#/hoy'; render(); toast('Bienvenida a Mi consulta.'); }

/* ---------- router y arranque ---------- */
const AVISO_PRUEBA = () => Boveda.enMemoria() ? `<div class="aviso-f prueba" role="note"><span><b>Modo prueba.</b> Este visor no deja guardar en el computador: lo que hagas se borra al recargar o cerrar la pestaña. Instalada desde su dirección definitiva, Mi consulta sí guarda todo.</span></div>` : '';
function render() {
  const app = $('#app');
  if (!Boveda.abierta() || !S) { app.innerHTML = AVISO_PRUEBA() + (Boveda.meta() ? vBloqueo() : vEntrada()); const p = $('#bpass'); if (p) p.focus(); return; }
  if (LIC.inactiva) { app.innerHTML = AVISO_PRUEBA() + vLicInactiva(); return; }
  if (!S.wizard.listo) { app.innerHTML = AVISO_PRUEBA() + vBienvenida(); return; }
  const h = (location.hash || '#/hoy').slice(2).split('/');
  const v = { hoy: vHoy, agenda: vAgenda, pacientes: vPacientes, supervisiones: vSupervisiones, paciente: () => vFicha(h[1], h[2]), cobros: () => vCobros(h[1]), ajustes: vAjustes, como: vComo, ayuda: () => vAyuda(h[1]) }[h[0]] || vHoy;
  app.innerHTML = v();
  if (h[0] === 'ajustes' && h[1]) { const el = document.getElementById(h[1]); if (el) el.scrollIntoView({ block: 'start' }); }
  if (h[0] === 'paciente' && h[2]) try { history.replaceState(null, '', '#/paciente/' + h[1]); } catch (e) { /* visor sin historial */ }
}
window.addEventListener('hashchange', () => { cerrar(); render(); if (!/#\/ajustes\/./.test(location.hash)) window.scrollTo(0, 0); });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') cerrar(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) cerrar(); });
(async function arranque() {
  try { if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* visor sin permiso: la app sigue */ }
  try { if (!crypto.subtle) throw new Error('sin cifrado'); await Boveda.existe(); } catch (e) {
    $('#app').innerHTML = `<div class="bloqueo"><div class="card" style="max-width:540px;padding:28px"><h2>Este navegador no permite cifrar datos</h2>
      <p class="small muted" style="margin:8px 0 16px">Abre Mi consulta en Chrome, Edge o Safari, desde su dirección segura (https).</p></div></div>`; return; }
  render();
})();
