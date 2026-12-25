// «Cómo jugar»: lecciones cortas que se juegan en una montaña de prácticas. Nunca se guarda nada de ellas (G.tuto).
(function (root) {
root.TUTORIAL = A => { // A: lo que ui.js presta: { S, V, tx, num, sfx, touch, clic, show, select, place, load, arranca, title, nueva, y en vivo: tool, pts, err, panel, sel, corre, playing }
const { S, V, tx } = A, C = V.cam, $ = id => document.getElementById(id), MAPA = 'baqueira', CLAVE = 'estacion-tutorial', G = () => S.G, U = {};
const LINEA = [-4, 80, -23, 36], REMONTE = 'telesqui'; // dónde se propone el primer remonte
let hechas = []; try { hechas = JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { }
let L = null, n = 0, paso = null, mem = {}, tope = 11, fin = false, aro = '', reloj = 0, cumple = 0; // lección, paso, lo que recuerda el paso, hora a la que se para el reloj

/* ---------- La montaña de prácticas ---------- */
const nevar = (f, fresca = 2) => { const g = G(), q = g.snow, N = q.d.length; for (let b = 0; b < N; b++) { q.d[b] = f(S.metres(S.lo + (S.hi - S.lo) * b / (N - 1))); q.f[b] = fresca; q.w[b] = .1; q.i[b] = .05; } for (const p of g.pistes) { p.sec = S.secs(p).map(s => S.depth(s.y) * .9); p.sn = Math.min(...p.sec); p.warn = +(p.sn < S.need(p)); p.q = 92; } g.fc = g.fc.map(() => ({ k: 'sol', t: -6, s: 0, c: 1200, a: 9, b: 12, dc: 0 })); };
const TODO = () => 70, sitio = (t, x, z) => { for (let r = 0; r < 40; r++) for (let k = 0; k < (r ? 16 : 1); k++) { const u = x + Math.cos(k * .3927) * r, v = z + Math.sin(k * .3927) * r; if (!S.checkBld(t, u, v)) return [u, v]; } };
const bajada = semilla => { const l = G().lifts[0], q = S.route(l.bx, l.bz, l.ax + 2, l.az + 2, semilla); if (q && !S.checkPiste(q)) S.addPiste(q); };
const escena = (pistas, cambia) => { // una estación pequeña ya abierta, a mitad de invierno
  const g = S.sandbox(MAPA), on = S.on; Object.assign(g, { tuto: 1, real: 0, sum: { w: 26 }, per: 1, staff: { pisa: 0, soc: 0, mec: 0 }, evDay: 99 }); S.on = () => { };
  try { S.start(g); if (pistas) { S.addLift(REMONTE, S.liftInfo(REMONTE, ...LINEA)); for (let i = 1; i <= pistas; i++) bajada(i * 3); S.openSeason(); g.day = 6; g.h = 9.5; g.price = S.fair(); nevar(TODO); cambia?.(g); g.present = g.pistes.some(p => S.openP(p)) ? 40 : 0; } } finally { S.on = on; } return g; };

/* ---------- Atajos para los pasos ---------- */
const ve = (x, z, d, pitch = .62) => { V.fly(x, z, d); C.pitch = pitch; C.yaw = 0; }, alto = () => innerWidth < innerHeight * .8;
const encuadra = (p, extra = 1) => { const xs = p.map(q => q[0]), zs = p.map(q => q[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), k = alto() ? 1.1 : .77; ve((a + b) / 2, (c + d) / 2 + (alto() ? 6 : 2), Math.max((b - a) / (innerWidth * .62), (d - c) / (innerHeight * .34)) * innerHeight / k * extra); };
const poca = g => { const a = S.secs(g.pistes[0]).map(s => s.m), lo = Math.min(...a), hi = Math.max(...a); nevar(m => S.clamp((m - lo - (hi - lo) * .3) / (hi - lo) * 80, 0, 70)); }, tocaPista = () => ({ kind: 'pistes', o: pista() }); // nieve arriba y hierba abajo
const pista = () => G().pistes[0], remonte = () => G().lifts[0], hay = t => G().blds.find(b => b.t == t);
const enPista = () => { const l = remonte(), p = pista(); let m = p.pts[0], u = -1; for (const q of p.pts.slice(4, -4)) { const d = S.segDist(q[0], q[1], l.ax, l.az, l.bx, l.bz); if (d > u) { u = d; m = q; } } return m; };
const abre = (k, t) => ({ t, sel: `#dock [data-p=${k}]` }), obra = ['lift', 'piste', 'build', 'acc'], pest = (k, t) => ({ t, sel: `#sheet .tabs [data-k=${k}]` });
const construye = (t, donde, dock, texto, ficha, punto, listo) => { // poner un edificio: del panel al sitio marcado
  const o = A.tool; if (o?.t == t) return A.pts.length ? A.err ? { t: tx('Ahí no se puede. Toca el punto marcado.'), punto: [donde()] } : { t: listo, sel: '#plan [data-h=ok]' } : { t: punto, punto: [donde()] };
  if (o) return { t: tx('Eso lo verás más adelante. Ciérralo para seguir.'), sel: '#plan [data-h=x]' };
  if (dock == 'staff') return A.panel == 'staff' ? { t: ficha, sel: `#sheet [data-a=tool][data-t=${t}]` } : abre('staff', texto);
  return A.panel == 'build' ? { t: ficha, sel: `#sheet [data-a=tool][data-t=${t}]` } : obra.includes(A.panel) ? pest('build', tx('Abre la pestaña Edificios.')) : abre('lift', texto); };

/* ---------- Lecciones ---------- */
// Cada paso: ve() qué se dice y qué se señala ahora mismo; ok() si ya está hecho; sigue: texto del botón cuando solo hay que mirar; ini() al empezar.
const LECCIONES = [
  { id: 'pistas', n: 'Remontes y pistas', d: 'Monta tu primer remonte, traza la bajada y abre la estación.', ico: 'M2 9L26 3M14 6v6M8 12h12M9 12v8h10v-8M8 23h12', crea: () => escena(0), pasos: [
    { ini: () => { const [a, b, c, d] = LINEA; encuadra([[a, b], [c, d]], 1.7); mem.x = C.tx; mem.z = C.tz; mem.d = C.td; },
      ve: () => ({ t: !mem.mov ? tx('Esta es tu montaña de prácticas. Arrastra para moverte.') : tx(A.touch ? 'Muy bien. Ahora junta o separa dos dedos para alejarte o acercarte. Si los giras, gira la vista.' : 'Muy bien. Ahora acércate o aléjate con la rueda. Con el botón derecho giras la vista.') }),
      ok: () => { if (!mem.mov && S.dist(C.tx, C.tz, mem.x, mem.z) > 9) { mem.mov = 1; mem.d = C.td; } return mem.mov && Math.abs(Math.log(C.td / mem.d)) > .16; } },
    { ini: () => encuadra([LINEA.slice(0, 2), LINEA.slice(2)]), ok: () => G().lifts.length > 0,
      ve: () => { const o = A.tool, p = A.pts; if (o?.t == REMONTE) return p.length > 1 ? A.err ? { t: tx('Así no se puede. Empieza otra vez y toca los puntos marcados.'), sel: '#plan [data-h=otra]' } : { t: tx('Este es el recorrido, con sus torres. Pulsa Construir.'), sel: '#plan [data-h=ok]' } : p.length ? { t: tx('Ahora toca el punto 2, montaña arriba.'), punto: [LINEA.slice(2)], num: 2 } : { t: tx('Toca el punto 1, junto al pueblo. Ahí empieza el remonte.'), punto: [LINEA.slice(0, 2)], num: 1 };
        if (o) return { t: tx('Para empezar usaremos el telesquí de plato. Cierra este.'), sel: '#plan [data-h=x]' };
        return A.panel == 'lift' ? { t: tx('Elige el telesquí de plato. Cada remonte tiene su precio, su capacidad y su distancia máxima.'), sel: `#sheet [data-a=tool][data-t=${REMONTE}]` } : obra.includes(A.panel) ? pest('lift', tx('Abre la pestaña Remontes.')) : abre('lift', tx('Todo empieza con un remonte. Pulsa Construir.')); } },
    { ok: () => G().pistes.some(p => S.linked(p)),
      ve: () => { const o = A.tool; if (o?.k == 'piste') return A.pts.length > 1 ? A.err ? { t: tx('Por ahí no se puede. Pide otra propuesta.'), sel: '#plan [data-h=auto]' } : { t: tx('El color sale de la pendiente: verde, azul, roja o negra. Pulsa Construir.'), sel: '#plan [data-h=ok]' } : { t: tx('Puedes marcar la bajada punto a punto. Esta vez pulsa Proponer bajada.'), sel: '#plan [data-h=auto]' };
        if (o) return { t: tx('Eso lo verás más adelante. Ciérralo para seguir.'), sel: '#plan [data-h=x]' };
        if (A.panel == 'piste') return { t: tx('Pulsa Trazar una pista.'), sel: '#sheet [data-a=tool][data-k=piste]' }; if (obra.includes(A.panel)) return pest('piste', tx('Abre la pestaña Pistas.'));
        return abre('lift', tx(G().pistes.length ? 'Esa pista no sale del remonte. Vuelve a Construir y traza otra.' : 'Ya se puede subir. Ahora hace falta por dónde bajar: pulsa Construir.')); } },
    { ini: () => A.show(null), ok: () => !G().sum, ve: () => A.corre ? { t: tx('Pasa el otoño y llega la nieve…') } : { t: tx('En invierno se esquía y en verano se construye. Ya lo tienes todo: pulsa Abrir temporada.'), sel: '#season [data-s=open]' } },
    { ini: () => { nevar(TODO); G().h = 9.5; G().present = 40; A.load(G()); const l = remonte(); ve(l.ax, l.az - 8, alto() ? 62 : 48, .5); }, sigue: 1, ve: () => ({ t: tx('¡Ya están esquiando! Con más pistas y remontes vendrá más gente, y cada nivel de esquiador busca un color.') }) }] },
  { id: 'nieve', n: 'La nieve y los cañones', d: 'Por qué cierra una pista y cómo asegurarla.', ico: 'M14 3v22M4.500 8.500l19 11M23.500 8.500l-19 11M11 5l3 3 3-3M11 23l3-3 3 3', crea: () => escena(1, poca), pasos: [
    { ini: () => encuadra([pista().pts[0], pista().pts.at(-1)]), ok: () => A.sel?.kind == 'pistes', ve: () => ({ t: tx('Esta pista está cerrada: arriba hay nieve, pero abajo no. Tócala.'), punto: [enPista()], elige: tocaPista }) },
    { boton: 'Pasar al verano', pulsa: () => { A.show(null); S.closeSeason(); }, ok: () => !!G().sum, ve: () => ({ t: tx('Cada altura tiene su nieve. Si un tramo baja de 10 cm, la pista cierra. La solución son los cañones, que se instalan en verano.') }) },
    { ini: () => { A.show(null); G().sum.w = 12; nevar(() => 0, 0); S.on('snow'); V.snow(true); V.paint(); encuadra([pista().pts[0], pista().pts.at(-1)]); }, ok: () => !!(pista().gun || pista().ob || pista().prox), ve: () => A.sel?.kind == 'pistes' ? { t: tx('Pulsa Poner cañones. Quedan repartidos por toda la pista.'), sel: '#sheet [data-a=gun]' } : { t: tx('Ya es verano. Toca la pista para ponerle cañones.'), punto: [enPista()], elige: tocaPista } },
    { ini: () => A.show(null), ok: () => !G().sum, ve: () => A.corre ? { t: tx('Pasa el otoño y llega la nieve…') } : { t: tx('Listo. Pulsa Abrir temporada para que vuelva el invierno.'), sel: '#season [data-s=open]' } },
    { ini: () => { const p = pista(); p.gun = p.gun || 1; p.ob = null; poca(G()); tope = 9.2; G().h = 9; mem.p = 0; A.load(G()); encuadra([p.pts[0], p.pts.at(-1)]); }, ok: () => pista().sn > 24, tic: dt => { const p = pista(); p.sec = p.sec.map(d => Math.min(60, d + dt * 2.2)); p.sn = Math.min(...p.sec); if ((mem.p += dt) > 1.4) { mem.p = 0; V.paint(); } },
      fin: () => { tope = 11; G().h = 9.5; G().present = 40; A.load(G()); }, ve: () => ({ t: tx('Con frío, los cañones van fabricando nieve poco a poco y gastan agua de la balsa. Aquí lo ves acelerado.'), bar: pista().sn / 24, pie: tx`${Math.round(pista().sn)} cm donde menos hay` }) },
    { ok: () => A.panel == 'snow', ve: () => abre('snow', tx('¡Pista abierta! La previsión y el agua que queda están en Nieve. Ábrelo.')) },
    { sigue: 1, ve: () => ({ t: tx('En diciembre la nieve llega de arriba abajo, y en marzo se va de abajo arriba. Las pistas altas aguantan más tiempo abiertas.') }) }] },
  { id: 'personal', n: 'El personal', d: 'Quién cuida las pistas y hasta dónde llega.', ico: 'M14 13a4.500 4.500 0 100-9 4.500 4.500 0 000 9zM5 24c0-6 4-8 9-8s9 2 9 8', crea: () => escena(2), pasos: [
    { ini: () => { mem.s = sitio('garaje', -14, 74); encuadra([pista().pts[0], pista().pts.at(-1), mem.s]); }, ok: () => { const b = hay('garaje'); if (b && !mem.b) { mem.b = 1; b.n = 1; S.contrata(b, 0); } return !!b; },
      ve: () => construye('garaje', () => mem.s, 'staff', tx('Las pistas se estropean con el uso y alguien tiene que alisarlas. Pulsa Personal.'), tx('Aún no hay nadie. Tu personal trabaja desde edificios: elige el garaje de pisapistas.'), tx('El garaje atiende las pistas que tiene cerca. Toca el punto marcado.'), tx('Abajo pone cuántas pistas quedan con servicio. Pulsa Construir.')) },
    { ok: () => hay('garaje').n > 1, ve: () => A.panel == 'staff' ? { t: tx('Contrata a otra persona con el botón +. Cada máquina alisa unos kilómetros por noche.'), sel: '#sheet [data-a=contrata][data-n="1"]' } : abre('staff', tx('Ahora falta plantilla. Pulsa Personal.')) },
    { ini: () => { A.show(null); G().h = 17.3; tope = 22; const b = hay('garaje'); ve(b.x, b.z - 6, alto() ? 80 : 60, .55); }, sigue: 1, ve: () => ({ t: tx(G().h > 18 ? 'De noche los pisapistas recorren su zona mientras el pueblo sigue animado.' : 'Cierran los remontes y cae la noche…') }) },
    { sigue: 1, ve: () => ({ t: tx('El puesto de socorro cubre también una zona. El taller cuida los remontes de toda la estación y va junto a la base de uno.') }) }] },
  { id: 'dinero', n: 'El dinero y la gente', d: 'Pon un buen precio y escucha las quejas.', ico: 'M4 24V4M4 24h21M9 19v-5M15 19V9M21 19V6', crea: () => escena(2, g => { g.sand = 0; g.money = 60000; g.stars = 2; g.lib = [...S.RETOS.INI]; g.ret = { s: [null, null, null], vis: [], hechos: [], n: 9, pausa: [0, 0, 0] }; g.price = Math.round(S.fair() * 2.2); g.ops = { '-Tengo hambre y no hay dónde comer': 14, '-El forfait es caro para lo que hay': 9, '-No encuentro un baño': 6, '+¡Qué bajada más buena!': 11 }; }), nums: 1, pasos: [
    { ini: () => ve(0, 74, alto() ? 95 : 75), ok: () => A.panel == 'money', ve: () => abre('money', tx('Viene poca gente porque el forfait es muy caro. Pulsa Cuentas.')) },
    { firme: .8, ok: () => { const r = G().price / S.fair(); return r <= 1.25 && r >= .8; }, ve: () => A.panel == 'money' ? { t: tx('Baja el precio hasta que ponga «Razonable». Muy caro ahuyenta a la gente; muy barato llena las colas.'), sel: '#price' } : abre('money', tx('Vuelve a Cuentas para cambiar el precio.')) },
    { ok: () => A.panel == 'people', ve: () => abre('people', tx('¡Mejor así! Ahora escucha a tus visitantes: pulsa Gente.')) },
    { sigue: 1, ve: () => ({ t: tx('Estas son las quejas. Muchos tienen hambre: vamos a ponerles una cafetería.'), sel: () => [...document.querySelectorAll('#sheet h3')].find(e => e.textContent == tx('Quejas'))?.nextElementSibling, id: 'quejas' }) },
    { ini: () => { A.show(null); mem.s = sitio('cafe', 8, 78); }, ok: () => !!hay('cafe'), ve: () => construye('cafe', () => mem.s, 'lift', tx('Hace falta una cafetería. Pulsa Construir.'), tx('Elige la cafetería.'), tx('Ponla donde pasa la gente. Toca el punto marcado.'), tx('Buen sitio. Pulsa Construir.')) },
    { sigue: 1, ve: () => ({ t: tx('Cada visitante contento y cada reto suben tu prestigio. Con él llegan remontes y edificios nuevos.'), sel: '#who' }) }] },
  { id: 'obras', n: 'El verano y las obras', d: 'Cambia un remonte y prepara el próximo invierno.', ico: 'M14 5v18M5 14h18', crea: () => escena(2, g => { g.real = 1; g.lifts[0].cola = 38; }), pasos: [
    { ini: () => { const l = remonte(); encuadra([[l.ax, l.az], [l.bx, l.bz]]); }, ok: () => !!(remonte().prox || remonte().ob), ve: () => A.sel?.kind == 'lifts' ? { t: tx('En invierno las obras grandes solo se encargan. Elige el telesilla biplaza: sube a bastante más gente.'), sel: '#sheet [data-a=up][data-t=biplaza]' } : { t: tx('Este telesquí se ha quedado pequeño. Tócalo para cambiarlo.'), punto: [[(remonte().ax + remonte().bx) / 2, (remonte().az + remonte().bz) / 2]], elige: () => ({ kind: 'lifts', o: remonte() }) } },
    { ini: () => A.show(null), ok: () => !!G().sum, boton: 'Pasar al verano', pulsa: () => S.closeSeason(), ve: () => ({ t: tx('Encargado. Cuando se va la nieve, la estación cierra y empiezan las obras.') }) },
    { sigue: 1, ve: () => A.panel == 'works' ? { t: tx('Aquí ves cuándo empieza y acaba cada obra. La que no llega a tiempo queda para el verano siguiente.'), sel: '#sheet .cal' } : { t: tx('El calendario de obras está en este botón.'), sel: '#season [data-s=works]' } },
    { ini: () => { A.show(null); const l = remonte(); encuadra([[l.ax, l.az], [l.bx, l.bz]]); }, ok: () => !G().sum, ve: () => A.corre ? { t: tx('Las semanas pasan deprisa. Mira cómo crece el telesilla.') } : { t: tx('Todo listo. Pulsa Abrir temporada y mira cómo avanza la obra.'), sel: '#season [data-s=open]' } },
    { ini: () => { nevar(TODO); G().h = 9.5; G().present = 40; A.load(G()); const l = remonte(); ve(l.ax, l.az - 8, alto() ? 62 : 48, .5); }, sigue: 1, ve: () => ({ t: tx('¡Telesilla estrenado! Cada verano puedes cambiar, trasladar o ampliar lo que quieras.') }) }] }
];
U.lecciones = LECCIONES;

/* ---------- La lista en la portada ---------- */
const svg = d => `<svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="${d}"/></svg>`, VISTO = 'M6 15l5 5L22 9';
const lista = () => { $('alista').innerHTML = LECCIONES.map((l, i) => `<button type="button" data-n="${i}" class="${hechas.includes(l.id) ? 'hecha' : ''}">${svg(l.ico)}<span><b>${tx(l.n)}</b><small>${tx(l.d)}</small></span>${hechas.includes(l.id) ? `<em aria-label="${tx('Hecha')}">${svg(VISTO)}</em>` : ''}</button>`).join(''); };
U.abre = () => { $('home').hidden = $('pick').hidden = true; $('aprende').hidden = false; $('warn').hidden = true; $('title').scrollTop = 0; lista(); };
const cierra = () => { $('aprende').hidden = true; $('home').hidden = false; };
$('como').onclick = () => { A.sfx('tap'); U.abre(); }; $('aatras').onclick = () => { A.sfx('tap'); cierra(); }; $('acrea').onclick = () => { cierra(); A.nueva(); };
$('alista').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { A.sfx('tap'); const l = LECCIONES[b.dataset.n]; A.arranca(MAPA, () => { L = l; return l.crea(); }); } };
$('langs').addEventListener('click', () => setTimeout(lista));

/* ---------- La lección en marcha ---------- */
const va = i => { n = i; paso = L.pasos[i]; mem = {}; cumple = 0; aro = ''; paso.ini?.(); pinta(); };
U.entra = () => { fin = false; tope = 11; document.body.classList.add('tuto'); document.body.classList.toggle('tnums', !!L.nums); $('tuto').hidden = false; $('tuto')._h = null; va(0); };
U.sale = () => { if (!L) return; L = paso = null; document.body.classList.remove('tuto', 'tnums'); $('tuto').hidden = $('aro').hidden = true; $('marcas').innerHTML = ''; };
const avanza = () => { paso.fin?.(); A.sfx('ok'); if (n + 1 < L.pasos.length) return va(n + 1); fin = true; if (!hechas.includes(L.id)) { hechas.push(L.id); try { localStorage.setItem(CLAVE, JSON.stringify(hechas)); } catch { } } A.show(null); A.sfx('star'); pinta(); };
const tapado = e => { const s = $('sheet'); if (s.hidden || s.contains(e)) return false; const a = e.getBoundingClientRect(), b = s.getBoundingClientRect(); return a.top + a.height / 2 > b.top && a.left + a.width / 2 > b.left && a.top + a.height / 2 < b.bottom; };
const vista = () => { // qué se dice ahora, y si lo que hay que tocar está debajo de un panel, primero cerrarlo
  const o = { ...paso.ve() }; if (typeof o.sel == 'string') { const e = document.querySelector(o.sel); if (e && tapado(e)) { o.t += ' ' + tx('Antes, cierra este panel.'); o.sel = '#sheet .x'; } } else if (o.punto && A.panel && innerWidth <= 560) { o.t += ' ' + tx('Antes, cierra este panel.'); o.sel = '#sheet .x'; o.punto = null; } return o; };
function pinta() {
  const el = $('tuto'), i = LECCIONES.indexOf(L), sig = LECCIONES[i + 1], N = L.pasos.length; let h, o = null;
  if (fin) h = `<header><small>${tx`Lección ${i + 1} de ${LECCIONES.length}`}</small></header><h2>${tx(sig ? 'Lección completada' : '¡Ya sabes jugar!')}</h2><p>${sig ? tx`La siguiente: ${tx(sig.n)}. ${tx(sig.d)}` : tx('Elige una montaña y construye tu propia estación.')}</p><div class="row"><button data-t="sale">${tx('Volver a la portada')}</button><button class="go" data-t="${sig ? 'otra' : 'crea'}">${tx(sig ? 'Siguiente lección' : 'Crear mi estación')}</button></div>`;
  else { o = vista(); h = `<header><small>${tx(L.n)}</small><i class="pasos" role="img" aria-label="${tx`Paso ${n + 1} de ${N}`}">${L.pasos.map((_, k) => `<s class="${k < n ? 'on' : k == n ? 'ya' : ''}"></s>`).join('')}</i><button class="ib" data-t="sale" aria-label="${tx('Salir')}">${svg('M8 8l12 12M20 8L8 20')}</button></header><p>${o.t}</p>` + (o.bar != null ? `<div class="bar g"><i style="width:${Math.min(100, o.bar * 100).toFixed(0)}%"></i></div><small class="pie">${o.pie}</small>` : '') + (paso.sigue || paso.boton ? `<div class="row"><button class="go" data-t="sigue">${tx(paso.boton || 'Siguiente')}</button></div>` : ''); }
  if (el._h != h) { el._h = h; el.innerHTML = h; el.classList.toggle('fin', fin); } return o; }
$('tuto').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; A.sfx('tap'); const k = b.dataset.t;
  if (k == 'sigue') return paso.pulsa ? paso.pulsa() : avanza(); if (k == 'otra') { L = LECCIONES[LECCIONES.indexOf(L) + 1]; return A.otra(L.crea()); }
  const crea = k == 'crea'; A.title(); if (crea) A.nueva(); else U.abre(); };
function marcas(o) { // puntos numerados sobre la montaña: se pueden tocar
  const el = $('marcas'), l = o?.punto || []; while (el.children.length > l.length) el.lastChild.remove(); while (el.children.length < l.length) { const b = document.createElement('button'); b.innerHTML = '<b></b>'; b.setAttribute('aria-label', tx('Punto marcado')); el.append(b); }
  l.forEach((p, i) => { const b = el.children[i], s = V.screen(p[0], S.height(...p) + .1, p[1]), t = o.num || ''; b.hidden = !s; const q = !i && s && $('plan').getBoundingClientRect(); if (q && q.height && s[1] + 24 > q.top && s[0] > q.left - 24 && s[0] < q.right + 24) { C.tx += Math.sin(C.yaw) * C.td * .012; C.tz += Math.cos(C.yaw) * C.td * .012; } /* no queda bajo el panel */ if (s) b.style.transform = `translate(${s[0]}px,${s[1]}px)`; if (b.firstChild.textContent != t) b.firstChild.textContent = t; b.onclick = () => { if (o.elige) { A.sfx('tap'); A.select(o.elige()); } else A.place([...p]); }; }); }
U.iman = p => { const o = L && !fin && A.tool && vista(); return o?.punto ? [...o.punto[0]] : p; }; // al colocar algo, el toque va al punto marcado
function señala(o) { // un aro alrededor de lo que hay que pulsar
  const a = $('aro'), f = typeof o?.sel == 'function', q = f ? o.id : o?.sel, e = f ? o.sel() : q && [...document.querySelectorAll(q)].find(x => x.offsetWidth); a.hidden = !e; if (!e) { aro = ''; return; }
  let r = e.getBoundingClientRect(); const s = e.closest('#sheet'); if (s) { const b = s.getBoundingClientRect(), c = s.querySelector('.cab')?.offsetHeight || 0; if (aro != q && !e.closest('.cab') && (r.bottom > b.bottom - 12 || r.top < b.top + c)) { s.scrollTop += r.top - b.top - c - 20; r = e.getBoundingClientRect(); } if (!e.closest('.cab') && (r.top > b.bottom - 24 || r.bottom < b.top + c + 12)) a.hidden = true; if (r.bottom > b.bottom - 4) r = { left: r.left, top: r.top, width: r.width, height: b.bottom - 8 - r.top }; } aro = q;
  const m = 4; a.style.transform = `translate(${r.left - m}px,${r.top - m}px)`; a.style.width = r.width + m * 2 + 'px'; a.style.height = r.height + m * 2 + 'px'; a.style.borderRadius = `calc(${getComputedStyle(e).borderTopLeftRadius} + ${m}px)`; }
U.tic = dt => { // en cada fotograma
  if (!L || !A.playing || !paso) return; const g = G(); if (g.sum) { if (!A.corre) g.sum.f = 0; } else if (g.h > tope) g.h = tope; g.ev = null;
  if (!fin) { paso.tic?.(dt); cumple = paso.ok?.() ? cumple + dt : 0; if (cumple > (paso.firme || 0)) avanza(); }
  if (!L) return; const o = pinta(); marcas(o); señala(o); if ((reloj += dt) > .25) { reloj = 0; document.body.style.setProperty('--tuto', Math.round($('tuto').getBoundingClientRect().bottom) + 'px'); } };
const CALLA = ['msg', 'mission', 'parcial', 'anticipo', 'personal', 'aval', 'paso', 'libre', 'reto', 'star', 'dayend', 'season', 'noche', 'especial', 'event'];
U.calla = k => !!G()?.tuto && CALLA.includes(k); // en las lecciones no salen avisos de la partida
{ const f = S.RETOS.tick; S.RETOS.tick = (...a) => G()?.tuto ? 0 : f(...a); }
return U; };
})(typeof window != 'undefined' ? window : globalThis);
