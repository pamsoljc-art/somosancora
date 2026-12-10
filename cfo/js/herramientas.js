/* Mi CFO · Somos Áncora. Guía de primer uso, Respaldo, Ajustes, Ayuda y arranque. */
Cas.PAGOS = {
  retienen: ['Mis clientes me retienen el impuesto', 'Emito boleta de honorarios y quien me paga retiene el impuesto y lo paga al SII. A mi cuenta llega el monto líquido.'],
  total: ['Me pagan el total y yo pago el impuesto', 'A mi cuenta llega el monto completo de la boleta. El impuesto lo pago yo.'],
  mixto: ['Unos sí y otros no', 'Algunos clientes me retienen y otros me pagan el total, por ejemplo los del extranjero.']
};
Cas.BANCOS = ['BICE', 'BancoEstado', 'Falabella', 'Santander', 'Scotiabank', 'Security', 'tarjeta CMR'];
Cas.pasosCartola = () => `<ol class="pasos">
  <li>Entra a la página web de tu banco desde el computador, con tu RUT y tu clave.</li>
  <li>Ve a tu cuenta (corriente, vista o RUT) o a tu tarjeta.</li>
  <li>Busca la opción <b>Cartola</b> o <b>Movimientos</b>.</li>
  <li>Elige el mes que quieres revisar.</li>
  <li>Descárgala en <b>Excel</b> o en <b>PDF</b> y guárdala en tu computador, por ejemplo en Descargas.</li></ol>`;
Cas.notaBancos = () => `<div class="note"><p>Mi CFO lee cartolas en <b>PDF, Excel y CSV</b>. Está probada con ${Cas.BANCOS.slice(0, -1).join(', ')} y ${Cas.BANCOS.slice(-1)}. Si tu banco no está en la lista, prueba con el archivo Excel o CSV.</p>
  <p><b>BancoEstado:</b> el PDF viene con clave. Suele ser los últimos 4 dígitos de tu RUT, sin el dígito verificador. Mi CFO te la pide al subirlo.</p></div>`;

