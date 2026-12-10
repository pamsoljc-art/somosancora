/* Carrito de Somos Áncora: pagos únicos de Mi consulta, Mi CFO y Guías.
   La página solo guarda qué productos elegiste; el precio final lo calcula el servicio de claves. */
(()=>{
const API='https://ancora-licencias.pamsoljc.workers.dev';
// Compra de prueba con las ventas cerradas: ?prueba=<llave> (solo la conoce Pamela).
const T=(()=>{try{const q=new URLSearchParams(location.search).get('prueba');if(q)sessionStorage.setItem('sa_prueba',q);return sessionStorage.getItem('sa_prueba')||''}catch(e){return''}})();
const K='sa_carrito',fmt=n=>'$'+Math.round(n).toLocaleString('es-CL').replace(/,/g,'.');
const GUIAS={'freud-narcisismo':'Introducción del narcisismo','freud-pulsiones':'Pulsiones y destinos de pulsión','freud-represion':'La represión'};
// Precios mientras responde el servicio (se reemplazan por los vigentes).
let ABIERTO=false; // ventas cerradas hasta que el servicio diga lo contrario
let PV={MC:{precio:39990,normal:54990,lanzamiento:true},CF:{precio:14990,normal:19990,lanzamiento:true,conMC:10000},G1:{precio:9990},G3:{precio:24990}};
const leer=()=>{try{const c=JSON.parse(localStorage.getItem(K));return Array.isArray(c)?c.filter(x=>typeof x==='string'):[]}catch(e){return[]}};
const guardar=c=>{localStorage.setItem(K,JSON.stringify(c));pintar()};
function normalizar(c){let l=[...new Set(c)];if(l.includes('G3'))l=l.filter(x=>!x.startsWith('G1:'));
 if(l.filter(x=>x.startsWith('G1:')).length===3)l=l.filter(x=>!x.startsWith('G1:')).concat('G3');return l}
function lineas(c){const conMC=c.includes('MC');return c.map(id=>{
 if(id==='MC')return{id,nombre:'Mi consulta',detalle:PV.MC.lanzamiento?'Escritorio · precio de lanzamiento':'Escritorio · pago único',precio:PV.MC.precio,antes:PV.MC.lanzamiento?PV.MC.normal:0};
 if(id==='CF')return conMC?{id,nombre:'Mi CFO',detalle:'Junto con Mi consulta',precio:PV.CF.conMC,antes:PV.CF.normal}:{id,nombre:'Mi CFO',detalle:PV.CF.lanzamiento?'Precio fundador':'Pago único',precio:PV.CF.precio,antes:PV.CF.lanzamiento?PV.CF.normal:0};
 if(id==='G3')return{id,nombre:'Pack de 3 guías',detalle:'Freud 1914–1915',precio:PV.G3.precio,antes:0};
 const g=id.slice(3);return GUIAS[g]?{id,nombre:'Guía de estudio',detalle:GUIAS[g],precio:PV.G1.precio,antes:0}:null}).filter(Boolean)}
const der=document.querySelector('header nav .der');
const b=document.createElement('button');b.className='carro-btn';b.type='button';b.setAttribute('aria-label','Ver carrito');
b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/></svg><span class="carro-n">0</span>';
der&&der.prepend(b);
const p=document.createElement('aside');p.className='carro';p.setAttribute('aria-label','Carrito');
p.innerHTML='<div class="carro-cab"><h3>Tu carrito</h3><button type="button" class="carro-x" aria-label="Cerrar">×</button></div><div class="carro-aviso"></div><ul class="carro-l"></ul><div class="carro-sug"></div><div class="carro-pie"><div class="carro-t"><span>Total</span><b></b></div><p>IVA incluido. Pagas una vez en Mercado Pago y las claves te llegan al correo que uses al pagar.</p><label class="carro-acepta"><input type="checkbox"> <span>Leí y acepto los <a href="/terminos" target="_blank" rel="noopener">términos y condiciones</a> y la <a href="/privacidad" target="_blank" rel="noopener">política de privacidad</a>.</span></label><p class="carro-retracto">Puedes arrepentirte dentro de 10 días si no has activado la clave. Una vez activada, no hay retracto.</p><a class="btn solid carro-pagar" href="#">Pagar con Mercado Pago</a></div>';
const fondo=document.createElement('div');fondo.className='carro-fondo';
document.body.append(fondo,p);
const abrir=()=>document.body.classList.add('carro-abierto'),cerrar=()=>document.body.classList.remove('carro-abierto');
b.onclick=abrir;fondo.onclick=cerrar;p.querySelector('.carro-x').onclick=cerrar;
document.addEventListener('keydown',e=>{if(e.key==='Escape')cerrar()});
function pintar(){const c=normalizar(leer()),ls=lineas(c);b.querySelector('.carro-n').textContent=ls.length;b.classList.toggle('lleno',ls.length>0);
 const l=p.querySelector('.carro-l');
 l.innerHTML=ls.length?ls.map(i=>`<li><div><b>${i.nombre}</b><small>${i.detalle}</small><button type="button" data-q="${i.id}">Quitar</button></div><span>${i.antes?`<s>${fmt(i.antes)}</s>`:''}${fmt(i.precio)}</span></li>`).join(''):'<li class="vacio">Todavía no agregas nada.</li>';
 l.querySelectorAll('[data-q]').forEach(x=>x.onclick=()=>guardar(leer().filter(i=>i!==x.dataset.q&&!(x.dataset.q==='G3'&&i.startsWith('G1:')))));
 p.querySelector('.carro-t b').textContent=fmt(ls.reduce((s,i)=>s+i.precio,0));
 const pagar=p.querySelector('.carro-pagar'),acepta=p.querySelector('.carro-acepta input').checked;pagar.classList.toggle('apagado',!ls.length);pagar.classList.toggle('sin-aceptar',!!ls.length&&!acepta);pagar.setAttribute('aria-disabled',String(!ls.length||!acepta));
 pagar.href=ls.length&&acepta?`${API}/carrito/comprar?p=${encodeURIComponent(c.join(','))}&volver=${encodeURIComponent(location.pathname.replace(/\.html$/,''))}&acepta=${encodeURIComponent(PV.terminos||'v1')}${T?'&t='+encodeURIComponent(T):''}`:'#';
 const s=p.querySelector('.carro-sug');
 if(c.includes('MC')&&!c.includes('CF')){s.innerHTML=`<p>¿Sumas Mi CFO? Junto con Mi consulta queda en ${fmt(PV.CF.conMC)}.</p><button type="button" class="btn">Agregar Mi CFO</button>`;s.querySelector('button').onclick=()=>agregar(['CF'])}
 else if(c.includes('CF')&&!c.includes('MC')){s.innerHTML=`<p>¿Sumas Mi consulta? Con ella, Mi CFO queda en ${fmt(PV.CF.conMC)}.</p><button type="button" class="btn">Agregar Mi consulta</button>`;s.querySelector('button').onclick=()=>agregar(['MC'])}
 else s.innerHTML='';
 if(ABIERTO)document.querySelectorAll('[data-agregar]').forEach(x=>{const ids=x.dataset.agregar.split(',');const ya=ids.every(id=>c.includes(id)||(id.startsWith('G1:')&&c.includes('G3')));x.textContent=ya?'Ya está en tu carrito':(x.dataset.texto||'Agregar al carrito');x.classList.toggle('ya',ya)})}
function modo(){b.style.display=ABIERTO&&document.querySelector('[data-agregar]')?'':'none';if(!ABIERTO)cerrar();
 document.querySelectorAll('[data-agregar],[data-pago]').forEach(x=>{if(!x.dataset.texto)x.dataset.texto=x.textContent.trim();if(!x.dataset.href&&x.dataset.pago!==undefined)x.dataset.href=x.getAttribute('href');
  if(ABIERTO){x.style.display='';if(x.dataset.pago!==undefined){x.textContent=x.dataset.texto;x.setAttribute('href',x.dataset.href)}}
  else{x.textContent='Escríbenos';x.setAttribute('href','/#contacto');x.classList.remove('ya');if(x.dataset.pago==='2')x.style.display='none'}});
 if(ABIERTO)pintar()}
function agregar(ids){guardar(normalizar(leer().concat(ids)));abrir()}
document.querySelectorAll('[data-agregar]').forEach(x=>{x.dataset.texto=x.textContent.trim();x.onclick=e=>{if(!ABIERTO)return;e.preventDefault();agregar(x.dataset.agregar.split(','))}});
p.querySelector('.carro-acepta input').addEventListener('change',()=>{p.querySelector('.carro-acepta').classList.remove('falta');pintar()});
p.querySelector('.carro-pagar').addEventListener('click',e=>{if(!leer().length){e.preventDefault();return}if(!p.querySelector('.carro-acepta input').checked){e.preventDefault();p.querySelector('.carro-acepta').classList.add('falta')}});
// Vuelta desde Mercado Pago
const est=new URLSearchParams(location.search).get('pago'),av=p.querySelector('.carro-aviso');
if(est==='listo'){localStorage.removeItem(K);av.innerHTML='<p><b>Pago recibido.</b> Tus claves llegan en unos minutos al correo que usaste en Mercado Pago. Si no las ves, revisa la carpeta de spam o escríbenos a contacto@somosancora.cl.</p>';abrir()}
else if(est==='pendiente'){av.innerHTML='<p><b>Pago en revisión.</b> Cuando Mercado Pago lo apruebe, te llegan las claves al correo.</p>';abrir()}
else if(est==='no'){av.innerHTML='<p><b>El pago no se completó.</b> Tu carrito sigue aquí para intentarlo de nuevo.</p>';abrir()}
if(est)history.replaceState(null,'',location.pathname+location.hash);
modo();
fetch(API+'/carrito/precios'+(T?'?t='+encodeURIComponent(T):'')).then(r=>r.json()).then(j=>{if(j&&j.ok){PV=j.precios;ABIERTO=!!j.precios.ventasAbiertas;modo()}}).catch(()=>{});
})();
