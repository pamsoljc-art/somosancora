/* Mi CFO · motor
   Lee cartolas (Excel, CSV, PDF), clasifica los movimientos y arma el resumen del mes.
   Todo ocurre en este equipo: este archivo no hace ninguna llamada a internet. */
const Motor = (() => {
  'use strict';

  /* ---------- utilidades ---------- */
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fmt = n => (n < 0 ? '−' : '') + '$ ' + Math.round(Math.abs(n || 0)).toLocaleString('es-CL');
  const mlabel = k => { const [y, m] = k.split('-'); return MES[+m - 1] + ' ' + y; };
  const mshort = k => MES[+k.split('-')[1] - 1].slice(0, 3);
  const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const cap = s => String(s).replace(/(^|[\s\-(·])(\p{L})/gu, (m, a, c) => a + c.toUpperCase()).replace(/(\s)(De|Del|La|Las|Los|Y|Para|A|Con|Tu|En)(?=\s)/g, (m, a, w) => a + w.toLowerCase());
  const claveMes = f => f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0');
  const pct = n => n.toLocaleString('es-CL', { maximumFractionDigits: 2 }) + ' %';

  /* Retención de boletas de honorarios por año (Ley 21.133, aumento gradual publicado por el SII). */
  const TASAS = { 2020: 10.75, 2021: 11.5, 2022: 12.25, 2023: 13, 2024: 13.75, 2025: 14.5, 2026: 15.25, 2027: 16 };
  const tasa = anio => { const a = +anio; return a >= 2028 ? 17 : a < 2020 ? 10 : TASAS[a]; };

  function estadoNuevo() {
    return { nombre: '', pago: 'total', clientes: {}, movs: {}, meses: {}, reglas: {}, presupuesto: {}, sel: null };
  }

  /* ---------- carga perezosa de librerías (archivos locales, sin CDN) ---------- */
  const _carga = {};
  function cargar(src) {
    return _carga[src] || (_carga[src] = new Promise((ok, ko) => {
      const s = document.createElement('script'); s.src = src;
      s.onload = () => ok(); s.onerror = () => { delete _carga[src]; ko(new Error('No se pudo cargar ' + src)); };
      document.head.appendChild(s);
    }));
  }
  const cargarXlsx = () => cargar('vendor/xlsx.full.min.js').then(() => window.XLSX);
  const cargarPdfjs = () => cargar('vendor/pdf.min.js').then(() => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; return window.pdfjsLib; });

  /* ---------- lectura de cartola (Excel / CSV) ---------- */
  function parseAmt(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return v;
    let s = String(v).trim(); if (!s) return null;
    const neg = /^-|\(.*\)|-$/.test(s.replace(/\$/g, '').trim());
    s = s.replace(/[^\d,.\-]/g, '').replace(/-/g, '');
    if (!s) return null;
    if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, ''); else if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,]/g, '');
    const n = parseFloat(s); return isNaN(n) ? null : (neg ? -n : n);
  }
  const ARREGLOS = [['Dep?sito', 'Depósito'], ['L?nea', 'Línea'], ['Cr?dito', 'Crédito'], ['Autom?tico', 'Automático'], ['Cuentam?tica', 'Cuentamática'], ['N?', 'N°'], ['Comisi?n', 'Comisión'], ['Electr?nica', 'Electrónica'], ['Devoluci?n', 'Devolución'], ['Remuneraci?n', 'Remuneración'], ['Inversi?n', 'Inversión'], ['Cr?d', 'Créd']];
  const limpiarDesc = t => String(t).replace(/\s+/g, ' ').trim().replace(/^(sucursal virtual|internet|banca (en linea|internet|movil))\s*\d*\s+/i, '');
  const arreglar = t => ARREGLOS.reduce((a, [x, y]) => a.split(x).join(y), t);
  function fechaRef(aoa, hasta) {
    let best = null;
    for (const row of aoa.slice(0, hasta)) for (const c of row) {
      const d = c instanceof Date ? c : (String(c || '').match(/(?:^|[^\d\-.\/])\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}(?![\d\-])/) ? parseDate(c) : null);
      if (d && d.getFullYear() > 1990 && d.getFullYear() < 2100 && (!best || d > best)) best = d;
    }
    if (!best) { const t = aoa.slice(0, hasta).flat().join(' '); const m = t.match(/\b(20\d{2})\b/); if (m) best = new Date(+m[1], 11, 31); }
    return best;
  }
  const MESES_TXT = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11 };
  const RE_FTXT = /^(\d{1,2})[\s\-\/.]+(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?[\s\-\/.]+(\d{4})$/i;
  function fechaTxt(t) { const m = norm(t).match(RE_FTXT); return m ? new Date(+m[3], MESES_TXT[m[2].toLowerCase()], +m[1]) : null; }
  function parseDate(v, ref) {
    if (v instanceof Date && !isNaN(v)) return v;
    if (typeof v === 'string') { const ft = fechaTxt(v.trim()); if (ft) return ft; }
    if (ref && typeof v === 'string') { const c = v.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})$/); if (c) { let y = ref.getFullYear(); if (+c[2] > ref.getMonth() + 1) y--; return new Date(y, +c[2] - 1, +c[1]); } }
    if (typeof v === 'number' && v > 20000 && v < 80000 && window.XLSX) { const d = window.XLSX.SSF.parse_date_code(v); return new Date(d.y, d.m - 1, d.d); }
    const m = String(v || '').match(/(?:^|[^\d])(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?!\d)/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; if (+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31 && y > 1990 && y < 2100) return new Date(y, +m[2] - 1, +m[1]); }
    const m2 = String(v || '').match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m2) return new Date(+m2[1], +m2[2] - 1, +m2[3]);
    return null;
  }
  const COLS = {
    fecha: ['fecha', 'date', 'fecha operacion', 'fecha movimiento'],
    desc: ['descripcion', 'detalle', 'glosa', 'concepto', 'movimiento', 'descripción', 'comercio', 'transaccion'],
    cargo: ['cargo', 'cargos', 'debito', 'debitos', 'giro', 'giros', 'egreso', 'monto cargo', 'cargo $'],
    abono: ['abono', 'abonos', 'credito', 'creditos', 'deposito', 'depositos', 'ingreso', 'monto abono', 'abono $'],
    monto: ['monto', 'importe', 'valor', 'monto $', 'amount']
  };
  function findCol(hdr, keys) {
    const h = hdr.map(norm);
    for (const k of keys) { const i = h.indexOf(k); if (i >= 0) return i; }
    for (const k of keys) { const i = h.findIndex(x => x && x.startsWith(k)); if (i >= 0) return i; }
    for (const k of keys) { const re = new RegExp('\\b' + k.replace(/[$]/g, '\\$') + '\\b'); const i = h.findIndex(x => x && x.length < 40 && re.test(x)); if (i >= 0) return i; }
    return -1;
  }
  function readRows(aoa) {
    for (let r = 0; r < Math.min(aoa.length, 40); r++) {
      const hdr = aoa[r].map(x => String(x ?? ''));
      const f = findCol(hdr, COLS.fecha), d = findCol(hdr, COLS.desc), c = findCol(hdr, COLS.cargo), a = findCol(hdr, COLS.abono), m = findCol(hdr, COLS.monto), tp = findCol(hdr, ['categoria', 'tipo', 'tipo movimiento', 'tipo de movimiento', 'cargo/abono', 'naturaleza']);
      if (f >= 0 && d >= 0 && ((c >= 0 && a >= 0) || m >= 0)) {
        const out = []; const ref = fechaRef(aoa, r);
        for (const row of aoa.slice(r + 1)) {
          const fecha = parseDate(row[f], ref); if (!fecha) continue;
          let monto = null;
          if (c >= 0 && a >= 0) { const ca = parseAmt(row[c]), ab = parseAmt(row[a]); if (ab) monto = Math.abs(ab); else if (ca) monto = -Math.abs(ca); }
          else { monto = parseAmt(row[m]); if (monto && tp >= 0) { const t = norm(row[tp]); if (/^(cargo|debito|egreso|giro)/.test(t)) monto = -Math.abs(monto); else if (/^(abono|credito|deposito|ingreso)/.test(t)) monto = Math.abs(monto); } }
          if (!monto) continue;
          out.push({ fecha, desc: limpiarDesc(arreglar(String(row[d] ?? ''))), monto });
        }
        if (out.length) return out;
      }
    }
    return null;
  }
  /* ---------- estado de cuenta de tarjeta de crédito ----------
     Formato que usan los emisores en Chile: I. Información general, II. Detalle, III. Información de pago.
     Solo se leen las filas del detalle de movimientos; cupos, comprobante de pago y vencimientos se ignoran.
     Recibe el documento como líneas de texto, venga de PDF o de Excel. */
  const esEstadoTarjeta = cab => /estado de cuenta/.test(cab) && /cupo (total|utilizado|disponible|compras)|monto (total )?facturado|monto minimo a pagar|pagar hasta|periodo facturado/.test(cab) && !/cuenta (corriente|vista|rut)/.test(cab.slice(0, 400));
  const RE_TC_NAC = /(\d{1,2}\/\d{1,2}\/\d{2,4})\s+(.+?)\s+\$?\s*(-?\d[\d.]*)\s+\$?\s*(-?\d[\d.]*)\s+(\d{1,2})\s*\/\s*(\d{1,2})\s+\$?\s*(-?\d[\d.]*)\s*$/;
  const RE_TC_SIMPLE = /(\d{1,2}\/\d{1,2}\/\d{2,4})\s+(.+?)((?:\s+\$\s*-?\d[\d.]*)+)\s*$/;
  const RE_TC_INT = /(?:^|\s)(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s+(.+?)\s+(-?[\d.]*\d,\d{2})\s+(-?[\d.]*\d,\d{2})\s*$/;
  function leerTarjeta(textos) {
    const todo = norm(textos.join(' '));
    const usd = /estado de cuenta internacional/.test(todo) || /monto us\$/.test(todo);
    const fechasDe = t => (String(t).match(/\d{1,2}\/\d{1,2}\/\d{4}/g) || []).map(x => parseDate(x)).filter(Boolean);
    /* fecha de cierre: "Período Facturado ... hasta" o, si no, "Fecha Estado de Cuenta" */
    let cierre = null;
    for (const t of textos) {
      /* solo lo que sigue al rótulo: en la misma línea puede venir "período anterior" de otra columna */
      const i = t.search(/per[ií]odo\s+facturado/i); if (i < 0) continue;
      const sub = t.slice(i), ds = fechasDe(sub); if (!ds.length) continue;
      if (ds.length >= 2) { cierre = ds[1]; break; }
      if (/hasta/i.test(sub)) { cierre = ds[0]; break; }
      if (!/desde/i.test(sub)) { cierre = ds[0]; break; }
    }
    if (!cierre) for (const t of textos) if (/fecha (del )?estado de cuenta|estado de cuenta (inter)?nacional al \d/.test(norm(t))) { cierre = fechasDe(t)[0]; if (cierre) break; }
    /* el estado de cuenta entero cuenta para un solo mes: el que ocupa la mayor parte del período facturado */
    const mes = cierre ? claveMes(new Date(cierre.getFullYear(), cierre.getMonth(), cierre.getDate() - 15)) : null;
    const entero = t => parseInt(String(t).replace(/\./g, ''), 10) || 0;
    /* fuera lo que no es el nombre del comercio: código de referencia, tasa, tipo de cuota, "compras P.A.T.", número largo al final */
    const limpia = d => String(d).replace(/^\d{4,}\s+(?=\S)/, '').replace(/\s*TASA\s+INT\.?.*$/i, '')
      .replace(/\s+(CUOTA\s+(COMERCIO|FIJA)|N\/CUOTAS\s+PRECIO|CUOTAS?\s+PRECIO\s+CONTADO)(\s+[\d,]+\s*%)?\s*$/i, '').replace(/\s+COMPRAS\s+P\.?A\.?T\.?\s*$/i, '')
      .replace(/\s+\d{7,}$/, '').replace(/\s+/g, ' ').trim();
    const out = []; let dentro = false, pagos = 0, pausa = false;
    for (const t of textos) {
      /* salto de página (solo en PDF): termina el comprobante de pago del pie */
      if (t === '\f') { pausa = false; continue; }
      const n = norm(t);
      if (pausa && /descripcion operacion|periodo actual/.test(n)) pausa = false;
      if (!dentro) { if (/descripcion operacion|periodo actual/.test(n) || (/fecha/.test(n) && /descripcion/.test(n) && /monto/.test(n))) dentro = true; continue; }
      if (/^iii\b|vencimiento proximos|costos por atraso|informacion de pago/.test(n)) break;
      /* el comprobante de pago al pie de la página no es parte del detalle; el detalle puede seguir en la página siguiente */
      if (/comprobante de pago/.test(n)) { pausa = true; continue; }
      if (pausa) continue;
      let m, fecha, desc, v, cuota = '';
      if (usd) {
        if (!(m = t.match(RE_TC_INT))) continue;
        const f = m[1].split('/'); if (!+f[0] || !+f[1]) continue;
        if (f[2]) fecha = parseDate(m[1]); else { const ref = cierre || new Date(); let y = ref.getFullYear(); if (+f[1] > ref.getMonth() + 1) y--; fecha = new Date(y, +f[1] - 1, +f[0]); }
        desc = limpia(limpia(m[2]).replace(/\s+([A-Z]{2}|\d{2})$/, '')); v = parseAmt(m[4]) || 0;
        if (/^total |comisiones, otros cargos/.test(norm(desc))) continue;
      } else {
        if ((m = t.match(RE_TC_NAC))) { fecha = parseDate(m[1]); desc = limpia(m[2]); v = entero(m[7]); if (+m[6] > 1) cuota = ' · cuota ' + (+m[5]) + ' de ' + (+m[6]); }
        else if ((m = t.match(RE_TC_SIMPLE))) { fecha = parseDate(m[1]); desc = limpia(m[2]); const a = m[3].match(/-?\d[\d.]*/g); v = entero(a[a.length - 1]); }
        else continue;
      }
      if (!fecha || !v || !desc) continue;
      if (v < 0) {
        /* lo que pagaste a la tarjeta no es ingreso ni gasto: el gasto son las compras */
        if (/\bpago\b|\babono\b|monto cancelado/.test(norm(desc))) { pagos++; continue; }
        desc = 'Devolución en tarjeta ' + desc;
      } else desc += cuota;
      const r = { fecha, desc, tc: 1 }; if (mes) r.mes = mes;
      if (usd) r.usd = -v; else r.monto = -v;
      out.push(r);
    }
    out.tc = { usd, pagos, vacia: !out.length && (pagos > 0 || /total compras|total operaciones/.test(todo)) };
    return out;
  }
  const celdaTxt = c => c instanceof Date ? [c.getDate(), c.getMonth() + 1, c.getFullYear()].map((x, i) => String(x).padStart(i < 2 ? 2 : 4, '0')).join('/') : String(c ?? '');
  async function leerArchivo(file) {
    const XLSX = await cargarXlsx();
    const buf = await file.arrayBuffer();
    let wb;
    if (/\.(csv|txt)$/i.test(file.name) || /^text\//.test(file.type)) {
      /* CSV: se lee como texto (UTF-8 o, si falla, Latin-1) y sin adivinar formatos,
         para que 02/10/2026 no se lea como fecha gringa ni 900.000 como 900 */
      let txt; try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { txt = new TextDecoder('windows-1252').decode(buf); }
      wb = XLSX.read(txt.replace(/^\uFEFF/, ''), { type: 'string', raw: true });
    } else wb = XLSX.read(buf, { type: 'array', cellDates: true });
    let best = null;
    for (const n of wb.SheetNames) {
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true });
      const tx = aoa.map(row => row.map(celdaTxt).filter(x => x.trim()).join(' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (esEstadoTarjeta(norm(tx.slice(0, 140).join(' ')))) return leerTarjeta(tx);
      const rows = readRows(aoa);
      if (rows && (!best || rows.length > best.length)) best = rows;
    }
    return best;
  }

  /* ---------- lectura de PDF ---------- */
  const RE_FECHA = /^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?$/;
  const RE_MONTO = /^-?\$?\s?-?\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?-?$|^-?\$?\s?-?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?-?$|^-?\$?\s?-?\d{1,6}(?:,\d{1,2})?-?$/;
  async function lineasPdf(buf, nombre) {
    const lib = await cargarPdfjs(); let pdf = null, clave;
    for (let intento = 0; intento < 4 && !pdf; intento++) {
      try { pdf = await lib.getDocument({ data: new Uint8Array(buf.slice(0)), password: clave }).promise; }
      catch (e) {
        if (e && e.name === 'PasswordException') {
          clave = await pedirTexto(intento ? 'Esa clave no funcionó. Prueba de nuevo' : 'Este PDF tiene clave', {
            tipo: 'password', boton: 'Abrir',
            ayuda: (nombre ? nombre + '. ' : '') + 'Escribe la clave que te dio el banco para abrirlo. En BancoEstado suele ser los últimos 4 dígitos de tu RUT, sin el dígito verificador. La clave no se guarda.'
          });
          if (clave == null) { const er = new Error('clave'); er.clave = true; throw er; }
        } else throw e;
      }
    }
    if (!pdf) { const er = new Error('clave'); er.clave = true; throw er; }
    const lineas = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p); const tc = await page.getTextContent();
      const items = tc.items.filter(i => i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: i.transform[5], w: i.width }));
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      let cur = null;
      for (const it of items) {
        if (cur && Math.abs(cur.y - it.y) <= 3) cur.items.push(it);
        else { cur = { y: it.y, p, items: [it] }; lineas.push(cur); }
      }
      lineas.filter(l => l.p === p).forEach(l => l.items.sort((a, b) => a.x - b.x));
    }
    return lineas;
  }
  function anioDe(lineas) {
    for (const l of lineas) { const m = l.items.map(i => i.s).join(' ').match(/\b(20\d{2})\b/); if (m) return +m[1]; }
    return new Date().getFullYear();
  }
  async function leerPdf(file) {
    const lineas = await lineasPdf(await file.arrayBuffer(), file.name);
    const cab = norm(lineas.slice(0, 140).map(l => l.items.map(i => i.s).join(' ')).join(' '));
    const esNoFacturado = /movimientos no facturados|proxima facturacion|cuotas pendientes/.test(cab) && /tarjeta|valor cuota/.test(cab);
    if (esNoFacturado) { const er = new Error('tarjeta'); er.tarjeta = true; throw er; }
    if (esEstadoTarjeta(cab)) { const tx = []; let pg = null; for (const l of lineas) { if (pg !== null && l.p !== pg) tx.push('\f'); pg = l.p; tx.push(l.items.map(i => i.s).join(' ').replace(/\s+/g, ' ').trim()); } return leerTarjeta(tx); }
    const anio = anioDe(lineas);
    const txtL = l => l.items.map(i => i.s).join(' ');
    const esFila0 = l => { const t = l.items[0] && l.items[0].s; return !!t && /^\d{1,2}[\/\-.](\d{1,2}|$)/.test(t); };
    /* cabecera de la tabla de movimientos. Puede venir en dos líneas ("CHEQUES Y OTROS" arriba, "CARGOS" abajo) */
    function leerCab(l) {
      if (!/fecha|descripci|detalle|glosa/.test(norm(txtL(l)))) return null;
      const its = []; for (const o of lineas) if (o.p === l.p && o.y <= l.y + 7 && o.y >= l.y - 15 && (o === l || !esFila0(o))) its.push(...o.items);
      const c = {}, otros = [];
      const pon = (k, it) => { const r = c[k] || (c[k] = { x0: it.x, x1: it.x + it.w }); r.x0 = Math.min(r.x0, it.x); r.x1 = Math.max(r.x1, it.x + it.w); };
      for (const it of its) {
        const t = norm(it.s); if (t.length > 30) continue;
        if (/^(cheques y otros )?(cargos?|debitos?|giros?|egresos?)\b/.test(t)) pon('cargo', it);
        else if (/^(depositos y otros )?(abonos?|creditos?|depositos?|ingresos?)\b/.test(t)) pon('abono', it);
        else if (/^saldo/.test(t)) pon('saldo', it);
        else if (/^(monto|importe)/.test(t)) pon('monto', it);
        else if (/^fecha/.test(t)) { if (!c.fecha) pon('fecha', it); }
        else if (/^(sucursal|oficina|canal)\b/.test(t)) pon('suc', it);
        else if (/^(n[º°o]\.? ?)?(dcto|docto|documento|doc\.?|operacion)\b/.test(t)) pon('doc', it);
        else otros.push(it);
      }
      if (!((c.cargo && c.abono) || c.monto)) return null;
      /* la otra mitad de un rótulo de dos líneas ensancha su columna */
      for (const it of otros) for (const k of ['cargo', 'abono', 'saldo', 'monto']) { const r = c[k]; if (r && it.w < 120 && it.x < r.x1 && it.x + it.w > r.x0) { r.x0 = Math.min(r.x0, it.x); r.x1 = Math.max(r.x1, it.x + it.w); } }
      for (const k in c) c[k].cx = (c[k].x0 + c[k].x1) / 2;
      return c;
    }
    let col = {}, primera = null; const cabDe = {};
    for (const l of lineas) {
      if (cabDe[l.p] || esFila0(l)) continue;
      const c = leerCab(l); if (!c) continue;
      cabDe[l.p] = { y: l.y, c }; l._row = true; if (!primera) { primera = l; col = c; }
    }
    /* año de las fechas que vienen sin año ("03/11", "11/May."): el del período de la cartola */
    let ref = null;
    for (let i = 0; i < lineas.length; i++) {
      const l = lineas[i];
      if (primera ? (l.p > primera.p || (l.p === primera.p && l.y <= primera.y)) : i > 60) break;
      if (!/hasta|final|emision|periodo|desde|inicio/.test(norm(txtL(l)))) continue;
      for (const o of lineas) if (o.p === l.p && o.y <= l.y && o.y >= l.y - 16) for (const f of (txtL(o).match(/\b\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}\b/g) || [])) { const d = parseDate(f); if (d && (!ref || d > ref)) ref = d; }
    }
    const anioDeMes = m => ref ? (m > ref.getMonth() ? ref.getFullYear() - 1 : ref.getFullYear()) : anio;
    const fechaCorta = t => { const m = norm(t).match(/^(\d{1,2})[\s\-\/.]+(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?$/); return m ? { d: +m[1], m: MESES_TXT[m[2]] } : null; };
    /* a qué columna pertenece un monto: la que tiene encima; si no, la última que empieza antes de donde termina el número */
    function asigna(m, C) {
      const ks = ['cargo', 'abono', 'saldo', 'monto'].filter(k => C[k]);
      let best = null, bo = 0; for (const k of ks) { const o = Math.min(m.x1, C[k].x1) - Math.max(m.x0, C[k].x0); if (o > bo) { bo = o; best = k; } }
      if (best) return best;
      const antes = ks.filter(k => C[k].x0 <= m.x1).sort((a, b) => C[a].x0 - C[b].x0); if (antes.length) return antes[antes.length - 1];
      let bd = 1e9; for (const k of ks) { const d = Math.abs(C[k].cx - m.cx); if (d < bd) { bd = d; best = k; } } return best;
    }
    const out = [];
    for (const l of lineas) {
      const its = l.items; if (its.length < 3) continue;
      /* solo la tabla de movimientos: nada de lo que va antes de su cabecera (datos del cliente, resumen, saldos) */
      const cb = cabDe[l.p]; if (primera && (l.p < primera.p || (cb && l.y >= cb.y))) continue;
      const C = (cb && cb.c) || col;
      /* cabeceras con fecha y monto que no son movimientos: saldo inicial, período de la cartola, fecha de emisión */
      if (/saldo (inicial|anterior|final)|fecha (de )?emision|\bdesde\b.*\bhasta\b/.test(norm(its.map(i => i.s).join(' ')))) continue;
      const enFecha = it => !C.fecha || (it.x < C.fecha.x1 + 30 && it.x + it.w > C.fecha.x0 - 30);
      let fecha = null; const usados = new Set();
      for (let i = 0; i < its.length && !fecha; i++) {
        if (!enFecha(its[i])) continue;
        const t = its[i].s, t3 = [t, its[i + 1] && its[i + 1].s, its[i + 2] && its[i + 2].s].filter(Boolean).join(' ');
        const fm = t.match(RE_FECHA) || (i === 0 ? t.split(' ')[0].match(RE_FECHA) : null);
        if (fm && (fm[3] || i === 0)) { let y = fm[3] ? +fm[3] : anioDeMes(+fm[2] - 1); if (y < 100) y += 2000; if (+fm[2] >= 1 && +fm[2] <= 12) { fecha = new Date(y, +fm[2] - 1, +fm[1]); usados.add(i); if (i === 0 && t.trim() !== fm[0]) its[0]._resto = C.suc ? '' : t.replace(fm[0], '').trim(); } continue; }
        const ft = fechaTxt(t) || (i < 2 && fechaTxt(t3));
        if (ft) { fecha = ft; usados.add(i); if (!fechaTxt(t)) { usados.add(i + 1); usados.add(i + 2); } continue; }
        if (i < 2) {
          let fc = fechaCorta(t), dos = false; if (!fc && its[i + 1]) { fc = fechaCorta(t + its[i + 1].s); dos = !!fc; }
          if (fc) { fecha = new Date(anioDeMes(fc.m), fc.m, fc.d); usados.add(i); if (dos) usados.add(i + 1); }
        }
      }
      if (!fecha || isNaN(fecha)) continue;
      const xs = ['cargo', 'abono', 'saldo', 'monto'].filter(k => C[k]).map(k => C[k].x0); const minX = xs.length ? Math.min(...xs) - 50 : -1e9;
      const montos = [], desc = []; let signo = 0;
      its.forEach((it, i) => {
        if (usados.has(i)) return; let s = (it._resto != null ? it._resto : it.s).trim(); if (!s) return;
        const n = norm(s), x1 = it.x + it.w, cx = it.x + it.w / 2;
        /* la palabra suelta "cargo" o "abono" solo indica el signo cuando el banco no trae columnas separadas */
        if (!(C.cargo && C.abono)) {
          if (/^(cargos?|debitos?)$/.test(n)) { signo = -1; return; }
          if (/^(abonos?|creditos?)$/.test(n)) { signo = 1; return; }
        }
        /* columnas que no son glosa ni monto: sucursal y número de documento */
        if (C.suc && cx > C.suc.x0 - 8 && cx < C.suc.x1 + 8) return;
        const enDoc = C.doc && it.x < C.doc.x1 + 12 && x1 > C.doc.x0 - 12;
        if (enDoc && /^\d+$/.test(s)) return;
        if (C.doc && x1 > C.doc.x0 - 12 && x1 < C.doc.x1 + 12) s = s.replace(/\s+\d{6,}$/, '');
        const bajoCol = ['cargo', 'abono', 'monto'].some(k => C[k] && it.x < C[k].x1 + 6 && x1 > C[k].x0);
        const esMonto = RE_MONTO.test(s.replace(/\s/g, '')) && (/\d{3}|\$/.test(s) || bajoCol) && !/^0\d/.test(s.replace(/[$\s]/g, ''));
        /* un número a la izquierda de las columnas de montos es parte de la glosa (código de local, n.º de cuota) */
        if (esMonto && x1 > minX) montos.push({ v: parseAmt(s), x0: it.x, x1, cx, neg: /^-|-$/.test(s) });
        else if (/^\d+$|^\d{7,}[kK]$|^[-$]$/.test(s)) return;
        else if (!RE_FECHA.test(s)) desc.push(s);
      });
      if (!montos.length) continue;
      let monto = null, saldo = null;
      if (C.cargo || C.abono || C.monto) {
        const nz = montos.filter(m => m.v);
        for (const m of (nz.length ? nz : montos)) {
          const k = asigna(m, C);
          if (k === 'abono') monto = Math.abs(m.v); else if (k === 'cargo') monto = -Math.abs(m.v);
          else if (k === 'monto') monto = (m.neg || signo < 0) ? -Math.abs(m.v) : m.v; else if (k === 'saldo') saldo = m.v;
        }
      } else {
        if (montos.length >= 2) { saldo = montos[montos.length - 1].v; const m = montos[montos.length - 2]; monto = m.neg ? -Math.abs(m.v) : m.v; }
        else { const m = montos[0]; monto = (m.neg || signo < 0) ? -Math.abs(m.v) : m.v; }
      }
      if (!monto) continue;
      out.push({ fecha, desc: limpiarDesc(desc.join(' ')), monto, saldo, _sinCol: !(C.cargo && C.abono) && !signo, _l: l });
      l._row = out[out.length - 1];
    }
    /* descripciones partidas en varias líneas: pegar cada línea suelta a la fila con fecha más cercana */
    for (const p of new Set(out.map(r => r._l.p))) {
      const rs = out.filter(r => r._l.p === p); const ys = rs.map(r => r._l.y); const top = Math.max(...ys) + 14, bot = Math.min(...ys) - 14;
      for (const l of lineas) {
        if (l.p !== p || l._row || l.y > top || l.y < bot) continue;
        const t = l.items.map(i => i.s).join(' ').trim();
        if (!t || /\$\s?\d/.test(t) || /^[\d.,\s$\-]+$/.test(t) || /^(fecha|descripci|cargo|abono|saldo|total|pagina|página|pag\.|resumen|n[º°o]\.? ?(docto|doc|operacion)|informese|tu ejecutiv)/i.test(norm(t))) continue;
        let best = null, bd = 1e9; for (const r of rs) { const d = Math.abs(r._l.y - l.y); if (d < bd) { bd = d; best = r; } }
        if (best && bd <= 14) (best._extra = best._extra || []).push({ y: l.y, t });
      }
    }
    for (const r of out) if (r._extra) {
      const arriba = r._extra.filter(e => e.y > r._l.y).sort((a, b) => b.y - a.y).map(e => e.t);
      const abajo = r._extra.filter(e => e.y < r._l.y).sort((a, b) => b.y - a.y).map(e => e.t);
      r.desc = [...arriba, r.desc, ...abajo].join(' ').replace(/\s+/g, ' ').trim();
    }
    /* sin columnas cargo/abono: usar saldo corrido o palabras clave para el signo */
    const RE_NUM = /-?\$?\s?\d{1,3}(?:\.\d{3})+|-?\$?\s?\d+/;
    let saldoIni = null;
    for (const l of lineas) {
      const t = txtL(l), pos = t.search(/saldo\s+(anterior|inicial)/i); if (pos < 0) continue;
      const m = t.slice(pos).replace(/saldo\s+(anterior|inicial)/i, '').match(/^[^\d]{0,12}(-?\$?\s?\d{1,3}(?:\.\d{3})+|-?\d+)(?!\/)/);
      if (m) { saldoIni = parseAmt(m[1]); break; }
      /* el rótulo arriba y el número en la línea de abajo */
      const lab = l.items.find(i => /anterior|inicial/.test(norm(i.s))); const sig = lineas.find(o => o.p === l.p && o.y < l.y && o.y >= l.y - 18);
      if (lab && sig) { let best = null, bd = 1e9; for (const it of sig.items) if (RE_MONTO.test(it.s.replace(/\s/g, ''))) { const d = Math.abs(it.x + it.w / 2 - (lab.x + lab.w / 2)); if (d < bd) { bd = d; best = it; } } if (best) { saldoIni = parseAmt(best.s); break; } }
    }
    /* comprobación con los saldos del banco: si el saldo sube es un abono y si baja es un cargo, digan lo que digan las columnas */
    function cadena(rows, aplicar) {
      let prev = saldoIni, g = [], n = 0;
      for (const r of rows) {
        g.push(r); if (r.saldo == null) continue;
        if (prev != null) {
          const d = r.saldo - prev, sum = g.reduce((a, x) => a + x.monto, 0);
          if (Math.abs(d - sum) < 1) { n += g.length; if (aplicar) g.forEach(x => x._ok = true); }
          else if (g.length === 1 && Math.abs(Math.abs(d) - Math.abs(r.monto)) < 1) { n++; if (aplicar) { r.monto = d > 0 ? Math.abs(r.monto) : -Math.abs(r.monto); r._ok = true; } }
          else if (Math.abs(d + sum) < 1) { n += g.length; if (aplicar) g.forEach(x => { x.monto = -x.monto; x._ok = true; }); }
        }
        prev = r.saldo; g = [];
      }
      return n;
    }
    const alReves = out.slice().reverse(); const nAsc = cadena(out, false), nDes = cadena(alReves, false);
    if (nAsc || nDes) cadena(nDes > nAsc ? alReves : out, true);
    for (let i = 0; i < out.length; i++) {
      const r = out[i]; if (!r._sinCol || r._ok || r.monto < 0) continue;
      const prev = i > 0 ? out[i - 1].saldo : saldoIni;
      if (r.saldo != null && prev != null) { const d = r.saldo - prev; if (Math.abs(Math.abs(d) - Math.abs(r.monto)) < 1) r.monto = d > 0 ? Math.abs(r.monto) : -Math.abs(r.monto); }
      else { const d = norm(r.desc); if (!/abono|deposito|transf\.?(erencia)?( electronica)? de|recibida|devolucion|remuneracion|sueldo/.test(d)) r.monto = -Math.abs(r.monto); }
    }
    out.cuadra = { filas: out.length, ok: out.filter(r => r._ok).length };
    const fin = out.map(({ fecha, desc, monto }) => ({ fecha, desc, monto })); fin.cuadra = out.cuadra; return fin;
  }

  /* ---------- categorías de gasto ----------
     El orden importa: gana la primera que calza. 'd' es la ayuda que ve la persona. */
  const CATS = [
    ['Vivienda', /arriendo|dividendo|hipotecario|gastos? comun(es)?|condominio|contribuciones|administracion edificio|comunidad edificio/, 'Arriendo, dividendo, gastos comunes, contribuciones.'],
    ['Cuentas del hogar', /\bluz\b|enel|\bcge\b|chilquinta|saesa|frontel|aguas|\bagua\b|essbio|esval|metrogas|abastible|lipigas|gasco|\bgas\b|\bvtr\b|entel|movistar|\bclaro\b|\bwom\b|\bgtd\b|starlink|mundo pacifico|telefonica|internet hogar/, 'Luz, agua, gas, internet y celular.'],
    ['Supermercado y almacén', /jumbo|lider|unimarc|tottus|santa isabel|acuenta|supermerc|mayorista|ekono|almacen|minimarket|botilleria|vinoteca|okm|oxxo|ok market|panaderia|carniceria|verduleria|feria/, 'Comida y cosas de la casa.'],
    ['Mascotas', /\bpet\b|mascota|veterin|petco|superzoo|pet ?happy/, 'Comida, veterinario y cuidados.'],
    ['Comida fuera y delivery', /uber ?eats|rappi|pedidos ?ya|restaur|cafe|starbucks|mcdonald|burger|sushi|pizz|juan valdez|delivery|fuente de soda|\bbar\b/, 'Restaurantes, cafés y pedidos a domicilio.'],
    ['Viajes y entretención', /latam|sky ?airline|jetsmart|iberia|air france|american airlines|copa airlines|aerolinea|cocha|pasajebus|turbus|pullman|hotel|hostal|airbnb|booking|despegar|cabana|cine|ticket|passline|teatro|museo|steam|playstation|nintendo|gimnasio|smart ?fit/, 'Pasajes, alojamiento, panoramas, deporte.'],
    ['Transporte', /\buber\b|cabify|didi|copec|shell|petrobras|aramco|\bmetro\b|\bbip\b|peaje|autopista|estacionam|parking|bencina|\btag\b|costanera|vespucio|revision tecnica|permiso de circulacion/, 'Bencina, locomoción, apps de viaje, peajes.'],
    ['Suscripciones y software', /netflix|spotify|google|apple\.com|icloud|grammarly|openai|chatgpt|perplexity|anthropic|claude|adobe|canva|microsoft|youtube|disney|hbo|max\.com|amazon prime|prime video|notion|dropbox|zoom|cloudflare|render/, 'Streaming, apps y programas que pagas todos los meses.'],
    ['Educación y formación', /colegio|universidad|instituto|alianza franc|matricula|arancel|\bcurso\b|udemy|coursera|platzi|diplomado|magister|postitulo|seminario|jardin infantil/, 'Colegio, universidad, cursos y formación.'],
    ['Salud', /farmacia|cruz verde|c\. verde|\bcv \d{2,4}\b|cl\. alemana|salcobrand|ahumada|clinica|isapre|fonasa|medic|dental|laborator|psicol|optica|kinesi|integramedica|redsalud/, 'Farmacia, consultas, exámenes, isapre o Fonasa.'],
    ['Seguros', /seguro|aseguradora|metlife|consorcio|mapfre|\bsura\b|\bhdi\b|liberty|zurich|bci seguros/, 'Seguros de vida, auto, hogar o complementario.'],
    ['Trabajo', /cowork|supervision|notaria|contador|contabilidad|imprenta|arriendo box|arriendo oficina|colegio de psicologos/, 'Lo que gastas para poder trabajar: box u oficina, supervisión, materiales, contador.'],
    ['Familia y personas', /pension de alimentos|pension alimenticia|mesada/, 'Pensión de alimentos, mesadas, aportes a familiares.'],
    ['Compras', /zara|falabella|ripley|paris|h&m|mercadolibre|mercado libre|amazon|aliexpress|shein|temu|sodimac|easy|ikea|buscalibre|maconline|etsy|sephora|\bmp\b|tienda|libreria|casa ideas|ferreteria|homecenter|construmart/, 'Ropa, cosas para la casa, tecnología, regalos.'],
    ['Impuestos y previsión', /pago sii|\bsii\b|tesoreria|\btgr\b|formulario 29|\bf29\b|previred|\bafp\b|cotizacion/, 'SII, Tesorería, cotizaciones.'],
    ['Intereses y comisiones', /interes|comision|sobregiro|mantencion|impuesto|timbre|cargo int|servicio de actividad|desgr/, 'Lo que te cobra el banco.'],
    ['Efectivo (giros)', /\bgiro\b|cajero|retiro efectivo/, 'Plata que sacaste del cajero.'],
    ['Otros', null, 'Lo que no calza en ninguna otra.']
  ];
  const SIN_CAT = 'Transferencias sin categoría';
  const CAT_NOMBRES = CATS.map(c => c[0]);
  const CAT_AYUDA = Object.fromEntries(CATS.map(c => [c[0], c[2]]));

  const isTarjeta = d => /pago (de )?tarjeta|pago tc|pago cmr|tarjeta cmr|pago tarj|pago t\.? ?credito/.test(d);
  const isTransfer = d => /^(\d{6,}k? )?(transf|trans\.|traspaso|tef )|transferencia/.test(d);
  const isCosto = d => /interes|impuesto|comision|sobregiro|mantencion/.test(d);
  const isHipoteca = d => /hipotecario|pago (de )?dividendo|dividendo hip/.test(d);
  const isDeuda = d => !isCosto(d) && !isHipoteca(d) && (isTarjeta(d) || /linea (de )?credito|pago (automatico )?(de )?t\.? ?(de )?credito|cuota (de )?credito|credito (de )?consumo|pago (de )?credito|avance en cuotas|^pago (de )?cuota\b/.test(d));
  const isAhorro = d => !/^cargo por compra|compra nacional|^web |^compra /.test(d) && /cuentamatica|cuenta (de )?ahorro|deposito a plazo|fondos? mutuos?|fintual|racional|\bapv\b|traspaso a inversion|compra (de )?(fondos|acciones)/.test(d);
  const isPropia = d => /traspaso (con|desde|a) (la )?cuenta n|cuentamatica/.test(d);
  /* movimientos de salida por los que vale la pena preguntar */
  const esRevisable = d => isTransfer(d) || isDeuda(d) || isAhorro(d) || isHipoteca(d);
  /* lo comprado con tarjeta de crédito siempre es una compra, diga lo que diga la glosa */
  const revisable = r => !r.tc && esRevisable(norm(r.desc));

  /* tipos que la persona puede elegir. 'p' = botón principal; el resto va en "Más" */
  const TIN = {
    trabajo: { l: 'Trabajo', p: 1, d: 'Pagos de clientes, pacientes o boletas de honorarios. Sobre esto calculo lo que conviene apartar para el SII.' },
    sueldo: { l: 'Sueldo', p: 1, d: 'Remuneración con contrato. Ya viene con impuestos descontados.' },
    mio: { l: 'Mía', p: 1, d: 'Plata que moviste desde otra cuenta tuya. No es ingreso.' },
    reembolso: { l: 'Reembolso', d: 'Te devuelven algo que pagaste: seguro, isapre, una compra, gastos de un cliente.' },
    familia: { l: 'Familia o regalo', d: 'Aportes de familia, pareja o regalos.' },
    venta: { l: 'Venta o inversión', d: 'Vendiste algo, cambiaste divisas, dividendos o rescate de un ahorro.' },
    otro: { l: 'Otro ingreso', d: 'Cualquier otro ingreso que sí quieres contar.' },
    prestamo: { l: 'Préstamo recibido', d: 'Crédito, avance o plata prestada. No es ingreso: hay que devolverla.' },
    nocontar: { l: 'No contar', d: 'Lo dejo fuera de todos los cálculos.' }
  };
  const TOUT = {
    gasto: { l: 'Gasto', p: 1, d: 'Plata que se fue. Elige al lado en qué: vivienda, supermercado, salud, transporte…' },
    mio: { l: 'Mía', p: 1, d: 'A otra cuenta tuya. No es gasto.' },
    deuda: { l: 'Deuda', p: 1, d: 'Pago de tarjeta, línea o crédito de consumo. No lo sumo como gasto: el gasto real está en lo que compraste con la tarjeta.' },
    ahorro: { l: 'Ahorro o inversión', d: 'Lo que guardaste: cuenta de ahorro, fondos, depósitos a plazo.' },
    prestado: { l: 'Préstamo a alguien', d: 'Le prestaste plata a alguien y te la va a devolver.' },
    nocontar: { l: 'No contar', d: 'Lo dejo fuera de todos los cálculos.' }
  };
  const OTROS_IN = ['reembolso', 'familia', 'venta', 'otro'];
  const NOMBRES = [[/traspaso con la cuenta/, 'Traspaso con tu otra cuenta'], [/linea (de )?credito/, 'Línea de crédito'], [/cuentamatica/, 'Cuentamática (ahorro)'],
    [/pago (automatico )?(de )?t\.? ?(de )?credito|pago (de )?tarjeta|pago tc|pago cmr|tarjeta cmr/, 'Pago tarjeta de crédito'], [/hipotecario|pago (de )?dividendo|dividendo hip/, 'Dividendo hipotecario'], [/venta de divisas/, 'Venta de divisas'], [/compra de divisas/, 'Compra de divisas'],
    [/deposito en efectivo/, 'Depósito en efectivo'], [/deposito (con )?cheque|deposito documento/, 'Depósito con cheque'], [/a cuenta de otro banco|otros bcos/, 'Transferencias a otros bancos (sin nombre)']];

  function contraparte(desc) {
    const n0 = norm(desc); if (!isCosto(n0) && !/^(\d{6,}k? )?transf(erencia)?\.? (a|de|desde|para) /.test(n0)) for (const [re, l] of NOMBRES) if (re.test(n0)) return l;
    const cm = n0.match(/^cargo por compra en (.+?)(?: el ?\d|,|$)/); if (cm) return cm[1].trim().split(' ').slice(0, 3).join(' ');
    const bm = n0.match(/abono por transferencia de (.+?) rut/) || n0.match(/^transferencia de .+? a (.+?) rut/) || n0.match(/^tef (?:a|de) (?:cuenta )?(.+)/);
    if (bm) return bm[1].split(' ').slice(0, 3).join(' ');
    const rem = n0.match(/^(remuneracion|sueldo)\s+(.+)/); if (rem) return 'Sueldo · ' + rem[2].split(' ').slice(0, 3).join(' ');
    let d = n0.replace(/^\d{6,}k?\s+/, '').replace(/^(transf(erencia)?\.?|trans\.)\s*(fondos )?/, 'transf ').replace(/^(transf(erencia)?\.?( electronica)?( de fondos)?|traspaso|tef)\s*(recibida\s*)?(desde|de|para|a)?\s*/, '')
      /* "transferencia desde Santander de Fulano" o "a Santander para Fulano": el banco no es el nombre */
      .replace(/^(?:banco )?(?:santander|scotiabank|scotia|bci|bice|itau|security|falabella|ripley|chile|edwards|estado|bancoestado|consorcio|internacional|hsbc|bbva|coopeuch|tenpo|mach|mercado ?pago)\s+(?:de|para|a)\s+/, '');
    /* fuera números largos y RUT con su dígito verificador ("14759724-K") */
    d = d.replace(/\b\d{6,}(-[\dk])?(?=\s|$)/g, '').replace(/(^|\s)[.\-]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    return d.split(' ').slice(0, 3).join(' ') || n0;
  }
  /* nombre corto de un comercio, para recordar su categoría */
  function claveCompraBase(desc) {
    let d = norm(desc).replace(/ · cuota \d+ de \d+$/, '').replace(/ \(us\$ [\d.,]+\)$/, '').replace(/^cargo por compra en /, '').replace(/^((compra|pago|web|pos|redcompra|tbk|transbank|payu|sumup|dlocal|ebanx)[\s*:.\-]+)+/, '').replace(/^(nacional|internacional|debito|nac\.?|int\.?)\s+/, '');
    return d.replace(/\b\d{1,2}[\/\-]\d{1,2}([\/\-]\d{2,4})?\b/g, ' ').replace(/\b\d{4,}\b/g, ' ').replace(/[*#]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* clave antigua (hasta 1.0.2): se sigue leyendo para no perder lo que la persona ya enseñó */
  function claveCompraV1(desc) { return claveCompraBase(desc).split(' ').slice(0, 3).join(' ') || norm(desc); }
  /* desde 1.0.3: sin el prefijo "vd" (venta con débito) ni números de local, para que "CV 371" y "CV 52" sean el mismo comercio */
  function claveCompra(desc) {
    const d = claveCompraBase(desc).replace(/^(vd|vta\.?|venta)\s+/, '');
    const t = d.split(' ').filter(x => x && !/^\d+$/.test(x));
    return t.slice(0, 3).join(' ') || d.split(' ').slice(0, 3).join(' ') || norm(desc);
  }
  function partesNombre() { return norm(S.nombre).split(' ').filter(p => p.length > 2); }
  function esFamilia(desc) {
    const parts = partesNombre(); if (parts.length < 2) return false;
    const w = new Set(norm(desc).split(/[^a-z0-9]+/)); return parts.slice(1).some(x => w.has(x));
  }
  function esMio(desc) {
    if (!String(S.nombre || '').trim()) return false;
    const parts = partesNombre(); const d = norm(desc);
    if (!parts.length) return false;
    const w = new Set(d.split(/[^a-z0-9]+/)); const ult = d.split(/[^a-z0-9]+/).filter(Boolean).pop() || '';
    /* el banco suele cortar el final de la glosa: "CHARL" vale por "CHARLES" */
    const tiene = x => w.has(x) || d.includes(' ' + x) || d.startsWith(x) || (ult.length >= 4 && x.startsWith(ult));
    /* el primer nombre tiene que estar, más al menos un apellido: así un familiar con tus apellidos no queda como "Mía" */
    if (!tiene(parts[0])) return false;
    return parts.length === 1 || parts.slice(1).some(tiene);
  }
  /* categoría que adivino sola; null si no reconozco nada */
  function catAuto(desc) {
    /* el nombre del banco de destino no es un comercio ("Banco Falabella" no es una compra en Falabella) */
    const d = norm(desc).replace(/\b(banco|bco\.?)\s+(falabella|ripley|paris)\b/g, ' ');
    for (const [c, re] of CATS) if (re && re.test(d)) return c;
    return null;
  }
  const categoria = desc => catAuto(desc) || 'Otros';

  /* ---------- armar la revisión de un mes ---------- */
  let pend = null;

  function tipoEntradaAuto(x) {
    const d = norm(x.ej);
    if (esMio(x.ej) || isPropia(d)) return 'mio';
    if (/liquidacion capital|deposito a plazo|rescate|divisas|dividendo/.test(d)) return 'venta';
    if (/remuneracion|sueldo|liquidacion de sueldo/.test(d)) return 'sueldo';
    if (/devolucion|reembolso|reintegro|regulariza|isapre|seguro|seguros|\bvida\b|reversa/.test(d)) return 'reembolso';
    if (/linea (de )?credito|prestamo|avance|credito de consumo/.test(d)) return 'prestamo';
    if (esFamilia(x.ej)) return 'familia';
    return (isTransfer(d) && x.total >= 50000) ? 'trabajo' : 'otro';
  }
  function tipoSalidaAuto(x) {
    const d = norm(x.ej);
    if (esMio(x.ej) || isPropia(d)) return isAhorro(d) ? 'ahorro' : 'mio';
    return isDeuda(d) ? 'deuda' : isAhorro(d) ? 'ahorro' : 'gasto';
  }
  const retienePorDefecto = k => (S.clientes && S.clientes[k]) ? !!S.clientes[k].retiene : S.pago === 'retienen';

  function armar(mes, rows, elec, otros) {
    const E = Object.assign({ in: {}, out: {}, cat: {}, catc: {}, ret: {} }, elec || {});
    const R = S.reglas || {};
    const cuentas = [...new Set(rows.map(r => r.cuenta || 'Cuenta'))];
    const agrupar = (filtro, clave) => {
      const g = {};
      rows.filter(filtro).forEach(r => { const k = clave(r.desc); (g[k] = g[k] || { k, total: 0, n: 0, ej: r.desc, f0: r.fecha, f1: r.fecha }).total += Math.abs(r.monto); g[k].n++; if (r.fecha < g[k].f0) g[k].f0 = r.fecha; if (r.fecha > g[k].f1) g[k].f1 = r.fecha; });
      return Object.values(g).sort((a, b) => b.total - a.total);
    };
    const entradas = agrupar(r => r.monto > 0, contraparte).map(x => Object.assign(x, {
      tipo: E.in[x.k] || R['in:' + x.k] || tipoEntradaAuto(x),
      ret: x.k in E.ret ? !!E.ret[x.k] : retienePorDefecto(x.k)
    }));
    const salidas = agrupar(r => r.monto < 0 && revisable(r), contraparte).map(x => Object.assign(x, {
      tipo: E.out[x.k] || R['out:' + x.k] || tipoSalidaAuto(x),
      cat: E.cat[x.k] || R['cat:' + x.k] || catAuto(x.ej) || ''
    }));
    /* compras que no reconocí (o que la persona ya movió de categoría alguna vez) */
    const compras = agrupar(r => r.monto < 0 && !revisable(r), claveCompra).map(x => {
      const v1 = claveCompraV1(x.ej); const propia = E.catc[x.k] || R['catc:' + x.k] || E.catc[v1] || R['catc:' + v1];
      return Object.assign(x, { cat: propia || categoria(x.ej), tocada: !!propia });
    }).filter(x => x.tocada || x.cat === 'Otros');
    return { mes, rows, cuentas, entradas, salidas, compras, otros: otros || 0 };
  }

  /* dos grupos de filas son la misma cuenta si casi todos sus movimientos (día y monto) coinciden */
  function mismasFilas(a, b) {
    const firma = r => r.fecha.getFullYear() + '-' + r.fecha.getMonth() + '-' + r.fecha.getDate() + '|' + Math.round(r.monto);
    const [ch, gr] = a.length <= b.length ? [a, b] : [b, a]; if (!ch.length) return false;
    const cnt = {}; gr.forEach(r => { const f = firma(r); cnt[f] = (cnt[f] || 0) + 1; });
    let iguales = 0; ch.forEach(r => { const f = firma(r); if (cnt[f] > 0) { cnt[f]--; iguales++; } });
    return ch.length >= 3 ? iguales / ch.length >= 0.8 : iguales === ch.length && gr.length === ch.length;
  }

  /* recibe filas recién leídas, elige el mes y deja lista la revisión */
  function prepararRevision(rows) {
    const mesDe = r => r.mes || claveMes(r.fecha);
    const cnt = {}; rows.forEach(r => { const k = mesDe(r); cnt[k] = (cnt[k] || 0) + 1; });
    const mes = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
    const nuevas = rows.filter(r => mesDe(r) === mes);
    /* juntar con las otras cuentas ya cargadas de ese mes (si se vuelve a subir la misma cuenta, se reemplaza) */
    const previas = (pend && pend.mes === mes) ? pend.rows : ((S.movs || {})[mes] || []).map(r => Object.assign({}, r, { fecha: new Date(r.fecha) }));
    const cuentasNuevas = [...new Set(nuevas.map(r => r.cuenta))];
    /* el mismo archivo con otro nombre (o la misma cuenta bajada dos veces) no se suma dos veces */
    const grupos = {}; previas.forEach(r => (grupos[r.cuenta] = grupos[r.cuenta] || []).push(r));
    const repetidas = []; let entro = 0;
    for (const c of cuentasNuevas) {
      const filas = nuevas.filter(r => r.cuenta === c); let igual = null;
      for (const k of Object.keys(grupos)) if (mismasFilas(filas, grupos[k])) { igual = k; break; }
      if (!igual) {
        /* otro banco con el mismo nombre de archivo: se suma como cuenta aparte */
        let n = c; for (let i = 2; grupos[n]; i++) n = c + ' (' + i + ')';
        filas.forEach(r => r.cuenta = n); grupos[n] = filas; entro++;
      }
      else if (igual === c) { grupos[c] = filas; entro++; }
      else if (filas.length > grupos[igual].length) { delete grupos[igual]; grupos[c] = filas; entro++; repetidas.push({ nueva: igual, ya: c }); }
      else repetidas.push({ nueva: c, ya: igual });
    }
    if (!entro) return { repetidas, mes };
    const del = [].concat(...Object.values(grupos));
    const elec = (pend && pend.mes === mes) ? eleccionesDe(pend) : (S.meses[mes] || {}).elec;
    pend = armar(mes, del, elec, Object.keys(cnt).length - 1);
    pend.repetidas = repetidas;
    return pend;
  }
  function eleccionesDe(p) {
    const e = { in: {}, out: {}, cat: {}, catc: {}, ret: {} };
    p.entradas.forEach(x => { e.in[x.k] = x.tipo; if (x.tipo === 'trabajo') e.ret[x.k] = !!x.ret; });
    p.salidas.forEach(x => { e.out[x.k] = x.tipo; if (x.cat) e.cat[x.k] = x.cat; });
    p.compras.forEach(x => { if (x.tocada) e.catc[x.k] = x.cat; });
    return e;
  }

  /* clasifica una fila según lo elegido en la revisión */
  function clasificar(r, idx) {
    const d = norm(r.desc);
    if (r.monto > 0) {
      const k = contraparte(r.desc), e = idx.e.get(k);
      return { k, sentido: 'in', tipo: (e && e.tipo) || 'otro', ret: !!(e && e.ret), cat: '' };
    }
    if (revisable(r)) {
      const k = contraparte(r.desc), g = idx.s.get(k);
      const tipo = (g && g.tipo) || (isDeuda(d) ? 'deuda' : 'gasto');
      return { k, sentido: 'out', revisable: true, tipo, cat: tipo === 'gasto' ? ((g && g.cat) || SIN_CAT) : '' };
    }
    const c = idx.c.get(claveCompra(r.desc));
    return { k: claveCompra(r.desc), sentido: 'out', tipo: 'gasto', cat: (c && c.cat) || categoria(r.desc) };
  }
  const indices = p => ({ e: new Map(p.entradas.map(x => [x.k, x])), s: new Map(p.salidas.map(x => [x.k, x])), c: new Map(p.compras.map(x => [x.k, x])) });

  function resumir(p) {
    const idx = indices(p);
    let trabajo = 0, trabajoRet = 0, sueldo = 0, otros = 0, gasto = 0, tarjeta = 0, ahorro = 0, prestamo = 0, mioIn = 0;
    const cats = {}, tin = {}, tout = {};
    const iso = f => { const x = f instanceof Date ? f : new Date(f); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const addT = (o, c, r) => { const g = (o[c.k] = o[c.k] || { k: c.k, tipo: c.tipo, cat: c.cat, ret: c.ret, total: 0, items: [] }); g.total += Math.abs(r.monto); g.items.push([iso(r.fecha), r.desc, Math.abs(r.monto)]); };
    p.rows.forEach(r => {
      const c = clasificar(r, idx);
      if (c.sentido === 'in') {
        addT(tin, c, r);
        if (c.tipo === 'mio') mioIn += r.monto;
        else if (c.tipo === 'trabajo') { trabajo += r.monto; if (c.ret) trabajoRet += r.monto; }
        else if (c.tipo === 'sueldo') sueldo += r.monto;
        else if (OTROS_IN.includes(c.tipo)) otros += r.monto;
        else if (c.tipo === 'prestamo') prestamo += r.monto;
        return;
      }
      const a = -r.monto;
      if (c.revisable) addT(tout, c, r);
      if (c.tipo === 'deuda') { tarjeta += a; return; }
      if (c.tipo === 'ahorro') { ahorro += a; return; }
      if (c.tipo !== 'gasto') return;
      (cats[c.cat] = cats[c.cat] || { total: 0, items: [] }).total += a; cats[c.cat].items.push([r.desc, a]);
      gasto += a;
    });
    const ord = o => Object.values(o).sort((x, y) => y.total - x.total);
    const t = tasa(p.mes.slice(0, 4)), trabajoSin = trabajo - trabajoRet;
    return {
      trabajo, trabajoRet, trabajoSin, sueldo, otros: otros + sueldo, soloOtros: otros, gasto, tarjeta, ahorro, prestamo, cats,
      n: p.rows.length, tin: ord(tin), tout: ord(tout), mioIn, tasa: t, reserva: Math.round(trabajoSin * t / 100)
    };
  }

  function guardarMes(p) {
    S.movs = S.movs || {};
    S.movs[p.mes] = p.rows.map(r => Object.assign({ fecha: (r.fecha instanceof Date ? r.fecha : new Date(r.fecha)).toISOString(), desc: r.desc, monto: r.monto, cuenta: r.cuenta || 'Cuenta' }, r.tc ? { tc: 1 } : {}));
    S.meses[p.mes] = Object.assign(resumir(p), { cuentas: p.cuentas || [], elec: eleccionesDe(p) });
  }
  /* guarda lo revisado y recuerda las respuestas para la próxima vez */
  function confirmarMes() {
    const p = pend; if (!p) return null;
    p.entradas.forEach(e => { S.reglas['in:' + e.k] = e.tipo; if (e.tipo === 'trabajo') S.clientes[e.k] = { retiene: !!e.ret }; });
    p.salidas.forEach(e => { S.reglas['out:' + e.k] = e.tipo; if (e.tipo === 'gasto' && e.cat) S.reglas['cat:' + e.k] = e.cat; });
    p.compras.forEach(e => { if (e.tocada) S.reglas['catc:' + e.k] = e.cat; });
    guardarMes(p); S.sel = p.mes; guardar();
    pend = null; return p.mes;
  }
  const filasDe = mes => ((S.movs || {})[mes] || []).map(r => Object.assign({}, r, { fecha: new Date(r.fecha) }));
  /* vuelve a abrir un mes ya guardado para corregirlo */
  function reabrir(mes) {
    const rows = filasDe(mes); if (!rows.length) return null;
    pend = armar(mes, rows, (S.meses[mes] || {}).elec, 0); pend.corrigiendo = true;
    return pend;
  }
  function borrarMes(mes) {
    delete S.meses[mes]; if (S.movs) delete S.movs[mes];
    const ks = Object.keys(S.meses).sort(); S.sel = ks.length ? ks[ks.length - 1] : null;
    guardar();
  }
  /* recalcula todos los meses guardados (por ejemplo, al cambiar quién te retiene) */
  function recalcular() {
    for (const mes of Object.keys(S.meses)) {
      const rows = filasDe(mes); if (!rows.length) continue;
      const elec = Object.assign({ in: {}, out: {}, cat: {}, catc: {}, ret: {} }, S.meses[mes].elec || {});
      for (const k of Object.keys(elec.in)) if (elec.in[k] === 'trabajo' && S.clientes[k]) elec.ret[k] = !!S.clientes[k].retiene;
      guardarMes(armar(mes, rows, elec, 0));
    }
    guardar();
  }
  function fijarRetiene(k, v) { S.clientes[k] = { retiene: !!v }; recalcular(); }
  function fijarPago(v) {
    S.pago = v;
    if (v !== 'mixto') { for (const k of Object.keys(S.clientes)) S.clientes[k].retiene = v === 'retienen'; if (pend) pend.entradas.forEach(e => e.ret = v === 'retienen'); }
    recalcular();
  }

  /* ---------- leer archivos subidos ---------- */
  async function pedirDolar(nombre) {
    for (let i = 0; i < 3; i++) {
      const t = await pedirTexto(i ? 'Escribe solo el número, por ejemplo 950' : 'Esta tarjeta está en dólares', {
        boton: 'Usar ese valor', valor: S.dolar ? String(S.dolar) : '', placeholder: 'Ej.: 950',
        ayuda: nombre + '. Para sumar estas compras a tu mes las paso a pesos. Escribe a cuántos pesos pagaste (o vas a pagar) cada dólar. Es una estimación: el valor exacto lo fija tu banco el día que pagas.'
      });
      if (t == null) return null;
      const v = parseFloat(String(t).replace(/[^\d,.]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.'));
      if (v >= 100 && v <= 5000) { S.dolar = v; return v; }
    }
    return null;
  }
  async function procesar(files) {
    const todas = [], malos = [], vacias = [];
    for (const f of files) {
      const esPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
      try {
        let rows = esPdf ? await leerPdf(f) : await leerArchivo(f);
        if (rows && rows.tc) {
          if (!rows.length && rows.tc.vacia) { vacias.push(f.name); continue; }
          if (!rows.length) { const er = new Error('tarjeta'); er.tarjeta = true; throw er; }
          if (rows.tc.usd) {
            const v = await pedirDolar(f.name); if (!v) { const er = new Error('dolar'); er.dolar = true; throw er; }
            const us = x => 'US$ ' + Math.abs(x).toFixed(2).replace('.', ',');
            rows = rows.map(r => Object.assign({}, r, { monto: Math.round(r.usd * v), desc: r.desc + ' (' + us(r.usd) + ')' }));
          }
        }
        if (!rows || !rows.length) throw 0;
        const cuenta = f.name.replace(/\.[^.]+$/, ''); rows.forEach(r => r.cuenta = cuenta); todas.push(...rows);
      } catch (e) { malos.push({ n: f.name, pdf: esPdf, clave: e && e.clave, tarjeta: e && e.tarjeta, dolar: e && e.dolar }); }
    }
    const sinMov = vacias.length ? 'El estado de cuenta «' + vacias.join('», «') + '» no trae movimientos en ese período: no hay nada que sumar.' : '';
    const MAL_TARJETA = 'Ese archivo es de una tarjeta de crédito, pero no pude leer sus movimientos. Mi CFO lee el estado de cuenta mensual de la tarjeta (nacional o internacional), en PDF o Excel. Los "movimientos no facturados" no sirven: espera el estado de cuenta del mes.';
    if (!todas.length) {
      const pdf = malos.some(x => x.pdf);
      return {
        ok: false, error: malos.some(x => x.tarjeta) ? MAL_TARJETA
          : malos.some(x => x.dolar) ? 'No sumé la tarjeta en dólares porque faltó el valor del dólar. Vuelve a subirla cuando lo tengas.'
          : sinMov ? sinMov
          : malos.some(x => x.clave) ? 'Ese PDF tiene clave y no pude abrirlo. Vuelve a subirlo y escribe la clave, o descarga la cartola en Excel.'
          : pdf ? 'No pude leer los movimientos de ese PDF. Si es una foto o un escaneo no puedo leerlo; prueba descargando la cartola en Excel desde la web de tu banco.'
            : 'No pude encontrar los movimientos en ese archivo. ¿Es la cartola de tu cuenta o el estado de cuenta de tu tarjeta, con columnas de fecha, descripción y montos?'
      };
    }
    const r = prepararRevision(todas);
    const rep = (r.repetidas || []).map(x => '«' + x.nueva + '» trae los mismos movimientos que «' + x.ya + '»');
    if (!r.rows) return { ok: false, error: rep.join('. ') + ', que ya está en ' + mlabel(r.mes) + '. No lo sumé dos veces.' };
    const avisos = [];
    if (rep.length) avisos.push(rep.join('. ') + '. Lo conté una sola vez.');

    if (sinMov) avisos.push(sinMov);
    if (malos.some(x => x.tarjeta)) avisos.push('No pude leer el archivo de tarjeta de crédito (' + malos.filter(x => x.tarjeta).map(x => x.n).join(', ') + '): sirve el estado de cuenta mensual, no los movimientos no facturados.');
    if (malos.some(x => x.dolar)) avisos.push('No sumé la tarjeta en dólares (' + malos.filter(x => x.dolar).map(x => x.n).join(', ') + ') porque faltó el valor del dólar.');
    const otrosMalos = malos.filter(x => !x.tarjeta && !x.dolar);
    if (otrosMalos.length) avisos.push('No pude leer: ' + otrosMalos.map(x => x.n).join(', '));
    return { ok: true, aviso: avisos.join(' ') };
  }

  /* ---------- presupuesto ---------- */
  const mesesOrdenados = () => Object.keys(S.meses).sort();
  /* promedio de una categoría en los otros meses guardados */
  function promedioCat(cat, mesActual) {
    const ks = mesesOrdenados().filter(k => k !== mesActual); if (!ks.length) return 0;
    return ks.reduce((t, k) => t + ((S.meses[k].cats[cat] || {}).total || 0), 0) / ks.length;
  }
  /* si la persona definió presupuesto, se usa ese; si no, su promedio de los otros meses */
  function presupuestoDe(cat, mesActual) {
    if (hayPresupuesto()) { const p = +(S.presupuesto || {})[cat] || 0; return { v: p, tipo: p ? 'presupuesto' : null }; }
    const pr = promedioCat(cat, mesActual);
    return pr > 0 ? { v: Math.round(pr), tipo: 'promedio' } : { v: 0, tipo: null };
  }
  const hayPresupuesto = () => Object.values(S.presupuesto || {}).some(v => +v > 0);

  /* ---------- exportar a Excel ---------- */
  function hoja(XLSX, aoa, anchos) { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = anchos.map(w => ({ wch: w })); return ws; }
  async function libro(nombre, hojas) {
    const XLSX = await cargarXlsx(); const wb = XLSX.utils.book_new();
    hojas.forEach(([t, aoa, anchos]) => XLSX.utils.book_append_sheet(wb, hoja(XLSX, aoa, anchos), t));
    const datos = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    descargar(nombre, datos, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  async function exportarMes(mes) {
    const m = S.meses[mes]; if (!m) return;
    const p = armar(mes, filasDe(mes), m.elec, 0), idx = indices(p);
    const queda = m.trabajo + m.otros - m.gasto;
    const resumen = [['Mi CFO · ' + cap(mlabel(mes))], [],
      ['Entró por tu trabajo', m.trabajo], ['Sueldo', m.sueldo], ['Otros ingresos', m.soloOtros], ['Total que entró', m.trabajo + m.otros],
      ['Gastaste', m.gasto], ['Te quedó', queda], [],
      ['Trabajo pagado sin retención', m.trabajoSin], ['Tasa de retención del año (%)', m.tasa], ['Aparta para impuestos (estimación)', m.reserva], ['Libre de verdad', queda - m.reserva], [],
      ['Ahorraste o invertiste', m.ahorro], ['Pagaste tarjetas y créditos', m.tarjeta], ['Préstamos recibidos', m.prestamo], [],
      ['Es una estimación para ordenarte, no una declaración de impuestos.']];
    const cats = [['Categoría', 'Presupuesto o promedio', 'Real', 'Diferencia']];
    Object.entries(m.cats).sort((a, b) => b[1].total - a[1].total).forEach(([c, v]) => { const pr = presupuestoDe(c, mes); cats.push([c, pr.v || '', v.total, pr.v ? pr.v - v.total : '']); });
    cats.push(['Total', '', m.gasto, '']);
    const movs = [['Fecha', 'Descripción', 'Monto', 'Cuenta', 'Qué es', 'Categoría']];
    p.rows.slice().sort((a, b) => a.fecha - b.fecha).forEach(r => {
      const c = clasificar(r, idx); const T = c.sentido === 'in' ? TIN : TOUT;
      movs.push([r.fecha.toLocaleDateString('es-CL'), r.desc, r.monto, r.cuenta || '', (T[c.tipo] || { l: c.tipo }).l, c.cat || '']);
    });
    await libro('mi-cfo-' + mes + '.xlsx', [['Resumen', resumen, [38, 16]], ['Categorías', cats, [30, 22, 14, 14]], ['Movimientos', movs, [12, 52, 14, 22, 20, 28]]]);
  }
  function totalesAnio(anio) {
    const ms = mesesOrdenados().filter(k => k.startsWith(anio + '-'));
    const T = ms.reduce((t, k) => { const m = S.meses[k]; t.tr += m.trabajo; t.ot += m.otros; t.g += m.gasto; t.res += m.reserva || 0; t.ah += m.ahorro || 0; return t; }, { tr: 0, ot: 0, g: 0, res: 0, ah: 0 });
    return { ms, T };
  }
  async function exportarAnio(anio) {
    const { ms, T } = totalesAnio(anio); if (!ms.length) return;
    const a = [['Mi CFO · ' + anio], [], ['Mes', 'Trabajo', 'Otros ingresos', 'Gastos', 'Te quedó', 'Apartar para impuestos', 'Libre de verdad', 'Ahorro']];
    ms.forEach(k => { const m = S.meses[k], q = m.trabajo + m.otros - m.gasto; a.push([cap(MES[+k.slice(5) - 1]), m.trabajo, m.otros, m.gasto, q, m.reserva, q - m.reserva, m.ahorro]); });
    a.push(['Total', T.tr, T.ot, T.g, T.tr + T.ot - T.g, T.res, T.tr + T.ot - T.g - T.res, T.ah]);
    a.push([], ['Es una estimación para ordenarte, no una declaración de impuestos.']);
    const nombres = [...new Set(ms.flatMap(k => Object.keys(S.meses[k].cats)))];
    const c = [['Categoría', ...ms.map(k => cap(mshort(k))), 'Total']];
    nombres.map(n => [n, ...ms.map(k => (S.meses[k].cats[n] || {}).total || 0)]).map(f => [...f, f.slice(1).reduce((x, y) => x + y, 0)]).sort((x, y) => y[y.length - 1] - x[x.length - 1]).forEach(f => c.push(f));
    await libro('mi-cfo-' + anio + '.xlsx', [['Año', a, [14, 14, 16, 14, 14, 24, 16, 14]], ['Categorías por mes', c, [30, ...ms.map(() => 12), 14]]]);
  }

  /* ---------- ejemplo (datos ficticios) ---------- */
  function demoFilas(atras, variante) {
    const m = new Date(); m.setDate(1); m.setMonth(m.getMonth() - atras);
    const d = n => new Date(m.getFullYear(), m.getMonth(), n);
    const v = variante || 0;
    const L = [[1, 'Transf. para Marta Rojas Diaz', -520000], [2, 'Transf. de Centro Clinico Alameda SpA', 640000 + v * 40000], [3, 'PAYU UBER EATS SANTIAGO', -18990 - v * 4000], [4, 'Compra JUMBO LA REINA', -62340 - v * 9000], [5, 'Transf. de Rodrigo Vera Muñoz', 45000], [5, 'Transf. de Rodrigo Vera Muñoz', 45000], [6, 'NETFLIX.COM', -9990], [7, 'COPEC LAS CONDES', -35000 + v * 5000], [8, 'Transf. de Consultora Norte Ltda', 820000 - v * 60000], [9, 'Transf para Pago Tarjeta CMR', -450000 + v * 70000], [10, 'Farmacia Cruz Verde', -21400], [11, 'Transf. para Ana Maria Soto', -300000], [12, 'ENEL DISTRIBUCION', -38700 - v * 3000], [12, 'Transf. de Rodrigo Vera Muñoz', 45000], [13, 'Compra LA CASA DEL TE', -12500], [14, 'MP MERCADOLIBRE', -54990 + v * 12000], [15, 'Transf. para Javiera Lagos', -120000], [16, 'Transf. de Carolina Pizarro', 35000], [18, 'SPOTIFY', -6990], [19, 'Transf. de Rodrigo Vera Muñoz', 45000], [20, 'Supermercado Lider', -48200 - v * 6000], [21, 'Compra VETERINARIA PATITAS', -27000 * (v ? 0 : 1)], [22, 'Transf. de Centro Clinico Alameda SpA', 640000], [23, 'UBER TRIP', -8700], [24, 'Devolucion compra Falabella', 19990], [25, 'Gastos comunes Edificio', -95000], [26, 'ENTEL PCS', -23990], [27, 'CARGO INT SOBREGIRO', -1200], [28, 'OPENAI CHATGPT', -19600]];
    return L.filter(x => x[2]).map(([n, desc, monto]) => ({ fecha: d(n), desc, monto, cuenta: 'Cuenta de ejemplo' }));
  }
  /* carga dos meses ya revisados y deja el último listo para revisar */
  function cargarDemo() {
    if (!S.nombre) S.nombre = 'Ana María Soto';
    const R = { 'cat:marta rojas diaz': 'Vivienda', 'cat:javiera lagos': 'Trabajo', 'in:centro clinico alameda': 'trabajo', 'in:consultora norte ltda': 'trabajo', 'in:rodrigo vera munoz': 'trabajo' };
    for (const k in R) if (!(k in S.reglas)) S.reglas[k] = R[k];
    if (!S.clientes['centro clinico alameda']) S.clientes['centro clinico alameda'] = { retiene: true };
    if (!S.clientes['consultora norte ltda']) S.clientes['consultora norte ltda'] = { retiene: true };
    [3, 2].forEach((atras, i) => { pend = null; prepararRevision(demoFilas(atras, i + 1)); guardarMes(pend); });
    pend = null; delete S.reglas['cat:marta rojas diaz'];
    return prepararRevision(demoFilas(1, 0));
  }

  return {
    MES, fmt, mlabel, mshort, norm, cap, pct, tasa, parseAmt, estadoNuevo,
    CATS: CAT_NOMBRES, CAT_AYUDA, SIN_CAT, TIN, TOUT,
    get pend() { return pend; }, cancelar() { pend = null; },
    procesar, prepararRevision, resumir, confirmarMes, reabrir, borrarMes, recalcular, fijarRetiene, fijarPago,
    mesesOrdenados, presupuestoDe, promedioCat, hayPresupuesto, totalesAnio, exportarMes, exportarAnio, cargarDemo,
    _interno: { readRows, contraparte, claveCompra, categoria, catAuto, parseDate, leerArchivo, leerPdf, leerTarjeta, esMio, lineasPdf }
  };
})();
