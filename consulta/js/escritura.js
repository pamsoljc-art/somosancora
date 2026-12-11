/* Mi consulta · escritura con formato y supervisiones.
   - Editor con letra grande, pantalla completa y tres botones (Título, Negrita, Lista).
   - Al pegar desde Word, Google Docs u otro documento se conservan títulos, negritas, listas y párrafos;
     se limpia lo demás (colores, imágenes, enlaces). 
   - Supervisiones: por paciente (pestaña de la ficha) y en general (página del menú). */

/* ---------- Limpieza del formato ---------- */
const HABLANTE = /^\s*([^\n:]{1,40}?)\s*[\(\[]?\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[\)\]]?\s*:?\s*$/;
const TITULOS_OTTER = /^(summary|resumen|outline|esquema|action items|tareas|keywords|palabras clave|transcript|transcripción|notas|notes|overview)\s*:?\s*$/i;

function hablanteHTML(nombre, hora) { return `<p class="hab"><strong>${esc(nombre.trim())}</strong> <span class="hora">${esc(hora)}</span></p>`; }

function limpiarHTML(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const raiz = doc.body.firstChild;
  const BLOQUE = { P: 'p', DIV: 'p', H1: 'h3', H2: 'h3', H3: 'h3', H4: 'h4', H5: 'h4', H6: 'h4', UL: 'ul', OL: 'ol', LI: 'li', BLOCKQUOTE: 'blockquote', TR: 'p' };
  const QUITAR = new Set(['SCRIPT', 'STYLE', 'IMG', 'SVG', 'VIDEO', 'AUDIO', 'IFRAME', 'OBJECT', 'META', 'LINK', 'TITLE', 'HEAD', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);
  function hijos(n) { let s = ''; n.childNodes.forEach(c => { s += nodo(c); }); return s; }
  function nodo(n) {
    if (n.nodeType === 3) return esc(n.nodeValue.replace(/\u00a0/g, ' '));
    if (n.nodeType !== 1) return '';
    const t = n.tagName, st = (n.getAttribute('style') || '').toLowerCase();
    if (QUITAR.has(t)) return '';
    if (t === 'BR') return '<br>';
    if (t === 'P' && n.classList.contains('hab')) {
      const nom = n.querySelector('strong')?.textContent || '', h = n.querySelector('.hora')?.textContent || '';
      return nom ? hablanteHTML(nom, h) : '';
    }
    if (t === 'SPAN' && n.classList.contains('hora')) return `<span class="hora">${esc(n.textContent)}</span>`;
    if (BLOQUE[t]) {
      const tag = BLOQUE[t], dentro = hijos(n).trim();
      if (tag === 'p') {
        const m = n.textContent.match(HABLANTE);
        if (m && n.textContent.length < 60) return hablanteHTML(m[1], m[2]);
        if (TITULOS_OTTER.test(n.textContent.trim())) return `<h3>${esc(n.textContent.trim().replace(/:$/, ''))}</h3>`;
      }
      if (!dentro || dentro === '<br>') return tag === 'li' ? '' : '';
      return `<${tag}>${dentro}</${tag}>`;
    }
    let s = hijos(n);
    const negrita = t === 'STRONG' || (t === 'B' && !/font-weight\s*:\s*(normal|400)/.test(st)) || /font-weight\s*:\s*(bold|[6-9]00)/.test(st);
    const cursiva = t === 'EM' || t === 'I' || /font-style\s*:\s*italic/.test(st);
    if (!s.trim()) return s;
    if (cursiva) s = `<em>${s}</em>`;
    if (negrita) s = `<strong>${s}</strong>`;
    return s;
  }
  let out = hijos(raiz).replace(/(<br>\s*){3,}/g, '<br><br>');
  // Texto suelto (sin párrafo) se envuelve en párrafo.
  if (out && !/^<(p|h3|h4|ul|ol|blockquote)/.test(out)) out = `<p>${out}</p>`;
  return out.replace(/<p>\s*<\/p>/g, '');
}

function textoAHTML(txt) {
  const lineas = String(txt || '').replace(/\r\n?/g, '\n').split('\n');
  let out = '', lista = null, parrafo = [];
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');
  const cerrarP = () => { if (parrafo.length) { out += `<p>${parrafo.map(inline).join('<br>')}</p>`; parrafo = []; } };
  const cerrarL = () => { if (lista) { out += `</${lista}>`; lista = null; } };
  for (const l of lineas) {
    const s = l.trim();
    if (!s) { cerrarP(); cerrarL(); continue; }
    let m;
    if ((m = s.match(/^#{1,2}\s+(.+)/))) { cerrarP(); cerrarL(); out += `<h3>${inline(m[1])}</h3>`; continue; }
    if ((m = s.match(/^#{3,6}\s+(.+)/))) { cerrarP(); cerrarL(); out += `<h4>${inline(m[1])}</h4>`; continue; }
    if (TITULOS_OTTER.test(s)) { cerrarP(); cerrarL(); out += `<h3>${esc(s.replace(/:$/, ''))}</h3>`; continue; }
    if ((m = s.match(HABLANTE)) && s.length < 60) { cerrarP(); cerrarL(); out += hablanteHTML(m[1], m[2]); continue; }
    if ((m = s.match(/^[-•*·–]\s+(.+)/))) { cerrarP(); if (lista !== 'ul') { cerrarL(); out += '<ul>'; lista = 'ul'; } out += `<li>${inline(m[1])}</li>`; continue; }
    if ((m = s.match(/^\d{1,2}[.)]\s+(.+)/))) { cerrarP(); if (lista !== 'ol') { cerrarL(); out += '<ol>'; lista = 'ol'; } out += `<li>${inline(m[1])}</li>`; continue; }
    cerrarL(); parrafo.push(s);
  }
  cerrarP(); cerrarL();
  return out;
}

function htmlATexto(html) {
  const d = document.createElement('div'); d.innerHTML = limpiarHTML(html);
  d.querySelectorAll('li').forEach(li => li.prepend('• '));
  d.querySelectorAll('p,h3,h4,li,blockquote').forEach(b => b.append('\n'));
  d.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
  return d.textContent.replace(/\n{3,}/g, '\n\n').trim();
}

/* Muestra una nota guardada: con formato si lo tiene, o como texto simple (notas antiguas). */
function verTexto(x) { return x && x.html ? `<div class="rico">${limpiarHTML(x.html)}</div>` : `<p style="white-space:pre-wrap">${esc(x?.texto || '')}</p>`; }

/* ---------- Editor ---------- */
function editorHTML(id, html, placeholder, alto) {
  return `<div class="ed-wrap" id="${id}-w">
    <div class="ed-barra" role="toolbar" aria-label="Formato">
      <button type="button" class="ed-b" title="Título" onmousedown="event.preventDefault()" onclick="edCmd('${id}','titulo')"><b>Título</b></button>
      <button type="button" class="ed-b" title="Negrita" onmousedown="event.preventDefault()" onclick="edCmd('${id}','bold')"><b>Negrita</b></button>
      <button type="button" class="ed-b" title="Lista" onmousedown="event.preventDefault()" onclick="edCmd('${id}','lista')"><b>Lista</b></button>
      <span class="ed-sep"></span>
      <button type="button" class="ed-b ed-full" onclick="edPantalla('${id}')"><span class="ed-full-on">Escribir en pantalla completa</span><span class="ed-full-off">Salir de pantalla completa</span></button>
    </div>
    <div class="ed" id="${id}" contenteditable="true" role="textbox" aria-multiline="true" data-ph="${esc(placeholder || '')}" style="${alto ? `min-height:${alto}px` : ''}">${html ? limpiarHTML(html) : ''}</div>
  </div>`;
}
function edCmd(id, c) {
  const el = document.getElementById(id); if (!el) return; el.focus();
  if (c === 'bold') document.execCommand('bold');
  if (c === 'lista') document.execCommand('insertUnorderedList');
  if (c === 'titulo') { const actual = (document.queryCommandValue('formatBlock') || '').toLowerCase(); document.execCommand('formatBlock', false, actual === 'h3' ? 'p' : 'h3'); }
}
function edPantalla(id) {
  const w = document.getElementById(id + '-w'); if (!w) return;
  const on = !w.classList.contains('full'); w.classList.toggle('full', on); document.body.classList.toggle('ed-abierto', on);
  document.getElementById(id).focus();
}
function edValor(id) { const el = document.getElementById(id); if (!el) return { html: '', texto: '' }; const html = limpiarHTML(el.innerHTML); return { html, texto: htmlATexto(html) }; }

document.addEventListener('paste', e => {
  const el = e.target.closest && e.target.closest('.ed'); if (!el) return;
  e.preventDefault();
  const html = e.clipboardData.getData('text/html'), txt = e.clipboardData.getData('text/plain');
  const limpio = html ? limpiarHTML(html) : textoAHTML(txt);
  document.execCommand('insertHTML', false, limpio || esc(txt));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { const w = document.querySelector('.ed-wrap.full'); if (w) { w.classList.remove('full'); document.body.classList.remove('ed-abierto'); e.stopPropagation(); } }
}, true);

/* ---------- Supervisiones ---------- */
function supervisoresUsados() { return [...new Set((S.supervisiones || []).map(s => s.supervisor).filter(Boolean))]; }
function nombrePac(pid, iniciales) { if (!pid) return 'Tema general'; const p = pac(pid); if (!p) return 'Ficha eliminada'; return iniciales ? ini(p.nombre).split('').join('. ') + '.' : p.nombre; }

function tarjetaSuperv(s, conPaciente) {
  const pend = s.estado !== 'hecha';
  const tx = (s.llevo?.texto || '') + '\n' + (s.indic?.texto || ''); const larga = tx.length > 450 || tx.split('\n').length > 9;
  return `<div class="note superv${pend ? ' pend' : ''}"><div class="d">${fLarga(s.fecha)} ${d(s.fecha).getFullYear()}${s.supervisor ? ' · con ' + esc(s.supervisor) : ''}${conPaciente ? ' · ' + (s.pid ? `<a href="#/paciente/${s.pid}/superv">${esc(nombrePac(s.pid))}</a>` : 'Tema general') : ''} · ${pend ? '<span class="pill warn">Por llevar</span>' : '<span class="pill ok">Supervisada</span>'}</div>
    <div class="nota-c${larga ? ' plegada' : ''}" id="sc${s.id}"><div class="sv-t">Lo que llevo</div>${verTexto(s.llevo)}
    ${s.indic?.texto ? `<div class="sv-t">Lo que me indicó</div>${verTexto(s.indic)}` : ''}</div>
    <div class="row" style="margin-top:6px;flex-wrap:wrap">${larga ? `<button class="tiny linklike ver-c" onclick="plegarSuperv(${s.id},this)">Ver completa</button>` : ''}${pend ? `<button class="btn sm" onclick="indicarSuperv(${s.id})">Registrar lo que me indicó</button>` : ''}<button class="tiny muted linklike" onclick="editarSuperv(${s.id})">Corregir</button>${s.versiones?.length ? `<button class="tiny muted linklike" onclick="versionesSuperv(${s.id})">Ver versiones anteriores</button>` : ''}</div></div>`;
}

function pestanaSuperv(p) {
  const lista = (S.supervisiones || []).filter(s => s.pid === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  return `<div class="card"><div class="row between" style="flex-wrap:wrap;gap:10px"><div class="lock">${ic('lock', 14)} Solo las ves tú. Quedan con fecha; si corriges, se guarda la versión anterior.</div>
    <div class="row"><button class="btn sm ghost" onclick="location.hash='#/supervisiones'">Ver todas</button><button class="btn solid sm" onclick="nuevaSuperv(${p.id})">Nueva supervisión</button></div></div>
    <div style="margin-top:20px">${lista.map(s => tarjetaSuperv(s, false)).join('') || '<p class="muted">Aún no hay supervisiones de este paciente. Anota aquí lo que quieres llevar.</p>'}</div></div>`;
}

let svFiltro = 'todas';
function vSupervisiones() {
  const todas = (S.supervisiones || []).slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  const pend = todas.filter(s => s.estado !== 'hecha'), hechas = todas.filter(s => s.estado === 'hecha');
  const sups = supervisoresUsados();
  const vis = svFiltro === 'todas' ? hechas : hechas.filter(s => s.supervisor === svFiltro);
  return shell('supervisiones', `<div class="head"><div><div class="eyebrow">Tu trabajo clínico</div><h1>Supervisiones</h1></div><button class="btn solid" onclick="nuevaSuperv(0)">Nueva supervisión</button></div>
    <div class="card"><div class="row between" style="flex-wrap:wrap;gap:10px"><div><h2>Para la próxima supervisión</h2><p class="small muted">Lo que anotaste para llevar y todavía no supervisas. ${pend.length} ${pend.length === 1 ? 'tema' : 'temas'}.</p></div>
      ${pend.length ? `<div class="row" style="flex-wrap:wrap"><label class="small row" style="gap:6px"><input type="checkbox" id="svini" checked> Solo iniciales</label><button class="btn sm" onclick="imprimirSuperv()">Imprimir para llevar</button></div>` : ''}</div>
      <div style="margin-top:16px">${pend.map(s => tarjetaSuperv(s, true)).join('') || '<p class="muted">No tienes temas pendientes. Desde la ficha de cada paciente, o con «Nueva supervisión», anota lo que quieres llevar.</p>'}</div></div>
    <div class="card"><div class="row between" style="flex-wrap:wrap;gap:10px"><h2>Historial</h2>${sups.length > 1 ? `<select style="width:auto" aria-label="Supervisor" onchange="svFiltro=this.value;render()"><option value="todas">Con todas las personas</option>${sups.map(x => `<option ${svFiltro === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}</div>
      <div style="margin-top:16px">${vis.map(s => tarjetaSuperv(s, true)).join('') || '<p class="muted">Aún no hay supervisiones registradas.</p>'}</div></div>`);
}

function plegarSuperv(id, b) { const c = document.getElementById('sc' + id); const ab = c.classList.toggle('plegada'); b.textContent = ab ? 'Ver completa' : 'Ver menos'; }
function formSuperv(titulo, s, pidFijo, conIndic) {
  const verIndic = conIndic || !!s.indic?.texto;
  const ps = S.pacientes.filter(p => p.estadoTrat !== 'Alta' || p.id === s.pid).sort((a, b) => a.nombre.localeCompare(b.nombre));
  modal(`<h2>${titulo}</h2>
    <div class="grid g2" style="gap:12px;margin:10px 0 4px"><label class="f"><span>Fecha de la supervisión</span><input type="date" id="svf" value="${s.fecha || hoy()}"></label>
    <label class="f"><span>Con quién (supervisor o supervisora)</span><input type="text" id="svs" list="svsl" value="${esc(s.supervisor || '')}" placeholder="Nombre"><datalist id="svsl">${supervisoresUsados().map(x => `<option value="${esc(x)}">`).join('')}</datalist></label></div>
    ${pidFijo ? `<input type="hidden" id="svp" value="${pidFijo}">` : `<label class="f"><span>Paciente</span><select id="svp"><option value="0">Tema general, sin paciente</option>${ps.map(p => `<option value="${p.id}" ${p.id === s.pid ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label>`}
    <label class="f"><span>Lo que llevo a supervisión</span></label>${editorHTML('svl', s.llevo?.html || (s.llevo?.texto ? textoAHTML(s.llevo.texto) : ''), 'Qué quieres pensar, qué te preguntas, qué pasó en la sesión…', 150)}
    <div id="svi-box" style="${verIndic ? '' : 'display:none'}"><label class="f" style="margin-top:14px"><span>Lo que me indicó</span></label>${editorHTML('svi', s.indic?.html || '', 'Lo que te dijo, lo que te recomendó leer o probar…', 110)}</div>
    ${verIndic ? '' : `<button type="button" class="tiny linklike ver-c" id="svi-abrir" style="margin-top:10px" onclick="this.remove();document.getElementById('svi-box').style.display='';document.getElementById('svi').focus()">+ Agregar lo que me indicó (puedes hacerlo después)</button>`}
    <div class="row" style="margin-top:14px"><button class="btn solid sm" onclick="guardarSuperv(${s.id || 0})">Guardar</button><button class="btn ghost sm" onclick="cerrar()">Cancelar</button></div>`, true);
}
function nuevaSuperv(pid) { formSuperv('Nueva supervisión', { pid: pid || null }, pid || 0); }
function editarSuperv(id) { const s = S.supervisiones.find(x => x.id === id); formSuperv('Corregir supervisión', s, s.pid || 0); }
function indicarSuperv(id) { const s = S.supervisiones.find(x => x.id === id); formSuperv('Registrar lo que me indicó', s, s.pid || 0, true); setTimeout(() => { const el = document.getElementById('svi'); if (el) el.focus(); }, 50); }
function guardarSuperv(id) {
  const llevo = edValor('svl'), indic = edValor('svi');
  if (!llevo.texto && !indic.texto) { toast('Escribe lo que llevas a supervisión'); return; }
  const pid = Number($('#svp').value) || null, fecha = $('#svf').value || hoy(), supervisor = $('#svs').value.trim();
  S.supervisiones = S.supervisiones || [];
  if (id) {
    const s = S.supervisiones.find(x => x.id === id);
    s.versiones = s.versiones || []; s.versiones.unshift({ t: s.t, llevo: s.llevo, indic: s.indic, supervisor: s.supervisor, fecha: s.fecha });
    Object.assign(s, { pid, fecha, supervisor, llevo, indic, estado: indic.texto ? 'hecha' : 'por-llevar', t: `${hoy()} ${horaAhora()}` });
    log(indic.texto ? 'Registró una supervisión' : 'Corrigió una supervisión', pid || 0);
  } else {
    S.supervisiones.push({ id: nid(), pid, fecha, supervisor, llevo, indic, estado: indic.texto ? 'hecha' : 'por-llevar', t: `${hoy()} ${horaAhora()}`, versiones: [] });
    log('Agregó un tema de supervisión', pid || 0);
  }
  fin(indic.texto ? 'Supervisión guardada.' : 'Guardado en «Para la próxima supervisión».');
}
function versionesSuperv(id) {
  const s = S.supervisiones.find(x => x.id === id);
  modal(`<h2>Versiones anteriores</h2>${s.versiones.map(v => `<div class="note"><div class="d">Guardada ${esc(v.t || '')}</div><div class="sv-t">Lo que llevo</div>${verTexto(v.llevo)}${v.indic?.texto ? `<div class="sv-t">Lo que me indicó</div>${verTexto(v.indic)}` : ''}</div>`).join('')}<button class="btn ghost sm" onclick="cerrar()">Cerrar</button>`, true);
}
function imprimirSuperv() {
  const soloIni = $('#svini')?.checked !== false;
  const pend = (S.supervisiones || []).filter(s => s.estado !== 'hecha').sort((a, b) => a.fecha.localeCompare(b.fecha));
  const cuerpo = pend.map(s => `<section><h2>${esc(nombrePac(s.pid, soloIni))}</h2><p class="m">${fLarga(s.fecha)} ${d(s.fecha).getFullYear()}${s.supervisor ? ' · ' + esc(s.supervisor) : ''}</p>${s.llevo?.html ? limpiarHTML(s.llevo.html) : `<p>${esc(s.llevo?.texto || '')}</p>`}</section>`).join('');
  const w = window.open('', '_blank'); if (!w) { toast('Permite las ventanas emergentes para imprimir'); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Para la próxima supervisión</title><style>body{font:15px/1.55 Georgia,serif;color:#2C2B27;max-width:680px;margin:40px auto;padding:0 20px}h1{font-weight:400;font-size:28px}h2{font-weight:400;font-size:20px;margin:26px 0 2px;border-top:1px solid #D7DAD0;padding-top:14px}.m{color:#5C5A52;font-size:13px;margin:0 0 8px}.hab{margin:12px 0 2px}.hora{color:#8E6E58;font-size:12px}</style><h1>Para la próxima supervisión</h1>${cuerpo}<script>print()<\/script>`);
  w.document.close();
  log('Imprimió los temas de supervisión', 0);
}