/* ---------- guía de primer uso (pasos 3 a 7; el 1 y el 2 son la activación) ---------- */
Cas.wz = n => { S.sis.guia.paso = n; guardar(); render(); try { window.scrollTo(0, 0); } catch (e) { /* visor */ } };
Cas.vGuia = () => {
  const G = S.sis.guia, prueba = S.sis.prueba; let n = Math.min(Math.max(G.paso || 3, 3), 7);
  if (prueba && n > 6) n = 6;
  let b = '', sig = `Cas.wz(${n + 1})`, txtSig = 'Continuar';
  if (n === 3) {
    b = `<h2>Tu nombre como aparece en el banco</h2>
    <p class="muted">Escríbelo tal como sale en tus cartolas cuando te transfieres. Así Mi CFO reconoce los traspasos entre tus propias cuentas y no los cuenta como ingreso ni como gasto.</p>
    <label class="field"><span>Nombre</span><input type="text" id="g-nombre" value="${esc(S.nombre || '')}" placeholder="Por ejemplo: MARÍA JOSÉ PÉREZ SOTO" autocomplete="name" autofocus></label>
    <p class="small muted">Puedes cambiarlo después en Ajustes.</p>`;
    sig = `Cas.guiaNombre()`;
  }
  if (n === 4) {
    b = `<h2>Cómo te pagan</h2><p class="muted">Con esto Mi CFO estima cuánto te conviene apartar para impuestos. Elige lo que más se parece a tu caso.</p>
    <div class="radios" role="radiogroup" aria-label="Cómo te pagan">${Object.entries(Cas.PAGOS).map(([k, [t, d]]) => `<label class="radio${G.pagoOk && S.pago === k ? ' on' : ''}"><input type="radio" name="g-pago" value="${k}" ${G.pagoOk && S.pago === k ? 'checked' : ''} onchange="Cas.elegirPago(this.value)"><span><b>${t}</b><span class="muted">${d}</span></span></label>`).join('')}</div>`;
    sig = `if(!S.sis.guia.pagoOk){toast('Elige cómo te pagan para seguir.');return}Cas.wz(5)`;
  }
  if (n === 5) {
    b = `<h2>Cómo bajar tu cartola del banco</h2><p class="muted">La cartola es el listado de movimientos de tu cuenta. Bájala del mes que quieras revisar:</p>
    ${Cas.pasosCartola()}${Cas.notaBancos()}
    <p class="small muted">El archivo se lee aquí, en tu computador. No se envía a ninguna parte.</p>`;
  }
  if (n === 6) {
    b = `<h2>Sube tu primer mes</h2><p class="muted">Elige la cartola que bajaste. Mi CFO lee los movimientos y te pide confirmar los que no reconoce. Después ves tu mes ordenado y cuánto apartar para impuestos.</p>
    <div class="acciones izq"><button class="btn" onclick="Cas.terminarGuia()">Subir mi primer mes</button>${prueba ? '' : `<button class="link" onclick="Cas.wz(7)">Prefiero hacer antes mi respaldo</button>`}</div>`;
    sig = '';
  }
  if (n === 7) {
    b = `<h2>Haz tu primer respaldo</h2><p class="muted">Tus datos viven solo en este computador. Si se pierde, se daña o cambias de equipo, el respaldo es lo único que los recupera.</p>
    <ul class="lista">
      <li>Es un archivo que termina en <b>.micfo</b>, cifrado con tu contraseña.</li>
      <li>Guárdalo en un pendrive o en tu nube personal (iCloud, Google Drive u OneDrive).</li>
      <li>Mi CFO te lo recuerda una vez al mes.</li></ul>
    <div class="acciones izq"><button class="btn" onclick="Cas.respaldoGuia()">Hacer mi primer respaldo</button><button class="btn ghost" onclick="Cas.terminarGuia()">Lo hago después</button></div>`;
    sig = '';
  }
  return `${Cas.topEntrada(prueba ? 'Prueba gratis' : 'Primeros pasos')}<div class="envoltura angosta">${Cas.barraPasos(n)}
    ${prueba && n === 3 ? `<div class="note">En la prueba gratis te saltas la clave y la contraseña. Nada se guarda al cerrar.</div>` : ''}
    <div class="card paso">${b}
    ${sig ? `<div class="acciones">${n > 3 ? `<button class="btn ghost" onclick="Cas.wz(${n - 1})">Atrás</button>` : '<span></span>'}<button class="btn" onclick="${sig}">${txtSig}</button></div>` : (n > 3 ? `<div class="acciones"><button class="btn ghost" onclick="Cas.wz(${n - 1})">Atrás</button><span></span></div>` : '')}
    </div>${n === 3 ? `<p class="small muted centro"><button class="link" onclick="Cas.wz(4)">Lo dejo para después</button></p>` : ''}</div>`;
};
Cas.avisoVersion = () => {
  if (document.getElementById('aviso-v')) return;
  const d = document.createElement('div'); d.id = 'aviso-v'; d.className = 'aviso-v'; d.setAttribute('role', 'status');
  d.innerHTML = '<span>Hay una versión nueva de Mi CFO. Termina lo que estás haciendo y actualiza.</span><button type="button">Actualizar ahora</button>';
  d.querySelector('button').onclick = () => location.reload();
  document.body.appendChild(d);
};
Cas.elegirPago = v => { if (typeof Motor !== 'undefined' && Motor.fijarPago) { try { Motor.fijarPago(v); } catch (e) { S.pago = v; } } S.pago = v; S.sis.guia.pagoOk = true; guardar(); render(); };
Cas.guiaNombre = () => { const v = $('#g-nombre').value.trim(); if (!v) { toast('Escribe tu nombre como sale en el banco, o elige dejarlo para después.'); return; } S.nombre = v; Cas.wz(4); };
Cas.terminarGuia = () => {
  S.sis.guia.hecha = true; S.sis.guia.paso = 7;
  if (!S.sis.prueba && !S.sis.ultimoRespaldo) S.sis.guia.respaldoPendiente = true;
  Cas.posponer = !!S.sis.prueba; guardar(); ir('subir');
};
Cas.respaldoGuia = async () => { if (await Cas.hacerRespaldo()) Cas.terminarGuia(); };

