/* Mi consulta · vistas diarias: Hoy, Agenda, Pacientes, Ficha, Cobros. */
const NAV = [['hoy', 'Hoy'], ['agenda', 'Agenda'], ['pacientes', 'Pacientes'], ['supervisiones', 'Supervisiones'], ['cobros', 'Cobros y boletas'], ['ayuda', 'Ayuda'], ['ajustes', 'Ajustes'], ['como', 'Cómo funciona']];
function shell(ruta, body) {
  return `<div class="shell"><aside class="side">
    <div class="logo">Mi consulta<b>.</b></div><div class="sub">de Somos Áncora</div>
    <nav class="nav">${NAV.map(([k, l]) => `<a href="#/${k}" class="${ruta === k ? 'on' : ''}">${ic(k)}${l}</a>`).join('')}</nav>
    <div class="sep"></div>
    <button class="switch" onclick="cerrarConLlave()">${ic('lock', 13)} Cerrar con llave</button>
    <div class="who"><strong>${esc(S.pro.nombre || 'Tu consulta')}</strong>${esc(Boveda.meta()?.edicion || 'Escritorio')}</div>
  </aside><main>${AVISO_PRUEBA()}${S.ejemplo ? `<div class="aviso-f" style="margin-bottom:18px"><span>Estás viendo <b>pacientes de ejemplo</b>. Cuando quieras empezar con los tuyos, bórralos en Ajustes.</span><a class="btn sm" href="#/ajustes">Ir a Ajustes</a></div>` : ''}${body}</main></div>`;
}
const saludo = () => { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches'; };
const activa = c => c.pid && !['cancelada', 'bloqueo'].includes(c.estado);
const cobrable = c => c.estado === 'realizada' || (c.estado === 'no asistió' && c.pago);
function respaldoPendiente() {
  if (!S.pacientes.length) return false;
  const u = S.respaldo.ultimo; if (!u) return true;
  return u.slice(0, 7) < hoy().slice(0, 7);
}
function porRecordar() {
  const ahora = new Date(), lim = new Date(ahora.getTime() + (+S.pro.rec || 24) * 3600000 + 6 * 3600000);
  return S.citas.filter(c => activa(c) && ['por confirmar', 'confirmada'].includes(c.estado) && c.rec !== 'enviado')
    .filter(c => { const t = new Date(`${c.fecha}T${c.hora}:00`); return t > ahora && t <= lim; })
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
}

/* ---------- HOY ---------- */
function vHoy() {
  const H = hoy(), L = lunesDe(H), semanaF = [0, 1, 2, 3, 4, 5, 6].map(k => sumarDias(L, k));
  const deHoy = S.citas.filter(c => c.fecha === H && activa(c)).sort((a, b) => a.hora.localeCompare(b.hora));
  const semana = S.citas.filter(c => semanaF.includes(c.fecha) && activa(c));
  const ocupadas = S.citas.filter(c => semanaF.includes(c.fecha) && c.estado !== 'cancelada').length;
  const libres = Math.max(0, diasSemana(L).length * horasDia().length - ocupadas);
  const deuda = S.citas.filter(c => cobrable(c) && c.pago === 'pendiente');
  const sinBoleta = S.citas.filter(c => cobrable(c) && c.pago === 'pagado' && !c.boleta);
  const sinConsent = S.pacientes.filter(p => p.estadoTrat !== 'Alta' && p.consent.estado !== 'firmado');
  const recs = porRecordar();
  const mesK = H.slice(0, 7);
  const mes = S.citas.filter(c => c.fecha.startsWith(mesK) && cobrable(c) && c.pago === 'pagado').reduce((a, c) => a + c.monto, 0);
  const alerts = [
    respaldoPendiente() ? `<div class="alert"><span class="dot v"></span><div style="flex:1"><h3>Haz tu respaldo de ${MNL[d(H).getMonth()]}</h3><div class="small muted">${S.respaldo.ultimo ? `El último fue el ${fFull(S.respaldo.ultimo)}.` : 'Aún no has hecho ninguno.'} Guárdalo ${S.respaldo.donde === 'nube' ? 'en tu nube personal' : 'en tu pendrive'}.</div></div><button class="btn sm solid" onclick="hacerRespaldo()">Respaldar</button></div>` : '',
    ...recs.map(c => `<div class="alert"><span class="dot"></span><div style="flex:1"><h3>Recordatorio para ${esc(pac(c.pid).nombre)}</h3><div class="small muted">${fLarga(c.fecha)}, ${c.hora}. Aún no se lo envías.</div></div><button class="btn sm ghost" onclick="enviarRecordatorio(${c.id})">${ic('wa', 14)} WhatsApp</button></div>`),
    ...sinConsent.slice(0, 6).map(p => `<div class="alert"><span class="dot"></span><div style="flex:1"><h3>${esc(p.nombre)} aún no firma el consentimiento</h3><div class="small muted">Descarga el PDF y regístralo en su ficha cuando lo firme.</div></div><a class="btn sm ghost" href="#/paciente/${p.id}/consent">Ver</a></div>`),
    sinConsent.length > 6 ? `<div class="alert"><span class="dot"></span><div style="flex:1"><h3>y ${sinConsent.length - 6} pacientes más sin consentimiento</h3></div><a class="btn sm ghost" href="#/pacientes">Ver</a></div>` : '',
    deuda.length ? `<div class="alert"><span class="dot"></span><div style="flex:1"><h3>${deuda.length} ${deuda.length === 1 ? 'sesión' : 'sesiones'} sin pagar · ${clp(deuda.reduce((a, c) => a + c.monto, 0))}</h3><div class="small muted">${esc([...new Set(deuda.map(c => primerNombre(pac(c.pid)?.nombre)))].join(', '))}</div></div><a class="btn sm ghost" href="#/cobros/${deuda[0].fecha.slice(0, 7)}">Ver cobros</a></div>` : '',
    sinBoleta.length ? `<div class="alert"><span class="dot"></span><div style="flex:1"><h3>${sinBoleta.length} ${sinBoleta.length === 1 ? 'boleta' : 'boletas'} por emitir</h3><div class="small muted">Sesiones ya pagadas que todavía no tienen boleta de honorarios.</div></div><a class="btn sm ghost" href="#/cobros/${sinBoleta[0].fecha.slice(0, 7)}">Emitir</a></div>` : ''
  ].join('');
  return shell('hoy', `
    <div class="head"><div><div class="eyebrow">${fLarga(H)}</div><h1>${saludo()}${primerNombre(S.pro.nombre) ? `, <i>${esc(primerNombre(S.pro.nombre))}</i>` : ''}.</h1></div>
      <a class="btn solid" href="#/agenda">Abrir agenda</a></div>
    <div class="grid g4" style="margin-bottom:18px">
      <div class="card kpi"><div class="l">Sesiones hoy</div><div class="n">${deHoy.length}</div><div class="l">${deHoy.filter(c => c.rec === 'enviado').length} con recordatorio enviado</div></div>
      <div class="card kpi"><div class="l">Esta semana</div><div class="n">${semana.length}</div><div class="l">${libres} horas libres</div></div>
      <div class="card kpi"><div class="l">Te deben</div><div class="n">${clp(deuda.reduce((a, c) => a + c.monto, 0))}</div><div class="l">${deuda.length} sesiones</div></div>
      <div class="card kpi"><div class="l">Cobrado en ${MNL[d(H).getMonth()]}</div><div class="n">${clp(mes)}</div><div class="l">bruto, antes de impuesto</div></div>
    </div>
    ${guiaCard()}
    <div class="grid g2">
      <div class="card"><h2>Hoy</h2><div class="list">${deHoy.length ? deHoy.map(filaCita).join('') : '<p class="muted">No tienes sesiones hoy.</p>'}</div></div>
      <div class="card"><h2>Pendientes</h2>${alerts || '<p class="muted">Todo al día.</p>'}</div>
    </div>`);
}
function filaCita(c) {
  const p = pac(c.pid);
  return `<div class="row" style="cursor:pointer" onclick="verCita(${c.id})"><span class="hora">${c.hora}</span>
    <div style="flex:1;min-width:0"><div style="font-weight:500">${esc(p.nombre)}</div><div class="tiny muted">${p.prevision === 'isapre' ? 'Reembolso Isapre' : p.prevision === 'fonasa' ? 'Fonasa' : 'Particular'} · ${S.pro.duracion} min</div></div>
    ${estadoPill(c)}</div>`;
}
function estadoPill(c) {
  if (c.estado === 'realizada') return c.pago === 'pagado' ? '<span class="pill ok">Pagada</span>' : '<span class="pill bad">Por pagar</span>';
  if (c.estado === 'no asistió') return c.pago === 'pendiente' ? '<span class="pill bad">No asistió · se cobra</span>' : c.pago === 'pagado' ? '<span class="pill ok">No asistió · pagada</span>' : '<span class="pill warn">No asistió</span>';
  if (c.estado === 'cancelada') return '<span class="pill">Cancelada</span>';
  if (c.estado === 'por confirmar') return '<span class="pill warn">Por confirmar</span>';
  return '<span class="pill ok">Confirmada</span>';
}
function guiaCard() {
  const items = [
    ['horario', 'Revisa tus días y horas de atención', '#/ajustes'],
    ['consent', 'Revisa tu consentimiento informado', '#/ajustes/consentimiento'],
    ['pacientes', 'Agrega a tus pacientes actuales', '#/pacientes'],
    ['recordatorio', 'Envía tu primer recordatorio por WhatsApp', '#/ayuda/whatsapp'],
    ['boleta', 'Emite tu primera boleta con la guía', '#/ayuda/boleta'],
    ['respaldo', 'Haz tu primer respaldo', '#/ajustes/respaldo']
  ];
  const n = items.filter(x => S.guia[x[0]]).length;
  if (n === items.length || S.guia.oculta) return '';
  return `<div class="card guia-ini" style="margin-bottom:18px"><div class="row between" style="flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Guía de inicio</h2><div class="small muted">${n} de ${items.length} listos</div></div>
    <div class="row"><div class="bar"><span style="width:${n / items.length * 100}%"></span></div><button class="tiny muted linklike" onclick="S.guia.oculta=true;guardar();render()">Ocultar</button></div></div>
    <div class="gi">${items.map(([k, t, h]) => `<a href="${h}" class="${S.guia[k] ? 'ok' : ''}" onclick="${k === 'horario' ? 'S.guia.horario=true;guardar();' : ''}"><span class="ck">${S.guia[k] ? '✓' : ''}</span>${t}</a>`).join('')}</div></div>`;
}

/* ---------- AGENDA ---------- */
const semBase = () => { const d = new Date().getDay(); return (d === 0 || (d === 6 && !S.pro.dias.includes('Sáb'))) ? 1 : 0; };
let semAg = null;
function horasDia() {
  const r = [], a = +S.pro.desde.slice(0, 2), b = +S.pro.hasta.slice(0, 2);
  for (let h = a; h <= b; h++) { if (S.pro.almuerzo && (h === 13 || h === 14)) continue; r.push(pad(h) + ':00'); }
  return r;
}
function diasSemana(L) {
  const base = [...S.pro.dias].sort((a, b) => DIAIDX[a] - DIAIDX[b]).map(x => sumarDias(L, DIAIDX[x] - 1));
  const extra = S.citas.filter(c => c.estado !== 'cancelada' && c.fecha >= L && c.fecha <= sumarDias(L, 6)).map(c => c.fecha);
  return [...new Set([...base, ...extra])].sort();
}
let filtroAg = null, agendarTras = null;
function vAgenda() {
  if (semAg === null) semAg = semBase();
  const H = hoy(), L = sumarDias(lunesDe(H), semAg * 7), dias = diasSemana(L);
  const deSem = S.citas.filter(c => c.estado !== 'cancelada' && dias.includes(c.fecha));
  const horas = [...new Set([...horasDia(), ...deSem.map(c => c.hora)])].sort();
  const cell = (f, h) => {
    const cs = deSem.filter(x => x.fecha === f && x.hora === h);
    if (!cs.length) return feriado(f) ? `<div class="cell off" title="Feriado"></div>` : `<button class="cell free" aria-label="Agendar ${fCorta(f)} ${h}" onclick="nuevaCita('${f}','${h}')"></button>`;
    return `<div class="cell">${cs.map(c => {
      if (c.estado === 'bloqueo') return `<div class="appt off${filtroAg && filtroAg !== 'off' ? ' tenue' : ''}" onclick="verCita(${c.id})"><strong>${esc(c.titulo || 'Bloqueado')}</strong>Bloqueado</div>`;
      const p = pac(c.pid); const cls = c.estado === 'por confirmar' ? 'pend' : ['realizada', 'no asistió'].includes(c.estado) ? 'done' : '';
      const ten = filtroAg && filtroAg !== (cls || 'conf') ? ' tenue' : '';
      return `<div class="appt ${cls}${ten}" onclick="verCita(${c.id})"><strong>${esc(p.nombre.split(' ').slice(0, 2).join(' '))}</strong>${c.estado === 'realizada' ? (c.pago === 'pagado' ? 'Pagada' : 'Por pagar') : c.estado === 'no asistió' ? 'No asistió' : c.estado === 'por confirmar' ? 'Por confirmar' : 'Confirmada'}</div>`;
    }).join('')}</div>`;
  };
  const fin = dias[dias.length - 1] || sumarDias(L, 4);
  const titulo = d(L).getMonth() === d(fin).getMonth() ? `Semana del ${d(L).getDate()} al ${d(fin).getDate()} de ${MNL[d(fin).getMonth()]}` : `Semana del ${d(L).getDate()} de ${MNL[d(L).getMonth()]} al ${d(fin).getDate()} de ${MNL[d(fin).getMonth()]}`;
  return shell('agenda', `
    <div class="head"><div><div class="eyebrow">${titulo}</div><h1>Agenda</h1></div>
      <div class="row" style="flex-wrap:wrap"><button class="nav-m" aria-label="Semana anterior" onclick="semAg--;render()">‹</button>${semAg !== semBase() ? `<button class="btn sm ghost" onclick="semAg=semBase();render()">${semBase() ? 'Próxima semana' : 'Esta semana'}</button>` : ''}<button class="nav-m" aria-label="Semana siguiente" onclick="semAg++;render()">›</button>
      <button class="btn solid" onclick="nuevaCita('${dias.includes(H) ? H : dias[0] || H}','')">Agendar sesión</button></div></div>
    <div class="weekwrap"><div class="week" style="grid-template-columns:56px repeat(${dias.length},minmax(96px,1fr))">
      <div class="dh" style="border-left:0"></div>
      ${dias.map(f => `<div class="dh ${f === H ? 'today' : ''}">${DN[d(f).getDay()]}<b>${d(f).getDate()}</b>${feriado(f) ? `<span class="tiny" style="display:block;color:var(--alerta)">${feriado(f)}</span>` : ''}</div>`).join('')}
      ${horas.map(h => `<div class="hh">${h}</div>${dias.map(f => cell(f, h)).join('')}`).join('')}
    </div></div>
    <div class="legend filtros"><span class="lt">Ver solo:</span>${[['conf', 'Confirmadas', '#EEF0EA'], ['pend', 'Por confirmar', '#F3E9E1'], ['done', 'Realizadas', '#EFEEE8'], ['off', 'Bloqueos', '#D7DAD0']].map(([k, t, c]) => `<button type="button" class="lf${filtroAg === k ? ' on' : ''}" aria-pressed="${filtroAg === k}" style="--c:${c}" onclick="filtroAg=filtroAg==='${k}'?null:'${k}';render()">${t}</button>`).join('')}${filtroAg ? `<button type="button" class="lf todo" onclick="filtroAg=null;render()">Ver todas</button>` : ''}</div>
    <p class="small muted" style="margin-top:14px">Toca un color para ver solo esas sesiones; otro toque vuelve a mostrar todo. Haz clic en una hora libre para agendar, o en una sesión para enviar el recordatorio, marcar asistencia y pago. Los feriados fijos aparecen marcados; los que cambian de fecha cada año, bloquéalos tú.</p>`);
}
function msgRecordatorio(c) {
  const p = pac(c.pid);
  return `Hola ${primerNombre(p.nombre)}, te recuerdo tu sesión con ${S.pro.nombre} el ${fLarga(c.fecha)} a las ${c.hora}.\n\nResponde 1 para confirmar o 2 si necesitas cambiarla.\nRecuerda que las cancelaciones con menos de ${S.pro.cancel} h de anticipación se cobran.`;
}
function enviarRecordatorio(id) {
  const c = S.citas.find(x => x.id === id), p = pac(c.pid);
  abrirWA(p.tel, msgRecordatorio(c));
  c.rec = 'enviado'; c.recT = `${hoy()} ${horaAhora()}`; S.guia.recordatorio = true; guardar(); cerrar(); render();
  toast('WhatsApp abierto con el mensaje listo. Revisa y envía.');
}
const MEDIOS = ['Transferencia', 'Efectivo', 'Débito', 'Crédito', 'Otro'];
const selMedio = (id, v) => `<select id="${id}" style="width:auto">${MEDIOS.map(m => `<option ${m === v ? 'selected' : ''}>${m}</option>`).join('')}</select>`;
function verCita(id) {
  const c = S.citas.find(x => x.id === id); if (!c) return;
  if (c.estado === 'bloqueo') {
    modal(`<div class="eyebrow">${fLarga(c.fecha)} · ${c.hora}</div><h2 style="margin-top:6px">${esc(c.titulo || 'Hora bloqueada')}</h2>
      <div class="row" style="margin-top:16px"><button class="btn sm" onclick="quitarCita(${c.id})">Quitar bloqueo</button><button class="btn sm ghost" onclick="cerrar()" style="margin-left:auto">Cerrar</button></div>`); return;
  }
  const p = pac(c.pid);
  const hecha = ['realizada', 'no asistió'].includes(c.estado);
  modal(`<div class="eyebrow">${fLarga(c.fecha)} ${d(c.fecha).getFullYear()} · ${c.hora}</div><h2 style="margin-top:6px">${esc(p.nombre)}</h2>
    <div class="row" style="flex-wrap:wrap;margin-bottom:16px">${estadoPill(c)} ${p.consent.estado === 'firmado' ? '<span class="pill ok">Consentimiento firmado</span>' : '<span class="pill bad">Falta consentimiento</span>'}</div>
    ${!hecha && c.estado !== 'cancelada' ? `<h3 style="margin-bottom:6px">Recordatorio</h3><p class="small muted" style="margin-bottom:8px">${c.rec === 'enviado' ? `Enviado el ${esc(c.recT || '')}.` : `Envíalo unas ${S.pro.rec} horas antes. Se abre WhatsApp con el mensaje listo; tú lo envías.`}</p>
    <div class="wa"><div class="b">${esc(msgRecordatorio(c))}</div><div class="t">${telWA(p.tel) ? 'WhatsApp a ' + esc(p.tel) : 'Falta el teléfono del paciente'}</div></div>
    <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn sm" onclick="enviarRecordatorio(${c.id})">${ic('wa', 14)} ${c.rec === 'enviado' ? 'Enviar de nuevo' : 'Enviar por WhatsApp'}</button>${c.estado === 'por confirmar' ? `<button class="btn sm ghost" onclick="confirmarCita(${c.id})">Confirmó</button>` : ''}</div>
    <h3 style="margin:20px 0 6px">Después de la sesión</h3>
    <div class="row" style="flex-wrap:wrap"><span class="small muted">Pagó con</span> ${selMedio('cmedio', 'Transferencia')} <span class="small muted">· monto</span> <input type="number" id="cmonto" value="${c.monto}" step="1000" style="width:120px"></div>` :
    c.estado === 'cancelada' ? '<p class="muted">Sesión cancelada.</p>' :
    `<dl class="kv"><dt>Monto</dt><dd>${clp(c.monto)}</dd><dt>Pago</dt><dd>${c.pago === 'pagado' ? `Pagada · ${esc(c.medio)}` : c.pago === 'pendiente' ? 'Pendiente' : 'Sin cobro'}</dd><dt>Boleta</dt><dd>${c.boleta ? `Emitida${c.nboleta ? ' · N° ' + esc(c.nboleta) : ''}` : c.pago === 'pagado' ? 'Por emitir' : '—'}</dd></dl>
    ${c.pago === 'pendiente' ? `<div class="row" style="margin-top:12px"><span class="small muted">Pagó con</span> ${selMedio('cmedio', 'Transferencia')}</div>` : ''}`}
    <div class="row" style="margin-top:20px;flex-wrap:wrap">
      ${!hecha && c.estado !== 'cancelada' ? `<button class="btn solid sm" onclick="asistio(${c.id},true)">Asistió y pagó</button><button class="btn sm" onclick="asistio(${c.id},false)">Asistió, debe</button><button class="btn sm ghost" onclick="noAsistio(${c.id})">No asistió</button><button class="btn sm ghost" onclick="moverCita(${c.id})">Cambiar hora</button><button class="btn sm ghost" onclick="cancelarCita(${c.id})">Cancelar</button>` : ''}
      ${hecha && c.pago === 'pendiente' ? `<button class="btn solid sm" onclick="pagar(${c.id})">Registrar pago</button><button class="btn sm ghost" onclick="cobrar(${c.pid})">${ic('wa', 14)} Recordar pago</button>` : ''}
      ${c.estado === 'no asistió' && !c.pago ? `<button class="btn sm" onclick="cobrarInasistencia(${c.id})">Cobrar igual</button>` : ''}
      ${hecha ? `<button class="btn sm ghost" onclick="deshacerCita(${c.id})">Deshacer</button>` : ''}
      ${c.estado === 'cancelada' ? `<button class="btn sm" onclick="quitarCita(${c.id})">Borrar de la agenda</button>` : ''}
      <a class="btn sm ghost" href="#/paciente/${p.id}" onclick="cerrar()">Abrir ficha</a>
      <button class="btn sm ghost" onclick="cerrar()" style="margin-left:auto">Cerrar</button></div>`);
}
function fin(msg) { guardar(); cerrar(); render(); if (msg) toast(msg); }
function confirmarCita(id) { S.citas.find(x => x.id === id).estado = 'confirmada'; fin('Sesión confirmada.'); }
function asistio(id, pagado) {
  const c = S.citas.find(x => x.id === id); const m = $('#cmonto'); if (m && +m.value > 0) c.monto = +m.value;
  c.estado = 'realizada'; c.pago = pagado ? 'pagado' : 'pendiente'; c.medio = pagado ? ($('#cmedio')?.value || 'Transferencia') : '';
  fin(pagado ? 'Sesión pagada. Queda una boleta por emitir.' : 'Sesión registrada como pendiente de pago.');
}
function noAsistio(id) { const c = S.citas.find(x => x.id === id); c.estado = 'no asistió'; c.pago = null; fin('Registrado: no asistió. Si corresponde, puedes cobrarla igual.'); }
function cobrarInasistencia(id) { const c = S.citas.find(x => x.id === id); c.pago = 'pendiente'; fin('La sesión quedó por cobrar.'); }
function pagar(id) { const c = S.citas.find(x => x.id === id); c.pago = 'pagado'; c.medio = $('#cmedio')?.value || 'Transferencia'; fin('Pago registrado.'); }
function deshacerCita(id) { const c = S.citas.find(x => x.id === id); c.estado = 'confirmada'; c.pago = null; c.medio = ''; c.boleta = false; fin('Listo, la sesión volvió a quedar agendada.'); }
function quitarCita(id) { S.citas = S.citas.filter(x => x.id !== id); fin('Quitado de la agenda.'); }
function cancelarCita(id) {
  const c = S.citas.find(x => x.id === id), p = pac(c.pid);
  modal(`<h2>Cancelar la sesión</h2><p class="small muted" style="margin-bottom:12px">${esc(p.nombre)} · ${fLarga(c.fecha)}, ${c.hora}. La hora queda libre.</p>
    <label class="check"><input type="checkbox" id="cavisar" checked> Avisarle por WhatsApp</label>
    <div class="row"><button class="btn solid sm" onclick="cancelarOk(${id})">Cancelar sesión</button><button class="btn ghost sm" onclick="verCita(${id})">Volver</button></div>`);
}
function cancelarOk(id) {
  const c = S.citas.find(x => x.id === id), p = pac(c.pid);
  if ($('#cavisar').checked) abrirWA(p.tel, `Hola ${primerNombre(p.nombre)}, te escribo para avisarte que la sesión del ${fLarga(c.fecha)} a las ${c.hora} queda cancelada. Coordinemos una nueva hora. Saludos, ${S.pro.nombre}.`);
  c.estado = 'cancelada'; fin('Sesión cancelada. La hora quedó libre.');
}
function moverCita(id) {
  const c = S.citas.find(x => x.id === id);
  modal(`<h2>Cambiar la hora</h2><div class="grid g2b"><label class="f"><span>Fecha</span><input type="date" id="mf" value="${c.fecha}"></label><label class="f"><span>Hora</span><input type="time" id="mh" value="${c.hora}" step="300"></label></div>
    <div class="row"><button class="btn solid sm" onclick="moverOk(${id})">Guardar</button><button class="btn ghost sm" onclick="verCita(${id})">Volver</button></div>`);
}
function moverOk(id) {
  const c = S.citas.find(x => x.id === id), f = $('#mf').value, h = $('#mh').value; if (!f || !h) { toast('Elige fecha y hora'); return; }
  c.fecha = f; c.hora = h; c.rec = 'no'; c.estado = 'por confirmar'; fin('Hora cambiada. Recuerda avisarle al paciente.');
}
function nuevaCita(f, h, pre) {
  const act = S.pacientes.filter(p => p.estadoTrat !== 'Alta').sort((a, b) => a.nombre.localeCompare(b.nombre));
  modal(`<div class="eyebrow">${f ? fLarga(f) : ''}${h ? ' · ' + h : ''}</div><h2 style="margin-top:6px">Agendar</h2>
    ${act.length ? `<label class="f"><span>Paciente</span><select id="np">${act.map(p => `<option value="${p.id}"${p.id === pre ? ' selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label>
    <p class="small muted" style="margin:-6px 0 14px">¿Es alguien nuevo? <a href="#" style="color:inherit;text-decoration:underline" onclick="event.preventDefault();agendarTras={f:$('#nf').value,h:$('#nh').value};nuevoPaciente()">Agrega su ficha</a> y vuelves aquí con esta hora lista.</p>` : `<div class="aviso-f"><b>Primero agrega a tu paciente.</b> Para agendar una sesión, la persona necesita su ficha. Al guardarla vuelves aquí con esta hora lista.<div style="margin-top:10px"><button class="btn solid sm" onclick="agendarTras={f:'${f}',h:'${h}'};nuevoPaciente()">Agregar paciente</button></div></div>`}
    <div class="grid g2b"><label class="f"><span>Fecha</span><input type="date" id="nf" value="${f}"></label><label class="f"><span>Hora</span><input type="time" id="nh" value="${h || S.pro.desde}" step="300"></label></div>
    <label class="f"><span>Valor de la sesión</span><input type="number" id="nm" value="${S.pro.precio}" step="1000"></label>
    <label class="check"><input type="checkbox" id="nrep"> Repetir cada semana a la misma hora, por <input type="number" id="nsem" value="8" min="2" max="52" style="width:64px;display:inline-block;padding:4px 8px"> semanas</label>
    <div class="row" style="flex-wrap:wrap">${act.length ? `<button class="btn solid" onclick="crearCita()">Agendar</button>` : ''}<button class="btn ghost" onclick="bloquearHora()" title="Para apartar tiempo tuyo, sin paciente">Bloquear esta hora (sin paciente)</button><button class="btn ghost" onclick="cerrar()" style="margin-left:auto">Cancelar</button></div>`);
}
function crearCita() {
  const pid = +$('#np').value, f = $('#nf').value, h = $('#nh').value, m = +$('#nm').value || S.pro.precio;
  if (!f || !h) { toast('Elige fecha y hora'); return; }
  const n = $('#nrep').checked ? Math.min(52, Math.max(2, +$('#nsem').value || 8)) : 1;
  let choques = 0;
  for (let k = 0; k < n; k++) {
    const fk = sumarDias(f, 7 * k);
    if (S.citas.some(c => c.fecha === fk && c.hora === h && c.estado !== 'cancelada')) { choques++; continue; }
    S.citas.push({ id: nid(), pid, fecha: fk, hora: h, estado: 'por confirmar', pago: null, boleta: false, monto: m, rec: 'no' });
  }
  const pa = pac(pid); if (pa && pa.estadoTrat === 'Primera sesión' && S.citas.filter(c => c.pid === pid).length > 1) pa.estadoTrat = 'En curso';
  fin(n > 1 ? `${n - choques} sesiones agendadas${choques ? `; ${choques} se saltaron porque esa hora ya estaba ocupada` : ''}.` : choques ? 'Esa hora ya estaba ocupada.' : 'Sesión agendada.');
}
function bloquearHora() {
  const f = $('#nf').value, h = $('#nh').value; if (!f || !h) { toast('Elige fecha y hora'); return; }
  modal(`<h2>Bloquear ${fCorta(f)}, ${h}</h2><label class="f"><span>Motivo (solo lo ves tú)</span><input type="text" id="bt" placeholder="Supervisión, seminario, trámite…"></label>
    <div class="row"><button class="btn solid sm" onclick="S.citas.push({id:nid(),pid:0,fecha:'${f}',hora:'${h}',estado:'bloqueo',titulo:$('#bt').value.trim()||'Bloqueado'});fin('Hora bloqueada.')">Bloquear</button><button class="btn ghost sm" onclick="cerrar()">Cancelar</button></div>`);
}

/* ---------- PACIENTES ---------- */
let filtroP = { q: '', alta: false };
function vPacientes() {
  const H = hoy(), q = sinTildes(filtroP.q);
  const lista = S.pacientes.filter(p => (filtroP.alta ? p.estadoTrat === 'Alta' : p.estadoTrat !== 'Alta') && (!q || sinTildes(p.nombre + ' ' + (p.rut || '') + ' ' + (p.correo || '')).includes(q))).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const nAct = S.pacientes.filter(p => p.estadoTrat !== 'Alta').length, nAlta = S.pacientes.length - nAct;
  const rows = lista.map(p => {
    const cs = S.citas.filter(c => c.pid === p.id && c.estado === 'realizada');
    const prox = S.citas.filter(c => c.pid === p.id && c.fecha >= H && ['por confirmar', 'confirmada'].includes(c.estado)).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))[0];
    const debe = S.citas.filter(c => c.pid === p.id && cobrable(c) && c.pago === 'pendiente').reduce((a, c) => a + c.monto, 0);
    return `<tr class="click" onclick="location.hash='#/paciente/${p.id}'"><td><div class="row"><span class="av" style="width:34px;height:34px;font-size:15px">${ini(p.nombre)}</span><div><div style="font-weight:500">${esc(p.nombre)}</div><div class="tiny muted">Desde ${fCorta(p.inicio)} ${d(p.inicio).getFullYear()}</div></div></div></td>
      <td>${prox ? `${fCorta(prox.fecha)}, ${prox.hora}` : '—'}</td><td class="num">${cs.length}</td>
      <td>${p.consent.estado === 'firmado' ? '<span class="pill ok">Firmado</span>' : '<span class="pill bad">Pendiente</span>'}</td>
      <td class="num">${debe ? `<span style="color:var(--alerta)">${clp(debe)}</span>` : '<span class="muted">—</span>'}</td></tr>`;
  }).join('');
  return shell('pacientes', `<div class="head"><div><div class="eyebrow">${nAct} ${nAct === 1 ? 'paciente activo' : 'pacientes activos'}</div><h1>Pacientes</h1></div><div class="row" style="flex-wrap:wrap"><button class="btn ghost" onclick="importar()">Importar planilla</button><button class="btn solid" onclick="nuevoPaciente()">Nuevo paciente</button></div></div>
    <div class="row" style="margin-bottom:14px;flex-wrap:wrap"><input type="search" id="pq" placeholder="Buscar por nombre, RUT o correo" value="${esc(filtroP.q)}" oninput="filtroP.q=this.value;renderLista()" style="max-width:340px">
      <div class="tabs" style="margin:0;border:0"><button class="${!filtroP.alta ? 'on' : ''}" onclick="filtroP.alta=false;render()">Activos</button><button class="${filtroP.alta ? 'on' : ''}" onclick="filtroP.alta=true;render()">De alta (${nAlta})</button></div></div>
    ${S.pacientes.length ? `<div class="card tablewrap"><table><thead><tr><th>Paciente</th><th>Próxima sesión</th><th class="num">Sesiones</th><th>Consentimiento</th><th class="num">Debe</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="muted">No hay coincidencias.</td></tr>'}</tbody></table></div>`
    : `<div class="card" style="max-width:640px"><h2>Aún no tienes pacientes</h2><p class="small muted" style="margin-bottom:14px">Súbelos desde tu planilla Excel o CSV (el archivo se lee aquí y no sale de tu computador), o agrégalos de a uno.</p><div class="row"><button class="btn solid sm" onclick="importar()">Importar planilla</button><button class="btn sm" onclick="nuevoPaciente()">Nuevo paciente</button></div></div>`}`);
}
function renderLista() { const pos = $('#pq').selectionStart; render(); const i = $('#pq'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }
function formPaciente(p) {
  p = p || {};
  return `<label class="f"><span>Nombre completo</span><input type="text" id="pn" value="${esc(p.nombre)}" placeholder="Nombre y apellidos"></label>
    <div class="grid g2b"><label class="f"><span>RUT</span><input type="text" id="pr" value="${esc(p.rut)}" placeholder="12.345.678-9"></label>
    <label class="f"><span>Previsión</span><select id="pv"><option value="particular" ${p.prevision === 'particular' ? 'selected' : ''}>Particular</option><option value="isapre" ${p.prevision === 'isapre' ? 'selected' : ''}>Isapre (pide boleta para reembolso)</option><option value="fonasa" ${p.prevision === 'fonasa' ? 'selected' : ''}>Fonasa</option></select></label></div>
    <div class="grid g2b"><label class="f"><span>Correo</span><input type="email" id="pc" value="${esc(p.correo)}" placeholder="correo@ejemplo.cl"></label>
    <label class="f"><span>Teléfono (WhatsApp)</span><input type="tel" id="pt" value="${esc(p.tel)}" placeholder="+56 9 1234 5678"></label></div>
    <div class="grid g2b"><label class="f"><span>Domicilio (para la boleta)</span><input type="text" id="pd" value="${esc(p.dom)}"></label>
    <label class="f"><span>Comuna</span><input type="text" id="pcm" value="${esc(p.comuna)}"></label></div>`;
}
function leerFormPaciente() {
  const r = $('#pr').value.trim();
  return { nombre: $('#pn').value.trim().replace(/\s+/g, ' '), rut: r ? rutFormato(r) : '', prevision: $('#pv').value, correo: $('#pc').value.trim(), tel: $('#pt').value.trim(), dom: $('#pd').value.trim(), comuna: $('#pcm').value.trim() };
}
function nuevoPaciente() {
  modal(`<h2>Nuevo paciente</h2><p class="small muted" style="margin-bottom:14px">Solo el nombre es obligatorio. El RUT y el domicilio se necesitan para la boleta.</p>${formPaciente({ prevision: 'particular' })}
    <div class="row"><button class="btn solid" onclick="crearPaciente()">Guardar</button><button class="btn ghost" onclick="agendarTras=null;cerrar()">Cancelar</button></div>`, true);
}
function crearPaciente() {
  const x = leerFormPaciente(); if (!x.nombre) { toast('Escribe el nombre'); return; }
  if (x.rut && !rutValido(x.rut)) { if (!confirm('El RUT no parece válido (el dígito verificador no calza). ¿Guardar igual?')) return; }
  const id = nid();
  S.pacientes.push({ id, ...x, inicio: hoy(), consent: { estado: 'pendiente' }, notas: [], adjuntos: [], estadoTrat: 'Primera sesión', motivo: '' });
  S.guia.pacientes = true; log('Creó la ficha', id); guardar(); cerrar();
  if (agendarTras) { const a = agendarTras; agendarTras = null; location.hash = '#/agenda'; setTimeout(() => nuevaCita(a.f, a.h, id), 120); toast('Ficha creada. Ahora agenda su sesión.'); return; }
  location.hash = '#/paciente/' + id; toast('Ficha creada. Descarga el consentimiento desde la pestaña Consentimiento.');
}
function editarPaciente(id) {
  const p = pac(id);
  modal(`<h2>Datos de ${esc(p.nombre)}</h2>${formPaciente(p)}
    <label class="f"><span>Estado</span><select id="pe">${['Primera sesión', 'En curso', 'En pausa', 'Alta'].map(e => `<option ${p.estadoTrat === e ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
    <div class="row"><button class="btn solid" onclick="guardarPaciente(${id})">Guardar</button><button class="btn ghost" onclick="cerrar()">Cancelar</button></div>`, true);
}
function guardarPaciente(id) {
  const p = pac(id), x = leerFormPaciente(); if (!x.nombre) { toast('Escribe el nombre'); return; }
  if (x.rut && !rutValido(x.rut) && !confirm('El RUT no parece válido (el dígito verificador no calza). ¿Guardar igual?')) return;
  Object.assign(p, x, { estadoTrat: $('#pe').value }); log('Editó los datos', id); fin('Datos guardados.');
}
function eliminarPaciente(id) {
  const p = pac(id);
  if (p.notas.length || S.citas.some(c => c.pid === id && cobrable(c))) { toast('Esta ficha tiene notas o sesiones: la ley pide conservarla. Puedes darla de alta.'); return; }
  if (!confirm(`¿Eliminar la ficha de ${p.nombre}? Se usa solo si la creaste por error.`)) return;
  for (const a of p.adjuntos) Boveda.borrarAdjunto(a.id);
  S.pacientes = S.pacientes.filter(x => x.id !== id); S.citas = S.citas.filter(c => c.pid !== id);
  log('Eliminó una ficha creada por error', 0); guardar(); location.hash = '#/pacientes'; toast('Ficha eliminada.');
}

/* ---------- FICHA ---------- */
let tabFicha = 'resumen', fichaAbierta = null;
function vFicha(id, tab) {
  const p = pac(id); if (!p) return vPacientes();
  if (tab) tabFicha = tab;
  if (fichaAbierta !== p.id) { log('Abrió la ficha', p.id); guardar(); fichaAbierta = p.id; if (!tab) tabFicha = 'resumen'; }
  const cs = S.citas.filter(c => c.pid === p.id && c.estado !== 'bloqueo').sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  const T = { resumen: 'Resumen', notas: 'Notas de sesión', superv: 'Supervisiones', consent: 'Consentimiento', sesiones: 'Sesiones y pagos', accesos: 'Registro de accesos' };
  let body = '';
  if (tabFicha === 'resumen') body = `<div class="grid g2"><div class="card"><div class="row between"><h2>Datos</h2><button class="btn sm ghost" onclick="editarPaciente(${p.id})">Editar</button></div><dl class="kv">
      <dt>RUT</dt><dd>${p.rut ? esc(p.rut) + (rutValido(p.rut) ? '' : ' <span class="pill warn">Revisar</span>') : 'Falta'}</dd><dt>Domicilio</dt><dd>${p.dom ? esc(p.dom + (p.comuna ? ', ' + p.comuna : '')) : 'Falta (se necesita para la boleta)'}</dd><dt>Correo</dt><dd>${esc(p.correo || '—')}</dd><dt>Teléfono</dt><dd>${esc(p.tel || '—')}</dd><dt>Inicio</dt><dd>${fFull(p.inicio)}</dd>
      <dt>Previsión</dt><dd>${p.prevision === 'isapre' ? 'Isapre · pide boleta para reembolso' : p.prevision === 'fonasa' ? 'Fonasa' : 'Particular'}</dd><dt>Estado</dt><dd>${esc(p.estadoTrat)}</dd>
      <dt>Sesiones</dt><dd>${cs.filter(c => c.estado === 'realizada').length} realizadas</dd></dl>
      <div class="row" style="margin-top:14px;flex-wrap:wrap"><button class="btn sm" onclick="nuevaCita('${hoy()}','')">Agendar sesión</button>${p.estadoTrat === 'Alta' ? `<button class="btn sm ghost" onclick="pac(${p.id}).estadoTrat='En curso';log('Reactivó la ficha',${p.id});fin('Paciente reactivado.')">Reactivar</button>` : `<button class="btn sm ghost" onclick="pac(${p.id}).estadoTrat='Alta';log('Dio de alta',${p.id});fin('Paciente dado de alta. Su ficha se conserva.')">Dar de alta</button>`}<button class="tiny muted linklike" onclick="eliminarPaciente(${p.id})">Eliminar (creada por error)</button></div></div>
      <div class="card"><h2>Motivo de consulta</h2><div class="lock">${ic('lock', 14)} Reservado. Solo tú puedes verlo.</div>
      <textarea id="mot" class="serif" style="font-size:17px;min-height:120px" placeholder="Se completa en la primera sesión.">${esc(p.motivo || '')}</textarea>
      <button class="btn sm" style="margin-top:8px" onclick="pac(${p.id}).motivo=$('#mot').value.trim();log('Editó el motivo de consulta',${p.id});fin('Motivo guardado.')">Guardar motivo</button></div>
      <div class="card"><h2>Antecedentes</h2><p class="small muted" style="margin-bottom:12px">Ficha anterior, informes o derivaciones. Sube un PDF o una foto; queda cifrado en tu computador, como el resto de la ficha.</p>
      ${p.adjuntos.filter(a => a.tipoUso !== 'consent').map(a => `<div class="cp"><div><div class="cp-v">${esc(a.nombre)}</div><div class="tiny muted">Subido el ${fFull(a.fecha)} · ${Math.max(1, Math.round(a.tam / 1024))} KB</div></div><div class="row"><button class="btn sm ghost" onclick="verAdjunto(${p.id},'${a.id}')">Ver</button></div></div>`).join('')}
      <button class="btn sm" style="margin-top:10px" onclick="subirAdjunto(${p.id},'antecedente')">Subir archivo</button></div></div>`;
  if (tabFicha === 'notas') body = `<div class="card"><div class="lock">${ic('lock', 14)} Notas reservadas: solo las ves tú. Cada vez que se abren o editan queda registrado.</div>
      ${notaAbierta === p.id ? `<div class="nueva-nota"><div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px"><span class="small" style="font-weight:500">Nota nueva</span><input type="date" id="ntf" value="${hoy()}" style="width:auto"></div>${editorHTML('nt', '', 'Escribe con tus palabras. Se guarda con fecha y no se borra: si corriges, queda la versión anterior.', 170)}
      <div class="row" style="margin-top:12px"><button class="btn solid sm" onclick="guardarNota(${p.id})">Guardar nota</button><button class="btn ghost sm" onclick="cerrarNota()">Cancelar</button></div></div>`
      : `<div class="row" style="flex-wrap:wrap"><button class="btn solid sm" onclick="abrirNota(${p.id})">Escribir nota nueva</button></div>`}
      <div style="margin-top:24px">${p.notas.length ? `<div class="small muted" style="margin-bottom:10px">${p.notas.length} ${p.notas.length === 1 ? 'nota' : 'notas'}. Las largas se ven resumidas; ábrelas con «Ver completa».</div>` : ''}${p.notas.map(n => { const larga = (n.texto || '').length > 450 || (n.texto || '').split('\n').length > 8; return `<div class="note"><div class="d">${fLarga(n.fecha)} ${d(n.fecha).getFullYear()}${n.versiones?.length ? ` · corregida ${n.versiones.length} ${n.versiones.length === 1 ? 'vez' : 'veces'}` : ''}</div><div class="nota-c${larga ? ' plegada' : ''}" id="nc${n.id}">${verTexto(n)}</div>
        <div class="row" style="margin-top:6px">${larga ? `<button class="tiny linklike ver-c" onclick="plegarNota(${n.id},this)">Ver completa</button>` : ''}<button class="tiny muted linklike" onclick="corregirNota(${p.id},${n.id})">Corregir</button>${n.versiones?.length ? `<button class="tiny muted linklike" onclick="verVersiones(${p.id},${n.id})">Ver versiones anteriores</button>` : ''}</div></div>`; }).join('') || '<p class="muted">Aún no hay notas.</p>'}</div></div>`;
  if (tabFicha === 'superv') body = pestanaSuperv(p);
  if (tabFicha === 'consent') {
    const scan = p.adjuntos.find(a => a.tipoUso === 'consent');
    body = `<div class="grid g2"><div class="card"><h2>Consentimiento informado</h2>
      ${p.consent.estado === 'firmado' ? `<dl class="kv"><dt>Estado</dt><dd><span class="pill ok">Firmado</span></dd><dt>Fecha</dt><dd>${fFull(p.consent.fecha)}, ${esc(p.consent.hora || '')}</dd><dt>Documento</dt><dd>Versión ${p.consent.version}</dd><dt>Cómo</dt><dd>${esc(p.consent.via)}</dd>${scan ? `<dt>Copia firmada</dt><dd><button class="linklike" onclick="verAdjunto(${p.id},'${scan.id}')">${esc(scan.nombre)}</button></dd>` : ''}</dl>
      <div class="row" style="margin-top:16px;flex-wrap:wrap"><button class="btn sm solid" onclick="pdfConsent(${p.id})">Descargar PDF con registro de firma</button>${scan ? '' : `<button class="btn sm ghost" onclick="subirAdjunto(${p.id},'consent')">Adjuntar copia escaneada</button>`}</div>` :
      `<p class="muted" style="margin-bottom:14px">Aún no está registrado como firmado.</p>
      <ol class="mini small" style="margin-bottom:16px"><li>Descarga el PDF con sus datos ya puestos.</li><li>Imprímelo para que lo firme en la consulta, o envíaselo por correo o WhatsApp.</li><li>Cuando lo firme, regístralo aquí. Si quieres, adjunta la foto o el escaneo.</li></ol>
      <div class="row" style="flex-wrap:wrap"><button class="btn sm solid" onclick="pdfConsent(${p.id})">Descargar PDF para firmar</button><button class="btn sm" onclick="registrarFirma(${p.id})">Registrar firma</button></div>`}</div>
      <div class="card"><h2>Qué dice</h2>${docConsent()}</div></div>`;
  }
  if (tabFicha === 'sesiones') body = `<div class="card tablewrap"><div class="row between" style="margin-bottom:8px"><span class="small muted">${cs.length} registros</span><button class="btn sm" onclick="nuevaCita('${hoy()}','')">Agendar sesión</button></div><table><thead><tr><th>Fecha</th><th>Estado</th><th class="num">Monto</th><th>Pago</th><th>Boleta</th></tr></thead><tbody>
      ${cs.map(c => `<tr class="click" onclick="verCita(${c.id})"><td>${fCorta(c.fecha)} ${d(c.fecha).getFullYear()}, ${c.hora}</td><td>${estadoPill(c)}</td><td class="num">${clp(c.monto)}</td><td>${c.pago === 'pagado' ? esc(c.medio) : c.pago === 'pendiente' ? '<span style="color:var(--alerta)">Debe</span>' : '—'}</td><td>${c.boleta ? 'Emitida' + (c.nboleta ? ' N° ' + esc(c.nboleta) : '') : c.pago === 'pagado' ? '<span class="pill warn">Por emitir</span>' : '—'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Sin sesiones todavía.</td></tr>'}</tbody></table></div>`;
  if (tabFicha === 'accesos') {
    const a = S.accesos.filter(x => x.pid === p.id);
    body = `<div class="card"><p class="small muted" style="margin-bottom:12px">Quién abrió o modificó esta ficha y cuándo. Este registro no se puede borrar.</p><div class="tablewrap"><table><thead><tr><th>Fecha y hora</th><th>Quién</th><th>Acción</th></tr></thead><tbody>${a.slice(0, 300).map(x => `<tr><td>${esc(x.t)}</td><td>${esc(x.quien)}</td><td>${esc(x.acc)}</td></tr>`).join('') || '<tr><td colspan=3 class="muted">Sin registros</td></tr>'}</tbody></table></div></div>`;
  }
  return shell('pacientes', `<a href="#/pacientes" class="small muted" style="text-decoration:none">← Pacientes</a>
    <div class="head" style="margin-top:10px"><div class="row"><span class="av">${ini(p.nombre)}</span><div><div class="eyebrow">Ficha clínica</div><h1 style="font-size:36px">${esc(p.nombre)}</h1></div></div>
    ${p.consent.estado === 'firmado' ? '<span class="pill ok">Consentimiento firmado</span>' : '<span class="pill bad">Falta consentimiento</span>'}</div>
    <div class="tabs">${Object.entries(T).map(([k, l]) => `<button class="${tabFicha === k ? 'on' : ''}" onclick="tabFicha='${k}';render()">${l}</button>`).join('')}</div>${body}`);
}
let notaAbierta = null;
function abrirNota(pid) { notaAbierta = pid; render(); setTimeout(() => { const e = $('#nt'); if (e) e.focus(); }, 60); }
function cerrarNota() { const v = edValor('nt'); if (v.texto && !confirm('¿Descartar lo que escribiste?')) return; notaAbierta = null; render(); }
function plegarNota(id, b) { const c = document.getElementById('nc' + id); const ab = c.classList.toggle('plegada'); b.textContent = ab ? 'Ver completa' : 'Ver menos'; }
function guardarNota(pid) {
  const v = edValor('nt'); if (!v.texto) { toast('La nota está vacía'); return; }
  pac(pid).notas.unshift({ id: nid(), fecha: $('#ntf').value || hoy(), texto: v.texto, html: v.html, t: `${hoy()} ${horaAhora()}`, versiones: [] });
  pac(pid).notas.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  notaAbierta = null; log('Agregó una nota de sesión', pid); fin('Nota guardada y registrada.');
}
function corregirNota(pid, nidx) {
  const n = pac(pid).notas.find(x => x.id === nidx);
  modal(`<h2>Corregir nota del ${fLarga(n.fecha)}</h2><p class="small muted" style="margin-bottom:10px">La versión anterior queda guardada.</p>${editorHTML('cn', n.html || textoAHTML(n.texto), '', 260)}
    <div class="row" style="margin-top:12px"><button class="btn solid sm" onclick="corregirOk(${pid},${nidx})">Guardar corrección</button><button class="btn ghost sm" onclick="cerrar()">Cancelar</button></div>`, true);
}
function corregirOk(pid, nidx) {
  const n = pac(pid).notas.find(x => x.id === nidx), v = edValor('cn'); if (!v.texto || (v.html === (n.html || '') && v.texto === n.texto)) { cerrar(); return; }
  n.versiones = n.versiones || []; n.versiones.unshift({ t: n.t || n.fecha, texto: n.texto, html: n.html }); n.texto = v.texto; n.html = v.html; n.t = `${hoy()} ${horaAhora()}`;
  log('Corrigió una nota de sesión', pid); fin('Nota corregida. La versión anterior quedó guardada.');
}
function verVersiones(pid, nidx) {
  const n = pac(pid).notas.find(x => x.id === nidx);
  modal(`<h2>Versiones anteriores</h2>${n.versiones.map(v => `<div class="note"><div class="d">Guardada ${esc(v.t)}</div>${verTexto(v)}</div>`).join('')}<button class="btn ghost sm" onclick="cerrar()">Cerrar</button>`, true);
  log('Vio versiones anteriores de una nota', pid); guardar();
}
function registrarFirma(pid) {
  modal(`<h2>Registrar consentimiento firmado</h2>
    <div class="grid g2b"><label class="f"><span>Fecha</span><input type="date" id="cff" value="${hoy()}"></label><label class="f"><span>Hora</span><input type="time" id="cfh" value="${horaAhora()}"></label></div>
    <label class="f"><span>Cómo lo firmó</span><select id="cfv"><option>Firmó en papel en la consulta</option><option>Lo firmó y lo devolvió por correo</option><option>Lo aceptó por WhatsApp</option><option>Firma electrónica</option></select></label>
    <label class="check"><input type="checkbox" id="cfa"> Adjuntar ahora la foto o el escaneo del documento firmado</label>
    <div class="row"><button class="btn solid sm" onclick="registrarFirmaOk(${pid})">Registrar</button><button class="btn ghost sm" onclick="cerrar()">Cancelar</button></div>`);
}
function registrarFirmaOk(pid) {
  const p = pac(pid), adj = $('#cfa').checked;
  p.consent = { estado: 'firmado', fecha: $('#cff').value || hoy(), hora: $('#cfh').value || horaAhora(), version: S.consent.version, via: $('#cfv').value };
  log('Registró el consentimiento firmado', pid); fin('Consentimiento registrado en la ficha.');
  if (adj) subirAdjunto(pid, 'consent');
}
async function subirAdjunto(pid, uso) {
  const f = await elegirArchivo(uso === 'consent' ? 'application/pdf,image/*' : 'application/pdf,image/*,.doc,.docx,.txt');
  if (!f) return;
  if (f.size > 25 * 1024 * 1024) { toast('El archivo pesa más de 25 MB. Prueba con una versión más liviana.'); return; }
  const id = 'a' + nid() + '-' + Date.now().toString(36);
  await Boveda.guardarAdjunto(id, new Uint8Array(await f.arrayBuffer()));
  pac(pid).adjuntos.push({ id, nombre: f.name, tipo: f.type || 'application/octet-stream', tam: f.size, fecha: hoy(), tipoUso: uso });
  log(uso === 'consent' ? 'Adjuntó el consentimiento firmado' : 'Adjuntó un antecedente', pid); guardar(); render(); toast('Archivo guardado cifrado en tu computador.');
}
async function verAdjunto(pid, aid) {
  const a = pac(pid).adjuntos.find(x => x.id === aid); const b = await Boveda.leerAdjunto(aid);
  if (!b) { toast('No se encontró el archivo.'); return; }
  log('Abrió un archivo adjunto', pid); guardar();
  const url = URL.createObjectURL(new Blob([b], { type: a.tipo }));
  if (/^(application\/pdf|image\/)/.test(a.tipo)) { const w = window.open(url, '_blank'); if (!w) descargar(a.nombre, new Blob([b], { type: a.tipo })); }
  else descargar(a.nombre, new Blob([b], { type: a.tipo }));
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ---------- COBROS ---------- */
let mesCobros = null;
const mesNombre = k => `${MNL[+k.slice(5) - 1]} ${k.slice(0, 4)}`;
function vCobros(mesRuta) {
  if (mesRuta) mesCobros = mesRuta;
  const meses = [...new Set([hoy().slice(0, 7), ...S.citas.filter(cobrable).map(c => c.fecha.slice(0, 7))])].sort().reverse();
  if (!mesCobros || !meses.includes(mesCobros)) mesCobros = meses[0];
  const cs = S.citas.filter(c => c.fecha.startsWith(mesCobros) && cobrable(c));
  const pag = cs.filter(c => c.pago === 'pagado'), deb = cs.filter(c => c.pago === 'pendiente'), sb = pag.filter(c => !c.boleta);
  const bruto = pag.reduce((a, c) => a + c.monto, 0);
  const porP = S.pacientes.map(p => { const x = cs.filter(c => c.pid === p.id); return { p, n: x.length, pag: x.filter(c => c.pago === 'pagado').reduce((a, c) => a + c.monto, 0), deb: x.filter(c => c.pago === 'pendiente').reduce((a, c) => a + c.monto, 0), sb: x.filter(c => c.pago === 'pagado' && !c.boleta) }; }).filter(r => r.n).sort((a, b) => a.p.nombre.localeCompare(b.p.nombre));
  return shell('cobros', `<div class="head"><div><div class="eyebrow">Cobros y boletas</div><h1>Quién pagó, quién <i>debe</i>.</h1></div>
    <div class="row"><select style="width:auto" aria-label="Mes" onchange="location.hash='#/cobros/'+this.value">${meses.map(m => `<option value="${m}" ${m === mesCobros ? 'selected' : ''}>${mesNombre(m)[0].toUpperCase() + mesNombre(m).slice(1)}</option>`).join('')}</select></div></div>
    <div class="grid g4" style="margin-bottom:18px">
      <div class="card kpi"><div class="l">Cobrado (bruto)</div><div class="n">${clp(bruto)}</div><div class="l">${pag.length} sesiones pagadas</div></div>
      <div class="card kpi"><div class="l">Te deben</div><div class="n" style="color:var(--alerta)">${clp(deb.reduce((a, c) => a + c.monto, 0))}</div><div class="l">${deb.length} sesiones</div></div>
      <div class="card kpi"><div class="l">Boletas por emitir</div><div class="n">${sb.length}</div><div class="l">${clp(sb.reduce((a, c) => a + c.monto, 0))}</div></div>
      <div class="card kpi"><div class="l">Aparta para impuesto</div><div class="n">${clp(bruto * RET)}</div><div class="l">15,25 % del bruto, para la Operación Renta</div></div>
    </div>
    <div class="card tablewrap">${porP.length ? `<table><thead><tr><th>Paciente</th><th class="num">Sesiones</th><th class="num">Pagado</th><th class="num">Debe</th><th>Boletas</th><th></th></tr></thead><tbody>
      ${porP.map(r => `<tr><td>${esc(r.p.nombre)}${r.p.prevision === 'isapre' ? ' <span class="pill info">Isapre</span>' : ''}</td><td class="num">${r.n}</td><td class="num">${clp(r.pag)}</td>
        <td class="num">${r.deb ? `<span style="color:var(--alerta)">${clp(r.deb)}</span>` : '—'}</td>
        <td>${r.sb.length ? `<span class="pill warn">${r.sb.length} por emitir</span>` : r.pag ? '<span class="pill ok">Al día</span>' : '—'}</td>
        <td class="num"><div class="row" style="justify-content:flex-end">${r.deb ? `<button class="btn sm ghost" onclick="cobrar(${r.p.id})">Recordar pago</button>` : ''}${r.sb.length ? `<button class="btn sm solid" onclick="pasoGuia=0;emitir(${r.p.id})">Emitir boleta</button>` : ''}</div></td></tr>`).join('')}
    </tbody></table>` : `<p class="muted">No hay sesiones realizadas en ${mesNombre(mesCobros)}. Se registran desde la agenda con «Asistió y pagó» o «Asistió, debe».</p>`}</div>
    <div class="grid g2" style="margin-top:18px">
      <div class="card"><h2>Cómo se emite la boleta</h2><p class="small muted">El SII no permite emitir boletas de honorarios desde otros programas: solo desde su web o su app e-Honorarios. Por eso Mi consulta junta las sesiones pagadas, te deja cada dato listo para copiar y te guía en siete pasos.</p></div>
      <div class="card"><h2>Cierre del mes</h2><p class="small muted" style="margin-bottom:12px">Descarga una planilla con las sesiones de ${mesNombre(mesCobros)}: fecha, paciente, monto, pago y boleta. Sirve para Mi CFO o para tu contador. No incluye notas clínicas.</p><button class="btn sm" onclick="exportarMes()">Descargar planilla del mes</button></div>
    </div>`);
}
function exportarMes() {
  const cs = S.citas.filter(c => c.fecha.startsWith(mesCobros) && cobrable(c)).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const filas = [['Fecha', 'Hora', 'Paciente', 'RUT', 'Estado', 'Monto', 'Pago', 'Medio', 'Boleta', 'N° boleta'].map(q).join(';'),
    ...cs.map(c => { const p = pac(c.pid); return [fNum(c.fecha), c.hora, p.nombre, p.rut, c.estado, c.monto, c.pago === 'pagado' ? 'Pagado' : 'Pendiente', c.medio, c.boleta ? 'Emitida' : 'No', c.nboleta].map(q).join(';'); })];
  descargar(`mi-consulta-${mesCobros}.csv`, '\ufeff' + filas.join('\r\n'), 'text/csv;charset=utf-8');
  toast('Planilla descargada.');
}
const SII_URL = 'https://www.sii.cl/boleta_honorarios/emitir.htm';
function copiar(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copiado: ' + t), () => toast('No se pudo copiar automáticamente. Selecciónalo y cópialo.')); }
function campo(label, val, nota) {
  const v = String(val ?? '');
  return `<div class="cp"><div><div class="tiny muted">${label}</div><div class="cp-v">${esc(v || 'Falta')}</div>${nota ? `<div class="tiny muted">${nota}</div>` : ''}</div>${v ? `<button class="btn sm ghost" onclick="copiar(this.dataset.v)" data-v="${esc(v)}">Copiar</button>` : ''}</div>`;
}
let pasoGuia = 0;
function emitir(pid) {
  const p = pac(pid); const sb = S.citas.filter(c => c.pid === pid && c.fecha.startsWith(mesCobros) && cobrable(c) && c.pago === 'pagado' && !c.boleta).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const tot = sb.reduce((a, c) => a + c.monto, 0);
  const mesTxt = MNL[+mesCobros.slice(5) - 1];
  const glosa = `Atención psicológica, ${sb.length} ${sb.length === 1 ? 'sesión' : 'sesiones'} (${sb.map(c => d(c.fecha).getDate()).join(', ')} de ${mesTxt} ${mesCobros.slice(0, 4)})`;
  const falta = !p.rut || !p.dom;
  const pasos = [
    ['Abre el SII', 'Pulsa «Abrir el SII». Se abre en otra pestaña la página oficial para emitir boletas de honorarios. Deja esta ventana abierta al lado.'],
    ['Elige la opción', 'Si es la primera boleta para este paciente, elige «Por contribuyente». Si ya le emitiste antes, elige «Por contribuyente con datos usados anteriormente»: el SII te ofrece sus datos.'],
    ['Entra con tu clave', 'Escribe tu RUT y tu clave tributaria o tu ClaveÚnica. Mi consulta nunca te pide ni guarda esa clave.'],
    ['Quién paga la retención', `Elige «El contribuyente emisor será quien se encargue de la retención». El paciente es persona natural y no retiene, así que el 15,25 % lo pagas tú en la Operación Renta.`],
    ['Copia los datos', 'Usa los botones «Copiar» para pegar cada dato en su casilla: fecha, RUT, nombre, domicilio, comuna, detalle y valor.'],
    ['Revisa y emite', 'El SII te muestra un borrador. Si coincide, pulsa «Emitir boleta». Te aparece la boleta con su número, y el SII te ofrece enviarla por correo al paciente.'],
    ['Vuelve y regístrala', 'Escribe aquí el número de la boleta y pulsa «Ya la emití». Mi consulta marca esas sesiones como boleteadas.']
  ];
  modal(`<div class="eyebrow">Boleta de honorarios · ${mesTxt}</div><h2 style="margin-top:6px">${esc(p.nombre)}</h2>
    <p class="small muted" style="margin-bottom:14px">La boleta se emite en el SII: es la única vía que permite el SII. Aquí tienes los datos listos para copiar y la guía paso a paso.</p>
    ${falta ? `<div class="aviso-f">Falta el RUT o el domicilio del paciente, que el SII exige. <button class="btn sm" onclick="editarPaciente(${pid})">Completar</button> <button class="btn sm ghost" onclick="abrirWA(pac(${pid}).tel,'Hola ${esc(primerNombre(p.nombre))}, para emitir tu boleta de honorarios necesito tu RUT y tu domicilio con comuna. ¡Gracias!')">Pedírselos por WhatsApp</button></div>` : ''}
    <div class="boleta">
      <div class="col-datos"><h3 style="margin-bottom:8px">Datos para copiar</h3>
        ${campo('Fecha de la boleta', fNum(hoy()), 'Fecha de hoy')}
        ${campo('RUT destinatario', p.rut)}
        ${campo('Nombre', p.nombre)}
        ${campo('Domicilio', p.dom)}
        ${campo('Comuna', p.comuna)}
        ${campo('Detalle', glosa)}
        ${campo('Valor', String(tot), `Bruto. Retención ${clp(tot * RET)} · líquido ${clp(tot - tot * RET)}`)}
      </div>
      <div class="col-guia"><h3 style="margin-bottom:8px">Paso a paso</h3>
        <ol class="guia">${pasos.map((x, k) => `<li class="${k === pasoGuia ? 'on' : k < pasoGuia ? 'ok' : ''}" onclick="pasoGuia=${k};emitir(${pid})"><b>${x[0]}</b>${k === pasoGuia ? `<p>${x[1]}</p>` : ''}</li>`).join('')}</ol>
        <div class="row" style="margin-top:10px;flex-wrap:wrap">
          ${pasoGuia > 0 ? `<button class="btn sm ghost" onclick="pasoGuia--;emitir(${pid})">Anterior</button>` : ''}
          ${pasoGuia < pasos.length - 1 ? `<button class="btn sm" onclick="pasoGuia++;emitir(${pid})">Siguiente paso</button>` : ''}
        </div>
        <p class="tiny muted" style="margin-top:12px">¿Desde el celular? La app oficial «e-Honorarios» del SII sirve igual.</p>
      </div>
    </div>
    <div class="row" style="margin-top:18px;flex-wrap:wrap">
      <a class="btn solid" href="${SII_URL}" target="_blank" rel="noopener" onclick="if(pasoGuia===0){pasoGuia=1;setTimeout(()=>emitir(${pid}),50)}">Abrir el SII ↗</a>
      <input type="text" id="nbol" placeholder="N° de boleta" style="width:140px">
      <button class="btn" onclick="marcarBoleta(${pid})">Ya la emití</button>
      <button class="btn ghost" onclick="pasoGuia=0;cerrar()" style="margin-left:auto">Cerrar</button></div>`, true);
}
function marcarBoleta(pid) {
  const nb = ($('#nbol') || {}).value?.trim() || ''; pasoGuia = 0;
  S.citas.filter(c => c.pid === pid && c.fecha.startsWith(mesCobros) && cobrable(c) && c.pago === 'pagado' && !c.boleta).forEach(c => { c.boleta = true; c.nboleta = nb; });
  S.guia.boleta = true; log('Registró una boleta emitida' + (nb ? ' N° ' + nb : ''), pid); fin(nb ? `Boleta N° ${nb} registrada.` : 'Boleta registrada.');
}
function cobrar(pid) {
  const p = pac(pid), deb = S.citas.filter(c => c.pid === pid && cobrable(c) && c.pago === 'pendiente').sort((a, b) => a.fecha.localeCompare(b.fecha));
  const txt = `Hola ${primerNombre(p.nombre)}, te escribo de parte de ${S.pro.nombre}. Queda pendiente el pago de ${deb.length === 1 ? 'la sesión' : `${deb.length} sesiones`} (${deb.map(c => fCorta(c.fecha)).join(', ')}), por ${clp(deb.reduce((a, c) => a + c.monto, 0))}.${S.pro.transfer ? `\n\nDatos de transferencia:\n${S.pro.transfer}` : ''}\n\nGracias.`;
  modal(`<h2>Recordar pago</h2><label class="f"><span>Mensaje (puedes editarlo)</span><textarea id="cobtxt" style="min-height:180px">${esc(txt)}</textarea></label>
    ${S.pro.transfer ? '' : '<p class="tiny muted" style="margin:-4px 0 12px">Consejo: anota tus datos de transferencia en Ajustes para que se agreguen solos.</p>'}
    <div class="row"><button class="btn solid" onclick="abrirWA(pac(${pid}).tel,$('#cobtxt').value);log('Envió recordatorio de pago',${pid});guardar();cerrar()">${ic('wa', 14)} Abrir WhatsApp</button><button class="btn ghost" onclick="cerrar()">Cancelar</button></div>`);
}
