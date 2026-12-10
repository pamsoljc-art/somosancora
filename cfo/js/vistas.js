/* Mi CFO · pantallas: Subir, Revisar, Mi mes y Mi año.
   Los gráficos son SVG y HTML hechos a mano: no se carga ninguna librería de gráficos. */
const Vistas = (() => {
  'use strict';
  const M = Motor, f = M.fmt, cap = M.cap;
  const COL = { salvia: '#6F7D6E', osc: '#566355', clara: '#BEC5B6', terracota: '#C6A287', durazno: '#D9C2B0', cafe: '#8E6E58', gris: '#A9B0A0', arena: '#E6D7CA' };
  const PALETA = [COL.salvia, COL.terracota, COL.clara, COL.cafe, COL.durazno, COL.osc, COL.gris, COL.arena];
  const CLARO = new Set([COL.clara, COL.durazno, COL.arena, COL.gris, COL.terracota]);
  const CORTO = { 'Supermercado y almacén': 'Súper', 'Cuentas del hogar': 'Cuentas', 'Comida fuera y delivery': 'Comida fuera', 'Suscripciones y software': 'Suscrip.', 'Viajes y entretención': 'Viajes', 'Educación y formación': 'Educación', 'Familia y personas': 'Familia', 'Impuestos y previsión': 'Impuestos', 'Intereses y comisiones': 'Banco', 'Efectivo (giros)': 'Efectivo', [M.SIN_CAT]: 'Sin categoría' };
  const corto = c => CORTO[c] || c;
  const re = () => { const y = window.scrollY; render(); try { window.scrollTo(0, y); } catch (e) { /* visor */ } };
  let leyendo = false, errSubir = '', anioSel = null;
  /* la lista de compras queda como la persona la dejó (abierta o cerrada) mientras revisa */
  let compAb = null;
  const MESC = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const cuando = e => { if (!e.f0 || !e.f0.getDate) return ''; const a = e.f0, b = e.f1 || a; return (a.getDate() === b.getDate() && a.getMonth() === b.getMonth() ? a.getDate() : a.getDate() + ' al ' + b.getDate()) + ' ' + MESC[b.getMonth()] + ' · '; };

  /* ---------- gráficos ---------- */
  function torta(segs, tam = 150) {
    const total = segs.reduce((t, s) => t + s.v, 0), r = tam / 2, cx = r, cy = r;
    if (total <= 0) return `<svg class="torta" viewBox="0 0 ${tam} ${tam}" width="${tam}" height="${tam}" aria-hidden="true"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#EEF0EA"/></svg>`;
    let a = -Math.PI / 2, out = '';
    const vivos = segs.filter(s => s.v > 0);
    vivos.forEach(s => {
      const fr = s.v / total, a1 = a + fr * 2 * Math.PI, am = (a + a1) / 2;
      if (vivos.length === 1) out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${s.c}"/>`;
      else out += `<path d="M${cx} ${cy}L${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}A${r} ${r} 0 ${fr > .5 ? 1 : 0} 1 ${(cx + r * Math.cos(a1)).toFixed(2)} ${(cy + r * Math.sin(a1)).toFixed(2)}Z" fill="${s.c}" stroke="#fff" stroke-width="1.2"/>`;
      if (fr >= .08) { const rr = vivos.length === 1 ? 0 : r * .62; out += `<text x="${(cx + rr * Math.cos(am)).toFixed(1)}" y="${(cy + rr * Math.sin(am) + 4).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="600" fill="${CLARO.has(s.c) ? '#2C2B27' : '#fff'}">${Math.round(fr * 100)}%</text>`; }
      a = a1;
    });
    return `<svg class="torta" viewBox="0 0 ${tam} ${tam}" width="${tam}" height="${tam}" aria-hidden="true">${out}</svg>`;
  }
  function dona(segs, centro, tam = 150) {
    const total = segs.reduce((t, s) => t + s.v, 0), g = tam * .17, r = tam / 2 - g / 2, C = 2 * Math.PI * r; let acc = 0;
    const arcos = total > 0 ? segs.filter(s => s.v > 0).map(s => { const l = s.v / total * C; const o = `<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${s.c}" stroke-width="${g}" stroke-dasharray="${l.toFixed(2)} ${(C - l).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>`; acc += l; return o; }).join('') : `<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="#EEF0EA" stroke-width="${g}"/>`;
    return `<svg class="dona" viewBox="0 0 ${tam} ${tam}" width="${tam}" height="${tam}" aria-hidden="true">${arcos}${centro ? `<text x="${tam / 2}" y="${tam / 2 - 3}" text-anchor="middle" font-size="10.5" fill="#85827A">${centro[0]}</text><text x="${tam / 2}" y="${tam / 2 + 14}" text-anchor="middle" font-size="13.5" font-weight="600" fill="#2C2B27">${centro[1]}</text>` : ''}</svg>`;
  }
  function anillo(p, tam = 132) {
    const g = 11, r = tam / 2 - g / 2 - 2, C = 2 * Math.PI * r, l = Math.max(0, Math.min(1, p)) * C;
    return `<svg class="anillo" viewBox="0 0 ${tam} ${tam}" width="${tam}" height="${tam}" aria-hidden="true"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="#E3E1D9" stroke-width="${g}"/>${l > 0 ? `<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${COL.salvia}" stroke-width="${g}" stroke-linecap="round" stroke-dasharray="${l.toFixed(2)} ${(C - l).toFixed(2)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>` : ''}<text x="${tam / 2}" y="${tam / 2 + 9}" text-anchor="middle" font-family="Forum, Georgia, serif" font-size="27" font-weight="600" fill="#2C2B27">${Math.round(Math.max(0, p) * 100)}%</text></svg>`;
  }
  const leyenda = (segs, total) => `<ul class="ley">${segs.filter(s => s.v > 0).map(s => `<li><i style="background:${s.c}"></i><span>${esc(s.l)}</span><b>${f(s.v)}</b></li>`).join('')}${total != null ? `<li class="tot"><span>Total</span><b>${f(total)}</b></li>` : ''}</ul>`;
  /* escala "redonda" para el eje */
  function escala(max) {
    if (max <= 0) return { tope: 1, pasos: [0] };
    const bruto = max / 4, pot = Math.pow(10, Math.floor(Math.log10(bruto))), paso = [1, 2, 2.5, 5, 10].map(x => x * pot).find(x => x >= bruto) || bruto;
    const n = Math.ceil(max / paso); return { tope: paso * n, pasos: [...Array(n + 1)].map((_, i) => i * paso) };
  }
  const miles = n => n >= 1e6 ? '$ ' + (n / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' M' : n >= 1000 ? '$ ' + Math.round(n / 1000).toLocaleString('es-CL') + ' mil' : '$ ' + Math.round(n);
  function barras(cols, clases) {
    const max = Math.max(1, ...cols.flatMap(c => c.v)), e = escala(max);
    return `<div class="barras" aria-hidden="true"><div class="barras-eje">${e.pasos.slice().reverse().map(p => `<span>${miles(p)}</span>`).join('')}</div>
      <div class="barras-zona"><div class="barras-lineas">${e.pasos.map(() => '<i></i>').join('')}</div>
      <div class="barras-cols">${cols.map(c => `<div class="bcol" title="${esc(c.t || c.l)}"><div class="bpar">${c.v.map((v, i) => v == null ? '' : `<i class="${(c.cls && c.cls[i]) || clases[i]}" style="height:${(v / e.tope * 100).toFixed(1)}%"></i>`).join('')}</div></div>`).join('')}</div></div>
      <div class="barras-pie"><span></span><div>${cols.map(c => `<span>${esc(c.l)}</span>`).join('')}</div></div></div>`;
  }

  /* ---------- Subir ---------- */
  function hSubir() {
    const ks = M.mesesOrdenados();
    return `
    <div class="angosto">
      <h1>Sube tus cartolas</h1>
      <p class="lead">Descárgalas desde la web de tu banco en PDF, Excel o CSV. Leo los movimientos aquí mismo, en tu computador, y te pregunto solo lo necesario: qué es cada transferencia.</p>
      <div class="drop${leyendo ? ' leyendo' : ''}" id="drop">
        ${leyendo ? `<div class="muted">Leyendo tus archivos…</div>` : `<div class="muted">Arrastra tus cartolas aquí o</div>
        <button class="btn" data-acc="elegir">Elegir archivos</button>
        <div class="muted">PDF, Excel o CSV · puedes subir varias cuentas del mismo mes a la vez</div>`}
      </div>
      <div class="err" id="err" role="alert">${esc(errSubir)}</div>
      <div class="campo">
        <label for="nombre">Tu nombre, como aparece en el banco</label>
        <input id="nombre" value="${esc(S.nombre)}" placeholder="Ej: Ana María Soto" autocomplete="off">
        <span class="muted">Sirve para reconocer cuando te transfieres plata a ti misma, que no es ingreso ni gasto.</span>
      </div>
      <p class="muted nota-tarjeta">Leo cartolas de cuenta corriente, cuenta vista y CuentaRUT, y el estado de cuenta mensual de tu tarjeta de crédito, en pesos o en dólares. Súbelas juntas para ver el mes completo.</p>
      ${ks.length ? `<h2>Meses que ya tienes</h2><div class="chips">${ks.slice().reverse().map(k => `<button class="chip" data-acc="ver-mes" data-mes="${k}">${cap(M.mlabel(k))}</button>`).join('')}</div>`
        : `<p class="demo-l"><button class="link" data-acc="demo">Probar con cartolas de ejemplo</button> <span class="muted">· datos inventados, tres meses</span></p>`}
    </div>`;
  }
  async function subir(files) {
    if (!files || !files.length || leyendo) return;
    leyendo = true; errSubir = ''; if (VISTA === 'subir') render();
    let r;
    try { r = await M.procesar(files); } catch (e) { console.error(e); r = { ok: false, error: 'No pude leer ese archivo. Prueba con la cartola en Excel.' }; }
    leyendo = false;
    if (!r.ok) { errSubir = r.error; if (VISTA === 'subir') render(); else toast(r.error); return; }
    ir('revisar'); if (r.aviso) toast(r.aviso);
  }
  const elegir = async () => subir(await elegirArchivos('.xlsx,.xls,.csv,.pdf,application/pdf', true));
  let tNombre = null;
  function mSubir() {
    const v = $('#vista'), drop = $('#drop'), n = $('#nombre');
    if (n) n.oninput = () => { S.nombre = n.value; clearTimeout(tNombre); tNombre = setTimeout(guardar, 700); };
    if (drop) {
      ['dragenter', 'dragover'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.remove('over'); }));
      drop.addEventListener('drop', ev => subir([...ev.dataTransfer.files]));
    }
    v.addEventListener('click', e => {
      const b = e.target.closest('[data-acc]'); if (!b) return;
      if (b.dataset.acc === 'elegir') elegir();
      else if (b.dataset.acc === 'demo') { errSubir = ''; M.cargarDemo(); ir('revisar'); }
      else if (b.dataset.acc === 'ver-mes') { S.sel = b.dataset.mes; ir('mes'); }
    });
  }

  /* ---------- Revisar ---------- */
  function seg(kind, i, tipo) {
    const T = kind === 'in' ? M.TIN : M.TOUT, ks = Object.keys(T), pri = ks.filter(k => T[k].p), mas = ks.filter(k => !T[k].p), enMas = mas.includes(tipo);
    return `<div class="seg" role="group">${pri.map(v => `<button class="${v === 'trabajo' ? 'work' : ''}" title="${esc(T[v].d)}" aria-pressed="${tipo === v}" data-acc="tipo" data-k="${kind}" data-i="${i}" data-v="${v}">${T[v].l}</button>`).join('')}<select class="mas${enMas ? ' on' : ''}" aria-label="Otras opciones" data-acc="tipo" data-k="${kind}" data-i="${i}"><option value="" selected>${enMas ? T[tipo].l : 'Más'} ▾</option>${mas.map(v => `<option value="${v}">${T[v].l}</option>`).join('')}</select></div>`;
  }
  const selCat = (acc, i, cat) => `<select class="catsel${cat ? '' : ' falta'}" aria-label="Categoría del gasto" data-acc="${acc}" data-i="${i}">${cat ? '' : '<option value="" selected>Elige en qué se fue ▾</option>'}${M.CATS.map(c => `<option value="${esc(c)}"${c === cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
  const ayuda = (T, extra) => `<details class="ayuda"><summary aria-label="Qué significa cada opción">?</summary><dl>${Object.values(T).map(t => `<dt>${t.l}</dt><dd>${t.d}</dd>`).join('')}${extra || ''}</dl></details>`;
  const ayudaCats = () => `<dt class="sep">Categorías de gasto</dt>${M.CATS.map(c => `<dt>${esc(c)}</dt><dd>${esc(M.CAT_AYUDA[c])}</dd>`).join('')}`;
  function hRevisar() {
    const p = M.pend; if (!p) return hSubir();
    const r = M.resumir(p), sinCat = p.salidas.filter(e => e.tipo === 'gasto' && !e.cat).length;
    const fila = (kind, e, i) => `
      <div class="fila"><div class="fila-main"><div class="quien"><b>${esc(cap(e.k))}</b><span>${e.n} ${kind === 'in' ? (e.n > 1 ? 'pagos' : 'pago') : (e.n > 1 ? 'movimientos' : 'movimiento')} · ${esc(e.ej)}</span></div><div class="monto">${f(e.total)}</div></div>
        <div class="fila-ops">${seg(kind, i, e.tipo)}${kind === 'out' && e.tipo === 'gasto' ? selCat('cat', i, e.cat) : ''}${kind === 'in' && e.tipo === 'trabajo' && S.pago === 'mixto' ? `<label class="ret"><input type="checkbox" data-acc="ret" data-i="${i}" ${e.ret ? 'checked' : ''}> Me retiene el impuesto</label>` : ''}</div></div>`;
    return `
    <div class="angosto">
      <h1>${p.corrigiendo ? 'Corrige' : 'Revisa'} ${M.mlabel(p.mes)}</h1>
      <p class="lead">Leí ${p.rows.length} movimientos${p.cuentas.length > 1 ? ` de ${p.cuentas.length} cuentas` : ''}. Dime qué es cada transferencia; la próxima vez me acuerdo sola.${p.otros ? ` <span class="muted">(La cartola traía días de otro mes; los dejé fuera. Sube ese mes aparte.)</span>` : ''}</p>
      <div class="cuentas">${p.cuentas.map(c => `<span class="chip fijo">${esc(c)}</span>`).join('')}<button class="link" data-acc="sumar">+ Sumar otra cuenta de este mes</button></div>
      ${p.rows.some(r => r.tc) ? `<p class="muted pie-lista">Tarjeta de crédito: cada compra cuenta en el mes en que te la cobraron${p.rows.some(r => / · cuota \d+ de \d+/.test(r.desc)) ? '; de las compras en cuotas sumo solo la cuota de este mes' : ''}. Lo que pagaste a la tarjeta no lo sumo de nuevo.</p>` : ''}

      <h2 class="hq">Lo que entró ${ayuda(M.TIN)}</h2>
      <div class="pago"><label for="pago">Mis clientes</label><select id="pago" data-acc="pago">
        <option value="total"${S.pago === 'total' ? ' selected' : ''}>me pagan el total (yo pago el impuesto)</option>
        <option value="retienen"${S.pago === 'retienen' ? ' selected' : ''}>me retienen el impuesto en la boleta</option>
        <option value="mixto"${S.pago === 'mixto' ? ' selected' : ''}>algunos retienen y otros no</option></select></div>
      <div class="card filas">${p.entradas.map((e, i) => fila('in', e, i)).join('') || '<div class="fila muted">No hubo ingresos este mes.</div>'}</div>

      ${p.salidas.length ? `<h2 class="hq">Transferencias y pagos que hiciste ${ayuda(M.TOUT, ayudaCats())}</h2>
      <div class="card filas">${p.salidas.map((e, i) => fila('out', e, i)).join('')}</div>
      <p class="muted pie-lista">Si es un gasto, elige en qué se fue: vivienda, supermercado, salud, familia… Las compras con tarjeta las ordeno sola.</p>` : ''}

      ${p.compras.length ? `<details class="compras"${(compAb === null ? p.compras.length <= 4 : compAb) ? ' open' : ''}><summary>Compras que no reconocí <span class="muted">· ${p.compras.length} · ${f(p.compras.reduce((t, x) => t + x.total, 0))}</span></summary>
      <div class="card filas">${p.compras.map((e, i) => `<div class="fila"><div class="fila-main"><div class="quien"><b>${esc(cap(e.k))}</b><span>${e.n} ${e.n > 1 ? 'compras' : 'compra'} · ${cuando(e)}${esc(e.ej)}</span></div><div class="monto">${f(e.total)}</div></div><div class="fila-ops">${selCat('catc', i, e.cat)}</div></div>`).join('')}</div>
      <p class="muted pie-lista">Es opcional. Si no eliges, quedan en Otros.</p></details>` : ''}

      ${sinCat ? `<p class="aviso-cat">${sinCat === 1 ? 'Queda 1 transferencia' : `Quedan ${sinCat} transferencias`} sin categoría. Puedes seguir igual y corregirlo después.</p>` : ''}
      <div class="actions"><button class="btn" data-acc="ok">Listo, ver mi mes · entró ${f(r.trabajo + r.otros)}</button><button class="btn ghost" data-acc="cancelar">Cancelar</button></div>
    </div>`;
  }
  function mRevisar() {
    const v = $('#vista'), p = M.pend; if (!p) return mSubir();
    /* recuerda si la persona abrió o cerró la lista de compras, para no moverla al redibujar */
    const dc = v.querySelector('details.compras'); if (dc) dc.addEventListener('toggle', () => { compAb = dc.open; });
    const lista = k => k === 'in' ? p.entradas : p.salidas;
    const cambio = e => {
      const b = e.target.closest('[data-acc]'); if (!b) return; const a = b.dataset.acc;
      if (e.type === 'click') {
        if (a === 'tipo' && b.tagName === 'BUTTON') { lista(b.dataset.k)[+b.dataset.i].tipo = b.dataset.v; re(); }
        else if (a === 'sumar') elegir();
        else if (a === 'cancelar') { compAb = null; const c = p.corrigiendo; M.cancelar(); ir(c ? 'mes' : 'subir'); }
        else if (a === 'ok') { compAb = null; const mes = M.confirmarMes(); ir('mes'); toast('Listo. ' + cap(M.mlabel(mes)) + ' quedó en tu panel.'); }
        return;
      }
      if (a === 'tipo' && b.value) { lista(b.dataset.k)[+b.dataset.i].tipo = b.value; re(); }
      else if (a === 'cat' && b.value) { p.salidas[+b.dataset.i].cat = b.value; re(); }
      else if (a === 'catc' && b.value) { const c = p.compras[+b.dataset.i]; c.cat = b.value; c.tocada = true; compAb = true; re(); }
      else if (a === 'ret') { p.entradas[+b.dataset.i].ret = b.checked; re(); }
      else if (a === 'pago') { M.fijarPago(b.value); re(); }
    };
    v.addEventListener('click', cambio); v.addEventListener('change', cambio);
  }

  /* ---------- Mi mes ---------- */
  const vacio = () => `<div class="empty"><h1>Aún no hay meses</h1><p>Sube tu primera cartola para ver tu mes.</p><button class="btn" onclick="ir('subir')">Subir cartola</button></div>`;
  function datosMes(k) {
    const m = S.meses[k], entro = m.trabajo + m.otros, queda = entro - m.gasto, reserva = m.reserva || 0, libre = queda - reserva;
    const porTipo = {}; (m.tin || []).forEach(g => porTipo[g.tipo] = (porTipo[g.tipo] || 0) + g.total);
    const ing = [['Trabajo', m.trabajo], ['Sueldo', m.sueldo], ['Reembolsos', porTipo.reembolso || 0], ['Familia o regalos', porTipo.familia || 0], ['Ventas e inversiones', porTipo.venta || 0], ['Otros ingresos', porTipo.otro || 0]]
      .filter(x => x[1] > 0).map(([l, v], i) => ({ l, v, c: PALETA[i % PALETA.length] }));
    const propio = M.hayPresupuesto();
    const nombres = [...new Set([...Object.keys(m.cats), ...(propio ? Object.keys(S.presupuesto).filter(c => +S.presupuesto[c] > 0) : [])])];
    const cats = nombres.map(c => { const real = (m.cats[c] || {}).total || 0, pr = M.presupuestoDe(c, k); return { c, real, pre: pr.v, dif: pr.v ? pr.v - real : null }; }).sort((a, b) => b.real - a.real || b.pre - a.pre);
    return { m, entro, queda, reserva, libre, ing, cats, propio, hayRef: cats.some(x => x.pre > 0) };
  }
  function hMes() {
    const ks = M.mesesOrdenados(); if (!ks.length) return vacio();
    const k = S.meses[S.sel] ? S.sel : ks[ks.length - 1], D = datosMes(k), m = D.m;
    const i = ks.indexOf(k), top = D.cats.filter(x => x.real > 0);
    const segTop = top.slice(0, 5).map((x, j) => ({ l: x.c, v: x.real, c: PALETA[j] })); const resto = top.slice(5).reduce((t, x) => t + x.real, 0); if (resto > 0) segTop.push({ l: 'El resto', v: resto, c: PALETA[6] });
    const colsBar = top.slice(0, 6).map(x => ({ l: corto(x.c), t: x.c, v: D.hayRef ? [x.pre || 0, x.real] : [x.real], cls: D.hayRef ? ['pre', x.pre && x.real > x.pre ? 'sobre' : 'real'] : ['pre'] }));
    const refTxt = D.propio ? 'Presupuesto' : 'Tu promedio';
    const totPre = D.cats.reduce((t, x) => t + x.pre, 0);
    const dif = d => d == null ? '<span class="muted">—</span>' : `<span class="${d < 0 ? 'neg' : 'pos'}">${f(d)}</span>`;
    const pLibre = D.entro > 0 ? D.libre / D.entro : 0;
    const faltanCuentas = D.libre < 0 && m.mioIn > 0;
    return `
    <div class="tablero">
      <div class="tb-cab">
        <h1>${cap(M.mlabel(k))}</h1>
        <div class="tb-acc"><button class="btn ghost sm" data-acc="excel">Descargar en Excel</button><button class="btn ghost sm" data-acc="corregir">Corregir este mes</button></div>
      </div>
      <div class="tb-arriba">
        <aside class="tb-lado">
          <section class="panel"><h2 class="banda">Mes</h2>
            <div class="mes-nav"><button data-acc="mes-ant" aria-label="Mes anterior" ${i <= 0 ? 'disabled' : ''}>‹</button>
              <select id="selMes" data-acc="mes" aria-label="Elegir mes">${ks.slice().reverse().map(x => `<option value="${x}"${x === k ? ' selected' : ''}>${cap(M.mlabel(x))}</option>`).join('')}</select>
              <button data-acc="mes-sig" aria-label="Mes siguiente" ${i >= ks.length - 1 ? 'disabled' : ''}>›</button></div>
            <p class="muted cuentas-l">${(m.cuentas || []).length > 1 ? m.cuentas.length + ' cuentas' : '1 cuenta'} · ${m.n} movimientos</p>
          </section>
          <section class="panel"><h2 class="banda">Resumen del mes</h2>
            <dl class="resumen">
              <div><dt>Entró</dt><dd>${f(D.entro)}</dd></div>
              <div><dt>Gastaste</dt><dd>${f(m.gasto)}</dd></div>
              <div><dt>Te quedó</dt><dd>${f(D.queda)}</dd></div>
              <div class="imp"><dt>Aparta para impuestos<small>${D.reserva ? M.pct(m.tasa) + ' de ' + f(m.trabajoSin) + ' sin retención' : m.trabajo ? 'tus clientes ya te retienen' : 'sin ingresos por trabajo'}</small></dt><dd>${f(D.reserva)}</dd></div>
              <div class="libre${D.libre < 0 ? ' neg' : ''}"><dt>Libre de verdad</dt><dd>${f(D.libre)}</dd></div>
            </dl>
          </section>
        </aside>
        <div class="tb-der">
          <section class="panel p-ing"><h2 class="banda">De dónde entró</h2>
            <div class="graf">${torta(D.ing)}${D.ing.length ? leyenda(D.ing, D.entro) : '<p class="muted">No hubo ingresos este mes.</p>'}</div></section>
          <section class="panel p-flu"><h2 class="banda">Entró y salió</h2>
            <div class="graf">${dona([{ v: D.entro, c: COL.salvia }, { v: m.gasto, c: COL.terracota }], [D.queda < 0 ? 'faltó' : 'quedó', f(Math.abs(D.queda))])}${leyenda([{ l: 'Entró', v: D.entro, c: COL.salvia }, { l: 'Gastaste', v: m.gasto, c: COL.terracota }])}</div></section>
          <section class="panel p-bar"><h2 class="banda">${D.hayRef ? refTxt + ' y real' : 'En qué se fue más'}</h2>
            ${colsBar.length ? `<div class="bar-ley">${D.hayRef ? `<span><i class="pre"></i>${refTxt}</span><span><i class="real"></i>Real</span>${colsBar.some(c => c.cls[1] === 'sobre') ? '<span><i class="sobre"></i>Real, sobre lo previsto</span>' : ''}` : '<span><i class="pre"></i>Gasto del mes</span>'}</div>${barras(colsBar, ['pre', 'real'])}` : '<p class="muted">Sin gastos registrados.</p>'}
            ${D.hayRef ? '' : `<p class="muted bar-nota">Con otro mes cargado comparo contra tu promedio. También puedes <button class="link" data-acc="presupuesto">definir tu presupuesto</button>.</p>`}</section>
          <section class="panel p-ani"><h2 class="banda">Libre de verdad</h2>
            <div class="ani">${anillo(pLibre)}<b>${f(D.libre)}</b><span class="muted">de ${f(D.entro)} que entraron</span></div></section>
        </div>
      </div>
      ${faltanCuentas ? `<div class="aviso-cuentas"><div><b>Faltan cuentas para ver el mes completo</b><span>En esta cuenta entraron ${f(m.mioIn)} en traspasos desde otras cuentas tuyas, y eso no lo cuento como ingreso. Si te pagan en otra cuenta, súmala y el resultado se ajusta.</span></div><button class="btn" data-acc="sumar">Sumar la cuenta donde me pagan</button></div>` : ''}
      <div class="tb-abajo">
        <section class="panel p-tabla"><h2 class="banda">En qué se fue</h2>
          <div class="tabla-w"><table class="gastos"><thead><tr><th>Categoría</th><th>${refTxt}</th><th>Real</th><th>Diferencia</th></tr></thead>
            <tbody>${D.cats.map(x => `<tr><td><button class="cat-b" data-acc="cat-det" data-cat="${esc(x.c)}">${esc(x.c)}</button></td><td>${x.pre ? f(x.pre) : '<span class="muted">—</span>'}</td><td>${f(x.real)}</td><td>${dif(x.dif)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Sin gastos registrados.</td></tr>'}</tbody>
            <tfoot><tr><td>Total</td><td>${totPre ? f(totPre) : '—'}</td><td>${f(m.gasto)}</td><td>${totPre ? dif(totPre - m.gasto) : '—'}</td></tr></tfoot></table></div>
          <p class="muted tabla-nota">Toca una categoría para ver el detalle. <button class="link" data-acc="presupuesto">${D.propio ? 'Cambiar mi presupuesto' : 'Definir mi presupuesto'}</button></p></section>
        <section class="panel p-top"><h2 class="banda">Categorías principales</h2>
          <div class="graf">${torta(segTop)}${segTop.length ? leyenda(segTop) : '<p class="muted">Sin gastos registrados.</p>'}</div></section>
      </div>
      ${(m.tarjeta || m.ahorro || m.prestamo) ? `<section class="panel p-aparte"><h2 class="banda">Aparte: no es gasto ni ingreso</h2><dl class="resumen fila3">
        ${m.ahorro ? `<div><dt>Ahorraste o invertiste</dt><dd>${f(m.ahorro)}</dd></div>` : ''}${m.tarjeta ? `<div><dt>Pagaste tarjetas y créditos</dt><dd>${f(m.tarjeta)}</dd></div>` : ''}${m.prestamo ? `<div><dt>Préstamos recibidos</dt><dd>${f(m.prestamo)}</dd></div>` : ''}</dl>
        ${m.tarjeta ? '<p class="muted">El pago de la tarjeta no lo sumo como gasto: el gasto real es lo que compraste con ella.</p>' : ''}</section>` : ''}
      ${(m.tin && m.tin.length) || (m.tout && m.tout.length) ? `<details class="panel p-transf"><summary class="banda">Transferencias del mes</summary>
        ${[['Recibidas', m.tin || [], M.TIN], ['Hechas', m.tout || [], M.TOUT]].filter(x => x[1].length).map(([tt, L, T]) => `<h3 class="subh">${tt} <span class="muted">· ${f(L.reduce((s, g) => s + g.total, 0))}</span></h3>
        <div class="filas">${L.map(g => `<details class="cat"><summary><span>${esc(cap(g.k))} <span class="tag">${esc(g.tipo === 'gasto' && g.cat ? g.cat : (T[g.tipo] || { l: 'Otro' }).l)}</span></span><span class="monto">${f(g.total)}</span></summary>
          <ul>${g.items.slice().sort((a, b) => a[0] < b[0] ? -1 : 1).map(([fe, d, x]) => `<li><span>${fe.slice(8, 10)}/${fe.slice(5, 7)} · ${esc(d)}</span><span class="monto">${f(x)}</span></li>`).join('')}</ul></details>`).join('')}</div>`).join('')}</details>` : ''}
      <div class="actions"><button class="btn ghost" data-acc="sumar">Sumar otra cuenta a este mes</button><button class="btn ghost" onclick="ir('subir')">Subir otro mes</button><button class="link peligro" data-acc="borrar">Borrar este mes</button></div>
    </div>`;
  }
  function verCategoria(k, cat) {
    const v = (S.meses[k].cats[cat] || { items: [], total: 0 });
    modal(`<h2>${esc(cat)}</h2><p class="muted">${cap(M.mlabel(k))} · ${f(v.total)}${M.CAT_AYUDA[cat] ? ' · ' + esc(M.CAT_AYUDA[cat]) : ''}</p>
      <ul class="det-cat">${v.items.slice().sort((a, b) => b[1] - a[1]).map(([d, a]) => `<li><span>${esc(d)}</span><b>${f(a)}</b></li>`).join('') || '<li class="muted">Sin movimientos este mes.</li>'}</ul>
      <p class="muted">Para mover algo de categoría, usa Corregir este mes.</p>
      <div class="actions"><button class="btn" onclick="cerrar()">Cerrar</button></div>`);
  }
  function editarPresupuesto(k) {
    const prom = c => Math.round(M.mesesOrdenados().reduce((t, x) => t + ((S.meses[x].cats[c] || {}).total || 0), 0) / Math.max(1, M.mesesOrdenados().length) / 1000) * 1000;
    const cats = M.CATS;
    modal(`<h2>Mi presupuesto mensual</h2><p class="muted">Cuánto quieres gastar al mes en cada cosa. Es opcional: deja en blanco lo que no quieras controlar.</p>
      <div class="pres">${cats.map((c, i) => `<label for="pr${i}"><span>${esc(c)}<small>${prom(c) ? 'promedio ' + f(prom(c)) : 'sin gastos aún'}</small></span><input id="pr${i}" inputmode="numeric" data-cat="${esc(c)}" data-prom="${prom(c)}" value="${+S.presupuesto[c] ? Math.round(+S.presupuesto[c]).toLocaleString('es-CL') : ''}" placeholder="$"></label>`).join('')}</div>
      <div class="actions"><button class="btn" id="prOk">Guardar</button><button class="btn ghost" id="prProm">Usar mi promedio</button><button class="link" id="prNo">Quitar presupuesto</button></div>`, true);
    const ins = $$('#modal .pres input');
    $('#prProm').onclick = () => ins.forEach(i => { const p = +i.dataset.prom; i.value = p ? p.toLocaleString('es-CL') : ''; });
    $('#prNo').onclick = () => { S.presupuesto = {}; guardar(); cerrar(); re(); toast('Presupuesto quitado. Vuelvo a comparar contra tu promedio.'); };
    $('#prOk').onclick = () => { const P = {}; ins.forEach(i => { const v = Math.abs(M.parseAmt(i.value) || 0); if (v > 0) P[i.dataset.cat] = v; }); S.presupuesto = P; guardar(); cerrar(); re(); toast('Presupuesto guardado.'); };
  }
  function mMes() {
    const v = $('#vista'), ks = M.mesesOrdenados(); if (!ks.length) return;
    const k = S.meses[S.sel] ? S.sel : ks[ks.length - 1], i = ks.indexOf(k);
    const irMes = x => { S.sel = x; guardar(); re(); };
    v.addEventListener('change', e => { if (e.target.id === 'selMes') irMes(e.target.value); });
    v.addEventListener('click', async e => {
      const b = e.target.closest('[data-acc]'); if (!b) return; const a = b.dataset.acc;
      if (a === 'mes-ant' && i > 0) irMes(ks[i - 1]);
      else if (a === 'mes-sig' && i < ks.length - 1) irMes(ks[i + 1]);
      else if (a === 'excel') { try { await M.exportarMes(k); toast('Descargué el resumen de ' + M.mlabel(k) + ' en Excel.'); } catch (er) { console.error(er); toast('No pude crear el Excel.'); } }
      else if (a === 'corregir') { if (M.reabrir(k)) ir('revisar'); }
      else if (a === 'sumar') elegir();
      else if (a === 'presupuesto') editarPresupuesto(k);
      else if (a === 'cat-det') verCategoria(k, b.dataset.cat);
      else if (a === 'borrar') { if (await confirmar(`¿Borrar ${M.mlabel(k)}? Se quitan sus movimientos y su resumen. Lo que me enseñaste sobre tus transferencias se mantiene.`, { si: 'Borrar el mes', no: 'Cancelar', peligro: true })) { M.borrarMes(k); ir(M.mesesOrdenados().length ? 'mes' : 'subir'); toast('Mes borrado.'); } }
    });
  }

  /* ---------- Mi año ---------- */
  function hAnio() {
    const ks = M.mesesOrdenados(); if (!ks.length) return vacio();
    const anios = [...new Set(ks.map(k => k.slice(0, 4)))]; const y = anios.includes(anioSel) ? anioSel : anios[anios.length - 1];
    const all = [...Array(12)].map((_, i) => y + '-' + String(i + 1).padStart(2, '0'));
    const { ms, T } = M.totalesAnio(y), entro = T.tr + T.ot, queda = entro - T.g;
    const cols = all.map(k => { const m = S.meses[k]; return { l: M.mshort(k), t: cap(M.mlabel(k)), v: m ? [m.trabajo + m.otros, m.gasto] : [null, null] }; });
    const clientes = Object.keys(S.clientes || {}).sort();
    return `
    <div class="medio">
      <div class="tb-cab"><h1>Tu ${y}</h1>
        <div class="tb-acc">${anios.length > 1 ? `<select id="selAnio" aria-label="Elegir año">${anios.slice().reverse().map(a => `<option${a === y ? ' selected' : ''}>${a}</option>`).join('')}</select>` : ''}<button class="btn ghost sm" data-acc="excel">Descargar en Excel</button></div></div>
      <p class="lead">${ms.length} ${ms.length > 1 ? 'meses cargados' : 'mes cargado'}. Cuantos más meses subas, más clara queda la foto para la Operación Renta de abril ${+y + 1}.</p>
      <div class="kpis">
        <div class="kpi osc"><div class="lab">Entró por tu trabajo</div><div class="val">${f(T.tr)}</div><div class="sub">promedio ${f(T.tr / ms.length)} al mes${T.ot ? ' · más ' + f(T.ot) + ' de otros ingresos' : ''}</div></div>
        <div class="kpi"><div class="lab">Gastaste</div><div class="val">${f(T.g)}</div><div class="sub">promedio ${f(T.g / ms.length)} al mes</div></div>
        <div class="kpi"><div class="lab">Te quedó</div><div class="val">${f(queda)}</div><div class="sub">libre de verdad: ${f(queda - T.res)}</div></div>
        <div class="kpi dur"><div class="lab">Deberías tener apartado para impuestos</div><div class="val">${f(T.res)}</div><div class="sub">${T.res ? 'estimación: ' + M.pct(M.tasa(y)) + ' de lo que te pagaron sin retención' : 'tus clientes ya retienen; el SII lo cuadra en abril'}</div></div>
      </div>
      <section class="panel"><h2 class="banda">Mes a mes</h2>
        <div class="bar-ley"><span><i class="pre"></i>Entró</span><span><i class="sobre"></i>Gastaste</span></div>${barras(cols, ['pre', 'sobre'])}</section>
      <section class="panel"><h2 class="banda">Detalle</h2>
        <div class="tabla-w"><table class="gastos"><thead><tr><th>Mes</th><th>Trabajo</th><th>Otros</th><th>Gastos</th><th>Te quedó</th><th>Apartar</th></tr></thead>
          <tbody>${ms.map(k => { const m = S.meses[k]; return `<tr><td><button class="cat-b" data-acc="ver-mes" data-mes="${k}">${cap(M.MES[+k.slice(5) - 1])}</button></td><td>${f(m.trabajo)}</td><td>${f(m.otros)}</td><td>${f(m.gasto)}</td><td>${f(m.trabajo + m.otros - m.gasto)}</td><td>${f(m.reserva || 0)}</td></tr>`; }).join('')}</tbody>
          <tfoot><tr><td>Total</td><td>${f(T.tr)}</td><td>${f(T.ot)}</td><td>${f(T.g)}</td><td>${f(queda)}</td><td>${f(T.res)}</td></tr></tfoot></table></div></section>
      <section class="panel"><h2 class="banda">Cómo te pagan</h2>
        <div class="pago-op" role="radiogroup" aria-label="Cómo te pagan tus clientes">
          ${[['total', 'Me pagan el total', 'Pacientes, personas o clientes del extranjero. El impuesto lo pagas tú: te sugiero apartarlo cada mes.'], ['retienen', 'Me retienen el impuesto', 'Empresas que emiten o reciben tu boleta con retención. No hay que apartar nada.'], ['mixto', 'Algunos sí y otros no', 'Lo marcas cliente por cliente.']].map(([v, t, d]) => `<label class="${S.pago === v ? 'on' : ''}"><input type="radio" name="pago" value="${v}" ${S.pago === v ? 'checked' : ''}><span><b>${t}</b>${d}</span></label>`).join('')}</div>
        ${S.pago === 'mixto' ? (clientes.length ? `<div class="filas clientes">${clientes.map(c => `<label class="fila"><span class="quien"><b>${esc(cap(c))}</b></span><span class="ret"><input type="checkbox" data-acc="ret" data-k="${esc(c)}" ${S.clientes[c].retiene ? 'checked' : ''}> Me retiene</span></label>`).join('')}</div>` : '<p class="muted">Cuando marques ingresos como Trabajo, tus clientes aparecerán aquí.</p>') : ''}
      </section>
      <div class="note"><b>Es una estimación, no una declaración.</b> La retención de las boletas de honorarios es ${M.pct(M.tasa(y))} en ${y}${+y < 2028 ? ` y sube a ${M.pct(M.tasa(+y + 1))} en ${+y + 1}` : ''}. Lo que pagas o te devuelven en abril depende de tu renta total del año, tus cotizaciones y otros ingresos. Revísalo con tu contador o en el SII.</div>
    </div>`;
  }
  function mAnio() {
    const v = $('#vista'), ks = M.mesesOrdenados(); if (!ks.length) return;
    const anios = [...new Set(ks.map(k => k.slice(0, 4)))]; const y = anios.includes(anioSel) ? anioSel : anios[anios.length - 1];
    v.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'selAnio') { anioSel = t.value; re(); }
      else if (t.name === 'pago') { M.fijarPago(t.value); re(); }
      else if (t.dataset.acc === 'ret') { M.fijarRetiene(t.dataset.k, t.checked); re(); }
    });
    v.addEventListener('click', async e => {
      const b = e.target.closest('[data-acc]'); if (!b) return;
      if (b.dataset.acc === 'excel') { try { await M.exportarAnio(y); toast('Descargué tu ' + y + ' en Excel.'); } catch (er) { console.error(er); toast('No pude crear el Excel.'); } }
      else if (b.dataset.acc === 'ver-mes') { S.sel = b.dataset.mes; ir('mes'); }
    });
  }

  return {
    subir: { html: hSubir, alMontar: mSubir },
    revisar: { html: hRevisar, alMontar: mRevisar },
    mes: { html: hMes, alMontar: mMes },
    anio: { html: hAnio, alMontar: mAnio }
  };
})();