/* ---------- respaldo ---------- */
Cas.hacerRespaldo = async () => {
  if (!S) return false;
  if (S.sis.prueba) { modal(`<h2>En la prueba no se guarda nada</h2><p class="muted">Activa tu clave para que Mi CFO guarde tus datos en este computador y puedas respaldarlos.</p><div class="acciones"><button class="btn ghost" onclick="cerrar()">Seguir probando</button><button class="btn" onclick="cerrar();Cas.desdePrueba()">Activar mi clave</button></div>`); return false; }
  const nombre = `mi-cfo-respaldo-${Cas.hoy()}.micfo`;
  let txt; try { txt = await Boveda.exportar(S); } catch (e) { toast('No se pudo preparar el respaldo.'); return false; }
  let donde = 'Descargas';
  let enMarco = true; try { enMarco = window.top !== window; } catch (e) { /* marco ajeno */ }
  if (window.showSaveFilePicker && !enMarco) {
    try {
      const h = await showSaveFilePicker({ suggestedName: nombre, types: [{ description: 'Respaldo de Mi CFO', accept: { 'application/octet-stream': ['.micfo'] } }] });
      const w = await h.createWritable(); await w.write(txt); await w.close(); donde = 'la carpeta que elegiste';
    } catch (e) { if (e.name === 'AbortError') return false; descargar(nombre, txt, 'application/octet-stream'); }
  } else descargar(nombre, txt, 'application/octet-stream');
  S.sis.ultimoRespaldo = Cas.hoy(); S.sis.guia.respaldoPendiente = false; guardar();
  if (S.sis.guia.hecha) render();
  modal(`<h2>Respaldo listo</h2><p class="muted">Se guardó <b>${esc(nombre)}</b> en ${donde}. Está cifrado con tu contraseña de hoy: sin ella nadie puede abrirlo.</p>
    <ol class="pasos">${donde === 'Descargas' ? '<li>Abre tu carpeta Descargas.</li>' : ''}<li>Cópialo a un pendrive o súbelo a tu nube personal.</li><li>Guarda los respaldos de cada mes. Si cambias la contraseña, cada respaldo se abre con la que tenías al hacerlo.</li></ol>
    <div class="acciones"><span></span><button class="btn" onclick="cerrar()">Entendido</button></div>`);
  return true;
};
Cas.restaurarApp = async () => {
  if (S.sis.prueba) { Cas.hacerRespaldo(); return; }
  const [f] = await elegirArchivos('.micfo,application/json'); if (!f) return;
  const pass = await pedirTexto('Contraseña del respaldo', { tipo: 'password', ayuda: 'Escribe la contraseña que usabas cuando hiciste este respaldo.', boton: 'Abrir respaldo' });
  if (!pass) return;
  let r; try { r = await Boveda.leerRespaldo(await f.text(), pass); }
  catch (e) { toast(e.message === 'clave' ? 'Esa contraseña no abre este respaldo.' : 'Ese archivo no es un respaldo de Mi CFO.'); return; }
  const n = Cas.nMovs(r.contenido.estado || {});
  if (!await confirmar(`Respaldo del ${Cas.fecha(r.archivo.creado)}, con ${n} movimientos. Todo lo que hay ahora en este computador se reemplaza por su contenido.`, { titulo: '¿Reemplazar todo?', si: 'Reemplazar y restaurar', peligro: true })) return;
  S = await Boveda.restaurar(r, false); migrar(); S.sis.prueba = false; S.sis.guia.hecha = true; guardar(); VISTA = Cas.vistaInicial(); render(); toast(Cas.nMovs() ? `Respaldo restaurado: ${Cas.nMovs()} movimientos.` : "Respaldo restaurado.");
};
Cas.vRespaldo = () => {
  const u = S.sis.ultimoRespaldo, p = S.sis.prueba;
  return `<div class="encabezado"><h1>Respaldo</h1><p class="muted">Tus datos viven solo en este computador. El respaldo es tu seguro.</p></div>
  <div class="grilla g2">
    <section class="card"><h2>Tu respaldo</h2>
      ${p ? `<p class="muted">En la prueba gratis no se guarda nada, así que no hay nada que respaldar.</p><div class="acciones izq"><button class="btn" onclick="Cas.desdePrueba()">Activar mi clave</button></div>` : `
      <dl class="kv"><dt>Último respaldo</dt><dd>${u ? Cas.fecha(u) : 'Todavía ninguno'}</dd><dt>Movimientos guardados</dt><dd>${Cas.nMovs()}</dd></dl>
      <p class="muted">Se descarga un archivo <b>.micfo</b> cifrado con tu contraseña. Guárdalo en un pendrive o en tu nube personal. Mi CFO te lo recuerda cada mes.</p>
      <div class="acciones izq"><button class="btn" onclick="Cas.hacerRespaldo()">Hacer respaldo ahora</button><button class="btn ghost" onclick="Cas.restaurarApp()">Restaurar un respaldo</button></div>`}
    </section>
    <section class="card"><h2>Cambiar de computador</h2><ol class="pasos">
      <li>En este computador, haz un respaldo y cópialo al otro (pendrive o nube).</li>
      <li>Aquí mismo, en Ajustes, pulsa <b>Liberar este equipo</b>.</li>
      <li>En el computador nuevo, abre Mi CFO y elige <b>Ya la uso en otro computador</b>. Pega tu clave, escribe tu contraseña y elige el respaldo.</li></ol>
      <p class="small muted">Cada respaldo se abre con la contraseña que tenías el día que lo hiciste.</p></section>
  </div>`;
};

