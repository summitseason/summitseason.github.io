// Retos, prestigio y desbloqueos. Sin pantalla: se apoya en sim.js y se puede ejecutar en Node.
(function (root) {
root.RETOS = (S, h) => { // h: lo que sim.js no publica: { tx, low, openP, off, nom, mean }
const { tx, openP, off } = h, L = S.LIFTS, B = S.BLDS, T = {}, clamp = S.clamp;
let G, R;
const red = (n, k) => Math.max(k, Math.round(n / k) * k), eu = n => n < 10000 ? red(n, 100) : red(n, 500);
const cls = c => G.lifts.filter(l => !l.ob && c.includes(L[l.t].cls)).length, hist = n => G.hist.filter(r => r.s == G.season).slice(-n), val = (r, k) => k == 'net' || k == 'inc' ? r[k] - (r.pre || 0) : r[k] || 0, media = (k, n = 3) => { const a = hist(n); return a.length ? a.reduce((s, r) => s + val(r, k), 0) / a.length : 0; }; // los premios no cuentan como negocio
const abiertas = () => G.pistes.filter(p => p.use!=='sled' && !p.ob && S.linked(p)), km = () => abiertas().reduce((a, p) => a + p.len, 0), techo = () => Math.max(0, ...G.lifts.filter(l => !l.ob).map(l => S.metres(S.height(l.bx, l.bz))));
const aforo = () => G.lifts.reduce((a, l) => a + (l.ob ? 0 : S.rateDe(l, S.dist(l.ax, l.az, l.bx, l.bz))), 0), libre = t => S.libre(t), n0 = t => G.blds.filter(b => b.t == t && !b.ob).length, enc = t => G.blds.some(b => b.t == t && b.ob);

/* ---------- Prestigio: una sola barra que nunca baja ---------- */
// Cola y escalas anteriores: se conservan para cargar las partidas guardadas.
T.COLA = ['canon', 'ancla', 'alquiler', 'biplaza', 'escuela', 'telesilla', 'acceso', 'cuatro', 'restaurante', 'terraza', 'rapido', 'hotel', 'cabina', 'burbuja', 'spa', 'telemix', 'teleferico', 'tricable'];
T.INI = ['telecuerda', 'cinta', 'telesqui', 'cafe', 'aseos', 'parking', 'garaje', 'socorro', 'taller'];
// Escalas de prestigio de las partidas antiguas.
const PASOS_ANT = [12, 24, 36, 50, 68, 90, 118, 152, 194, 246, 310, 386, 474, 574, 686, 810, 946, 1094];
T.PASOS = [4, 9, 15, 23, 34, 48, 66, 90, 120, 158, 205, 263, 333, 418, 518, 638, 778, 938];
T.ESTRELLA = { 3: 2, 7: 3, 12: 4, 17: 5 }; // al completar ese paso se gana la estrella
/* ---------- Investigación: distintas formas de hacer crecer la estación ---------- */
T.branches = [
  ['lift','Remontes'],['snow','Innivación'],['service','Servicios'],['ops','Operaciones'],['sport','Deporte y freestyle']
 ];
const nodes = T.nodes = [
  ['ancla','lift',12,[],1,0],['biplaza','lift',18,[],1,1],['telesilla','lift',28,['biplaza'],2,1],['cuatro','lift',42,['telesilla'],3,1],['rapido','lift',66,['cuatro'],4,1],['burbuja','lift',85,['rapido'],5,0],['cabina','lift',82,['rapido'],5,1],['telemix','lift',115,['cabina','burbuja'],6,0],['teleferico','lift',112,['cabina'],6,1],['tricable','lift',155,['teleferico'],7,1],
  ['canon','snow',12,[],1,0],['wide','snow',22,['canon'],2,1,'Ensanchar pistas'],['res1','snow',24,['canon'],2,0,'Balsa de agua'],['res2','snow',48,['res1'],3,0,'Gran balsa'],['gun2','snow',75,['res2'],4,0,'Innivación avanzada'],
  ['alquiler','service',12,[],1,0],['escuela','service',20,['alquiler'],2,0],['restaurante','service',30,['alquiler'],2,1],['terraza','service',35,['restaurante'],3,0],['hotel','service',65,['restaurante'],3,1],['spa','service',92,['hotel'],4,1],
  ['acceso','ops',16,[],1,0],['light','ops',28,[],1,1,'Iluminación nocturna'],['mantenimiento','ops',38,['acceso'],2,0,'Mantenimiento avanzado'],['vil1','ops',28,['acceso'],2,1,'Plaza y mercado'],['vil2','ops',60,['vil1'],3,1,'Pueblo premium'],
  ['park','sport',14,[],1,0,'Snowpark básico'],['cross','sport',24,['park'],2,0,'Snowboard y ski cross'],['halfpipe','sport',36,['park'],2,1,'Halfpipe y slopestyle'],['race','sport',22,[],1,2,'Pista homologable'],['jump','sport',52,['race'],2,2,'Trampolín de saltos'],['nordic','sport',45,['race'],2,3,'Esquí de fondo y biatlón'],['ice','sport',65,['race'],3,3,'Bobsleigh y luge'],['stadium','sport',62,['race'],3,2,'Estadio y centro de prensa'],['village','sport',90,['stadium'],4,2,'Villa de atletas']
 ].map(([id,branch,cost,req,col,row,title])=>({id,branch,cost,req,col,row,title:title||S.LIFTS[id]?.n||S.BLDS[id]?.n||id}));
const by = T.by = Object.fromEntries(nodes.map(n=>[n.id,n]));
const migraInvestigacion = g => {
  if(!g.research){g.research={points:8+Math.max(0,g.elige|0)*12,spent:0,done:[]};}
  const done=g.research.done||[];
  const grant=id=>{if(!by[id]||done.includes(id))return;for(const k of by[id].req)grant(k);done.push(id);};
  g.research.done=done;
  for(const id of g.lib)grant(id);
  for(const o of [...g.blds,...g.lifts,...(g.alm||[])]){grant(o.t);grant(o.prox?.to);grant(o.ob?.to);if(o.lv>=3||o.over>=3||Object.values(o.mj||{}).some(v=>v>=3))grant('mantenimiento');}
  for(const p of g.pistes){if(p.wide||p.prox?.k==='wide'||p.ob?.k==='wide')grant('wide');if(p.lit||p.prox?.k==='light'||p.ob?.k==='light')grant('light');if(p.gun===2||p.prox?.k==='gun2'||p.ob?.k==='gun2')grant('gun2');}
  if(g.res>0||g.obg.some(o=>o.k==='res'))grant(g.res>=2||g.res===1&&g.obg.some(o=>o.k==='res')?'res2':'res1');
  if(g.vil>1||g.obg.some(o=>o.k==='vil'))grant(g.vil>=3||g.vil===2&&g.obg.some(o=>o.k==='vil')?'vil2':'vil1');
  for(const id of done)if((S.LIFTS[id]||S.BLDS[id])&&!g.lib.includes(id))g.lib.push(id);
  g.elige = 0;
 };
 S.libre=id=>!!(G?.sand||G?.research?.done?.includes(id)||G?.lib?.includes(id));
 T.name=id=>by[id]?.title||id;
 T.points=()=>G.research.points;
 T.status=id=>!by[id]?'locked':S.libre(id)?'done':!by[id].req.every(S.libre)?'locked':T.points()<by[id].cost?'poor':'ready';
 T.oferta=()=>G.sand?[]:nodes.filter(n=>T.status(n.id)==='ready').map(n=>n.id);
 T.earn=n=>{if(!G||G.sand)return;G.research.points+=Math.max(0,Math.round(n));};
 S.elige=id=>{if(T.status(id)!=='ready')return false;const n=by[id];G.research.points-=n.cost;G.research.spent+=n.cost;G.research.done.push(id);if((S.LIFTS[id]||S.BLDS[id])&&!G.lib.includes(id))G.lib.push(id);S.on('researchDone',n);return true;};
// El prestigio no depende de la investigación: cualquier tipo de estación puede llegar a cinco estrellas.
 const thresholds=[0,0,45,165,420,950];
 T.falta=()=>G.stars>=5?null:[Math.max(0,Math.min(thresholds[G.stars+1]-thresholds[G.stars],G.pres-thresholds[G.stars])),thresholds[G.stars+1]-thresholds[G.stars]];
 S.presti=n=>{if(!G||G.sand)return;G.pres=(G.pres||0)+Math.max(0,n||0);while(G.stars<5&&G.pres>=thresholds[G.stars+1]){G.stars++;S.crece();S.pay(T.BONO[G.stars],'premios');T.earn(G.stars+2);S.on('star',G.stars);} };
 T.jobTech=j=>j?.k==='res'?(G.res?'res2':'res1'):j?.k==='vil'?(G.vil>1?'vil2':'vil1'):['light','wide','gun2','race'].includes(j?.k)?j.k:null;

T.BONO = [0, 0, 8000, 18000, 35000, 70000];
// Qué cambiaría en la estación con lo que se acaba de desbloquear: señala un sitio concreto
S.consejo = t => {
  if (!L[t]) return null; let m; for (const l of G.lifts) { const r = R.lift[l.id]; if (l.ob || l.prox || !r || !S.canUp(l, t) || L[t].cls != 'suelo' && r.L < L[t].max * .3) continue; const g = S.rate(t, r.L) / S.rateDe(l, r.L); if (g < 1.2) continue; const v = (l.cola || 0) * 2 + g; if (!m || v > m.v) m = { v, o: l, g: Math.round(g * 10) / 10, cola: Math.round(l.cola || 0) }; } return m || null;
};

/* ---------- Retos ---------- */
// s: 0 de unos días, 1 de temporada, 2 proyecto. ini() devuelve el objetivo o nada si ahora no tiene sentido.
// v(o) avance, n meta, r premio, p prestigio, va(o) proyecto ya encargado (paga un anticipo).
const dia = (t, d, ini, v, x = {}) => ({ s: 0, t, d, ini, v, p: 4, ...x }), tem = (t, d, ini, v, x = {}) => ({ s: 1, t, d, ini, v, p: 13, ...x }), pro = (t, d, ini, v, x = {}) => ({ s: 2, t, d, ini, v, p: 24, ...x });
const cob = () => Math.round(Math.min(S.PER.total('garaje'), S.PER.total('socorro')) * 100), eur = n => (Math.round(n)).toLocaleString(h.loc(), { useGrouping: 'always' }) + ' €', nv = () => red(clamp(Math.abs(media('inc', 4)) * .45, 1200, 15000), 100), edi = (k, t, d, c = () => 1, a = b => 1) => pro(t, d, () => libre(k) && !G.blds.some(b => b.t == k && a(b)) && c() && { n: 1, r: eu(B[k].cost * .3) }, () => +G.blds.some(b => b.t == k && !b.ob && a(b)), { va: () => G.blds.some(b => b.t == k && b.ob && a(b)), go: 'build' });
// Los de hoy: la meta sale de lo que falta por pasar en el día, así que llega en un rato. k: dato del día anterior; a, b: horas entre las que tiene sentido
const bajadas = () => G.pistes.reduce((a, p) => a + (p.today | 0), 0), hoy = (k, v, a, b, paso, f = .35) => { if (G.sum || G.h < a || G.h > b) return; const t = media(k, 2) * clamp(Math.min(S.demand(), S.capacity()) / (media('v', 2) || 1), .3, 1.25), x = v(), n = red(x + (t - x) * (f + Math.random() * .3) * flojo(), paso); return t - x > Math.max(paso * 1.5, t * .15) && n > x && { n, a: x }; };
const flojo = () => 1 - .15 * Math.min(3, G.ret.mal | 0), tarde = () => !G.sum && G.h > 14 && G.h < 20; // si se resisten, las metas aflojan
const nivel = l => S.mjn(l, 'vel') + S.mjn(l, 'com') + S.mjn(l, 'fia');
const K = T.K = {
  // Primeros pasos: van en orden
  t1: dia(() => tx('Pon tu primer remonte'), () => tx('Pulsa Construir, elige un remonte y toca dos puntos: uno junto a la taquilla y otro lo más arriba que puedas. Arriba la nieve llega antes y dura más.'), 0, () => +(G.lifts.length > 0), { tut: 1, r: 2000, go: 'lift' }),
  t2: dia(() => tx('Dibuja la primera pista'), () => tx('En Construir, Pistas, toca la salida del remonte y sigue tocando cuesta abajo hasta el pueblo.'), 0, () => +G.lifts.some(l => R.lift[l.id]?.out.length), { tut: 1, r: 2000, go: 'piste' }),
  tn: dia(() => tx('Asegura la nieve'), () => tx(G.sum ? 'Abajo la nieve natural suele tardar hasta enero. Pon cañones en tu pista: fabrican nieve desde noviembre y podrás abrir el 1 de diciembre.' : 'Abajo la nieve natural suele tardar hasta enero. En invierno puedes encargar cañones: se instalan en verano y trabajan desde noviembre.'), 0, () => +G.pistes.some(p => (S.alDia(p) || !G.sum && S.conGun(p)) && S.linked(p)), { tut: 1, r: 2500, go: 'snow' }),
  t3: dia(() => tx('Abre la temporada'), () => tx('Cuando lo tengas listo, pulsa «Abrir temporada». El invierno dura cinco días: de diciembre a abril.'), 0, () => +!G.sum, { tut: 1, r: 1500 }),
  t4: dia(() => tx('Que nadie pase hambre'), () => tx('Construye una cafetería y unos aseos cerca de la taquilla.'), 0, () => +G.blds.some(b => b.t == 'cafe') + +G.blds.some(b => b.t == 'aseos'), { tut: 1, n: 2, r: 2500, go: 'build' }),
  p1: dia(() => tx('Tus primeros visitantes'), () => tx('Ya llegan los coches. Toca a cualquiera para ver qué piensa de tu estación.'), 0, () => G.visitors, { tut: 1, n: 15, r: 1000 }),
  t5: dia(() => tx('Baja tú'), () => tx('Toca una pista y pulsa «Esquiarla». Llega hasta abajo.'), 0, () => +(G.skied > 0), { tut: 1, r: 1500, go: 'pistaReto' }),
  p2: dia(() => tx('La montaña se pone en marcha'), () => tx('Mira cómo suben y bajan. Si se forma cola, ya sabes qué ampliar en verano.'), 0, () => Math.max(bajadas(), ...hist(3).map(r => r.baj || 0)), { tut: 1, n: 40, r: 1000 }),
  t6: dia(() => tx('Seguridad ante todo'), () => tx('Construye un puesto de socorro.'), 0, () => +(G.staff.soc > 0), { tut: 1, r: 2500, go: 'staff' }),
  t7: dia(() => tx('Remontes a punto'), () => tx('Construye un taller de mantenimiento. Un remonte cuidado se avería mucho menos.'), 0, () => +(G.staff.mec > 0), { tut: 1, r: 2500, go: 'staff' }),
  pn: dia(() => tx('Cae la noche'), () => tx('Quédate a verla: salen los pisapistas y el pueblo se enciende.'), 0, () => +(G.h > 21), { tut: 1, r: 1000, si: () => !G.sum && G.season == 1 && G.day < 3 && G.h > 13 && G.h < 21 }),
  // De unos días
  gente: dia(o => tx`Un día de ${o.n} visitantes`, () => tx('Mejora el precio, la fama o la publicidad, y que haya sitio para aparcar.'), () => { const m = Math.max(media('v', 6), 20); return !G.sum && G.h < 10 && hist(2).length && S.demand() > 20 && { n: red(Math.min(S.demand(), S.capacity(), m * 1.3) * (.6 + .3 * flojo()), 5) }; }, () => G.today | 0),
  baja: dia(o => tx`${o.n.toLocaleString(h.loc(), { useGrouping: 'always' })} bajadas esta semana`, () => tx('Suma las de todas tus pistas. Con menos cola, cada esquiador baja más veces.'), () => hoy('baj', bajadas, 8, 14.5, bajadas() > 400 ? 50 : 10), bajadas, { w: 2 }),
  taqui: dia(o => tx`${eur(o.n)} en la taquilla esta semana`, () => tx('Los forfaits se venden sobre todo por la mañana.'), () => hoy('taq', () => G.fin.forfaits, 8, 10, 50, .65), () => G.fin.forfaits, { e: 1 }),
  noche: dia(o => tx`${eur(o.n)} en una noche`, () => tx('Restaurantes, terrazas y hoteles trabajan hasta la madrugada.'), () => media('noc', 2) > 250 && hoy('noc', () => G.fin.noche + G.fin.hotel, 15.5, 21, 50), () => G.fin.noche + G.fin.hotel, { e: 1, w: 2 }),
  feliz: dia(o => tx`Que se vayan contentos: ${o.n} de satisfacción`, () => tx('Se mide al acabar la semana. En Opiniones verás de qué se quejan.'), () => { const m = media('sat'); return tarde() && m && m < 80 && { n: Math.round(clamp(m + 5 * flojo() - 4, 35, 84)) }; }, o => o.x || 0, { fin: (o, r) => { o.x = Math.max(o.x || 0, r.v > 15 ? r.sat || 0 : 0); } }),
  caja: dia(o => tx`Gana ${eur(o.n)} en una semana`, () => tx('Cuenta el resultado de la semana, sin contar obras.'), () => { const m = media('net', 3); return tarde() && m > 600 && { n: red(m * (.6 + .4 * flojo()), 100) }; }, o => o.x || 0, { fin: (o, r) => { o.x = Math.max(o.x || 0, r.net - (r.pre || 0)); }, e: 1 }),
  colas: dia(o => tx`Colas de menos de ${o.m} s de media`, () => tx('Reparte a la gente con otra pista u otro remonte, o sube el precio.'), () => { const m = media('cola', 2); return tarde() && m > 9 && { n: 1, m: Math.max(6, Math.round(m * .9)) }; }, o => +(o.x < o.m), { fin: (o, r) => { if (r.v > 20) o.x = r.cola; } }),
  piso: dia(() => tx('Pistas impecables al cerrar'), () => tx('Que ninguna baje del 45 % al cerrar. Los pisapistas trabajan de noche.'), () => tarde() && abiertas().length > 1 && { n: 1 }, o => o.x || 0, { fin: o => { o.x = abiertas().every(p => (p.qc ?? p.q) >= 45) ? (o.x || 0) + 1 : 0; } }),
  estrena: dia(o => tx`Esquía tú ${o.w}`, () => tx('Toca la pista y pulsa «Esquiarla». Así verás la estación como tus clientes.'), () => { const p = abiertas().find(p => openP(p) && !G.best[p.id]); return p && { n: 1, id: p.id, w: p.name }; }, o => +!!G.best[o.id], { x: o => !G.pistes.some(p => p.id == o.id), go: 'pistaReto' }),
  barra: dia(o => tx`${eur(o.n)} en restauración y servicios en una semana`, () => tx('Amplía lo que esté lleno o pon algo donde se junta la gente.'), () => { return media('ser', 2) > 150 && hoy('ser', () => G.fin.servicios, 8, 14.5, 50); }, () => G.fin.servicios, { e: 1, w: 2 }),
  verde: dia(() => tx('Vuelve a ganar dinero'), () => tx('Baja gastos de personal, ajusta el precio o cierra lo que no se use.'), () => media('net', 2) < -300 && G.money < 15000 && { n: 1 }, o => o.x || 0, { fin: (o, r) => { if (r.net > 0) o.x = (o.x || 0) + 1; }, w: 4 }),
  // De temporada: lo que no se cumple se paga en proporción
  aforo: tem(o => tx`${o.n.toLocaleString(h.loc(), { useGrouping: 'always' })} visitantes esta temporada`, () => tx('Cuenta desde diciembre.'), () => { const d = S.largo() - G.day, v = G.day ? media('v', 4) : S.demand(); return v > 20 && d > 1 && { n: red((G.vt | 0) + v * Math.min(d, 5), 25), a: G.vt | 0 }; }, () => (G.vt | 0) + (G.sum ? 0 : G.today | 0)),
  fama: tem(o => tx`Llega a ${o.n} de fama`, () => tx('La fama sigue a la satisfacción de cada semana.'), () => G.rep < 82 && { n: Math.round(Math.min(G.rep + 4, 86)), a: Math.round(G.rep) }, () => Math.floor(G.rep)),
  negocio: tem(o => tx`Gana ${eur(o.n)} en la temporada`, () => tx('Suma el resultado de cada mes, sin contar obras.'), () => { const d = S.largo() - G.day, m = media('net', 5); return m > 500 && d > 1 && { n: red((G.nt | 0) + m * Math.min(d, 5), 500), a: Math.max(0, G.nt | 0) }; }, () => Math.max(0, G.nt | 0), { e: 1 }),
  todo: tem(o => tx`Todas las pistas abiertas ${o.n} meses`, () => tx('Los cañones y la altura son tu seguro contra la falta de nieve.'), () => { const d = S.largo() - G.day; return abiertas().length > 1 && d > 4 && { n: 4 }; }, o => o.x || 0, { fin: o => { if (abiertas().every(p => openP(p))) o.x = (o.x || 0) + 1; } }),
  // Proyectos: rediseñar y crecer. Se encargan cuando quieras y las obras grandes se hacen en verano
  cambia: pro(o => tx`Acaba con la cola de ${o.w}`, () => tx('Cámbialo por uno mejor, pon otro al lado o rehaz esa zona. Vale cualquier solución que suba a más gente.'), () => { const l = G.lifts.filter(l => !l.ob && !l.prox && (l.cola || 0) > 7).sort((a, b) => b.cola - a.cola)[0]; if (!l) return; const len = R.lift[l.id].L, u = Object.keys(L).filter(t => libre(t) && S.canUp(l, t) && S.rate(t, len) > S.rateDe(l, len) * 1.2).sort((a, b) => L[a].base - L[b].base)[0]; return { n: 1, id: l.id, w: h.nom(l), q: aforo() + S.rateDe(l, len) * .4, r: eu(clamp(u ? S.upCost(l, u) * .35 : 6000, 3000, 45000)) }; }, o => +(aforo() >= o.q), { va: o => G.lifts.some(l => l.prox?.k == 'mod' || l.ob && l.ob.k != 'over' && l.ob.k != 'mej'), w: 4, go: 'lift' }),
  mejora: pro(o => tx`Mejora ${o.w}`, () => tx('Es de los que más se usan. Invierte en él dos veces: velocidad, comodidad o fiabilidad.'), () => { const l = G.lifts.filter(l => !l.ob && !l.prox && L[l.t].cls != 'suelo' && S.mejoras(l).filter(m => m.t).length > 1).sort((a, b) => (R.lift[b.id].last | 0) - (R.lift[a.id].last | 0))[0]; if (!l) return; const c = S.mejoras(l).filter(m => m.t).map(m => m.c).sort((a, b) => a - b); return { n: 2, id: l.id, w: h.nom(l), b: nivel(l), r: eu(clamp((c[0] + c[1]) * .4, 2500, 20000)) }; }, o => { const l = G.lifts.find(l => l.id == o.id); return l ? Math.max(0, Math.min(2, nivel(l) - o.b)) : 0; }, { va: o => G.lifts.some(l => l.id == o.id && (l.prox?.k == 'mej' || l.ob?.k == 'mej')), x: o => !G.lifts.some(l => l.id == o.id), w: 2, go: 'works' }),
  silla: pro(() => tx('Un telesilla de verdad'), () => tx('Une el pueblo o una pista con una cima.'), () => !cls(['silla', 'cabina', 'vaiven', 'tren']) && ['biplaza', 'telesilla', 'cuatro'].some(libre) && { n: 1, r: 14000 }, () => +!!cls(['silla', 'cabina', 'vaiven', 'tren']), { va: () => G.lifts.some(l => l.ob?.k == 'nueva' && L[l.t].cls == 'silla' || L[l.prox?.to || l.ob?.to]?.cls == 'silla'), w: 3, go: 'lift' }),
  cabinas: pro(() => tx('Cabinas sobre el valle'), () => tx('Inaugura una telecabina o un teleférico.'), () => !cls(['cabina', 'vaiven']) && ['cabina', 'teleferico', 'tricable'].some(libre) && { n: 1, r: 35000 }, () => +!!cls(['cabina', 'vaiven']), { va: () => G.lifts.some(l => ['cabina', 'vaiven'].includes(L[l.ob?.to || l.prox?.to || (l.ob ? l.t : '')]?.cls)), w: 2, go: 'lift' }),
  color: pro(o => [tx('Una pista verde para empezar'), tx('Una pista azul para disfrutar'), tx('Una pista roja con carácter'), tx('Domina la negra')][o.c], () => tx('El color sale solo de la pendiente. Cada nivel de esquiador busca el suyo.'), () => { const c = [0, 1, 2, 3].find(d => !G.pistes.some(p => p.use!=='sled' && p.diff == d)); return c != null && (c < 3 || G.stars > 2) && { n: 1, c, r: [4000, 4000, 6000, 10000][c] }; }, o => +G.pistes.some(p => p.use!=='sled' && p.diff == o.c && !p.ob), { va: o => G.pistes.some(p => p.use!=='sled' && p.diff == o.c && p.ob), w: 3, go: 'piste' }),
  metros: pro(o => tx`${(o.n / 1000).toLocaleString(h.loc(), { useGrouping: 'always' })} km de pistas`, () => tx('Alarga las que tienes, abre variantes o conquista otra ladera.'), () => { const m = S.mt(km()); return m > 500 && { n: red(m * 1.35 + 400, 500), a: Math.round(m * .5), r: eu(clamp(m * 1.6, 4000, 25000)) }; }, () => S.mt(km()), { w: 2, km: 1, va: () => G.pistes.some(p => p.ob), go: 'piste' }),
  arriba: pro(o => tx`Llega a los ${o.n.toLocaleString(h.loc(), { useGrouping: 'always' })} m`, () => tx('Más arriba hay mejor nieve y aguanta más. Enlaza un remonte con otro.'), () => { const m = techo(), M = S.metres(S.hi); return m && M - m > 150 && { n: Math.floor((m + Math.min(200, (M - m) * .5)) / 10) * 10, a: Math.round(m - 150), r: 16000 }; }, () => techo(), { va: o => G.lifts.some(l => l.ob?.k == 'nueva' && S.metres(S.height(l.bx, l.bz)) >= o.n), w: 2, go: 'lift' }),
  sitio: pro(() => tx('Sitio para todos'), () => tx('Hay gente que se da la vuelta porque no encuentra aparcamiento. Amplíalo o abre otro acceso.'), () => (G.turn || 0) > 10 && { n: S.capacity() + Math.min(180, red(G.turn, 20)), a: S.capacity() - 40, r: 5000 }, () => S.capacity(), { va: () => enc('parking') || enc('acceso') || enc('hotel'), w: 4, go: 'build' }),
  ancha: pro(o => tx`Da aire a ${o.w}`, () => tx('Es la pista con más bajadas. Ensánchala o abre una alternativa desde el mismo remonte.'), () => { const p = abiertas().filter(p => !p.wide && !p.prox && (p.last | 0) / p.len > 1.1).sort((a, b) => b.last / b.len - a.last / a.len)[0]; return p && { n: 1, id: p.id, w: p.name, q: G.pistes.length, r: eu(clamp(p.len * 12, 3000, 15000)) }; }, o => +(!!G.pistes.find(p => p.id == o.id && p.wide && !p.ob) || G.pistes.filter(p => !p.ob).length > o.q), { va: () => G.pistes.some(p => p.ob || p.prox), x: o => !G.pistes.some(p => p.id == o.id), w: 2, go: 'piste' }),
  atendida: pro(() => tx('Una estación bien atendida'), () => tx('Que los pisapistas y los socorristas lleguen a casi todas las pistas. Pon otro edificio o amplía los que tienes.'), () => { const c = cob(); return abiertas().length > 2 && c < 80 && { n: 90, a: Math.max(0, c - 10), r: 7000 }; }, cob, { va: () => ['garaje', 'socorro'].some(t => G.blds.some(b => b.t == t && b.ob)), w: 3, go: 'staff' }),
  escuela: edi('escuela', () => tx('Una escuela para los que empiezan'), () => tx(B.escuela.d), () => G.stars > 1),
  vistas: edi('restaurante', () => tx('Comer con vistas'), () => tx('Abre un restaurante en lo alto, junto a la salida de un remonte.'), () => 1, b => S.alti(b.x, b.z) > 44),
  hotel: edi('hotel', () => tx('Noches en la nieve'), () => tx('Construye un hotel. Es obra de verano.')),
  puerta: edi('acceso', () => tx('Otra puerta de entrada'), () => tx('Construye un acceso por carretera en otro punto de la montaña, con un remonte al lado.'), () => G.lifts.length > 3),
  plaza: pro(() => tx('Un pueblo con vida'), () => tx('Remodela la plaza del pueblo en verano.'), () => G.vil < 3 && G.stars > 2 && { n: 1, q: G.vil, r: G.vil > 1 ? 30000 : 13000 }, o => +(G.vil > o.q), { va: () => G.obg.some(w => w.k == 'vil') })
};
const TUT = ['t1', 't2', 'tn', 't3', 't4', 'p1', 't5', 'p2', 'pn', 't6', 't7'];
const nuevo = s => { // elige un reto que tenga sentido ahora y que no se haya visto hace poco
  if (s == 0) { const t = TUT.find(k => !G.ret.hechos.includes(k) && (!K[k].si || K[k].si())); if (t && !G.ready) return { k: t, n: K[t].n || 1, r: K[t].r }; }
  if (G.sum && s < 2 || s && !G.lifts.length || s == 1 && !G.season) return null;
  let m; for (const k in K) { const d = K[k]; if (d.s != s || d.tut || G.ret.vis.includes(k) || !s && k == G.ret.ult) continue; const o = d.ini(); if (!o || d.v({ k, ...o }) >= o.n) continue; const w = (d.w || 1) * (.6 + Math.random()); if (!m || w > m.w) m = { w, o: { k, ...o } }; }
  if (!m) { if (G.ret.vis.some(k => K[k].s == s)) G.ret.vis = G.ret.vis.filter(k => K[k].s != s); return null; }
  m.o.r = m.o.r || (s ? eu(nv() * 1.4) : red(clamp(Math.abs(media('inc', 4)) * .08, 400, 2500), 50)); G.ret.vis.push(m.o.k); if (!s) G.ret.ult = m.o.k; const mio = G.ret.vis.filter(k => K[k].s == s), tope = [4, 2, 4][s]; if (mio.length > tope) G.ret.vis.splice(G.ret.vis.indexOf(mio[0]), 1); return m.o;
};
const paga = (n, o, ev, p) => { S.pay(n, 'premios'); if (p) {S.presti(p);T.earn(Math.max(1, Math.round(p * .65)));} S.on(ev, { t: T.titulo(o), r: n, p, k: o.k }); };
// Localiza por identificador, no por nombre: la pista puede haber cambiado de nombre desde que llegó el reto.
T.pistaDeReto = o => o.k == 'estrena' ? G.pistes.find(p => p.id == o.id) : o.k == 't5' && !G.sum ? abiertas().find(openP) : null;
T.titulo = o => K[o.k].t(o); T.texto = o => K[o.k].d(o); T.go = o => K[o.k].go == 'pistaReto' && !T.pistaDeReto(o) ? null : K[o.k].go; T.dinero = o => !!K[o.k].e; T.avance = o => { const v = K[o.k].v(o), a = o.a || 0; return { v: Math.min(v, o.n), n: o.n, f: clamp((v - a) / (o.n - a || 1), 0, 1), enc: !!o.ant }; };
S.cambiaReto = s => { const o = G.ret.s[s]; if (!o || K[o.k].tut || o.ant || G.ret.cam == G.season * 100 + (G.sum ? 99 : G.day)) return; G.ret.s[s] = null; const n = nuevo(s); G.ret.s[s] = n || o; if (n) G.ret.cam = G.season * 100 + (G.sum ? 99 : G.day); S.on('reto'); };
const agrado = s => clamp((s - 30) / 30, .15, 1.4) * .085; let visto = null, nv0 = 0;
T.tick = () => { // dos veces por segundo de juego
  if (G.sand) return; if (visto != R.sats) { visto = R.sats; nv0 = 0; } let q = 0; for (; nv0 < visto.length; nv0++) { q += agrado(visto[nv0]); G.ps = (G.ps | 0) + 1; } if (q) S.presti(q); /* cada uno suma al irse, no todos de golpe al final */ for (let s = 0; s < 3; s++) { let o = G.ret.s[s]; const d = o && K[o.k]; if (d) {
    if (d.x?.(o)) o = G.ret.s[s] = null;
    else if (d.v(o) >= o.n) { G.ret.s[s] = null; G.ret.hechos.push(o.k); if (G.ret.hechos.length > 60) G.ret.hechos.splice(G.ret.hechos.findIndex(k => !TUT.includes(k)), 1); G.ret.n++; if (!s) G.ret.mal = 0; paga(o.r - (o.ant || 0), o, 'mission', d.p); G.ret.pausa[s] = d.tut ? 0 : 6; o = null; }
    else if (!o.ant && d.va?.(o)) { o.ant = eu(o.r * .4); paga(o.ant, o, 'anticipo'); } }
    if (!o && !G.ret.s[s] && (G.ret.pausa[s] = (G.ret.pausa[s] || 0) - 1) <= 0) { G.ret.s[s] = nuevo(s); G.ret.pausa[s] = 8; if (G.ret.s[s]) S.on('reto', G.ret.s[s]); } }
};
T.cierre = r => { // al acabar el día
  if (G.sand) return; r.baj = bajadas(); r.taq = G.fin.forfaits; r.noc = G.fin.noche + G.fin.hotel; for (const o of G.ret.s) if (o) K[o.k].fin?.(o, r);
  const c = G.ret.s[0]; if (c && !K[c.k].tut && K[c.k].v(c) < c.n && (c.dias = (c.dias | 0) + 1) >= ({ verde: 4 }[c.k] || 1)) { G.ret.s[0] = null; G.ret.pausa[0] = 0; G.ret.mal = (G.ret.mal | 0) + 1; } /* sin castigo: lo que no sale hoy deja sitio a otro más asequible */ G.vt = (G.vt | 0) + r.v; G.nt = (G.nt || 0) + r.net - (r.pre || 0); if (r.v) S.presti(Math.max(0, r.v - (G.ps | 0)) * agrado(r.sat)); G.ps = 0;
  if (r.v > 0) T.earn(1 + Math.min(4, Math.floor(r.v / 75)));
  if (G.money < 0 && !G.aval) { G.aval = 1; S.pay(12000, 'premios'); G.ret.s[0] = { k: 'verde', n: 2, r: 4000 }; S.on('aval', 12000); }
};
T.temporada = () => { if (G.vt > 0 && G.nt > 0) T.earn(8 + Math.min(6, Math.floor(G.nt / 10000))); G.ant = { v: G.vt | 0, net: G.nt | 0 }; const o = G.ret.s[1]; if (o) { const f = T.avance(o).f; if (f > .5) paga(eu(o.r * f * .7), o, 'parcial', Math.round(K[o.k].p * f * .5)); } G.ret.s[1] = null; if (G.ret.s[0] && !K[G.ret.s[0].k].tut) G.ret.s[0] = null; G.vt = 0; G.nt = 0; };
T.start = g => { G = g; R = S.R; if (!g.lib) { const viejo = g.lifts.length || g.visitors || g.ready; // partidas anteriores: conserva todo lo que ya tenía desbloqueado
    g.rit = 2; g.lib = viejo ? [...new Set([...T.INI, ...Object.keys(L).filter(t => L[t].star <= g.stars), ...Object.keys(B).filter(t => B[t].star <= g.stars)])] : [...T.INI]; g.paso = viejo ? T.COLA.filter(t => g.lib.includes(t)).length : 0; g.pres = T.PASOS[g.paso - 1] || 0; g.elige = 0; }
  if (!g.rit) { g.rit = 1; const V = [0, 12, 30, 52, 80, 114, 152, 196, 246, 302, 366, 438, 518, 606, 702, 806, 918, 1038, 1166], a = PASOS_ANT[g.paso - 1] || 0, b = PASOS_ANT[g.paso]; if (b) g.pres = a + (b - a) * clamp((g.pres - V[g.paso]) / (V[g.paso + 1] - V[g.paso]), 0, .99); } // la misma novedad y la misma parte de la barra, con la escala nueva
  if (g.rit < 2) { // migra el porcentaje de la barra sin perder desbloqueos ni elecciones pendientes
    const a = PASOS_ANT[g.paso - 1] || 0, b = PASOS_ANT[g.paso], c = T.PASOS[g.paso - 1] || 0, d = T.PASOS[g.paso];
    g.pres = b ? c + (d - c) * clamp((g.pres - a) / (b - a), 0, .999) : Math.max(c, g.pres || 0); g.rit = 2;
  }
  if (!g.sand && !g.lib.includes('garaje')) { if (g.lib.includes('socorro') && T.COLA.some(t => !g.lib.includes(t))) g.elige = (g.elige | 0) + 1; for (const t of T.INI) if (!g.lib.includes(t)) g.lib.push(t); } // el puesto de socorro ya no gasta una novedad: se devuelve
  if (!g.ret) g.ret = { s: [null, null, null], vis: [], hechos: g.visitors ? [...TUT] : [], n: 0, pausa: [0, 0, 0] }; g.alm = g.alm || []; for (const [a, b] of [['t3', 'tn'], ['t5', 'p1'], ['t5', 'p2'], ['t6', 'p1'], ['t6', 'p2'], ['t6', 't7']]) if (g.ret.hechos.includes(a) && !g.ret.hechos.includes(b)) g.ret.hechos.push(b); /* pasos añadidos después */ if (g.ret.s[0]?.k == 't6') g.ret.s[0].n = 1; migraInvestigacion(g); };
return T; };
})(typeof window != 'undefined' ? window : globalThis);
