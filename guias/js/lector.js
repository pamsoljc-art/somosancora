/* Lector de guías de estudio · Somos Áncora
 * Pantallas: activar, mis guías, leer. Botón imprimir con marca de agua.
 * El contenido viene cifrado; solo se abre con la llave que entrega la clave activa.
 */
(() => {
  let CATALOGO = []; // viene de contenido/catalogo.json (títulos, sin contenido)
  const app = document.getElementById('app');
  const impresion = document.getElementById('impresion');
  let licencias = [];
  let abierta = null; // { id, titulo, serie, cuerpo }
  let cssImpresion = null;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const llaveDe = (n) => { for (const l of licencias) if (!l.vencida && l.llaves && l.llaves[n]) return l; return null; };
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  function barra(extra) {
    return `<header class="barra"><div class="barra-in">
      <a class="marca-sa" href="#" data-ir="inicio">Somos Áncora<small>Guías de estudio</small></a>
      <span class="esp"></span>${extra || ''}</div></header>`;
  }

  // ---------- Activar ----------
  function vistaActivar(msg) {
    const p = Licencia.persona() || {};
    const prueba = Licencia.MODO === 'demo'
      ? `<div class="aviso-prueba">Modo de prueba. Claves de prueba: ${Licencia.CLAVES_DEMO.map((c) => `<code>${c}</code>`).join(', ')}.</div>` : '';
    app.innerHTML = barra() + `<main class="contenedor">
      <h1 class="titulo">Tus guías de estudio</h1>
      <p class="bajada">Escribe la clave que te llegó por correo al comprar. Se activa una sola vez en este computador y después funciona sin internet.</p>
      <div class="activar">
        <form class="tarjeta" id="f-activar" novalidate>
          <h2>Activar mi clave</h2>
          <label class="campo"><span>Nombre y apellido</span><input id="i-nombre" autocomplete="name" value="${esc(p.nombre || '')}" required></label>
          <label class="campo"><span>Correo</span><input id="i-correo" type="email" autocomplete="email" value="${esc(p.correo || '')}" required>
            <small>Tu nombre y correo aparecen como marca de agua cuando imprimes. Quedan solo en este computador.</small></label>
          <label class="campo"><span>Clave</span><input id="i-clave" class="clave" placeholder="GE-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" required></label>
          ${msg ? `<div class="error" role="alert">${msg}</div>` : ''}
          ${prueba}
          <div style="margin-top:20px"><button class="btn" type="submit">Activar</button></div>
        </form>
        <section>
          <h2 style="font-family:Forum,serif;font-weight:400;font-size:21px;margin:0">Cómo se usa</h2>
          <ol class="pasos">
            <li><b>Activa tu clave</b>Una clave sirve en un computador. Si cambias de computador, la liberas en el antiguo y la activas en el nuevo.</li>
            <li><b>Lee con tu libro al lado</b>Cada idea lleva la página de la edición de referencia, para que la encuentres y la cites.</li>
            <li><b>Imprime para anotar</b>El botón Imprimir saca la guía con márgenes amplios y una columna para tus notas. Cada hoja lleva tu nombre.</li>
          </ol>
          <p class="privado">Las guías no reemplazan la lectura de los textos. Son para uso personal: no se pueden copiar ni compartir.</p>
        </section>
      </div></main>`;
    document.getElementById('f-activar').addEventListener('submit', async (e) => {
      e.preventDefault();
      const per = Licencia.guardarPersona(document.getElementById('i-nombre').value, document.getElementById('i-correo').value);
      if (!per.ok) return vistaActivar(per.motivo);
      await activarClave(document.getElementById('i-clave').value, vistaActivar);
    });
  }

  async function activarClave(texto, siError, mover) {
    const r = await Licencia.activar(texto, { mover });
    if (r.ok) { licencias = await Licencia.vigentes(); return vistaBiblioteca(`Clave activada: ${esc(r.nombre)}.`); }
    if (r.ocupada) return confirmarMover(texto, r.motivo, siError);
    return siError(esc(r.motivo));
  }

  function confirmarMover(texto, motivo, siError) {
    const v = document.createElement('div');
    v.className = 'velo';
    v.innerHTML = `<div class="tarjeta" role="dialog" aria-modal="true"><h2>Esta clave está en otro computador</h2>
      <p>${esc(motivo)}</p><p class="privado">Si ya no usas el otro computador, puedes moverla aquí. Cada clave permite 3 cambios en 12 meses.</p>
      <div class="acciones"><button class="btn sec" data-a="no">Cancelar</button><button class="btn" data-a="si">Mover aquí</button></div></div>`;
    document.body.appendChild(v);
    v.addEventListener('click', async (e) => {
      const a = e.target.dataset.a; if (!a) return;
      v.remove();
      if (a === 'si') await activarClave(texto, siError, true);
    });
  }

  // ---------- Mis guías ----------
  function vistaBiblioteca(aviso, error) {
    const p = Licencia.persona() || {};
    // Agrupa por colección. Primero las colecciones donde la persona tiene alguna guía.
    const colecciones = [];
    for (const g of CATALOGO) {
      let c = colecciones.find((x) => x.nombre === g.coleccion);
      if (!c) { c = { nombre: g.coleccion, guias: [] }; colecciones.push(c); }
      c.guias.push(g);
    }
    colecciones.sort((a, b) => Number(b.guias.some((g) => llaveDe(g.id))) - Number(a.guias.some((g) => llaveDe(g.id))));
    const tarjetas = colecciones.map((c) => `<section class="coleccion"><h2 class="col-tit">${esc(c.nombre)}</h2>
      <div class="estantes">${c.guias.map((g, i) => {
        const lic = llaveDe(g.id);
        return `<article class="guia-t${lic ? '' : ' bloqueada'}">
        <span class="num">Guía ${i + 1} de ${c.guias.length}</span>
        <h3>${esc(g.titulo)}</h3><p>${esc(g.autor)}, ${esc(g.anio)}. ${esc(g.referencia)}.</p>
        <div class="pie">${lic
          ? `<button class="btn" data-leer="${esc(g.id)}">Leer</button><button class="btn sec" data-imprimir="${esc(g.id)}">Imprimir</button>`
          : `<span class="etiqueta">No incluida en tus claves</span>`}</div></article>`;
      }).join('')}</div></section>`).join('') || '<p class="bajada">No pudimos cargar la lista de guías. Revisa tu conexión.</p>';
    const filas = licencias.map((l) => `<div class="fila-lic"><span><b>${esc(Licencia.nombreDe(l.guias || []))}</b>${l.vencida ? ' · necesita internet para renovarse' : ''}</span>
      <code>${esc(Licencia.corta(l.clave))}</code><span class="esp"></span>
      <button class="enlace" data-liberar="${esc(l.clave)}">Liberar en este computador</button></div>`).join('');
    app.innerHTML = barra(`<span class="oculto-movil" style="font-size:14px;color:var(--suave)">${esc(p.nombre || '')}</span>`) + `<main class="contenedor">
      <h1 class="titulo">Mis guías</h1>
      <p class="bajada">Las guías que compraste, ordenadas por colección. Cada guía indica la edición de referencia para leer con el libro al lado.</p>
      ${aviso ? `<div class="aviso-prueba" role="status" style="margin:0 0 20px">${aviso}</div>` : ''}
      ${error ? `<div class="error" role="alert" style="margin:0 0 20px">${error}</div>` : ''}
      ${tarjetas}
      <section class="licencias"><h2>Mis claves</h2>${filas}
        <form class="agregar" id="f-agregar"><label class="campo"><span>¿Compraste otra guía? Agrega su clave</span>
          <input id="i-otra" class="clave" placeholder="GE-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false"></label>
          <button class="btn sec" type="submit">Agregar</button></form>
        <p class="privado" style="margin-top:16px">Marca de agua al imprimir: ${esc(p.nombre || '')} · ${esc(p.correo || '')}. <button class="enlace" data-ir="persona">Corregir mis datos</button></p>
      </section></main>`;
    document.getElementById('f-agregar').addEventListener('submit', async (e) => {
      e.preventDefault();
      await activarClave(document.getElementById('i-otra').value, (m) => vistaBiblioteca(null, m));
    });
  }

  function vistaPersona() {
    const p = Licencia.persona() || {};
    const v = document.createElement('div');
    v.className = 'velo';
    v.innerHTML = `<form class="tarjeta" role="dialog" aria-modal="true"><h2>Mis datos para la marca de agua</h2>
      <label class="campo"><span>Nombre y apellido</span><input id="p-nombre" value="${esc(p.nombre || '')}"></label>
      <label class="campo"><span>Correo</span><input id="p-correo" type="email" value="${esc(p.correo || '')}"></label>
      <p class="privado">La clave de la compra se imprime siempre junto a tus datos.</p>
      <div id="p-err"></div>
      <div class="acciones"><button class="btn sec" type="button" data-a="no">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`;
    document.body.appendChild(v);
    v.querySelector('[data-a=no]').onclick = () => v.remove();
    v.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const r = Licencia.guardarPersona(v.querySelector('#p-nombre').value, v.querySelector('#p-correo').value);
      if (!r.ok) { v.querySelector('#p-err').innerHTML = `<div class="error">${esc(r.motivo)}</div>`; return; }
      v.remove(); vistaBiblioteca('Datos guardados.');
    };
  }

  // ---------- Abrir y leer ----------
  async function abrir(id) {
    const lic = llaveDe(id);
    if (!lic) throw new Error('Esta guía no está incluida en tus claves.');
    const resp = await fetch(`contenido/${encodeURIComponent(id)}.json`, {});
    if (!resp.ok) throw new Error('No pudimos cargar la guía. Revisa tu conexión.');
    const sobre = await resp.json();
    const llave = await crypto.subtle.importKey('raw', b64(lic.llaves[id]), 'AES-GCM', false, ['decrypt']);
    const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(sobre.iv) }, llave, b64(sobre.datos));
    const g = JSON.parse(new TextDecoder().decode(plano));
    g.id = id;
    g.licencia = lic;
    return g;
  }

  function marcaTexto(lic) {
    const p = Licencia.persona() || {};
    return `${p.nombre || ''} · ${p.correo || ''} · ${Licencia.corta(lic.clave)}`;
  }

  async function vistaLeer(id) {
    impresion.innerHTML = '';
    try { abierta = await abrir(id); } catch (e) { return vistaBiblioteca(null, esc(e.message || 'No pudimos abrir la guía.')); }
    const m = esc(marcaTexto(abierta.licencia));
    let agua = '';
    for (let i = 0; i < 14; i++) agua += `<div style="top:${(i * 17) % 100}%;left:${((i * 37) % 90) - 10}%">${m}</div>`;
    app.innerHTML = barra(`<button class="btn sec chico" data-ir="inicio">Mis guías</button>
      <button class="btn sec chico oculto-movil" data-letra>Letra más grande</button>
      <button class="btn chico" data-imprimir="${esc(id)}">Imprimir</button>`) +
      `<div class="agua" aria-hidden="true">${agua}</div><article class="lectura" id="lectura">${abierta.cuerpo}</article>`;
    window.scrollTo(0, 0);
  }

  // ---------- Imprimir ----------
  async function prepararImpresion(g) {
    if (!cssImpresion) {
      const r = await fetch('contenido/impresion.css', {});
      cssImpresion = (await r.text()).replace(/@font-face\{[^}]*\}\n?/g, '');
    }
    const p = Licencia.persona() || {};
    const corta = Licencia.corta(g.licencia.clave);
    const lic = `Uso personal de ${p.nombre} · ${p.correo} · ${corta}. No se puede copiar ni compartir.`;
    const q = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const css = cssImpresion.replace('__SERIE__', q(g.serie)).replace('__LICENCIA__', q(lic));
    let est = document.getElementById('estilo-impresion');
    if (!est) { est = document.createElement('style'); est.id = 'estilo-impresion'; document.head.appendChild(est); }
    est.textContent = `@media print{${css}}`;
    impresion.innerHTML = `<div class="notas"><span>MIS NOTAS</span></div><div class="marca">${esc(p.nombre)} · ${esc(p.correo)} · ${esc(corta)}</div>${g.cuerpo}`;
    document.title = `${g.titulo} · ${p.nombre}`;
  }

  async function imprimir(id) {
    try {
      const g = abierta && abierta.id === id ? abierta : await abrir(id);
      await prepararImpresion(g);
      await document.fonts.ready;
      window.print();
    } catch (e) { vistaBiblioteca(null, esc(e.message || 'No pudimos preparar la impresión.')); }
  }
  // Si la persona imprime desde el menú del navegador, igual sale con su marca.
  window.addEventListener('beforeprint', () => { if (abierta && !impresion.innerHTML) prepararImpresion(abierta); });
  window.addEventListener('afterprint', () => { document.title = 'Guías de estudio · Somos Áncora'; });

  // ---------- Navegación ----------
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-ir],[data-leer],[data-imprimir],[data-liberar],[data-letra]');
    if (!t) return;
    e.preventDefault();
    if (t.dataset.ir === 'inicio') { abierta = null; impresion.innerHTML = ''; return iniciar(); }
    if (t.dataset.ir === 'persona') return vistaPersona();
    if (t.dataset.leer) return vistaLeer(t.dataset.leer);
    if (t.dataset.imprimir) return imprimir(t.dataset.imprimir);
    if (t.hasAttribute('data-letra')) { document.getElementById('lectura').classList.toggle('grande'); return; }
    if (t.dataset.liberar) {
      if (!confirm('¿Liberar esta clave en este computador? Podrás activarla en otro.')) return;
      const r = await Licencia.liberar(t.dataset.liberar);
      licencias = await Licencia.vigentes();
      if (!licencias.length) return vistaActivar(r.ok ? null : esc(r.motivo));
      return vistaBiblioteca(r.ok ? 'Clave liberada.' : null, r.ok ? null : esc(r.motivo));
    }
  });
  document.addEventListener('copy', (e) => { if (e.target.closest && e.target.closest('.lectura')) e.preventDefault(); });

  async function cargarCatalogo() {
    if (CATALOGO.length) return;
    try { const r = await fetch('contenido/catalogo.json', {}); CATALOGO = (await r.json()).guias || []; } catch (_e) { CATALOGO = []; }
  }

  async function iniciar() {
    await cargarCatalogo();
    licencias = await Licencia.vigentes();
    if (!licencias.length || !Licencia.persona()) return vistaActivar();
    vistaBiblioteca();
  }
  iniciar();
})();