/* ---------- ajustes ---------- */
Cas.vAjustes = () => {
  const p = S.sis.prueba;
  setTimeout(Cas.llenarLicencia, 0);
  return `<div class="encabezado"><h1>Ajustes</h1></div>
  <div class="grilla g2">
    <section class="card"><h2>Tus datos</h2>
      <label class="field"><span>Tu nombre como aparece en el banco</span><input type="text" value="${esc(S.nombre || '')}" onchange="S.nombre=this.value.trim();guardar();toast('Nombre guardado.')" placeholder="Por ejemplo: MARÍA JOSÉ PÉREZ SOTO"></label>
      <p class="small muted">Sirve para reconocer los traspasos entre tus propias cuentas.</p>
      <label class="field"><span>Cómo te pagan</span><select onchange="Cas.elegirPago(this.value);toast('Guardado.')">${S.pago ? '' : '<option value="" selected disabled>Elige una opción</option>'}${Object.entries(Cas.PAGOS).map(([k, [t]]) => `<option value="${k}" ${S.pago === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <p class="small muted">${S.pago ? esc(Cas.PAGOS[S.pago][1]) : 'Con esto se estima cuánto apartar para impuestos.'}</p>
    </section>
    <section class="card"><h2>Seguridad</h2>
      ${p ? `<p class="muted">En la prueba gratis no hay contraseña. Activa tu clave para guardar tus datos cifrados.</p><div class="acciones izq"><button class="btn" onclick="Cas.desdePrueba()">Activar mi clave</button></div>` : `
      <label class="field"><span>Cerrar con llave si no la uso por</span><select onchange="S.sis.bloqueoMin=+this.value;guardar();Cas.iniciarBloqueo();toast('Guardado.')">${[[5, '5 minutos'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora'], [0, 'Nunca (no recomendado)']].map(([v, l]) => `<option value="${v}" ${S.sis.bloqueoMin === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="acciones izq"><button class="btn ghost" onclick="Cas.cambiarClave()">Cambiar contraseña</button><button class="btn ghost" onclick="Cas.cerrarConLlave()">Cerrar con llave ahora</button></div>`}
    </section>
    <section class="card"><h2>Tu licencia</h2>
      ${p ? `<p class="muted">Estás en la prueba gratis, sin clave.</p>` : `<dl class="kv" id="lic-info"><dt>Clave</dt><dd class="mono">${esc((Boveda.meta() || {}).licencia || '')}</dd><dt>Edición</dt><dd>${esc((Boveda.meta() || {}).edicion || '')}</dd></dl>
      <p class="small muted">¿Te cambias de computador? Haz un respaldo y libera este equipo para activar tu clave en el otro.</p>
      <div class="acciones izq"><button class="btn ghost" onclick="Cas.liberar()">Liberar este equipo</button></div>`}
      <h3>Instalación</h3>${Cas.bloqueInstalar()}
      <p class="small muted">Mi CFO ${Cas.VERSION}</p>
    </section>
    <section class="card"><h2>Empezar de cero</h2>
      <p class="muted">${p ? 'Sal de la prueba y vuelve a la bienvenida. Lo que hiciste se borra.' : 'Borra de este computador todos tus movimientos, meses y ajustes. Haz un respaldo antes. Tus archivos de respaldo no se tocan.'}</p>
      <div class="acciones izq">${p ? `<button class="btn ghost" onclick="Cas.salirPrueba()">Salir de la prueba</button>` : `<button class="btn peligro" onclick="Cas.borrarTodoConfirmar()">Borrar todo</button>`}</div>
    </section>
  </div>`;
};
Cas.llenarLicencia = async () => {
  const el = $('#lic-info'), L = Cas.lic(); if (!el || !L) return;
  try {
    const e = await L.estado(); if (!e || !$('#lic-info')) return;
    $('#lic-info').innerHTML = `<dt>Clave</dt><dd class="mono">${esc(e.clave || (Boveda.meta() || {}).licencia || '')}</dd><dt>Edición</dt><dd>${esc(e.edicion || '')}</dd><dt>Estado</dt><dd>${e.activa ? 'Activa en este computador' : esc(e.motivo || 'No activa')}</dd>${e.vence ? `<dt>Vigente hasta</dt><dd>${esc(/^\d{4}-\d{2}-\d{2}/.test(e.vence) ? Cas.fecha(e.vence) : e.vence)}</dd>` : ''}${L.MODO === 'demo' ? '<dt>Modo</dt><dd>Demostración</dd>' : ''}`;
  } catch (e) { /* se muestra lo guardado */ }
};
Cas.liberar = async () => {
  const L = Cas.lic(); if (!L) return;
  if (!await confirmar('Este computador deja de abrir Mi CFO y podrás activar tu clave en otro. Tus datos de aquí no se borran. Haz un respaldo antes de seguir.', { titulo: '¿Liberar este equipo?', si: 'Liberar este equipo', no: 'Cancelar', peligro: true })) return;
  let r; try { r = await L.liberar(); } catch (e) { r = { ok: false, motivo: 'No se pudo liberar. Revisa tu conexión a internet.' }; }
  if (!r || !r.ok) { toast((r && r.motivo) || 'No se pudo liberar este equipo.'); return; }
  Cas.licInactiva = true; Cas.liberado = true; Cas.licMotivo = ''; render(); toast('Este equipo quedó liberado.');
};
Cas.cambiarClave = () => modal(`<form onsubmit="event.preventDefault();Cas.cambiarClaveOk()"><h2>Cambiar contraseña</h2>
  <input type="text" autocomplete="username" value="Mi CFO" hidden>
  <label class="field"><span>Contraseña actual</span><input type="password" id="cc0" autocomplete="current-password"></label>
  <label class="field"><span>Nueva contraseña (mínimo 8 caracteres)</span><input type="password" id="cc1" autocomplete="new-password"></label>
  <label class="field"><span>Repite la nueva</span><input type="password" id="cc2" autocomplete="new-password"></label>
  <p class="small muted">Tus respaldos antiguos se siguen abriendo con la contraseña con que se hicieron. Después de cambiarla, haz un respaldo nuevo.</p>
  <div class="acciones"><button type="button" class="btn ghost" onclick="cerrar()">Cancelar</button><button class="btn" id="ccb">Cambiar</button></div></form>`);
Cas.cambiarClaveOk = async () => {
  const a = $('#cc0').value, b = $('#cc1').value, c = $('#cc2').value;
  if (b.length < 8) { toast('La nueva contraseña debe tener al menos 8 caracteres.'); return; }
  if (b !== c) { toast('Las contraseñas nuevas no coinciden.'); return; }
  const btn = $('#ccb'); btn.disabled = true; btn.textContent = 'Cifrando…';
  try { await Boveda.cambiarClave(a, b); guardar(); cerrar(); toast('Contraseña cambiada. Haz un respaldo nuevo.'); }
  catch (e) { btn.disabled = false; btn.textContent = 'Cambiar'; toast(e.message === 'clave' ? 'La contraseña actual no es correcta.' : 'No se pudo cambiar la contraseña.'); }
};

/* ---------- ayuda ---------- */
Cas.FAQ = [
  ['¿Cómo bajo mi cartola del banco?', () => `${Cas.pasosCartola()}${Cas.notaBancos()}`],
  ['¿Puedo subir mi tarjeta de crédito?', () => `<p>Sí. Sube el <b>estado de cuenta mensual</b> de la tarjeta, en PDF o Excel, junto con la cartola de tu cuenta. Los "movimientos no facturados" no sirven: espera el estado de cuenta del mes.</p><ul><li>Cada compra cuenta en el mes en que te la cobraron, no el día que pasaste la tarjeta.</li><li>De las compras en cuotas sumo solo la cuota de ese mes.</li><li>Lo que pagaste a la tarjeta no lo sumo como gasto: el gasto son las compras.</li><li>Si la tarjeta está en dólares, te pregunto a cuántos pesos pagaste el dólar y dejo esas compras como una cuenta aparte. Es una estimación: el valor exacto lo fija tu banco el día que pagas.</li></ul>`],
  ['¿Qué archivos y bancos lee Mi CFO?', () => `<p>Lee cartolas en PDF, Excel y CSV. Está probada con ${Cas.BANCOS.slice(0, -1).join(', ')} y ${Cas.BANCOS.slice(-1)}. Si tu banco no aparece, prueba con el archivo Excel o CSV.</p>`],
  ['El PDF de BancoEstado me pide una clave', () => `<p>Es normal: BancoEstado protege la cartola en PDF con una clave. Suele ser los últimos 4 dígitos de tu RUT, sin el dígito verificador. Mi CFO te la pide al subir el archivo y no la guarda.</p>`],
  ['¿Para qué sirve mi nombre como aparece en el banco?', () => `<p>Cuando te transfieres plata entre tus propias cuentas, la cartola muestra tu nombre. Así Mi CFO reconoce esos traspasos y no los cuenta como ingreso ni como gasto. Lo cambias en Ajustes.</p>`],
  ['¿Cuánto tengo que apartar para impuestos?', () => `<p>Mi CFO lo estima según cómo te pagan (lo eliges en Ajustes) y lo que marques como ingreso de tu trabajo. Es una estimación para que no te pille la operación renta: la cifra final la define tu declaración en el SII.</p>`],
  ['¿Dónde quedan mis datos?', () => `<p>Solo en este computador, dentro del navegador, cifrados con tu contraseña. Mi CFO no tiene servidor: Somos Áncora no recibe ni ve tus cartolas, tus movimientos ni tu contraseña. Tus archivos se leen aquí y no se envían a ninguna parte.</p>`],
  ['¿Qué pasa si olvido mi contraseña?', () => `<p>No hay forma de recuperarla: sin ella tus datos no se pueden abrir, ni siquiera Somos Áncora puede. Si tienes un respaldo del que recuerdes la contraseña, puedes restaurarlo. Si no, puedes borrar todo y empezar de nuevo.</p>`],
  ['¿Cómo cambio de computador?', () => `<ol class="pasos"><li>Haz un respaldo (menú Más → Respaldo).</li><li>En Ajustes, pulsa <b>Liberar este equipo</b>.</li><li>En el computador nuevo, abre Mi CFO, elige <b>Ya la uso en otro computador</b>, pega tu clave, escribe tu contraseña y elige el respaldo.</li></ol>`],
  ['¿Funciona sin internet?', () => `<p>Sí. Una vez abierta por primera vez, Mi CFO funciona sin internet. Lo único que usa internet es revisar tu clave de vez en cuando.</p>`],
  ['¿Cómo la instalo como programa?', () => Cas.textoInstalar()],
  ['¿Reemplaza a mi contador?', () => `<p>No. Mi CFO entrega estimaciones para ordenar tu plata y anticiparte. No reemplaza a tu contador ni al SII, y no emite boletas ni declara impuestos por ti.</p>`]
];
Cas.vAyuda = () => `<div class="encabezado"><h1>Ayuda</h1><p class="muted">Todo lo haces tú, desde tu computador.</p></div>
  <div class="note aviso-legal"><b>Mi CFO entrega estimaciones. No reemplaza a tu contador ni al SII.</b></div>
  <div class="grilla g2 ayuda">
    <section class="card"><h2>Preguntas frecuentes</h2><div class="faq">${Cas.FAQ.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${q}</summary><div class="faq-r">${a()}</div></details>`).join('')}</div></section>
    <section class="card"><h2>Qué datos se guardan y dónde</h2>
      <ul class="lista">
        <li>Tu nombre como aparece en el banco y cómo te pagan.</li>
        <li>Los movimientos que vienen en tus cartolas (fecha, descripción y monto) y cómo los clasificas.</li>
        <li>Tus clientes, reglas de clasificación y presupuesto, si los usas.</li>
        <li>Ajustes de la app, como el tiempo de cierre con llave y la fecha de tu último respaldo.</li></ul>
      <p class="muted">Todo queda <b>solo en este computador</b>, en el navegador, cifrado con tu contraseña. No hay servidor y Somos Áncora no recibe nada. Para revisar tu clave, Mi CFO solo envía la clave y un código al azar de este equipo.</p>
      <p class="muted">Si borras los datos de sitios del navegador, se borra también Mi CFO. Por eso los respaldos.</p>
      <div class="acciones izq"><button class="btn ghost" onclick="ir('respaldo')">Ir a Respaldo</button></div></section>
  </div>`;

/* ---------- arranque ---------- */
document.getElementById('modal').addEventListener('click', e => { if (e.target.id === 'modal') cerrar(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { const d = $('#dlg'); if ((!d || d.hidden) && !$('#modal').hidden) cerrar(); Cas.cerrarMenu(); } });
(async function arranque() {
  try {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      const habia = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').then(r => { try { r.update(); } catch (e) { /* sin red */ } }).catch(() => {});
      /* cuando llega una versión nueva, se avisa: la pantalla abierta sigue siendo la anterior hasta recargar */
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia) Cas.avisoVersion(); });
    }
  } catch (e) { /* visor sin permiso: la app sigue */ }
  try { if (!window.crypto || !crypto.subtle) throw new Error('sin cifrado'); await Boveda.existe(); } catch (e) {
    $('#app').innerHTML = `<div class="centrado"><div class="card bloqueo"><h2>Este navegador no permite cifrar datos</h2><p class="muted">Abre Mi CFO en Chrome, Edge o Safari, desde su dirección segura (https).</p></div></div>`; return; }
  render();
})();
