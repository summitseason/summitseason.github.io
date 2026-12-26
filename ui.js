// Interfaz: paneles, ratón y dedos, guardado, esquiar.
(function () {
const S = SIM, V = VIEW, L10 = LANG, tx = L10.tx, H = L10.html, low = L10.low, RT = S.RETOS, { DIFF, LIFTS, BLDS, STAFF, ADS, dist, clamp } = S, $ = id => document.getElementById(id), KEYSAVE = 'cota-alta-2';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const eur = n => Math.round(n).toLocaleString(L10.loc[L10.id], { useGrouping: 'always' }) + ' €', num = n => Math.round(n).toLocaleString(L10.loc[L10.id], { useGrouping: 'always' }), sgn = n => `<b class="${n < 0 ? 'neg' : 'pos'}">${n > 0 ? '+' : ''}${eur(n)}</b>`;
const plural = (n, a, b) => `${num(n)} ${tx(n == 1 ? a : b)}`;
const dec = n => n.toFixed(1).replace('.', L10.id == 'en' ? '.' : ',');
const cv = $('c'); let G, playing = false, speed = 1, tool = null, sel = null, panel = null, raw = null, rot = 0, undo = null, mute = (() => { try { return localStorage.getItem('estacion-sonido') == '0'; } catch { return false; } })(), follow = null;
const STAR = on => `<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="${on ? '#e9c46a' : '#4b535c'}" d="M10 1l2.7 5.8 6.3.7-4.700 4.300 1.300 6.200L10 14.900 4.400 18l1.300-6.200L1 7.500l6.300-.7z"/></svg>`;
const I = { piste: 'M7 3c10 4-6 8 3 12s6 5 4 9M12 3c9 5-5 7 3 11s6 6 4 10', lift: 'M2 9L26 3M14 6v6M8 12h12M9 12v8h10v-8M8 23h12', build: 'M4 14L14 5l10 9M7 12v11h14V12M12 23v-6h4v6', staff: 'M14 13a4.500 4.500 0 100-9 4.500 4.500 0 000 9zM5 24c0-6 4-8 9-8s9 2 9 8', money: 'M4 24V4M4 24h21M9 19v-5M15 19V9M21 19V6', people: 'M4 5h20v14H14l-6 5v-5H4zM9 10h10M9 14h6', menu: 'M4 7h20M4 14h20M4 21h20', snow: 'M14 3v22M4.500 8.500l19 11M23.500 8.500l-19 11M11 5l3 3 3-3M11 23l3-3 3 3' };
const OBRA = [['lift', 'Remontes'], ['piste', 'Pistas'], ['build', 'Edificios'], ['acc', 'Accesos']], enObra = k => OBRA.some(q => q[0] == k), TECLA = ['piste', 'lift', 'build', 'snow', 'staff', 'money', 'people', 'menu'];
const DOCK = [['snow', 'Nieve'], ['staff', 'Personal'], ['lift', 'Construir', 1], ['money', 'Cuentas'], ['people', 'Gente']]; I.obra = 'M14 5v18M5 14h18';
const ico = k => `<svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const drawDock = () => { $('dock').innerHTML = DOCK.map(([k, n, g]) => `<button data-p="${k}" ${g ? 'class="big"' : ''}>${ico(g ? 'obra' : k)}${tx(n)}</button>`).join(''); };

/* ---------- Sonido ---------- */
let ac; const beep = (f, d = .1, t = 0, v = .05, type = 'sine') => { if (mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d); };
/* ---------- Música ---------- */
let mvol = .6, mini = 0, mpuesta = false; try { mvol = clamp(+(localStorage.getItem('estacion-musica') ?? .6), 0, 1); mini = +localStorage.getItem('estacion-pieza') || 0; } catch { }
const PIEZAS = ['nieve', 'valle', 'cumbre'].map(k => `musica/${k}.mp3`); MUSICA.alCambiar = n => { try { localStorage.setItem('estacion-pieza', n); } catch { } };
function musica() { // las tres piezas, una tras otra; no se descarga nada en silencio ni antes de tener la montaña
  if (!ac) return; if (mute || !mvol) { if (mpuesta) MUSICA.quita(); mpuesta = false; return; } if (!playing || mpuesta) return; mpuesta = true; MUSICA.volumen(mvol); MUSICA.pon(ac, PIEZAS, musica.ya ? undefined : mini).catch(() => { mpuesta = false; setTimeout(musica, 30000); }); musica.ya = 1; }
const sfx = k => { if (!mute && (k == 'ok' || k == 'star' || k == 'bad')) MUSICA.aparta(); SONIDO[k]?.(); }, SONIDO = { ok: () => [392, 523, 659].forEach((f, i) => beep(f, .22, i * .08, .05, 'triangle')), star: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .5, i * .13, .06, 'triangle')), bad: () => { beep(196, .3, 0, .06, 'square'); beep(147, .4, .16, .05, 'square'); }, tap: () => beep(700, .04, 0, .025), coin: () => { beep(988, .08, 0, .03); beep(1319, .2, .07, .03); } };
let wind; function ambient() { // viento de fondo: más presente cuanto más arriba y más cerca del suelo
  if (!ac) return; if (!wind) { const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { q = q * .97 + (Math.random() * 2 - 1) * .03; d[i] = q * 6; } for (let i = 0; i < 4000; i++) d[d.length - 4000 + i] = d[d.length - 4000 + i] * (1 - i / 4000) + d[i] * (i / 4000); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = .5; g.gain.value = 0; s.connect(f).connect(g).connect(ac.destination); s.start(); wind = [f, g]; }
  const t = performance.now() / 1000, h = clamp((S.height(C.x, C.z) - S.lo) / (S.hi - S.lo), 0, 1), k = .5 + .3 * Math.sin(t * .23) + .2 * Math.sin(t * .61); wind[0].frequency.setTargetAtTime(260 + 260 * k + h * 200, ac.currentTime, .5); wind[1].gain.setTargetAtTime(mute || V.ride || document.hidden ? 0 : (.006 + .02 * h * k + (S.falling() ? .015 : 0)) * clamp(1.25 - C.d / 420, .3, 1), ac.currentTime, .4);
}
addEventListener('pointerdown', () => { try { ac = ac || new (window.AudioContext || webkitAudioContext)(); ac.resume(); musica(); } catch { } }, true);

/* ---------- Avisos ---------- */
function toast(html, cls = '', ms = 5200, btn) { const d = document.createElement('div'); d.className = 'toast ' + cls; d.innerHTML = H(`<span>${html}</span>`); if (btn) { const b = document.createElement('button'); b.textContent = tx(btn[0]); b.onclick = () => { btn[1](); d.remove(); }; d.append(b); } $('toasts').append(d); while ($('toasts').children.length > (innerWidth < 560 ? 2 : 3)) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), ms); }
S.on = (k, d) => {
  if (!playing || TU.calla(k)) return;
  if(k==='camp'){
    const {kind,r}=d;
    const label=kind==='completed'?' · +'+eur(r.fee):'';
    toast('<b>'+tx(campTitle[kind])+label+'</b>'+camps.name(r)+' · '+esc(r.piste),kind==='cancelled'?'bad':'big',kind==='offer'?16000:6500,['Ver',()=>{setTool(null);show('camps');}]);
    if(kind==='completed')sfx('coin');
    store(true);
  }
  if (k == 'msg') { if (corre && d.kind != 'bad') return; toast(esc(d.t), d.kind == 'bad' ? 'bad' : '', 6500, d.at && ['Ver', () => V.fly(d.at[0], d.at[1], 26)]); if (d.kind == 'bad') sfx('bad'); }
  if (k == 'built') { V.recien(d.kind, d.o); V.sync(); undo = d; sfx('ok'); toast(esc(d.o.ob ? tx`Obra encargada: ${S.nom(d.o)}, ${coste(d.cost??d.o.cost)}.` + ' ' + (d.o.ob.plan ? tx('Empieza al acabar la temporada.') : cuando(d.o, d.o.ob)) : G.sand ? tx`Construido: ${S.nom(d.o)}.` : tx`Construido: ${S.nom(d.o)}, ${eur(d.cost??d.o.cost)}`), '', 9000, ['Deshacer', () => { if (undo == d && G[d.kind].includes(d.o)) { S.remove(d.kind, d.o, true); sel = null; show(null); } }]); }
  if (k == 'removed') { V.sync(); if (sel?.o == d.o) { sel = null; show(null); } }
  if (k == 'mission') { toast(`<b>${esc(d.t)}</b>${tx`Conseguido: +${eur(d.r)}`}`, 'big', 6000); sfx('coin'); goal(); }
  if (k == 'parcial') toast(`<b>${esc(d.t)}</b>${tx`Conseguido en parte: +${eur(d.r)}`}`, 'big', 9000);
  if (k == 'anticipo') { toast(`<b>${esc(d.t)}</b>${tx`Anticipo del proyecto: +${eur(d.r)}`}`, 'big', 7000); sfx('coin'); goal(); }
  if (k == 'personal') toast(tx('Tu personal trabaja ahora desde edificios con su zona de acción. Te los hemos puesto gratis: míralos en Personal y trasládalos si quieres.'), 'big', 12000);
  if (k == 'aval') toast(tx`El ayuntamiento te presta apoyo: +${eur(d)}`, 'big', 9000);
  if (k == 'paso') { sfx('star'); goal(); }
  if (k == 'libre') { const c = d.c, l = c && G.lifts.find(q => q == c.o); toast(`<b>${tx(NOV(d.t).n)}</b>${!c ? tx('Ya puedes construirlo.') : c.cola ? tx`En ${esc(S.nom(l))} la espera es de ${c.cola} s. Con esto subiría ${dec(c.g)} veces más gente.` : tx`En lugar de ${esc(S.nom(l))} subiría ${dec(c.g)} veces más gente.`}`, 'big', 12000, c && ['Ver', () => { const r = S.R.lift[l.id]; V.fly((l.ax + l.bx) / 2, (l.az + l.bz) / 2, clamp(r.L * 1.3, 40, 300)); select({ kind: 'lifts', o: l }); }]); sfx('ok'); goal(); }
  if (k == 'reto') goal();
  if (k == 'star') { const n = S.SOLAR.filter(s => s.e == d).length; dirty = true; if (n) setTimeout(() => toast(`<b>${tx('El pueblo crece')}</b>${tx('Hay casas nuevas y más solares donde construir.')}`, 'big', 8000), 2500); toast(`<b>${tx`${d} estrellas`}</b>${G.sand ? '' : tx`Conseguido: +${eur(RT.BONO[d] || 0)}`}`, 'big', 9000); sfx('star'); }
  if (k == 'dayend') { const o = d; if (o.v || o.net) toast(`<b>${tx`Balance del mes ${o.d + 1}`}</b>${plural(o.v, 'visitante', 'visitantes')}${o.sat == null ? '' : ', ' + tx`satisfacción ${o.sat}`}${o.noche ? `. ${tx`De noche: ${eur(o.noche)}`}` : ''} · ${sgn(o.net).replace('class="neg"', 'style="display:inline;font-size:17px"').replace('class="pos"', 'style="display:inline;font-size:17px"')}`, 'big', 6000); store(true); V.paint(); }
  if (k == 'newday') { V.paint(); store(); if ((G.nd = (G.nd | 0) + 1) < 4 && playing) setTimeout(() => playing && !G.sum && toast(`<b>${tx`Mes ${G.day + 1} de ${S.largo()}`}</b>${tx('Cada día representa un mes del invierno.')}`, 'big', 8000), 600); }
  if (k == 'noche') { G.nn = (G.nn | 0) + 1; if (G.nn < 3) { const n = d.pis.length, c = G.pistes.filter(p => p.gun && !p.closed).length; toast(`<b>${tx(d.ski?'Esquí nocturno hasta las 22:00':'Cae la noche')}</b>${[n && tx`Pistas por alisar: ${n}`, c && G.guns && tx`Con cañones: ${c}`, d.mec.length && tx`Remontes en revisión: ${d.mec.length}`, d.g && tx`Gente en el pueblo: ${d.g}`].filter(Boolean).join('. ')}.`, 'big', 9000); } }
  if (k == 'especial') toast(`<b>${tx(d.n)}</b>${tx(d.d)}`, 'big', 9000);
  if (k == 'season') toast(`<b>${tx`Fin de la temporada ${d.n}`}</b>${tx`${plural(d.v, 'visitante', 'visitantes')} y ${eur(d.net)} de resultado.`}`, 'big', 12000);
  if (k == 'summer') { setTool(null); V.snow(true); V.sync(); show('works'); store(true); sfx('star'); }
  if (k == 'winter') { corre = 0; V.snow(true); dirty = true; if (panel == 'works') show(null); toast(`<b>${tx`Empieza la temporada ${G.season}`}</b>${tx(ENC)}`, 'big', 8000); C.tx = 0; C.tz = 76; C.td = 90; store(true); sfx('star'); }
  if (k == 'work' || k == 'done' || k == 'guns') dirty = true; if (k == 'snow') snowy = true;
  if (k == 'event') { event(); sfx('coin'); }
};
let corre = 0, dirty = false, snowy = false, painted = 0, psig = '';
function event() { const e = G.ev && S.EVENTS[G.ev.k]; $('event').hidden = !e || !!V.ride; if (e) $('event').innerHTML = H(`<h2>${e.t}</h2><p>${e.d}</p><div class="row"><button class="go" data-ev="1">${e.a}</button><button data-ev="">${e.b}</button></div>`); }
$('event').onclick = e => { const b = e.target.closest('[data-ev]'); if (b) { S.answer(!!b.dataset.ev); event(); sfx('tap'); } };
const estrecha = () => innerWidth <= 560;
const temporada = () => { // los cinco meses de un vistazo: cuánta gente se espera en cada uno
  const l = S.semanas(), w = 308 / l.length, now = G.sum ? -1 : G.day, q = S.semana(G.sum ? 0 : G.day), i = l.findIndex((o, k) => k > now && S.estrena(k)), s = i > 0 ? l[i] : null; return `<h3>${tx('Gente que se espera cada mes')}</h3><svg class="chart" viewBox="0 0 308 62" role="img" aria-label="${tx('Gente que se espera cada mes')}">${l.map((o, k) => `<rect x="${(k * w + 1.5).toFixed(1)}" y="${(60 - o.f * 34).toFixed(1)}" width="${(w - 3).toFixed(1)}" height="${(o.f * 34).toFixed(1)}" rx="2" fill="${k == now ? '#fff' : o.f > 1.2 ? '#e3b25c' : '#7f9ab5'}" opacity="${k < now ? .4 : 1}"><title>${tx`Mes ${k + 1}`}${o.n ? ': ' + tx(o.n) : ''}</title></rect>`).join('')}</svg>`
    + (q.n && !G.sum ? kv(tx(q.n), tx('Este mes')) : '') + (s ? kv(tx(s.n), i - now == 1 ? tx('El mes que viene') : tx`En ${i - Math.max(0, now)} meses`) : ''); };
const PLAZO = ['Pronto', 'Esta temporada', 'Proyecto'];
function goal() { // los tres retos; plegado en el móvil solo se ve el que está más cerca
  const el = $('goal'), l = G.sand ? [] : G.ret.s.map((o, i) => o && { o, i, a: RT.avance(o) }).filter(Boolean), nov = !G.sand && G.elige > 0; el.hidden = !l.length && !nov || !!V.ride; if (el.hidden) return;
  const guia = l.find(q => RT.K[q.o.k].tut), top = guia || l.reduce((m, q) => !m || q.a.f > m.a.f + .001 ? q : m, null), hoy = G.season * 100 + (G.sum ? 99 : G.day);
  const h = (nov ? `<button class="go nov" data-r="nuevo">${tx('Elige tu próxima novedad')}</button>` : '') + l.map(q => { const { o, i, a } = q, m = v => RT.dinero(o) ? eur(v) : num(v), T = RT.K[o.k].tut, destino = RT.go(o);
    return `<div class="reto ${q == top ? 'cerca' : ''}"><small>${tx(T ? 'Primeros pasos' : PLAZO[i])}</small><em>+${eur(o.r - (o.ant || 0))}</em><h2>${esc(RT.titulo(o))}</h2>${a.n > 1 || a.enc ? `<div class="bar g"><i style="width:${Math.round(a.f * 100)}%"></i></div>` : ''}<p>${esc(RT.texto(o))}</p><footer>${a.enc ? tx('En obras') : a.n > 1 ? tx`${m(Math.floor(a.v))} de ${m(a.n)}` : ''}<span></span>${!T && !a.enc && G.ret.cam != hoy ? `<button data-r="cambia" data-i="${i}">${tx('Cambiar de reto')}</button>` : ''}${destino ? `<button data-r="ir" data-i="${i}" ${T || destino == 'pistaReto' ? 'class="go"' : ''}>${tx(destino == 'pistaReto' ? 'Ir a la pista' : enObra(destino) ? 'Construir' : 'Ver')}</button>` : ''}</footer></div>`; }).join('');
  el.classList.toggle('guia', !!guia); if (el._h != h) { el.innerHTML = h; el._h = h; }
}

$('goal').onclick = e => {
  const b = e.target.closest('[data-r]'); sfx('tap'); if (!b) { $('goal').classList.toggle('abre'); return hud(); } const i = b.dataset.i;
  if (b.dataset.r == 'nuevo') { setTool(null); return show('nuevo'); } if (b.dataset.r == 'cambia') { S.cambiaReto(+i); goal(); } if (b.dataset.r == 'ir') {
    const o = G.ret.s[i], destino = o && RT.go(o); if (!destino) return;
    setTool(null);
    if (destino == 'pistaReto') {
      const p = RT.pistaDeReto(o); if (!p) return;
      const [x, z] = p.pts[p.pts.length >> 1]; V.fly(x, z, clamp(p.len * 1.3, 40, 300));
      $('goal').classList.remove('abre'); return select({ kind: 'pistes', o: p });
    }
    const p = o.k == 'tn' && (G.pistes.find(p => S.linked(p) && S.alDia(p, 1)) || G.pistes.find(p => S.linked(p)));
    if (p) select({ kind: 'pistes', o: p }); else show(destino);
  }
};

/* ---------- Idioma ---------- */
const fixed = []; // textos fijos de index.html, con su original en español
for (const e of document.querySelectorAll('[data-i]')) fixed.push([e, null, e.textContent]); for (const a of ['aria-label']) for (const e of document.querySelectorAll('[' + a + ']')) fixed.push([e, a, e.getAttribute(a)]);
function speak(id) { // cambia todo lo que se ve al idioma elegido
  L10.set(id); document.documentElement.lang = id; for (const [e, a, t] of fixed) a ? e.setAttribute(a, tx(t)) : e.textContent = tx(t); for (const q of $('langs').children) q.setAttribute('aria-pressed', q.dataset.l == id);
  drawDock(); drawMaps(); drawModes(); if (!otras || elegida) $('mapd').textContent = describe(pickd); $('warn').hidden = true; $('son').setAttribute('aria-label', tx(mute ? 'Activar sonido' : 'Silenciar')); if (tool) { $('plan')._h = null; panelObra(); } $('goal')._h = $('season')._t = $('stars')._n = null; if (G && playing) { hud(); goal(); event(); if (panel) show(panel, true); } else cont();
}

/* ---------- Paneles ---------- */
const head = t => `<header class="cab"><h2>${tx(t)}</h2><button class="x" data-a="close" aria-label="Cerrar">×</button></header>`, kv = (a, b) => `<div class="kv"><span>${tx(a)}</span>${/^<b/.test(b) ? b : `<b>${tx(b)}</b>`}</div>`, bar = (v, g) => `<div class="bar ${g ? 'g' : ''}"><i style="width:${clamp(v, 0, 100)}%"></i></div>`;
const tabs = k => head('Construir') + `<div class="tabs">${OBRA.map(([q, n]) => `<button data-a="open" data-k="${q}" class="${q == k ? 'on' : ''}">${tx(n)}</button>`).join('')}</div>`;
const coste = v => G.sand ? tx('Gratis') : eur(v);
const wk = n => plural(n, 'semana', 'semanas');
const FOTOS = {}, porhacer = new Set(), foto1 = id => { if (!FOTOS[id]) porhacer.add(id); return FOTOS[id] ? `style="background-image:url(${FOTOS[id]})"` : ''; }; // las fotos se hacen de una en una, sin parar el juego
const revela = () => { for (const id of porhacer) { porhacer.delete(id); if (!panel) return porhacer.clear(); FOTOS[id] = id.includes('#') ? V.thumb(id.split('#')[0], 1, +id.split('#')[1]) : V.thumb(id); for (const e of $('sheet').querySelectorAll(`[data-f="${id}"]`)) e.style.backgroundImage = `url(${FOTOS[id]})`; return; } };
const shop = (list, k) => { let g; return Object.entries(list).filter(([id, o]) => !o.fuera && (id == 'acceso') == (k == 'acc')).map(([id, o]) => {
  const star = !S.libre(id), late = !o.inv && !S.cabe(o.w), lock = star, alm = G.alm.some(a => a.t == id) && !G.sand, on = tool?.t == id, h = o.g && o.g != g ? `<h3>${g = o.g}</h3>` : '';
  if (lock) return `${h}<div class="cerr"><svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="M7 13h14v10H7zM10 13V9a4 4 0 018 0v4"/></svg><b>${o.n}</b><small>${tx('Llegará con el prestigio.')}</small></div>`;
  const datos = [...(k == 'build' && !S.SERV?.[id] && !BLDS[id].park && (BLDS[id].cap || BLDS[id].beds) ? datosB({ t: id }, 1).slice(0, 2).filter(r => r[0] != 'Gasto por cliente').map(r => tx(r[0]) + ' ' + r[1]) : S.alcance({ t: id }, 1) ? [tx('Alcance') + ' ' + num(S.mt(S.alcance({ t: id }, 1))) + ' m'] : []), ...(o.max ? [tx`hasta ${num(S.mt(o.max))} m`, tx`${num(S.rate(id, Math.min(o.max, 180)) * 98)} viajes al día`] : []), ...(G.sand ? [] : [tx`${eur(o.up)} por semana`]), ...(o.w && !S.libreObra() ? [tx`${wk(o.w)} de obra`] : [])].map(t => `<u>${t[0].toUpperCase() + t.slice(1)}</u>`).join('');
  return `${h}<button class="card pic ${on ? 'on' : ''}" data-a="tool" data-k="${k == 'acc' ? 'build' : k}" data-t="${id}"><i data-f="${id}" ${foto1(id)}></i><div><b>${o.n}</b><em>${G.sand ? tx('Gratis') : o.per ? tx`desde ${eur((o.cost || o.base * (alm ? .3 : 1)) + o.per * 28)}` : eur(o.cost)}</em></div><span>${tx(o.d)}${late ? ` <b class="neg">${tx('No llega a este invierno.')}</b>` : ''}</span><small class="datos">${datos}</small></button>`; }).join(''); };
const ENC = 'Las obras grandes se encargan ahora y empiezan al acabar la temporada.', NOV = t => LIFTS[t] || BLDS[t];
const winter = () => S.abierto() ? '' : `<p class="note">${tx(ENC)}</p><div class="row tight"><button data-a="open" data-k="works">${tx('Plan de obras')}</button></div>`;
const dia = (w, m = 'long') => S.fechaSem(w).toLocaleDateString(L10.loc[L10.id], { day: 'numeric', month: m });
const cuando = (o, w) => { if (!G.sum && w.inv) return ''; const p = S.prevision(o, w); return p.tarde ? tx('No llega a este invierno.') : (w.nv ? tx('Parada hasta que se vaya la nieve.') + ' ' : '') + tx`Lista hacia el ${dia(p.fin)}.`; };
const MESES = () => { const o = []; for (let k = 0, a = null; k < S.SUMMER; k++) { const m = S.fechaSem(k), n = m.getMonth(); if (n != a) { o.push([k, m.toLocaleDateString(L10.loc[L10.id], { month: 'narrow' })]); a = n; } } return o; };
const calendario = () => { // de abril a noviembre: qué obra va cuándo
  const pr = ['lifts', 'pistes', 'blds'].flatMap(k => G[k].filter(o => o.prox).map(o => [o, { ...o.prox, W: o.prox.W || o.prox.w }, k])), l = [...S.pending(), ...pr]; if (!l.length) return ''; const X = w => (clamp(w / S.SUMMER, 0, 1) * 100).toFixed(1), now = G.sum ? G.sum.w + (G.sum.f || 0) : -1, ms = MESES();
  const fila = ([o, w, k]) => { const plan = w.plan || pr.some(q => q[1] == w), otro = plan && G.sum, inv = !G.sum && w.inv, p = otro || inv ? null : S.prevision(o, w), tarde = p?.tarde, ini = p && w.w < w.W ? Math.max(0, now - (w.W - w.w)) : p?.ini, t = inv ? wk(Math.max(.2, w.w) + .49 | 0 || 1) : w.k == 'del' ? tx('Desmontar al acabar la temporada') : otro ? tx('Próximo verano') : tarde ? tx('No llega a este invierno.') : `${dia(ini, 'short')} – ${dia(p.fin, 'short')}`;
    return `<button class="obra" ${o ? `data-a="go" data-k="${k}" data-id="${o.id}"` : ''}><span><b>${esc(o ? S.nom(o) : tx(w.t))}</b><small class="${tarde ? 'neg' : ''}">${t}</small></span>${p && w.k != 'del' ? `<i><s style="left:${X(ini)}%;width:${Math.max(1.5, X(p.fin) - X(ini))}%" class="${tarde ? 'mal' : ''}"></s>${w.w < w.W ? `<s class="ya" style="left:${X(ini)}%;width:${Math.max(0, X(now) - X(ini))}%"></s>` : ''}${now >= 0 ? `<u style="left:${X(now)}%"></u>` : ''}</i>` : ''}</button>`; };
  return `<div class="cal"><div class="meses">${ms.map(([k, m], i) => `<span style="width:${((ms[i + 1]?.[0] ?? S.SUMMER) - k) / S.SUMMER * 100}%">${m}</span>`).join('')}</div>${l.map(fila).join('')}</div>`; };
const mejoras = () => { // en invierno: lo que hoy va mal es lo que hay que preparar
  const l = G.lifts.filter(o => !o.ob && !o.prox && (o.cola || 0) > 6).sort((a, b) => b.cola - a.cola).slice(0, 3), q = Object.entries(Object.keys(G.ops).length ? G.ops : G.lastOps).filter(x => x[0][0] == '-').sort((a, b) => b[1] - a[1]).slice(0, 3); if (!l.length && !q.length) return '';
  return `<h3>${tx('Qué pide la estación')}</h3>` + l.map(o => `<button class="line" data-a="go" data-k="lifts" data-id="${o.id}"><span>${esc(S.nom(o))}</span><small>${tx`Espera media: ${Math.round(o.cola)} s`}</small></button>`).join('') + q.map(x => kv(x[0].slice(1), num(x[1]))).join(''); };
const almacen = () => G.alm.length && !G.sand ? `<h3>${tx('En el almacén')}</h3><p>${tx('Volver a montarlo cuesta un tercio de la máquina.')}</p>` + G.alm.map((a, i) => `<div class="prow"><span class="line"><span>${tx(LIFTS[a.t].n)}</span></span><button data-a="vende" data-i="${i}">${tx`Vender por ${eur(a.v * .4)}`}</button></div>`).join('') : '';
const encargo = o => { const w = o.prox || o.ob?.plan && o.ob; return w ? `<h3>${tx(w.k == 'del' ? 'Desmontar al acabar la temporada' : 'Encargada')}</h3><p>${w.k == 'del' ? '' : esc(S.obT(w)) + '. ' + tx('Empieza al acabar la temporada.')}</p><div class="row tight"><button data-a="anula">${tx('Anular el encargo')}</button></div>` : ''; };
const quitar = (kind, o) => o.prox || o.ob?.plan ? '' : `<button data-a="del">${tx(S.canDel(kind, o) ? 'Eliminar' : 'Desmontar al acabar la temporada')}</button>`;
const lvl = d => `<b class="${d < 10 ? 'neg' : ''}">${Math.round(d)} cm</b>`;
const zones = p => { const q = S.secs(p), n = q.length, t = n < 3 ? ['Arriba', 'Abajo'] : ['Arriba', 'En medio', 'Abajo'], w = t.map((_, i) => q.slice(Math.floor(i * n / t.length), Math.floor((i + 1) * n / t.length)).sort((a, b) => a.d - b.d)[0]); return '<table class="snow"><tr><th>Tramo</th><th>Nieve</th><th>Calidad</th></tr>' + w.map((x, i) => `<tr><td>${t[i]}<small>${num(x.m)} m</small></td><td>${lvl(x.d)}</td><td>${x.d < 3 ? 'Sin nieve' : x.k}</td></tr>`).join('') + '</table>'; };
const dd = d => S.fechaDia(d).toLocaleDateString(L10.loc[L10.id], { day: 'numeric', month: 'short' });
const cuando2 = v => v ? v[0] < 1 && v[1] > S.SEASON - 2 ? low(tx('Toda la temporada')) : `${dd(v[0])} – ${dd(v[1] + 1)}` : low(tx('Casi nunca'));
const vida = p => { // cuándo suele tener nieve la pista, sin cañones y con ellos
  const f = (t, v, on) => `<div class="vida${on ? ' on' : ''}"><span>${tx(t)}</span><b>${v ? v[0] < 1 && v[1] > S.SEASON - 2 ? tx('Toda la temporada') : `${dd(v[0])} – ${dd(v[1] + 1)}` : tx('Casi nunca')}</b><i>${v ? `<s style="left:${v[0] / S.SEASON * 100}%;width:${(v[1] - v[0] + 1) / S.SEASON * 100}%"></s>` : ''}${G.sum ? '' : `<u style="left:${G.day / S.SEASON * 100}%"></u>`}</i></div>`, g = p.gun | 0;
  return `<h3>${tx('Cuándo suele tener nieve')}</h3>` + f('Con nieve natural', S.vida(p, 0), !g) + f(g == 2 ? 'Con cañones de cualquier temperatura' : 'Con cañones', S.vida(p, g || 1), g); };
const espera = p => { const v = S.vida(p); return v && v[0] > G.day ? '. ' + tx`Suele abrir hacia el ${dd(v[0])}` : ''; };
const linea = () => { const n = S.lineaNieve(); return n === 0 ? tx('Hay nieve hasta el pueblo.') : n < Infinity ? tx`Hay nieve por encima de ${num(n)} m.` : tx('No hay nieve en la montaña.'); };
const gunTxt = p => { const c = S.R.fab?.[p.id]; return p.gun ? tx(p.gun == 2 && G.sum ? 'Con cañones de cualquier temperatura' : S.gunPor(p)) + (!G.sum && c >= .5 ? '. ' + tx`+${Math.round(c)} cm este mes` : '') : tx(!S.conGun(p) ? 'Sin cañones' : p.prox || p.ob?.plan ? 'Cañones encargados' : 'Instalando cañones'); };
const ponG = p => S.libreObra() ? tx('Poner cañones') : G.sum && S.cabe(S.GUNW + (p.ob?.w || 0), p, 1) ? G.sand ? tx('Poner cañones') : tx`Poner cañones: ${eur(S.gunCost(p))}` : G.sand ? tx('Encargar cañones') : tx`Encargar cañones: ${eur(S.gunCost(p))}`; // en plena temporada solo se encargan
const datosB = (o, n) => { const T = BLDS[o.t], v = S.LV[n], c = S.plazasDe(o, n), a = S.alcance(o, n), e = S.SERV?.[o.t]; return [ // lo que da un edificio en cada nivel
  c && [e ? 'Plazas de personal' : T.beds ? 'Camas' : T.park ? 'Plazas para visitantes' : 'Capacidad', num(c)], e ? a ? ['Alcance', num(S.mt(a)) + ' m'] : null : a && ['Alcance', num(S.mt(a)) + ' m'], T.joy && ['Satisfacción que deja', '+' + Math.round(T.joy * v.joy)], T.pay && !G.sand && ['Gasto por cliente', eur(T.pay * v.pay)], !G.sand && ['Coste semanal', eur(o.her ? 0 : T.up * v.up), 1]].filter(Boolean); };
const nivel = o => { const n = o.lv || 1, q = S.amplia(o); if (!q && n < 3) return ''; const a = datosB(o, n), b = q ? datosB(o, n + 1) : [];
  return `<h3>${tx('Categoría')}</h3>` + mejora({ n: S.NIVEL[n], lv: n, max: 3, t: q?.t, d: q?.d, c: q?.c, w: q?.w, cambia: a.map((r, i) => [r[0], r[1], b[i]?.[1], r[2]]) }, 'data-a="job" data-i="0"') + (q ? `<i class="veras" data-f="${o.t}#${n + 1}" ${foto1(o.t + '#' + (n + 1))}></i>` : ''); };
const raceCrossNote = o => {
 const q=S.RACE.crossings(o);
 return q.length?'<p class="note">'+tx('Pistas con cierre temporal durante entrenamientos y competiciones')+': '+q.map(p=>esc(p.name)).join(', ')+'.</p>':'';
};
const camps=S.CAMPS;
const campTitle={offer:'Solicitud de alquiler',booked:'Reserva confirmada',active:'Reserva en curso',declined:'Solicitud rechazada',expired:'Solicitud caducada',cancelled:'Reserva cancelada',completed:'Reserva completada'};
const campDates=r=>{
 const fmt=new Intl.DateTimeFormat(L10.loc[L10.id],{day:'numeric',month:'short'});
 return fmt.format(S.weatherDates(r.start)[0])+' – '+fmt.format(S.weatherDates(r.start+r.weeks-1)[1]);
};
const campLink=(o=null)=>{
 const a=G.camps,r=a.offer||a.booking;
 if(G.sum||(!r&&!G.pistes.some(p=>p.race))||(o&&r&&r.pisteId!==o.id))return '';
 const name=r?tx(campTitle[camps.status(r)]):tx('Alquiler de pistas');
 return '<button class="card" data-a="camps"><b>'+name+'</b><em>'+(r?eur(r.fee):'›')+'</em><span>'+
 (r?esc(r.piste)+' · '+camps.name(r)+' · '+campDates(r):tx('Prestigio deportivo')+' · '+a.prestige)+'</span></button>';
};
function campPanel(){
 const a=G.camps,r=a.offer||a.booking,last=a.last;
 let h=head('Alquiler de pistas');
 if(r){
  const p=camps.course(r),offer=!!a.offer;
  h+='<p class="note">'+tx(campTitle[camps.status(r)])+' · '+tx(r.mode==='race'?'Competición':'Entrenamiento')+'</p>'+
   '<h3>'+camps.name(r)+'</h3>'+kv('Pista',esc(r.piste))+kv('Fechas',campDates(r))+kv('Duración',wk(r.weeks))+
   kv('Esquiadores',num(r.athletes))+kv('Entrenadores',num(r.coaches))+kv('Al completar',sgn(r.fee))+
   '<p>'+tx('La pista se reserva para el equipo. El uso desgasta la nieve. Los hoteles y restaurantes con plazas libres pueden ingresar más.')+'</p>'+
   (p?raceCrossNote(p):'');
  if(offer){
   h+='<p>'+tx('Responde antes del inicio. Se necesitan 20 cm de nieve y un piso al 60 %.')+'</p>'+
    '<div class="row tight"><button data-a="camp-no" data-id="'+r.id+'">'+tx('Rechazar')+'</button><button class="go" data-a="camp-yes" data-id="'+r.id+'" '+(camps.possible(r)?'':'disabled')+'>'+tx('Aceptar')+'</button></div>';
   if(!camps.possible(r))h+='<p class="neg">'+tx('La pista debe estar preparada para competir.')+'</p>';
  }else{
   if(r.started)h+=bar(100*r.done/r.weeks,true);
   h+='<div class="row tight"><button data-a="camp-cancel" data-id="'+r.id+'">'+tx('Cancelar reserva')+'</button></div>';
  }
  if(p)h+='<div class="row tight"><button data-a="go" data-k="pistes" data-id="'+p.id+'">'+tx('Ir a la pista')+'</button></div>';
 }else h+='<p class="note">'+tx('Los equipos enviarán solicitudes cuando haya una pista de competición preparada.')+'</p>';
 h+=kv('Prestigio deportivo',String(a.prestige))+'<p>'+tx('Cada entreno completado suma 1 punto. Los clubes profesionales llegan con 1, las federaciones con 3 y las selecciones con 6. Las copas suman 2.')+'</p>';
 if(last){
  h+='<h3>'+tx(campTitle[last.result])+'</h3><p>'+camps.name(last)+' · '+esc(last.piste)+'</p>';
  if(last.result==='completed')h+=kv('Alquiler de pistas',sgn(last.fee));
  if(last.hotel)h+=kv('Hotel',sgn(last.hotel));
  if(last.food)h+=kv('Restauración y servicios',sgn(last.food));
 }
 return h;
}
const raceSessions=o=>{
 const race=S.RACE;if(G.sum||G.h>=18)return '';
 if(race.local(o))return '<div class="row tight"><button data-a="race-session">'+tx('Finalizar competición')+'</button></div>';
 if(camps.conflict()||!race.ready(o)||race.active(race.booked()))return '';
 return '<div class="row tight"><button data-a="race-session">'+tx('Iniciar competición')+'</button></div>';
};
const raceInfo = o => {
 if(S.family(o)||S.RACE.pending(o))return '';
 if(S.RACE.is(o)){
   const err=S.RACE.inspect(o).err;
   return '<h3>'+tx('Competición')+'</h3>'+kv('Instalación',tx('Pista de competición'))+kv('Gradas',S.RACE.capacity(o)?num(S.RACE.capacity(o))+' '+tx('plazas'):tx('Sin espacio para gradas'))+kv('Estado',tx(o.ob?'En obras':S.RACE.mode(o)==='training'?'En entrenamiento':S.RACE.active(o)?'En competición':G.sum?'Fuera de temporada':!S.openP(o)?'Cerrada':S.RACE.ready(o)?'Preparada para competir':'Uso público'))+(err?'<p class="neg">'+tx(err)+'</p>':!S.linked(o)||!S.exits(o)?'<p class="note">'+tx('Necesita un remonte de acceso y una conexión al final.')+'</p>':!G.sum&&!S.RACE.ready(o)?'<p class="note">'+tx('Para celebrar una prueba necesita al menos 20 cm de nieve y un piso al 60 %.')+'</p>':'')+raceCrossNote(o)+campLink(o)+raceSessions(o);
 }
 if(o.ob||o.prox)return '';
 const err=S.RACE.inspect(o).err, j=err?null:S.RACE.job(o);
 const reason=err?tx(err):!j?tx('Obra no disponible'):G.money<j.c?tx('No te llega el dinero'):'';
 return '<h3>'+tx('Pista de competición')+'</h3>'+
   '<button class="card" data-a="race-convert"><b>'+tx('Convertir en pista de competición')+'</b>'+
   (j?'<em>'+coste(j.c)+'</em>':'')+'<span>'+tx('Redes de seguridad, puertas, caseta de salida, cronometraje, meta y gradas.')+
   (j&&!S.libreObra()?' '+wk(j.w)+'.':'')+'</span></button>'+
   (reason?'<p class="neg">'+esc(reason)+'</p>':'')+(j?raceCrossNote(o)+(S.RACE.inspect(o).layout?.stand?.variant!=='full'?'<p class="note">'+tx('Gradas compactas adaptadas al terreno.')+'</p>':''):'');
};
const jobs = (kind, o) => { const j = S.jobs(o); return o.ob?.plan || o.prox ? encargo(o) : o.ob ? `<h3>En obras</h3><p>${S.obT(o.ob)}: ${o.ob.w > 0 ? tx`quedan ${wk(o.ob.w)}` : tx('a punto de acabar')}.</p>` + bar(S.hecho(o.ob) * 100, 1) + (kind == 'lifts' && S.fase(o.ob) ? kv('Ahora', S.fase(o.ob)) : '') + `<p>${cuando(o, o.ob)}</p>` : kind == 'blds' ? nivel(o) : j.map((q, i) => q.k==='race'?'':`<button class="card" data-a="job" data-i="${i}" ${G.money < q.c ? 'disabled' : ''}><b>${q.t}</b><em>${coste(q.c)}</em><span>${tx(q.d)}${S.libreObra() ? '' : ` ${wk(q.w)}.${S.cabe(q.w, o) ? '' : ' ' + tx('No llega a este invierno.')}`}</span></button>`).join(''); };
// Una línea que se mejora por niveles, igual en remontes y edificios. m: { n nombre, lv, max, t, d, cambia: [[dato, antes, después, 1 si no es una ventaja]], c, w, enc ya encargada, abre se puede encargar }
const mejora = (m, at) => `<div class="mej"><div class="mt"><b>${tx(m.n)}</b><span>${m.t ? tx`Nivel ${m.lv} de ${m.max}` : tx('Al máximo')}</span><i>${Array.from({ length: m.max }, (_, i) => `<s${i < m.lv ? ' class="on"' : ''}></s>`).join('')}</i></div>`
  + (!m.t ? '' : m.enc ? `<p>${tx(m.t)}: ${L10.low(tx('Encargada'))}.</p>` : m.abre === false ? '' : `<button class="card" ${at} ${G.money < m.c ? 'disabled' : ''}><b>${tx(m.t)}</b><em>${coste(m.c)}</em><span>${tx(m.d)}${S.libreObra() ? '' : ` ${wk(m.w)}.`}</span><dl>${m.cambia.map(([k, a, b, no]) => `<div><dt>${tx(k)}</dt><dd>${a} <u>→</u> <b${no ? ' class="no"' : ''}>${b}</b></dd></div>`).join('')}</dl></button>`) + '</div>';
const mejoresDe = o => o.ob?.k == 'nueva' || o.prox?.k == 'del' ? '' : `<h3>${tx('Mejorarlo')}</h3>` + S.mejoras(o).map(m => mejora(m, `data-a="mej" data-k="${m.k}"`)).join('');
const ups = o => o.ob || o.prox ? '' : Object.keys(LIFTS).filter(t => S.canUp(o, t)).map(t => { const c = S.upCost(o, t), L = LIFTS[t], late = !S.cabe(L.w, o); return `<button class="card" data-a="up" data-t="${t}" ${G.money < c ? 'disabled' : ''}><b>${L.n}</b><em>${coste(c)}</em><span>${tx`${num(S.rate(t, S.R.lift[o.id].L) * 98)} viajes al día`}.${S.libreObra() ? '' : ` ${wk(L.w)}.${late ? ' ' + tx('No llega a este invierno.') : ''}`}</span></button>`; }).join('');
const FIN = { rent:'Alquiler de pistas', forfaits: 'Forfaits', servicios: 'Restauración y servicios', hotel: 'Hotel', noche: 'Ambiente nocturno', premios: 'Premios', remontes: 'Remontes', pistas: 'Cuidado de pistas', personal: 'Sueldos', edificios: 'Edificios', nieve: 'Agua y luz de los cañones', verano: 'Remontes en verano', otros: 'Intereses y otros', obras: 'Obras' };
const grandes = () => (S.works().length ? '<h3>El pueblo y el agua</h3>' + S.works().map((w, i) => `<button class="card" data-a="big" data-i="${i}" ${G.money < w.c ? 'disabled' : ''}><b>${w.t}</b><em>${coste(w.c)}</em><span>${w.d}${S.libreObra() ? '' : ` ${wk(w.w)}.${S.cabe(w.w) ? '' : ' ' + tx('No llega a este invierno.')}`}</span></button>`).join('') : '');
const P = {
  camps:campPanel,
  lift: () => tabs('lift') + winter() + almacen() + shop(LIFTS, 'lift'), build: () => tabs('build') + winter() + shop(BLDS, 'build') + (G.sand ? grandes() : ''),
  acc: () => { const l = G.blds.filter(b => b.road); return tabs('acc') + winter() + '<p>Con otra entrada, la gente llega repartida y no tiene que cruzar toda la estación. La carretera busca sola el camino, rodeando las pistas. Si no hay otro, pasa por debajo en un túnel.</p>' + shop(BLDS, 'acc') + (l.length ? '<h3>Tus accesos</h3>' + l.map((b, i) => `<button class="line" data-a="go" data-k="blds" data-id="${b.id}"><span>${tx`Acceso ${i + 1}`}, ${num(S.metres(S.height(b.x, b.z)))} m</span><small>${b.ob ? tx(b.ob.plan ? 'Encargada' : 'En obras') : S.useful(b) ? tx('Abierto') : tx('Sin remontes cerca: no viene nadie')}</small></button>`).join('') : ''); },
  piste: () => { return tabs('piste') + campLink() + winter() + `<p>Marca por dónde baja, tocando la montaña. El color sale solo de la pendiente.</p><div class="row tight"><button class="go" data-a="tool" data-k="piste">Trazar una pista</button></div><button class="card" data-a="tool" data-k="piste" data-t="beginner"><b>${tx('Zona de debutantes')}</b><span>${tx('Pendiente suave para aprender y dar clases.')}</span></button><button class="card" data-a="tool" data-k="piste" data-t="sled"><b>${tx('Zona de trineos')}</b><span>${tx('Bajada independiente con llegada suave.')}</span></button>` + (G.pistes.length ? '<h3>Tus pistas</h3>' + G.pistes.map(p => `<button class="line" data-a="go" data-k="pistes" data-id="${p.id}"><span><span class="dot" style="background:${S.pisteColor(p)}"></span>${esc(p.name)}</span><small>${num(S.mt(p.len))} m, ${tx`${num(S.mt(p.drop))} m de desnivel`}${S.RACE.restricted(p)?' · '+tx('Cerrada por competición'):''}</small></button>`).join('') : ''); },
  works: () => {
    const row = (k, o, t) => `<button class="line" data-a="go" data-k="${k}" data-id="${o.id}"><span>${esc(S.nom(o))}</span><small>${t}</small></button>`, l = G.lifts.filter(o => !o.ob && !o.prox), q = G.pistes.filter(o => !o.ob && !o.prox && S.jobs(o).length), b = G.blds.filter(o => !o.ob && !o.prox && BLDS[o.t] && S.jobs(o).length);
    const cal = calendario();
    return head(G.sum ? 'Obras de verano' : 'Plan de obras') + (G.sum ? `<p>${tx`Es el momento de rediseñar la estación. Quedan ${wk(S.left())} hasta la temporada.`}</p>` + (cal ? '' : bar(G.sum.w / S.SUMMER * 100)) : `<p>${tx('Prepara ahora el verano. Cada obra empezará cuando se acabe la temporada y se vaya la nieve de su cota.')}</p>`) + (G.sum ? '' : mejoras())
      + `<h3>${tx('Calendario')}</h3>` + (cal || '<p>Ninguna obra. Elige debajo qué quieres remodelar.</p>')
      + '<h3>Obra nueva</h3><div class="row tight"><button data-a="open" data-k="lift">Remonte</button><button data-a="open" data-k="piste">Pista</button><button data-a="open" data-k="build">Edificio</button></div>'
      + (l.length ? '<h3>Remodelar un remonte</h3>' + l.map(o => row('lifts', o, tx`${tx(LIFTS[o.t].n)}, ${Math.round(o.cond * 100)} % de mantenimiento`)).join('') : '')
      + (q.length ? '<h3>Remodelar una pista</h3>' + q.map(o => row('pistes', o, `${tx(DIFF[o.diff].k)}, ${num(S.mt(o.len))} m. ${gunTxt(o)}`)).join('') : '') + (b.length ? '<h3>Ampliar un edificio</h3>' + b.map(o => row('blds', o, S.NIVEL[o.lv || 1])).join('') : '')
      + grandes();
  },
  snow: () => {
    const c = S.cota(), top = S.metres(S.hi), W = S.WATER[G.res], ys = [1, .75, .5, .25, 0].map(f => S.H0 + (S.hi - S.H0) * f * .96), w = G.fc[0];
    return head('Nieve') + `<p><b>${linea()}</b></p>` + (G.sum ? '<p>La nieve vuelve en otoño. Instala ahora los cañones: en invierno solo se pueden encargar.</p>' : `<p>${S.falling() ? c > S.MAP.h0 + 60 ? tx`Ahora mismo nieva por encima de ${num(c)} m y más abajo llueve.` : tx`Ahora mismo nieva por encima de ${num(c)} m.` : w.s ? tx`Se esperan precipitaciones esta semana, con cota de ${num(w.c)} m.` : tx('Semana sin precipitaciones.')}</p>`)
      + '<table class="snow"><tr><th>Altura</th><th>Nieve</th><th>Calidad</th><th>Ahora</th></tr>' + ys.map(y => `<tr><td>${num(S.metres(y))} m</td><td>${lvl(S.depth(y))}</td><td>${S.kind(y)[0]}</td><td>${Math.round(S.temp(y))} °C</td></tr>`).join('') + '</table>'
      + (G.sum ? '' :  '<h3>'+tx('Previsión semanal')+'</h3>' + G.fc.filter(q=>q.week<S.largo()*4).map(q=>kv(weeklyDate(q.week), `${tx(S.WX[q.k].n)}, ${q.t} °C${q.s ? ', ' + tx`cota ${num(q.c)} m` : ''}`)).join(''))
      + `<h3>Cañones de nieve</h3><p>Se instalan en verano. En noviembre van dejando base para abrir antes y en invierno suman centímetros poco a poco cuando hiela, más cuanto más frío. Gastan agua de la balsa.</p>` + kv('Agua en la balsa', tx`${num(G.water)} de ${num(W)} m³`) + bar(G.water / W * 100) + `<div class="row tight"><button data-a="guns">${G.guns ? 'Apagar todos' : 'Encender todos'}</button></div>`
      + (G.pistes.length ? '<h3>Tus pistas</h3>' + G.pistes.map(p => `<div class="prow"><button class="line" data-a="go" data-k="pistes" data-id="${p.id}"><span><span class="dot" style="background:${S.pisteColor(p)}"></span>${esc(p.name)}</span><small>${G.sum ? '' : `<span class="${p.sn < S.need(p) ? 'neg' : ''}">${tx`${Math.round(p.sn)} cm donde menos hay`}</span>. `}${gunTxt(p)}${!G.sum && p.sn < S.need(p) ? espera(p) : ''}</small></button>${S.conGun(p) || p.prox?.k == 'del' ? '' : `<button data-a="gun" data-id="${p.id}" ${G.money < S.gunCost(p) ? 'disabled' : ''}>Cañones<small>${coste(S.gunCost(p))}</small></button>`}</div>`).join('') : '<p>Aún no tienes pistas.</p>');
  },
  staff: () => PU.panel(),
  money: () => {
    const f = G.fin, l = G.lastFin, h = G.hist.slice(-30), mx = Math.max(1, ...h.map(r => Math.abs(r.net))), w = 308 / Math.max(h.length, 12);
    return head('Cuentas') + campLink() + `<h3>${tx('Forfait de un día:')} <span id="pv">${G.price} €</span></h3><input type="range" id="price" min="5" max="90" value="${G.price}" aria-label="Precio del forfait"><p id="pd">${priceTxt()}</p>` + temporada()
      + (h.length ? `<h3>Resultado por mes</h3><svg class="chart" viewBox="0 0 308 92">${h.map((r, i) => { const y = Math.abs(r.net) / mx * 44; return `<rect x="${i * w + 1}" y="${r.net < 0 ? 46 : 46 - y}" width="${w - 2}" height="${Math.max(1, y)}" fill="${r.net < 0 ? '#f0716f' : '#79c69a'}"><title>${tx`Semana ${r.d + 1}`}: ${eur(r.net)}</title></rect>`; }).join('')}<path d="M0 46h308" stroke="#9aa0ae"/></svg><p>${tx`Barra más alta: ${eur(mx)}.`}</p>` : '')
      + (l ? '<h3>El mes pasado</h3>' + Object.keys(FIN).filter(k => l[k]).map(k => kv(FIN[k], sgn(l[k]))).join('') : '') + `<h3>Este mes, por ahora</h3>` + (Object.keys(FIN).filter(k => f[k]).map(k => kv(FIN[k], sgn(f[k]))).join('') || '<p>Sin movimientos.</p>')
      + '<h3>Publicidad</h3>' + (G.ad ? `<p>${tx`En marcha: ${tx(ADS[G.ad.k].n)}. Quedan ${plural(G.ad.left,'mes','meses')}.`}</p>` : Object.entries(ADS).map(([k, a]) => `<button class="card" data-a="ad" data-k="${k}" ${G.money < a.cost ? 'disabled' : ''}><b>${a.n}</b><em>${coste(a.cost)}</em><span>${tx`+${Math.round(a.f * 100 - 100)} % de demanda durante ${a.days} semanas.`}</span></button>`).join(''))
      + (G.sand ? '' : `<h3>Préstamo</h3><p>${tx`Debes ${eur(G.loan)}. El interés es del 0,6 % mensual y el máximo, 60.000 €.`}</p><div class="row"><button data-a="loan" data-n="10000" ${G.loan >= 60000 ? 'disabled' : ''}>Pedir 10.000 €</button><button data-a="loan" data-n="-10000" ${G.loan && G.money > 0 ? '' : 'disabled'}>Devolver 10.000 €</button></div>`);
  },
  people: () => {
    const R = S.R, o = Object.keys(G.ops).length ? G.ops : G.lastOps, e = Object.entries(o).sort((a, b) => b[1] - a[1]), li = s => e.filter(x => x[0][0] == s).slice(0, 6).map(x => kv(x[0].slice(1), num(x[1]))).join(''), here = R.guests.filter(g => g.st != 'out'), sk = [0, 1, 2, 3].map(k => here.filter(g => g.skill == k).length);
    const nx = RT.falta();
    return head('Opiniones') + kv('Fama', tx`${Math.round(G.rep)} de 100`) + kv('En la estación ahora', num(here.length)) + kv('Caben al día', num(S.capacity())) + kv('Demanda de hoy', num(S.demand()))
      + (G.sand ? '' : `<h3>${tx('Prestigio')}</h3><p>${tx('Sube con los retos y con cada visitante que se va contento. No baja nunca.')}</p>` + (nx ? kv('Próxima novedad', tx`${num(nx[0])} de ${num(nx[1])}`) + bar(nx[0] / nx[1] * 100, 1) : '') + (G.elige > 0 ? `<div class="row tight"><button class="go" data-a="open" data-k="nuevo">${tx('Elige tu próxima novedad')}</button></div>` : ''))
      + (here.length ? '<h3>Quién ha venido</h3>' + S.SKILL.map((n, i) => kv(n, num(sk[i]))).join('') + kv('En grupo',num(here.filter(g=>g.party).length)) + kv('Repiten temporada',num(here.filter(g=>g.returning).length)) : '') + '<h3>Quejas</h3>' + (li('-') || '<p>Nadie se queja.</p>') + '<h3>Lo que gusta</h3>' + (li('+') || '<p>Aún no hay opiniones.</p>');
  },
  menu: () => head('Menú') + `<label for="lg">Idioma</label><select id="lg">${L10.ids.map(i => `<option value="${i}" ${i == L10.id ? 'selected' : ''}>${L10.names[i]}</option>`).join('')}</select><div style="height:8px"></div><label for="rn">Nombre de la estación</label><input id="rn" maxlength="24" value="${esc(G.name)}"><div style="height:8px"></div><label for="mv">${tx('Música')}</label><input id="mv" type="range" min="0" max="1" step=".05" value="${mvol}"><div class="row"><button data-a="save">Guardar ahora</button><button data-a="mute">${mute ? 'Activar sonido' : 'Silenciar'}</button><button data-a="quit">Ir a la portada</button></div>${G.sum ? '' : `<h3>Temporada</h3><p>${tx`La temporada dura ${S.largo()} meses y va por el ${G.day + 1}. Si la cierras ya, pasas a las obras de verano.`}</p><div class="row tight"><button data-a="endw">Cerrar la temporada</button></div>`}${G.pistes.some(p => !p.ob) ? `<h3>${tx('Plano de pistas')}</h3><p>${tx('Tu estación dibujada como un plano de verdad, para guardarla o compartirla.')}</p><div class="row tight"><button data-a="plano">${tx('Plano de pistas')}</button></div>` : ''}<p class="cred"><a href="legal.html">Privacidad y cookies</a><a href="legal.html#creditos">Créditos</a></p>
    <div class="row tight"><button data-a="tuto">Cómo jugar</button></div><div class="mas"><details><summary>Cómo se maneja</summary><h3>Cámara</h3><p>Arrastra para moverte, botón derecho para girar y rueda para acercarte. También WASD, Q y E. En el móvil, con dos dedos: júntalos o sepáralos para el zoom, gíralos para girar y súbelos o bájalos a la vez para inclinar la vista.</p><h3>Atajos</h3><p>Teclas 1 a 8 para los paneles, espacio para la pausa, R gira un edificio, Intro construye y Escape cancela.</p></details><details><summary>Cómo funciona la estación</summary><h3>Las pistas</h3><p>El color sale solo de la pendiente que dibujes. Para suavizarla, haz curvas. Una pista sirve si empieza junto a la salida de un remonte y acaba cerca de otro o del pueblo.</p><h3>La nieve</h3><p>Cada altura tiene su nieve. En diciembre empieza arriba y va bajando; en marzo se funde de abajo arriba. Si un tramo baja de 10 cm, la pista cierra. Los cañones permiten abrir antes y aguantar más, y la nieve bien pisada tarda más en irse.</p><h3>El verano</h3><p>Al acabar la temporada se cierra la estación y empiezan las obras grandes. Es el momento de rediseñar: cambiar un remonte por otro, trasladar edificios o volver a trazar pistas. En invierno puedes dejarlas encargadas.</p></details><details><summary>Datos y créditos</summary><p>El relieve, las fotos y los bosques son reales; en «Estación construida», también los remontes y las pistas. Los edificios, los precios y el estado de la nieve son inventados. No es un producto oficial de ninguna estación.</p><p>Relieve: Terrain Tiles, con datos EU-DEM producidos con información de Copernicus financiada por la Unión Europea, y SRTM (USGS). Foto del terreno: contiene datos modificados de Copernicus Sentinel (2023 a 2026). Bosque: © ESA WorldCover 2021, con datos Copernicus Sentinel. Remontes y pistas: © colaboradores de OpenStreetMap y Overture Maps Foundation (ODbL).</p><p>${tx('Música: piano Salamander Grand Piano V3, de Alexander Holm, y arpa, violín y contrabajo de VSCO 2 Community Edition, de Versilian Studios, en la edición tonejs-instruments de N. Brosowsky. Notas grabadas con licencia CC BY 3.0, modificadas.')}</p></details></div>`,
  nuevo: () => { const l = G.elige > 0 ? RT.oferta() : []; return head('Elige tu próxima novedad') + (l.length ? `<p>${tx('La otra seguirá disponible la próxima vez.')}</p>` + l.map(t => `<button class="card nov" data-a="elige" data-t="${t}"><i style="background-image:url(${V.thumb(t, 1)})"></i><b>${tx(NOV(t).n)}</b><span>${tx(NOV(t).d)}</span></button>`).join('') : `<p>${tx('Llegará con el prestigio.')}</p>`); },
  sel: () => {
    const { kind, o } = sel, R = S.R; if (kind == 'solar') return head('Solar del pueblo') + fichaSol(o);
    if (kind == 'pistes') return head(`<span class="dot" style="background:${S.pisteColor(o)}"></span>${esc(o.name)}`) + `<input id="on" maxlength="24" value="${esc(o.name)}" aria-label="Nombre de la pista"><div style="height:8px"></div>`
      + `<div class="row">${G.sum || o.sn < 3 || o.ob || o.use==='sled' || S.RACE.reserved(o) ? '' : '<button class="go" data-a="ride">Esquiarla</button>'}${S.conGun(o) || o.prox?.k == 'del' ? '' : `<button data-a="gun" data-id="${o.id}" ${G.money < S.gunCost(o) ? 'disabled' : ''}>${ponG(o)}</button>`}${o.ob?.plan || S.RACE.reserved(o) ? '' : `<button data-a="toggle">${o.closed ? 'Abrir' : 'Cerrar'}</button>`}${quitar('pistes', o)}</div>`+(S.RACE.restricted(o)?'<p class="neg"><b>'+tx('Cerrada por competición')+'</b>. '+tx('Se reabre al terminar la prueba si no estaba cerrada manualmente.')+'</p>':'')
     
      + (S.family(o)?kv('Tipo',tx(S.familyName(o.use)))+kv('Capacidad',num(S.familyCap(o)))+(S.familyLift(o)?'<button class="line" data-a="go" data-k="lifts" data-id="'+S.familyLift(o).id+'"><span>'+tx('Remonte incluido')+'</span><small>'+esc(S.nom(S.familyLift(o)))+'</small></button>':'')+(o.use==='beginner'?kv('Escuela de esquí',S.familySchool(o).length?tx('Disponible'):tx('Sin escuela cercana'))+kv('Alumnos hoy',num(o.lessons|0)):''):kv('Dificultad', DIFF[o.diff].k)) + kv('Longitud', num(S.mt(o.len)) + ' m') + kv('Desnivel', num(S.mt(o.drop)) + ' m') + (G.sum ? '' : zones(o)) + vida(o) + kv('Nieve artificial', gunTxt(o)) + kv('Anchura',widthText(o)) + kv('Estado del piso', Math.round(o.q) + ' %') + bar(o.q, 1) + (G.sum ? '' : `<p>${tx(S.pisada(o) > .7 ? 'Bien pisada: la nieve aguantará más que la de fuera cuando llegue el calor.' : 'Si los pisapistas la dejan bien pisada, la nieve aguantará más.')}</p>`) + PU.pista(o) + kv(S.family(o)?'Visitas':'Bajadas hoy', num(o.today | 0)) + (G.best[o.id] ? kv('Tu mejor tiempo', dec(G.best[o.id]) + ' s') : '')
      + (S.linked(o) ? '' : '<p class="neg">'+tx(S.family(o)?'Necesita un acceso a pie desde la base o un remonte cercano.':'Nadie puede llegar: no empieza junto a la salida de un remonte ni en otra pista.')+'</p>') + (S.exits(o)||S.family(o) ? '' : '<p class="neg">Acaba lejos de todo. Pon un remonte al final o alárgala.</p>') + (!G.sum && !o.closed && o.sn < S.need(o) ? `<p class="neg">${tx`Cerrada por falta de nieve: necesita ${S.need(o)} cm en todos los tramos.`}</p>` : '') + (o.lit ? kv(tx('Iluminación nocturna'), tx(o.nightOff?'Desactivada':'Hasta las 22:00')) + (o.nightOff || S.nightEligible(o) ? '' : '<p class="note">'+tx(S.family(o)?'Necesita nieve y acceso para visitantes.':'Necesita nieve y un remonte conectado.')+'</p>') + '<div class="row"><button data-a="night">'+tx(o.nightOff?'Activar esquí nocturno':'Desactivar esquí nocturno')+'</button></div>' : '') + raceInfo(o) + jobs('pistes', o) + (!o.ob&&!o.prox?`<button class="card" data-a="widthedit"><b>${tx('Modificar anchura')}</b><span>${tx('Toda la pista o solo algunos tramos.')}</span></button>`:'') + (o.ob || o.prox || S.familyLift(o) ? '' : S.abierto() ? `<button class="card" data-a="retraza"><b>${tx('Volver a trazarla')}</b><span>${tx('Conserva el nombre, el ancho y los cañones.')}</span></button>` : `<p class="note">${tx('En verano podrás volver a trazarla.')}</p>`);
    if (kind == 'lifts') { const r = R.lift[o.id], L = LIFTS[o.t]; return head(esc(S.nom(o))) + kv('Tipo', L.n) + kv('Estado', o.ob ? o.ob.plan ? 'Encargada' : 'En obras' : G.sum ? 'Parado hasta diciembre' : o.closed ? 'Cerrado' : r.down > 0 ? '<b class="neg">Averiado</b>' : S.liftOperating(o) ? 'En marcha' : 'Fuera de horario') + kv('Gente en la cola', num(r.q.length)) + kv('Viajes hoy', num(r.today)) + kv('Longitud', num(S.mt(r.L)) + ' m') + (G.sand ? '' : kv('Coste semanal', eur(S.upDe(o)))) + kv('Satisfacción', tx`${S.gusto(o)} de 100`) + bar(S.gusto(o), 1) + kv('Mantenimiento', Math.round(o.cond * 100) + ' %') + bar(o.cond * 100, 1) + (r.out.length || r.links.length ? '' : '<p class="neg">Arriba no hay ninguna pista. Dibuja una desde la salida.</p>') + (r.q.length > 25 ? '<p>La cola es larga: pon otro remonte al lado o uno más rápido.</p>' : '') + `<div class="row">${r.down > 0 ? `<button class="go" data-a="fix">${G.sand ? tx('Reparar ya') : tx`Reparar ya: ${eur(800)}`}</button>` : o.cond < .9 ? `<button data-a="serv">${G.sand ? tx('Revisión') : tx`Revisión: ${eur(L.up * 2)}`}</button>` : ''}${o.ob?.plan ? '' : `<button data-a="toggle">${o.closed ? 'Abrir' : 'Cerrar'}</button>`}${quitar('lifts', o)}</div>` + jobs('lifts', o) + mejoresDe(o) + (ups(o) && `<h3>${tx('Cambiarlo por otro')}</h3><p>${tx('Se aprovecha el trazado y parte de lo que costó.')}${S.mejVale(o) ? ' ' + tx('Las mejoras no pasan al nuevo, pero descuentan la mitad de su precio.') : ''}</p>` + ups(o)); }
    if (kind == 'blds') { const L = BLDS[o.t]; if (!L) return head('Taquilla') + `<p>${tx`Todo el mundo pasa por aquí. Hoy han comprado forfait ${plural(G.today | 0, 'persona', 'personas')} a ${eur(G.price)}.`}</p><div class="row"><button class="go" data-a="money">Cambiar el precio</button></div>`; return head(L.n) + `<p>${L.d}</p>` + (o.t=='parking'&&!o.ob&&!S.parkingAccess(o)?'<p class="neg">'+tx('Sin acceso por carretera: no recibe coches.')+'</p>':'') + PU.ficha(o) + (!S.SERV?.[o.t] && (o.ob || o.prox || !S.amplia(o)) ? datosB(o, o.lv || 1).filter(r => r[0] != 'Capacidad' && r[0] != 'Coste semanal').map(r => kv(r[0], r[1])).join('') : '') + (L.cap ? kv('Dentro ahora', tx`${o.in | 0} de ${S.capOf(o)}`) + kv('Clientes desde que abrió', num(o.use | 0)) : '') + (L.pay ? kv('Ingresos desde que abrió', eur(o.earn | 0)) : '') + (G.sand ? '' : kv('Coste semanal', eur(o.her ? 0 : L.up * S.LV[o.lv || 1].up))) + jobs('blds', o) + ((L.cap || L.beds) && S.enPueblo(o) ? kv('Ambiente del pueblo', Math.round(S.ambiente() * 100) + ' %') + bar(S.ambiente() * 100, 1) : '') + `<div class="row">${!o.ob && !o.prox && o.t != 'acceso' && S.abierto(L.inv) ? `<button data-a="mueve" ${G.money < S.mueveCost(o) && !G.sand ? 'disabled' : ''}>${G.sand ? tx('Trasladar') : tx`Trasladar: ${eur(S.mueveCost(o))}`}</button>` : ''}${quitar('blds', o)}</div>`; }
    const g = o; return head(esc(g.name)) + `<p>${tx`«${tx(g.th)}»`}</p>` + kv('Nivel', S.SKILL[g.skill])
      + kv('Prioridad',S.IA.profiles[g.preference??0])
      + (g.party?kv(g.party.family?'En familia':'Con amigos',num(g.party.size)):'')
      + (g.returning?kv('Visitante habitual','Sí'):'')
      + (g.taught?kv('Clase completada','Sí'):'')
      + kv('Pistas distintas',num(g.visited||0))
      + kv('Satisfacción', tx`${Math.round(g.sat)} de 100`) + bar(g.sat, 1) + kv('Hambre', '') + bar(g.hun) + kv('Ganas de baño', '') + bar(g.wc) + kv('Cansancio', '') + bar(g.tir) + kv('Bajadas', num(g.runs)) + `<div class="row"><button data-a="follow">${follow == g ? 'Dejar de seguir' : 'Seguir'}</button></div>`;
  }
};
const PU = PERSONALUI({ S, V, tx, num, eur, esc, kv, bar, head }), zonas = () => PU.zona(tool, pts, panel, sel);
const priceTxt = () => { if (!S.totalLen()) return tx('Abre una pista con remonte para que venga alguien.'); const f = S.fair(), r = G.price / f; return tx(r > 1.25 ? 'Caro para lo que ofreces.' : r < .8 ? 'Una ganga para lo que ofreces.' : 'Razonable para lo que ofreces.') + ' ' + tx`Lo justo serían unos ${f} €. A este precio querrían venir hoy ${num(S.demand())} personas.`; };
let down = false;
function show(p, keep) { panel = p; const s = $('sheet'); s.hidden = !p; s.classList.toggle('quiet', !!keep); document.body.classList.toggle('open', !!p); if (p) { const y = keep ? s.scrollTop : 0; s.innerHTML = H(P[p]()); s.scrollTop = y; } dock(); if (p != 'sel' && sel) { if (sel.kind == 'blds' && !tool) V.rings(null); const was = sel.kind == 'pistes'; sel = null; follow = null; if (was) { V.sel = null; V.paint(); } } if (p) PU.ver = 0; zonas(); }
function dock() { for (const b of $('dock').children) b.classList.toggle('on', b.dataset.p == panel || b.dataset.p == 'lift' && enObra(panel)); }
function select(s) { const was = V.sel; sel = s; V.sel = s?.kind == 'pistes' ? s.o : null; if (was != V.sel) V.paint(); const al = s?.kind == 'blds' && !s.o.ob && !S.SERV?.[s.o.t] && S.alcance(s.o); V.rings(al ? [[s.o.x, s.o.z, al, '#f4f6f8']] : null); follow = null; show(s ? 'sel' : null); }
const touch = matchMedia('(pointer:coarse)').matches;
/* ---------- Colocar una obra: se marca, se ajusta con los tiradores y se confirma ---------- */
let pts = [], info = null, err = '', via = null, pencil = false, grab = null;
const widthNames=['Estrecha','Normal','Ancha'], widthLabel=w=>widthNames[w<.83?0:w>1.17?2:1], widthText=p=>{const [a,b]=S.widthRange(p);return tx(widthLabel(a)===widthLabel(b)?widthLabel(a):'Variable');};
const widthChips=()=>`<div class="piste-width"><p>${tx(tool.resize?'Anchura del tramo':pts.length?'Anchura del siguiente tramo':'Anchura de la pista')}</p><div class="chips" role="group" aria-label="${tx('Anchura')}">${widthNames.map((n,i)=>`<button data-h="width" data-w="${i}" aria-pressed="${tool.width===i}" class="${tool.width===i?'on':''}"><span class="width-sample" style="--width:${[3,5,9][i]}px"></span>${tx(n)}</button>`).join('')}</div></div>`;
const newLegs=n=>{if(tool?.k==='piste'&&!tool.re&&!tool.resize)for(let i=0;i<n;i++)tool.legs.push(S.WIDTHS[tool.width]);};
const widthsFor=(p,q)=>tool.re?S.resampleWidths(tool.re,q):S.widthProfile(p,q,Array.from({length:Math.max(0,p.length-1)},(_,i)=>tool.legs[i]??S.WIDTHS[tool.width]),S.WIDTHS[tool.width]);
const T1 = () => tool.k == 'lift' ? LIFTS[tool.t].n : tool.k == 'piste' ? tool.use?S.familyName(tool.use):'Pista nueva' : BLDS[tool.t].n, acceso = () => tool?.t == 'acceso', listo = () => tool && pts.length >= (tool.k == 'build' ? 1 : 2);
function setTool(t) {
  V.lvGhost = t?.mv?.lv || 1; tool = t; if(t?.k==='piste'){t.use=t.re?.use||t.resize?.use||(['beginner','sled'].includes(t.t)?t.t:undefined);t.width=t.use?2:1;t.legs=[];if(t.resize){t.widths=S.resampleWidths(t.resize,t.resize.pts);t.edits=[];t.start=null;}} pts = t?.pts || []; if (t) PU.ver = 0; zonas(); info = via = raw = grab = null; err = ''; pencil = false; cerco(); V.ribbon(null); V.ghost(null); V.rings(null); V.guide(false); $('tip').hidden = true; document.body.classList.toggle('draw', !!t); $('plan').hidden = !t; $('plan')._h = null; if (playing && !V.ride) $('dock').hidden = $('side').hidden = !!t;
  V.flat.value = t?.k == 'build' && BLDS[t.t].r > 1 ? BLDS[t.t].flat || .34 : 0; if (t) { sel = null; V.sel = null; marks(); V.guide(t.k == 'lift' && !!G.ready); refresh(); } marcaSol(); if (t) refresh(); pins(true); dock(); if (!t && G && playing && !V.ride) hud();
}
function marks() { // zonas que conectan
  const m = [[S.HUB.x + 2, S.HUB.z + 2, 9, '#f4f6f8']]; for (const b of G.blds) if (b.road) m.push([b.x, b.z, 9, '#f4f6f8']);
  if (tool.resize)return; if (tool.k == 'piste') for (const l of G.lifts) m.push([l.bx, l.bz, 2.6, '#f0b23c']); else if (tool.k == 'lift') for (const p of G.pistes) { const e = p.pts[p.pts.length - 1]; m.push([e[0], e[1], 2.6, '#f0b23c']); } else if (acceso()) { m.length = 0; for (const l of G.lifts) m.push([l.ax, l.az, 5, '#f0b23c']); } else return; V.rings(m);
}
/* ---------- Solares del pueblo ---------- */
let sols = [], solI = -1; const enSuelo = () => tool?.k == 'build' && tool.t != 'canon' && !acceso();
const marcaSol = () => { sols = enSuelo() ? S.solares(tool.t, tool.mv) : []; solI = -1; V.solares(sols); };
const ponSol = s => { pts = [[s.x, s.z]]; rot = s.a; };
const cercaSol = (p, px) => { // solar bajo el dedo: cuenta aunque se toque un poco fuera
  let b = null, m = 1e9; if (enSuelo()) for (const s of sols) { if (s.b) continue; let d = dist(s.cx, s.cz, ...p) - s.r; if (px) { const a = V.screen(s.cx, S.height(s.cx, s.cz), s.cz), q = V.screen(p[0], S.height(...p), p[1]); if (a && q && dist(...a, ...q) < 26) d = Math.min(d, 0); } if (d < .7 && d < m) { m = d; b = s; } } return b; };
const chipSol = () => { const n = enSuelo() ? sols.filter(s => s.ok).length : 0; return n ? `<div class="chips"><button data-h="solar">${pts.length ? tx`Probar otro solar (${n})` : tx`Ver los solares del pueblo (${n})`}</button></div>` : ''; };
const otroSol = () => { const l = sols.filter(s => s.ok); if (!l.length) return; solI = (solI + 1) % l.length; ponSol(l[solI]); V.fly(...pts[0], Math.min(C.td, 42)); C.x = C.tx; C.z = C.tz; C.d = C.td; V.frame(0); };
const fichaSol = s => `<p>${tx(s.cerrado ? 'Este solar se abrirá con más estrellas' : 'Construir en el pueblo le da ambiente: atrae a más gente, que se va más contenta. Cuenta más la variedad que repetir.')}${s.cerrado ? '.' : ''}</p>` + kv('Ambiente del pueblo', Math.round(S.ambiente() * 100) + ' %') + bar(S.ambiente() * 100, 1) + (s.cerrado ? '' : `<h3>${tx('Qué cabe aquí')}</h3>` + shop(Object.fromEntries(Object.entries(BLDS).filter(([t]) => t != 'canon' && t != 'acceso' && S.hueco(t) <= s.r)), 'build'));

const curve = p => { // línea suave que pasa por todos los puntos marcados
  if (p.length < 3) return p; const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.ceil(dist(...b, ...c) / 3)); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } o.push(p[p.length - 1]); return o; };
const thin = (p, e = 2.2) => { // deja solo los puntos que dan forma a un trazo
  if (p.length < 3) return p; const [ax, az] = p[0], [bx, bz] = p[p.length - 1]; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = S.segDist(p[i][0], p[i][1], ax, az, bx, bz); if (d > m) { m = d; k = i; } } return m > e ? [...thin(p.slice(0, k + 1), e).slice(0, -1), ...thin(p.slice(k), e)] : [p[0], p[p.length - 1]]; };
const run = p => S.makePts(curve(p)), line = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
const connects = e => dist(e[0], e[1], S.HUB.x, S.HUB.z) < S.CERCA || G.blds.some(b => b.road && dist(b.x, b.z, ...e) < S.REACH) || G.lifts.some(l => dist(l.ax, l.az, e[0], e[1]) < S.REACH) || G.pistes.some(p => p.pts.some(q => dist(q[0], q[1], e[0], e[1]) < 18));
function calc(p, quick) { // qué saldría con estos puntos: dibuja la línea y dice si se puede
  const r = { err: '', info: null, via: null };
  if (tool.k == 'lift') { r.info = S.liftInfo(tool.t, ...p[0], ...p[1]); r.err = S.checkLift(tool.t, r.info) || ''; V.ribbon(line([r.info.ax, r.info.az], [r.info.bx, r.info.bz]), r.err ? '#e2434c' : '#35c878', .8); }
  else if (tool.k == 'piste') { const q = tool.re && String(p) == tool.ini ? tool.re.pts : run(p); const widths=widthsFor(p,q); r.info = S.pisteInfo(q, S.VIA.pista(q,widths),widths,tool.use); r.info.pts = q;r.info.widths=widths; r.err = (tool.re ? S.checkRetraza(tool.re, q,widths) : S.checkPiste(q,widths,tool.use)) || ''; if (tool.re) r.info.cost = S.retrazaCost(tool.re, q,widths); else if(tool.use&&!r.err){r.info.familyLift=S.familyLiftPlan(q,widths,tool.use);r.info.cost+=r.info.familyLift?.cost||0;} V.ribbon(q, r.err ? '#e2434c' : S.pisteColor(r.info),2.6,widths); }
  else if (acceso()) { if (!quick) { r.via = r.info = S.planAcc(p[0][0], p[0][1]); r.err = r.via.err || ''; rot = r.via.a; V.ribbon(r.via.neu, r.err ? '#e2434c' : '#35c878', 1.5); } else { r.err = S.checkBld(tool.t, ...p[0]) || ''; V.ribbon(null); } V.ghost(tool.t, p[0][0], p[0][1], rot, !r.err); }
  else { r.err = (tool.mv ? S.checkMueve(tool.mv, p[0][0], p[0][1], rot) : S.checkBld(tool.t, p[0][0], p[0][1], rot)) || ''; V.ghost(tool.t, p[0][0], p[0][1], rot, !r.err); }
  return r;
}
function cerco() { // hasta dónde llega el remonte: al marcar el segundo punto, al arrastrar y si se pasa
  const q = tool?.k == 'lift' && (pts.length == 1 || pts.length == 2 && (grab || info && info.len > S.tope(tool.t, info.name))) && pts[grab && pts.length == 2 ? 1 - grab.i : 0]; q ? V.cerco(...q, LIFTS[tool.t].max) : V.cerco(); }
function refresh(quick) { if (!tool) return; if(tool.resize)return resizePanel(); if (listo()) ({ err, info, via } = calc(pts, quick)); else { info = via = null; err = ''; V.ribbon(null); V.ghost(null); } zonas(); cerco(); panelObra(quick); }
const perfil = () => { // corte de la montaña bajo el remonte o la pista
  const p = tool.k == 'lift' ? line([info.ax, info.az], [info.bx, info.bz], 60) : tool.k == 'piste' ? info.pts : via?.neu; if (!p || p.length < 3) return ''; const h = p.map(q => S.height(q[0], q[1])), a = Math.min(...h), P = tool.k == 'lift' && S.trazo(tool.t, info), b = Math.max(...h, a + 4, ...(P ? P.y : [])), X = i => (i / (p.length - 1) * 300).toFixed(1), Y = v => (42 - (v - a) / (b - a) * 36).toFixed(1), d = h.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v)}`).join('');
  return `<svg class="perfil" viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L300 46L0 46Z" fill="rgba(255,255,255,.13)"/><path d="${d}" fill="none" stroke="${tool.k == 'piste' ? ['#3cc47c', '#4c93ea', '#f0525c', '#e6eaee'][info.diff] : '#c4d0da'}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${P ? `<path d="${P.f.slice(1, -1).map((f, i) => `M${(f * 300).toFixed(1)} ${Y(P.y[i + 1])}V${Y(S.height(info.ax + (info.bx - info.ax) * f, info.az + (info.bz - info.az) * f))}`).join('')}" stroke="#9fb2c2" stroke-width="1.5" vector-effect="non-scaling-stroke"/><path d="${h.map((_, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(P.cable(i / 60))}`).join('')}" fill="none" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` : ''}</svg>`; };
const plazo = () => { // cuánto tarda y cuándo estaría lista
  plazo.plan = 0; const t = tool, B = t.k == 'lift' ? LIFTS[t.t] : t.k == 'piste' ? { w: info.weeks } : BLDS[t.t], w = t.mv ? Math.ceil((B.w || 0) / 2) : B.w; if (!w || S.libreObra()) return ''; const o = t.k == 'lift' ? info : t.k == 'piste' ? { pts: info.pts } : { x: pts[0][0], z: pts[0][1] }, q = { w, W: w, inv: B.inv }; if (B.inv && !G.sum) return `<p>${tx`${wk(w)} de obra`}.</p>`;
  const p = S.prevision(o, q); plazo.plan = !G.sum || p.tarde && !B.inv; if (G.sum && p.tarde) return `<p class="neg">${tx`Son ${wk(w)} y no llega a este invierno: quedará encargada para el próximo verano.`}</p>`;
  return `<p>${wk(w)}: ${tx`del ${dia(p.ini)} al ${dia(p.fin)}`}.${p.ini > (G.sum ? G.sum.w + 1.5 : 1.5) ? ' ' + tx('Antes hay que esperar a que se vaya la nieve.') : ''}</p>`; };
function panelObra(quick) {
  if (!tool) return; const n = pts.length, k = tool.k, dato = (a, b) => `<div><dt>${tx(a)}</dt><dd>${b}</dd></div>`, m = v => num(S.mt(v)) + ' m'; let h = `<header>${k == 'piste' && info ? `<span class="dot" style="background:${S.pisteColor(info)};margin:0"></span>` : ''}<h2>${k == 'piste' && info ? tx(tool.use?S.familyName(tool.use):'Pista ' + DIFF[info.diff].k) : info?.name ? esc(info.name) : tx(T1())}</h2><button data-h="x" class="ib" aria-label="${tx('Cancelar')}"><svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="M8 8l12 12M20 8L8 20"/></svg></button></header>`;
  const paso = k == 'lift' ? n ? 'Ahora toca dónde acaba, arriba.' : G.ready ? 'Toca la montaña donde empieza. En ámbar, los remontes que existen de verdad.' : 'Toca la montaña donde empieza el remonte, abajo.' : k == 'piste' ? pencil ? 'Dibuja con un dedo cuesta abajo. Con dos, mueves el mapa.' : n ? 'Sigue tocando cuesta abajo, punto a punto.' : propia() ? 'Toca la salida de un remonte para empezar arriba, o deja que te propongamos una bajada.' : 'Toca la salida de un remonte para empezar arriba.' : acceso() ? 'Toca un sitio llano cerca de un remonte. En verde, donde se puede.' : BLDS[tool.t].r > 1 ? sols.some(s => s.ok) ? 'Toca un solar del pueblo, en ámbar, o cualquier terreno en verde.' : 'Toca dónde lo quieres. En verde, el terreno que sirve.' : 'Toca dónde lo quieres.';
  if (!listo()) h += `<p>${tx(paso)}${k == 'lift' && n ? ' ' + tx`hasta ${num(S.mt(LIFTS[tool.t].max))} m`.replace(/^./, c => c.toUpperCase()) + '.' : ''}</p>`; else {
    const d = []; if (k == 'lift') d.push(dato('Longitud', m(info.len)), dato('Desnivel', m(info.rise)), dato('Viajes al día', num(S.rate(tool.t, info.len) * 98))); if (k == 'piste') d.push(dato('Longitud', m(info.len)), dato('Desnivel', m(info.drop)), dato('Pendiente máx.', Math.round(info.max * 100) + ' %')); if(tool.use){d.push(dato('Capacidad',num(S.familyCap(info))));if(info.familyLift)d.push(dato('Remonte incluido',tx(LIFTS[info.familyLift.t].n)));}
    if (info?.tun) d.push(dato('Túneles de carretera', num(info.tun))); if (via?.len) d.push(dato('Carretera', m(via.len)), dato('Cuesta máx.', Math.round(via.grade * 100) + ' %'), dato('Remontes cerca', num(S.near(...pts[0])))); d.push(dato('Coste', coste(info?.cost ?? (tool.mv ? S.mueveCost(tool.mv) : BLDS[tool.t]?.cost) ?? 0))); h += `<dl>${d.join('')}</dl>`; if (info && k != 'build') h += perfil(); if (tool.k == 'build') h += PU.coloca(tool.t, ...pts[0], tool.mv); if (!err && !quick) { h += plazo(); if (k == 'piste') h += `<p>${tx`Con nieve natural, esta pista suele abrir: ${cuando2(S.vida(info, 0))}.`}</p>` + (S.alDia(info, 1) ? '' : `<p class="neg">${tx('Termina demasiado abajo: ahí ni los cañones aseguran la nieve en diciembre.')}</p>`); if (k == 'lift') h += `<p>${tx`Arriba suele haber nieve natural: ${cuando2(S.vidaY(S.height(info.bx, info.bz), 0))}.`}</p>`; }
    h += err ? `<p class="neg">${err}.</p>` : k == 'piste' ? tool.use ? `<p class="${S.familyAccess(info)?'pos':'note'}">${tx(S.familyAccess(info)?'Acceso a pie desde la base.':'Necesita un acceso a pie desde la base o un remonte cercano.')}</p>` : connects(info.pts[info.pts.length - 1]) ? `<p class="pos">${tx('Conecta. ¿La construyes así?')}</p>` : `<p>${tx('Sigue hasta un remonte, un acceso o el pueblo.')}</p>` : acceso() && !quick && !S.near(...pts[0]) ? `<p>${tx('No hay remontes a mano: pon uno al lado para que venga gente.')}</p>` : `<p>${tx(k == 'lift' ? '¿Lo construyes así? Arrastra los extremos para modificarlo.' : k == 'build' && !acceso() && (BLDS[tool.t].cap || BLDS[tool.t].beds) && S.enPueblo({ x: pts[0][0], z: pts[0][1] }) ? 'En el pueblo da ambiente: viene más gente y se va más contenta.' : '¿Lo construyes aquí? Arrástralo para moverlo.')}</p>`; }
  h += chipSol();
  if(k==='piste'&&!tool.re)h+=widthChips();
  if (k == 'piste') h += `<div class="chips"><button data-h="lapiz" class="${pencil ? 'on' : ''}">${tx('Dibujar a mano')}</button><button data-h="auto" ${n < 2 && !propia() ? 'disabled' : ''}>${tx('Proponer bajada')}</button><button data-h="menos" ${n ? '' : 'disabled'}>${tx('Quitar punto')}</button></div>`;
  if (listo()) h += `<div class="row">${k == 'build' && !acceso() ? `<button data-h="r">${tx('Girar')}</button>` : `<button data-h="otra">${tx('Empezar otra vez')}</button>`}<button class="go" data-h="ok" ${err || quick && acceso() ? 'disabled' : ''}>${tx(tool.mv ? 'Trasladar' : listo() && !err && !tool.re && plazo.plan ? 'Encargar' : 'Construir')}</button></div>`;
  const el = $('plan'); if (el._h != h) { el._h = h; el.innerHTML = h; }
}
const propia = () => { // de la salida de un remonte a su base: el que aún no tiene pista, o el que esté más cerca del primer punto
  const p = pts[0], l = p ? G.lifts.filter(l => dist(l.bx, l.bz, ...p) < 12)[0] : G.lifts.filter(l => !G.pistes.some(q => dist(l.bx, l.bz, ...q.pts[0]) < 12)).pop(); return l ? [p || [l.bx, l.bz], [l.ax + 2, l.az + 2]] : null; };
$('plan').onclick = e => {
  const b = e.target.closest('[data-h]'); if (!b || b.disabled) return; const h = b.dataset.h; sfx('tap');
  if (h == 'x') return setTool(null);
  if(h==='width'){tool.width=+b.dataset.w;refresh();return;}
  if(tool.resize){
    if(h==='all'){resizeApply(0,tool.resize.pts.length-1);return;}
    if(h==='menos'){if(tool.start!=null)tool.start=null;else if(tool.edits.length)tool.widths=tool.edits.pop();return refresh();}
    if(h==='ok'){const p=tool.resize,e=S.checkResize(p,tool.widths);if(e)return refuse(e);const r=S.order(p,S.resizeJob(p,tool.widths));if(r)return refuse(r);setTool(null);select({kind:'pistes',o:p});return;}
    return;
  } if (h == 'solar') { otroSol(); refresh(); pins(true); framed(); otra = .8; return; } if (h == 'ok') return build(); if (h == 'r') { rot += Math.PI / 4; return refresh(); }
  if (h == 'otra') {pts = [];if(tool.legs)tool.legs=[];} if (h == 'menos') {pts.pop();tool.legs?.pop();} if (h == 'lapiz') pencil = !pencil; if (h == 'auto') { if (pts.length < 2) pts = propia(); const a = pts[0], z = pts[pts.length - 1], q = S.route(...a, ...z, 1 + Math.random() * 6 | 0); if (q) { const prev=tool.legs.slice();pts = [a, ...thin(q, 2.6).slice(1, -1), z];if(!tool.re){tool.legs=Array.from({length:pts.length-1},(_,i)=>prev.length?prev[Math.min(prev.length-1,Math.floor(i/Math.max(1,pts.length-1)*prev.length))]:S.WIDTHS[tool.width]);} } } refresh(); pins(true); if (h == 'auto') { framed(); otra = .8; }
};
function build() {
  if (!listo() || err) return; const t = tool;
  if (t.mv) { S.mueve(t.mv, +pts[0][0].toFixed(2), +pts[0][1].toFixed(2), rot); setTool(null); return select({ kind: 'blds', o: t.mv }); }
  if (t.re) { S.retraza(t.re, info.pts,info.widths); setTool(null); return select({ kind: 'pistes', o: t.re }); }
  if (t.k == 'lift') { S.addLift(t.t, info); setTool(null); show(null); }
  else if (t.k == 'piste') { const o = S.addPiste(info.pts,info.widths,t.use); if(!o)return ask(tx(S.familyName(t.use)),'Deja espacio en un lateral para instalar la cinta o telecuerda.','','Cerrar',()=>{}); setTool(null); if(S.family(o)){select({kind:'pistes',o});if(!S.linked(o))toast('Necesita un acceso a pie desde la base o un remonte cercano.','bad',7000);return;} if (!S.linked(o)) toast('Esta pista no empieza junto a la salida de un remonte: nadie llegará a ella.', 'bad', 7000); else if (!S.exits(o)) toast('Esta pista acaba lejos de todo. Pon un remonte al final.', 'bad', 7000); }
  else { S.addBld(t.t, +pts[0][0].toFixed(2), +pts[0][1].toFixed(2), rot, via); if (BLDS[t.t].range) { pts = []; refresh(); pins(true); } else { setTool(null); show(null); } }
}
const FL = { up: 'M14 23V6M7 12.500L14 5.500l7 7', down: 'M14 5v17M7 15.500l7 7 7-7', flag: 'M8 24V5l13 4.500L8 14', end: 'M14 7a7 7 0 100 14 7 7 0 000-14z', move: 'M14 4v20M4 14h20M11 7l3-3 3 3M11 21l3 3 3-3M7 11l-3 3 3 3M21 11l3 3-3 3' };
function pins(make) { // tiradores sobre el mapa: flotan encima del punto para que el dedo no lo tape
  const el = $('pins'), l = tool ? pts : []; if (make || el.children.length != l.length) { while (el.children.length > l.length) el.lastChild.remove(); while (el.children.length < l.length) { const b = document.createElement('button'); b.tabIndex = -1; el.append(b); } }
  l.forEach((p, i) => { const b = el.children[i], mid = tool.k == 'piste' && i && i < l.length - 1, lo = tool.k == 'lift' && l[1] ? (S.height(...l[i]) > S.height(...l[1 - i]) ? 'up' : 'down') : 'down', k = mid ? '' : tool.k == 'build' ? 'move' : tool.k == 'lift' ? l[1] ? lo : 'flag' : i ? 'end' : 'flag', c = 'pin' + (mid ? ' mid' : '') + (err ? ' bad' : ''); if (b.className != c) b.className = c; if (b._k != k) { b._k = k; b.innerHTML = k ? `<svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="${FL[k]}"/></svg>` : ''; b.setAttribute('aria-label', tx('Mover')); }
    const s = V.screen(p[0], S.height(...p) + .1, p[1]); b.hidden = !s; if (s) b.style.transform = `translate(${s[0]}px,${s[1]}px)`; });
}
$('pins').addEventListener('pointerdown', e => { const b = e.target.closest('.pin'); if (!b) return; e.preventDefault(); const i = [...$('pins').children].indexOf(b), s = V.screen(pts[i][0], S.height(...pts[i]) + .1, pts[i][1]); if (!s) return; b.setPointerCapture(e.pointerId); grab = { i, ox: e.clientX - s[0], oy: e.clientY - s[1], x: e.clientX, y: e.clientY, id: e.pointerId, k: 0 }; });
$('pins').addEventListener('pointermove', e => { if (!grab || grab.id != e.pointerId) return; grab.x = e.clientX; grab.y = e.clientY; grab.k = 1; });
const drop = e => { if (!grab || grab.id != e.pointerId) return; const g = grab; grab = null; if (g.k) { snap(g.i); refresh(); pins(true); } }; $('pins').addEventListener('pointerup', drop); $('pins').addEventListener('pointercancel', drop);
function dragging(dt) { // sigue al dedo y, cerca del borde, corre el mapa
  if (!grab || !grab.k) return; const m = 46, bx = grab.x < m ? 1 : grab.x > innerWidth - m ? -1 : 0, by = grab.y < 110 ? 1 : grab.y > innerHeight - $('plan').offsetHeight - 30 ? -1 : 0; if (bx || by) { pan(bx * dt * 420, by * dt * 420); C.x = C.tx; C.z = C.tz; }
  const p = V.pick(grab.x - grab.ox, grab.y - grab.oy); if (p && (dist(...p, ...pts[grab.i]) > .05)) { pts[grab.i] = p; refresh(true); }
}
function snap(i) {
  if (tool.k == 'build') { const s = cercaSol(pts[0]); if (s?.ok) ponSol(s); return; }
  if (tool.k == 'piste' && i == 0) { let m = 11; const p = pts[0]; for (const l of G.lifts) { const d = dist(l.bx, l.bz, ...p); if (d < m) { m = d; pts[0] = [l.bx, l.bz]; } } }
  if (tool.k == 'lift' && pts[1]) { const q = S.liftInfo(tool.t, ...pts[0], ...pts[1]); if (q.name) pts = dist(q.ax, q.az, ...pts[0]) < dist(q.bx, q.bz, ...pts[0]) ? [[q.ax, q.az], [q.bx, q.bz]] : [[q.bx, q.bz], [q.ax, q.az]]; }
}
let otra = 0; // cuando la cámara se para, comprueba otra vez que se ve todo
function framed() { // que lo marcado no quede tapado por el panel ni fuera de la pantalla
  const s = pts.map(p => V.screen(p[0], S.height(...p), p[1])).filter(Boolean); if (!s.length) return; const xs = s.map(q => q[0]), ys = s.map(q => q[1]), T = Math.max($('top').getBoundingClientRect().bottom, $('toasts').getBoundingClientRect().bottom) + (G.tuto ? 34 : 86), B = innerHeight - $('plan').offsetHeight - 40, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.max((x1 - x0) / (innerWidth - 90), (y1 - y0) / Math.max(80, B - T));
  if (k > 1) { C.td = Math.min(560, C.td * k * 1.08); C.tx = pts.reduce((a, p) => a + p[0], 0) / pts.length; C.tz = pts.reduce((a, p) => a + p[1], 0) / pts.length; pan(0, (T + B - innerHeight) / 2 * k); return; }
  pan(x0 < 45 ? 45 - x0 : x1 > innerWidth - 45 ? innerWidth - 45 - x1 : 0, y0 < T ? T - y0 : y1 > B ? B - y1 : 0);
}
// La reforma usa el mismo mapa y cinta que el trazado: marca los dos extremos del tramo.
function resizeApply(a,b){
  const t=tool,n=t.widths.length,lo=Math.min(a,b),hi=Math.max(a,b),w=S.WIDTHS[t.width],old=t.widths;
  t.edits.push(old);t.widths=old.map((v,i)=>{const d=i<lo?lo-i:i>hi?i-hi:0,f=clamp(1-d/5,0,1),k=f*f*(3-2*f);return +(v+(w-v)*k).toFixed(3);});t.start=null;refresh();
}
function resizePanel(){
  const t=tool,p=t.resize,j=S.resizeJob(p,t.widths),e=j.change<.01?'':S.checkResize(p,t.widths);
  V.ribbon(p.pts,e?'#e2434c':S.pisteColor(p),2.6,t.widths);
  V.rings(t.start==null?null:[[...p.pts[t.start],2.2,'#f0b23c']]);
  const html=`<header><h2>${tx('Modificar anchura')} · ${esc(p.name)}</h2><button data-h="x" class="ib" aria-label="${tx('Cancelar')}">×</button></header><p>${tx(t.start==null?'Elige la anchura y marca el inicio del tramo.':'Marca el final del tramo sobre la pista.')}</p>${widthChips()}<div class="chips"><button data-h="all">${tx('Toda la pista')}</button><button data-h="menos" ${t.start==null&&!t.edits.length?'disabled':''}>${tx('Deshacer')}</button></div>${j.change>=.01?`<dl><div><dt>${tx('Coste')}</dt><dd>${coste(j.c)}</dd></div><div><dt>${tx('Obra')}</dt><dd>${wk(j.w)}</dd></div></dl>`:''}${e?`<p class="neg">${esc(e)}</p>`:''}<div class="row"><button data-h="x">${tx('Cancelar')}</button><button data-h="ok" class="go" ${e||j.change<.01||t.start!=null?'disabled':''}>${tx(!G.sum||!S.cabe(j.w,p)?'Encargar':'Construir')}</button></div>`;
  const el=$('plan');if(el._h!==html){el._h=html;el.innerHTML=html;}
}
function place(p) { // toque en el mapa con una obra en la mano
  if(tool.resize){let at=-1, d=Infinity;const q=tool.resize; q.pts.forEach((v,i)=>{const r=dist(...v,...p);if(r<d){at=i;d=r;}});if(at<0||d>Math.max(3,2*S.widthAt(q,at)))return;if(tool.start==null){tool.start=at;refresh();}else if(at!==tool.start)resizeApply(tool.start,at);return;}
  if (G.tuto) p = TU.iman(p);
  if (tool.k == 'lift' && pts.length == 2) return; if (tool.k == 'build') { const s = cercaSol(p, 1); if (s?.cerrado) return refuse('Este solar se abrirá con más estrellas'); if (s && !s.cabe) return refuse('Aquí no cabe: hace falta un solar más grande'); if (s?.ok) ponSol(s); else pts = [p]; } else { const l = pts[pts.length - 1]; if (l && dist(...l, ...p) < 2) return; if(pts.length)newLegs(1);pts.push(p); snap(pts.length - 1); }
  sfx('tap'); $('tip').hidden = true; refresh(); pins(true); framed(); otra = .8;
}
for (const k of ['dock', 'top']) $(k).addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) openP(b.dataset.p); });
$('casa').onclick = () => { sfx('tap'); V.fly(0, 88, 70); };
function openP(k) { sfx('tap'); const same = panel == k || k == 'lift' && enObra(panel); setTool(null); show(same ? null : k); }
$('sheet').addEventListener('pointerdown', () => down = true); addEventListener('pointerup', () => down = false); addEventListener('pointercancel', () => down = false);
{ let t = null; const s = $('sheet'), fin = () => { if (!t) return; const d = t.d; t = null; s.style.transition = 'transform .18s'; if (d > 90) { s.style.transform = 'translateY(100%)'; setTimeout(() => { s.style.transform = s.style.transition = ''; show(null); }, 170); } else { s.style.transform = ''; setTimeout(() => s.style.transition = '', 190); } };
  s.addEventListener('touchstart', e => { if (estrecha() && e.touches.length == 1 && e.target.closest('.cab') && !e.target.closest('button')) t = { y: e.touches[0].clientY, d: 0 }; }, { passive: true });
  s.addEventListener('touchmove', e => { if (!t) return; if (e.cancelable) e.preventDefault(); t.d = Math.max(0, e.touches[0].clientY - t.y); s.style.transform = `translateY(${t.d}px)`; }, { passive: false }); s.addEventListener('touchend', fin); s.addEventListener('touchcancel', fin); }
$('sheet').onclick = e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset, o = sel?.o; sfx('tap');
  if(a.a==='camps')return show('camps');
  if(a.a==='camp-yes'||a.a==='camp-no'){
    const err=camps.answer(+a.id,a.a==='camp-yes');
    if(err)return raceNotice(err);
    return show('camps');
  }
  if(a.a==='camp-cancel')return ask('Cancelar reserva','Si cancelas, no cobrarás el alquiler.','Volver','Cancelar reserva',()=>{camps.cancel(+a.id);show('camps');});
  if(a.a==='race-convert')return convertRaceCourse(sel?.kind==='pistes'?o:null);
  if(a.a==='race-session'&&sel?.kind==='pistes'){const e=S.RACE.toggle(o);if(e)return raceNotice(e);V.sync();return show(panel,true);}
  if (a.a == 'close') return show(null);
  if (a.a == 'tool') { const so = sel?.kind == 'solar' && o; show(null); setTool({ k: a.k, t: a.t }); const s = so && sols.find(s => s.i == so.i); if (s?.ok) { ponSol(s); refresh(); pins(true); framed(); } return; }
  if (a.a == 'contrata') { S.contrata(G.blds.find(b => b.id == a.id), +a.n); zonas(); } if (a.a == 'puesto') PU.k = a.k;
  if (a.a == 'zona') { show(null); PU.ver = 1; zonas(); V.fly(...PU.centro()); C.pitch = Math.max(C.pitch, .95); return toast(tx('En verde, las pistas con servicio. En rojo, las que no lo tienen. Toca el mapa para quitarlo.'), '', 7000); }
  if (a.a == 'ad') S.advert(a.k); if (a.a == 'loan') S.loan(+a.n); if (a.a == 'money') return show('money');
  if (a.a == 'save') { store(true); toast('Partida guardada.'); } if (a.a == 'mute') sonido(); if (a.a == 'quit') return portada(); if (a.a == 'tuto') { portada(); return TU.abre(); }
  if (a.a == 'night' && sel?.kind=='pistes') S.setNight(o);
  if (a.a == 'toggle') { if(sel?.kind==='pistes'&&!o.closed&&G.camps.booking?.pisteId===o.id)return raceNotice(tx('Hay una reserva para estas fechas.')); o.closed = !o.closed; S.rebuild(); V.paint(); } if (a.a == 'ride' && o.use!=='sled' && !S.RACE.reserved(o)) return ride(o);
  if (a.a == 'elige') { S.elige(a.t); return show(G.elige > 0 ? 'nuevo' : null); } if (a.a == 'vende') S.vende(+a.i); if (a.a == 'anula') { const p = o.ob?.plan; S.cancela(sel.kind, o); if (p) return; }
  if(a.a==='widthedit'){show(null);setTool({k:'piste',resize:o});return;} if (a.a == 'mueve') { const r = o.a || 0; show(null); setTool({ k: 'build', t: o.t, mv: o, pts: [[o.x, o.z]] }); rot = r; refresh(); return framed(); } if (a.a == 'retraza') { const p = thin(o.pts, 1.2); show(null); setTool({ k: 'piste', re: o, pts: p, ini: String(p) }); return framed(); }
  if (a.a == 'plano') { b.disabled = true; setTimeout(() => MAPA.share().catch(() => { }).then(() => b.disabled = false), 30); return; }
  if (a.a == 'del' && !S.canDel(sel.kind, o)) { S.remove(sel.kind, o); return show('sel', true); }
  if (a.a == 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = G.sand ? tx('¿Seguro? Pulsa otra vez') : sel.kind == 'lifts' ? tx('¿Seguro? Va al almacén') : tx`¿Seguro? Recuperas ${eur(o.cost * .4)}`; b.className = 'go'; down = true; setTimeout(() => down = false, 2500); return; } const e = S.remove(sel.kind, o); if (e) refuse(e); return; }
  if (a.a == 'fix' && G.money >= 800) { S.pay(-800, 'otros'); S.R.lift[o.id].down = .01; } if (a.a == 'serv') { const c = LIFTS[o.t].up * 2; if (G.money >= c) { S.pay(-c, 'otros'); o.cond = 1; } }
  if (a.a == 'mej') { const e = S.mejora(o, a.k); if (e) refuse(e); else sfx('ok'); }
  if (a.a == 'job') { const e = S.order(o, S.jobs(o)[a.i]); if (e) refuse(e); else sfx('ok'); } if (a.a == 'up') { const e = S.order(o, { k: 'mod', t: '', c: S.upCost(o, a.t), w: LIFTS[a.t].w, to: a.t }); if (e) refuse(e); else sfx('ok'); }
  if (a.a == 'big') { const e = S.order(null, S.works()[a.i]); if (e) refuse(e); else sfx('ok'); } if (a.a == 'guns') G.guns = G.guns ? 0 : 1; if (a.a == 'open') { setTool(null); return show(a.k); }
  if (a.a == 'gun') { const p = G.pistes.find(q => q.id == a.id), e = S.addGuns(p); if (e) refuse(e); else { sfx('ok'); toast(p.gun ? tx`Cañones puestos en ${esc(p.name)}.` : p.prox || p.ob?.plan ? tx`Cañones encargados en ${esc(p.name)}: se instalarán en verano.` : tx`Instalando cañones en ${esc(p.name)}. ${cuando(p, p.ob)}`); } }
  if (a.a == 'go') { const q = G[a.k].find(q => q.id == a.id); if (!q) return; const [x, z] = q.pts ? q.pts[q.pts.length >> 1] : q.ax != null ? [(q.ax + q.bx) / 2, (q.az + q.bz) / 2] : [q.x, q.z]; V.fly(x, z, q.pts || q.ax != null ? clamp((q.len || S.R.lift[q.id].L) * 1.3, 40, 300) : 26); return select({ kind: a.k, o: q }); }
  if (a.a == 'endw') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = tx('¿Seguro? Se acaba el invierno'); b.className = 'go'; down = true; setTimeout(() => down = false, 2500); return; } return S.closeSeason(); }
  if (a.a == 'follow') follow = follow == o ? null : o;
  show(panel, true);
};
$('season').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; sfx('tap'); if (corre && b.dataset.s == 'open') { corre = 0; return hud(); } if (b.dataset.s == 'works') { setTool(null); return show(panel == 'works' ? null : 'works'); } if ((!G.lifts.length || !G.pistes.length)&&!G.pistes.some(p=>S.family(p)&&S.familyAccess(p))) return refuse('Antes necesitas al menos un remonte y una pista'); const sale = () => { corre = 1; if (!speed) setSpeed(1); show(null); hud(); }, va = () => { // si ninguna pista tendrá nieve al empezar, se avisa a tiempo y se ofrece el remedio
    const l = G.pistes.filter(p => !p.closed && !p.ob?.plan && S.linked(p)), q = l.filter(p => !S.conGun(p) && S.alDia(p, 1) && S.cabe(S.GUNW + (p.ob?.w || 0), p, 1)).sort((a, b) => S.gunCost(a) - S.gunCost(b)), p = q[0]; if (!l.length || G.sand || l.some(p => S.alDia(p))) return sale();
    if (!l.some(p => S.alDia(p, 1))) return ask('Tus pistas están demasiado bajas', 'Ahí no hiela lo bastante ni para los cañones. Dibuja una pista que termine más arriba.', 'Abrir igualmente', 'Seguir construyendo', () => {}, sale);
    if (!p || G.money < S.gunCost(p)) return sale(); const n = Math.min(...l.map(p => S.vida(p, 0)?.[0] ?? 99));
    ask('Tus pistas aún no tendrán nieve', (n < 99 ? tx`Con nieve natural, la primera abriría hacia el ${dd(Math.max(1, n))}.` : tx('Con nieve natural no abriría ninguna.')) + ' ' + tx`Los cañones solo se instalan antes del invierno: con ellos en ${p.name}, abrirás desde el principio por ${coste(S.gunCost(p))}.`, 'Esperar a que nieve', 'Poner cañones y abrir', () => { if (!S.addGuns(p)) sfx('ok'); sale(); }, sale); }, mal = S.pending().filter(([o, w]) => !w.plan && !w.inv && S.prevision(o, w).tarde), sin = !G.lifts.some(l => !l.ob || !l.ob.plan && !mal.some(q => q[0] == l)) || !G.pistes.some(l => !l.ob || !l.ob.plan && !mal.some(q => q[0] == l));
  if (sin) return ask('Abrirías sin nada que esquiar', 'Ningún remonte con su pista estará listo este invierno. Los pequeños se montan en pocas semanas.', 'Seguir con las obras', 'Abrir igualmente', va); if (mal.length) return ask('Hay obras que no llegan a tiempo', mal.map(([o, w]) => o ? S.nom(o) : tx(w.t)).join(', ') + '. ' + tx('Quedarán a medias hasta el próximo verano.'), 'Seguir con las obras', 'Abrir igualmente', va); va(); };
$('sheet').onchange = e => { if (e.target.id == 'lg') { e.target.blur(); speak(e.target.value); } };
$('sheet').oninput = e => { if (e.target.id == 'price') { G.price = +e.target.value; $('pv').textContent = G.price + ' €'; $('pd').textContent = priceTxt(); } if (e.target.id == 'mv') { mvol = +e.target.value; MUSICA.volumen(mvol); musica(); try { localStorage.setItem('estacion-musica', mvol); } catch { } } if (e.target.id == 'rn') G.name = e.target.value || 'Mi estación'; if (e.target.id == 'on' && sel) sel.o.name = e.target.value || 'Pista'; };

/* ---------- Ratón y dedos ---------- */
const gesto = () => { if (!gesto.v) { gesto.v = 1; try { localStorage.setItem('estacion-gesto', 1); } catch { } } }; try { gesto.v = +localStorage.getItem('estacion-gesto') || 0; } catch { }
const enseña = () => { if (G.tuto || gesto.v || tool || panel || V.ride || corre || G.t < 25 || C.td > 200) return; gesto(); toast(tx(touch ? 'Con dos dedos arriba o abajo inclinas la vista. Girándolos, la giras.' : 'Arrastra con el botón derecho para girar e inclinar la vista.'), '', 9000); }; // una sola vez
const ptr = new Map(); let drag = null, pinch = null, hover = null;
const LIM = S.HALF - 20, C = V.cam, tip = (x, y, h) => { const t = $('tip'); t.hidden = !h; if (h) { t.innerHTML = H(h); t.style.left = Math.min(x, innerWidth - 230) + 'px'; t.style.top = Math.min(y, innerHeight - 110) + 'px'; } };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (!playing || V.ride) return; if (estrecha() && $('goal').classList.contains('abre')) { $('goal').classList.remove('abre'); hud(); } document.activeElement?.blur?.(); otra = 0; cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size == 2) { drag = null; if (raw) { raw = null; refresh(); } $('tip').hidden = true; const [a, b] = [...ptr.values()]; pinch = { d: dist(...a, ...b), a: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, cd: C.td, yaw: C.yaw, p: C.pitch, x0: (a[0] + b[0]) / 2, y0: (a[1] + b[1]) / 2, a1: a, b1: b, m: '' }; return; }
  const p = V.pick(e.clientX, e.clientY); drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, p, moved: 0 };
  if (!e.button && p && tool?.k == 'piste' && pencil) raw = [pts[pts.length - 1] || p];
});
cv.addEventListener('pointermove', e => {
  if (!playing || V.ride) return; hover = [e.clientX, e.clientY]; const was = ptr.get(e.pointerId);
  if (was) ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && ptr.size == 2) { const [a, b] = [...ptr.values()], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    if (!pinch.m) { const va = a[1] - pinch.a1[1], vb = b[1] - pinch.b1[1], ab = Math.abs(dist(...a, ...b) - pinch.d); if (Math.max(Math.abs(va), Math.abs(vb), ab, Math.abs(x - pinch.x0)) < 9) return; pinch.m = !pencil && va * vb > 0 && Math.min(Math.abs(va), Math.abs(vb)) > 3 && Math.abs(y - pinch.y0) > ab * 1.3 && Math.abs(y - pinch.y0) > Math.abs(x - pinch.x0) * 1.3 && Math.abs(pinch.b1[1] - pinch.a1[1]) < Math.abs(pinch.b1[0] - pinch.a1[0]) * 1.6 ? 'inclina' : 'mueve'; pinch.y = y; pinch.x = x; }
    if (pinch.m == 'inclina') { C.pitch = clamp(C.pitch + (y - pinch.y) * .006, .16, 1.45); pinch.y = y; gesto(); return; } // los dos dedos a la vez, arriba o abajo
    C.td = clamp(pinch.cd * pinch.d / Math.max(20, dist(...a, ...b)), 5, 560); let t = Math.atan2(b[1] - a[1], b[0] - a[0]) - pinch.a; t = Math.atan2(Math.sin(t), Math.cos(t)); C.yaw = pinch.yaw + t; pan(x - pinch.x, y - pinch.y); pinch.x = x; pinch.y = y; return; }
  if (drag && was) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved = Math.max(drag.moved, dist(e.clientX, e.clientY, drag.sx, drag.sy));
    if (drag.b) { gesto(); C.yaw -= dx * .006; C.pitch = clamp(C.pitch + dy * .004, .16, 1.45); return; }
    if (raw) { const p = V.pick(e.clientX, e.clientY), l = raw[raw.length - 1]; if (p && dist(p[0], p[1], l[0], l[1]) > 2) { raw.push(p); const q=[...pts.slice(0,-1),...raw],r=run(q);V.ribbon(r,'#f4f6f8',2.6,widthsFor(q,r)); } return; }
    if (drag.moved > (e.pointerType == 'touch' ? 9 : 5)) { pan(dx, dy); follow = null; $('tip').hidden = true; } return;
  }
  if (e.pointerType != 'touch' && tool) preview(e);
});
const pan = (dx, dy) => { const k = C.d * (innerWidth < innerHeight * .8 ? 1.1 : .77) / innerHeight, s = Math.sin(C.yaw), c = Math.cos(C.yaw), f = dy * k / Math.max(.4, Math.sin(C.pitch)); C.tx = clamp(C.tx - dx * k * c - f * s, -LIM, LIM); C.tz = clamp(C.tz + dx * k * s - f * c, S.Z0 + 20, S.Z1 - 20); };
function preview(e) { // con ratón, enseña cómo quedaría antes de hacer clic
  if (tool.resize)return tip(0,0,''); if (pencil || tool.k == 'lift' && pts.length != 1 || tool.k == 'piste' && !pts.length || tool.k == 'build' && (pts.length || acceso())) return tip(0, 0, ''); const p = V.pick(e.clientX, e.clientY); if (!p) return tip(0, 0, '');
  const so = cercaSol(p); if (so?.ok) rot = so.a; const r = calc(tool.k == 'build' ? [so?.ok ? [so.x, so.z] : p] : [...pts, p], true), i = r.info; tip(e.clientX, e.clientY, `<b>${tool.k == 'piste' ? tx(tool.use?S.familyName(tool.use):'Pista '+DIFF[i.diff].k) : i?.name ? esc(i.name) : tx(T1())}</b>${tool.k == 'lift' ? tx`${num(S.mt(i.len))} m, sube ${num(S.mt(i.rise))} m` + '<br>' : tool.k == 'piste' ? `${num(S.mt(i.len))} m<br>` : ''}${r.err ? `<span class="neg">${r.err}</span>` : coste(i?.cost ?? BLDS[tool.t].cost)}`);
}
const refuse = t => { toast(esc(tx(t)) + '.', 'bad', 3200); sfx('bad'); };
function up(e) {
  if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); if (pinch) { if (!ptr.size) pinch = null; return; } const d = drag; drag = null; if (!d || d.b || e.type == 'pointercancel') { raw = null; return; }
  const p = V.pick(e.clientX, e.clientY);
  if (raw) { const q = thin(raw); raw = null; if (q.length > 1) { newLegs(q.length-1);pts = pts.length ? [...pts, ...q.slice(1)] : q; snap(0); } refresh(); pins(true); return; }
  if (d.moved > (e.pointerType == 'touch' ? 9 : 6)) return; if (tool) { if (p) place(p); return; }
  if (!tool) click(e.clientX, e.clientY, p);
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (!V.ride) C.td = clamp(C.td * Math.exp(clamp(e.deltaY, -120, 120) * .0016), 5, 560); }, { passive: false });
function click(sx, sy, p) {
  let best = null, m = touch ? 20 : 13; MOV.cada(g => { if (g.vy != null) { const s = V.screen(g.x, g.vy + .22, g.z); if (s) { const d = dist(s[0], s[1], sx, sy); if (d < m) { m = d; best = g; } } } });
  if (best && C.d < 60) return select({ kind: 'guest', o: best.g || best }); if (!p) return select(null);
  for (const b of G.blds) if (dist(b.x, b.z, p[0], p[1]) < (BLDS[b.t]?.r || 1.8) + .5) return select({ kind: 'blds', o: b });
  for (const l of G.lifts) { let near = S.segDist(p[0], p[1], l.ax, l.az, l.bx, l.bz) < .9; for (let i = 0; i <= 30 && !near; i++) { const f = i / 30, s = V.screen(l.ax + (l.bx - l.ax) * f, S.R.lift[l.id].path.cable(f), l.az + (l.bz - l.az) * f); near = s && dist(s[0], s[1], sx, sy) < 14; } if (near) return select({ kind: 'lifts', o: l }); }
  let bp, bd = Math.max(2, C.d * .025); for (const q of G.pistes) for (let i=1;i<q.pts.length;i++) { const d = S.segDist(...p,...q.pts[i-1],...q.pts[i])/S.widthAt(q,i-.5); if (d < bd) { bd = d; bp = q; } } const so = bp ? null : S.solares().find(s => !s.b && (s.ok || s.cerrado) && dist(s.cx, s.cz, p[0], p[1]) < s.r); select(bp ? { kind: 'pistes', o: bp } : so ? { kind: 'solar', o: so } : null);
}
const keys = {}; const typing = () => /INPUT/.test(document.activeElement?.tagName) && document.activeElement.type != 'range';
addEventListener('keydown', e => {
  if (!playing || typing() || e.ctrlKey || e.metaKey) return; keys[e.code] = 1; if (/Arrow|Space/.test(e.code) && document.activeElement?.type != 'range') e.preventDefault(); if (V.ride || !$('ask').hidden) return; if (e.repeat) return;
  if (e.code == 'Escape') tool ? setTool(null) : show(null); if (e.code == 'Space') setSpeed(speed ? 0 : lastSp); if (e.code == 'KeyR' && tool?.k == 'build' && !acceso()) { rot += Math.PI / 4; refresh(); } if (e.code == 'Enter' && document.activeElement?.tagName != 'BUTTON') build(); if (e.code == 'Backspace' && tool) { pts.pop(); refresh(); pins(true); } if (/^Digit[1-8]$/.test(e.code)) openP(TECLA[e.code[5] - 1]);
});
addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
let lastSp = 1; function setSpeed(v) { if (!v) corre=0; if (v) lastSp = v; speed = v; for (const b of $('speed').children) b.classList.toggle('on', +b.dataset.v == v); }
$('speed').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { corre=0;setSpeed(+b.dataset.v); b.blur(); } };

/* ---------- Esquiar ---------- */
let back = null; const ride = p => BAJADA.start(p);
BAJADA.init({ dec, audio: () => mute ? null : ac, bad: () => sfx('bad'),
  begin: () => { MUSICA.esqui(true); back = [speed]; setTool(null); show(null); setSpeed(1); for (const k of ['side', 'top', 'dock', 'goal', 'event', 'season', 'toasts', 'tags']) $(k).hidden = true; },
  finish: m => { G.skied++; const o = G.best[m.p.id], rec = !o || m.t < o; if (rec) G.best[m.p.id] = m.t; sfx('star'); return { rec: rec && !!o, best: G.best[m.p.id] }; },
  end: m => { MUSICA.esqui(false); $('side').hidden = $('top').hidden = $('dock').hidden = $('toasts').hidden = $('tags').hidden = false; setSpeed(back[0] || 1); C.x = C.tx = m.x; C.z = C.tz = m.z; C.d = 12; C.td = 60; V.near(); goal(); event(); } });

/* ---------- Guardado ---------- */
let db = null, uid = null, cloud = null, busy = false, saveT = 0;
const local = () => { try { return JSON.parse(localStorage.getItem(KEYSAVE)); } catch { return null; } };
function store(far) { if (!playing || G.tuto) return; // las lecciones no se guardan
  const s = S.save(); try { localStorage.setItem(KEYSAVE, JSON.stringify(s)); } catch { } if (far && db && !busy) { busy = true; db.doc(`data/users/${uid}/cota-alta`).set({ json: JSON.stringify(s), saved: s.saved }).catch(() => { }).finally(() => busy = false); } }
const newest = () => { const a = local(), b = cloud; return !a ? b : !b ? a : b.saved > a.saved ? b : a; };
const saves = () => [newest()].filter(Boolean); // hoy se guarda una sola partida; la portada ya recorre una lista
const W = window.MUNDO, minia = k => W?.es(k) ? S.MAPS[k]?.img || W.guardada(k)?.mini || '' : `img/${k}-mapa.jpg`; // W: montañas de todo el mundo (solo en la web)
const base = k => { if (W?.es(k) && !S.MAPS[k]) { const r = W.guardada(k)?.rec || { n: '' }; S.MAPS[k] = { n: r.n, where: r.w, km: r.km, p: r.p, d: '', mundo: 1 }; } return S.MAPS[k]; };
function cont() { const s = saves()[0], b = $('cont'); b.hidden = !s; $('nueva').textContent = tx(s ? 'Empezar otra estación' : 'Crear mi estación'); if (s) b.innerHTML = `<i style="background-image:url(${minia(s.map)})"></i><b>${esc(s.name)}</b><small>${s.sum ? tx('Obras de verano') : tx`Temporada ${s.season}, mes ${s.day + 1}`}. ${s.sand ? 'Sandbox' : eur(s.money)}</small><svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="M10 6l8 8-8 8"/></svg>`; }
const ask = (t, p, no, si, f, g) => { $('askt').textContent = tx(t); $('askp').textContent = tx(p); $('askn').hidden = !no; $('askn').textContent = no?tx(no):''; $('asky').textContent = tx(si); $('ask').hidden = false; $('askn').onclick = () => { $('ask').hidden = true; g?.(); }; $('asky').onclick = () => { $('ask').hidden = true; f(); }; $('asky').focus(); };
const raceNotice = t => { sfx('bad'); ask('Pista de competición', t, '', 'Cerrar', () => {}); };
function convertRaceCourse(p) {
  if(!p)return raceNotice('Selecciona una pista existente para convertirla en pista de competición.');
  const err=S.RACE.inspect(p).err;
  if(err)return raceNotice(err);
  const j=S.RACE.job(p);
  if(!j)return raceNotice('Obra no disponible');
  const e=S.order(p,j);
  if(e)return raceNotice(S.RACE.inspect(p).err||e);
  sfx('ok');return show(panel,true);
}
const SON = on => `<svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 11v6h4l6 5V6l-6 5zM${on ? '19 10.500c2 2 2 5 0 7M22 7.500c4 4 4 9 0 13' : '19 11l6 6M25 11l-6 6'}"/></svg>`;
function sonido(v = !mute) { mute = v; musica(); try { localStorage.setItem('estacion-sonido', mute ? '0' : '1'); } catch { } $('son').innerHTML = SON(!mute); $('son').classList.toggle('off', mute); $('son').setAttribute('aria-label', tx(mute ? 'Activar sonido' : 'Silenciar')); } sonido(mute); $('son').onclick = () => sonido();
addEventListener('visibilitychange', () => { if (document.hidden) { store(true); ac?.suspend?.(); } else ac?.resume?.(); }); addEventListener('pagehide', () => store());

/* ---------- Portada y arranque ---------- */
function load(g) { V.reset = true; S.start(g); V.snow(true); G = S.G; V.sel = null; V.sync(); if (S.R.viaMov) toast('Las carreteras ya no cortan las pistas. Algún acceso se ha trasladado gratis: míralo en Construir.', 'big', 12000); S.vidaY(S.H0, 0); }
let pickd = 'grandvalira', mode = 'cero';
// Países y sus estaciones. Para añadir una: generar su mapa y ponerla en la lista de su país.
const PAIS = { // en orden alfabético en inglés, el mismo en todos los idiomas
  ad: { n: 'Andorra', m: ['grandvalira'], f: '<rect width="10" height="20" fill="#10069f"/><rect x="9" width="12" height="20" fill="#fedd00"/><rect x="20" width="10" height="20" fill="#d50032"/><path d="M13 7h4v4c0 2-2 3-2 3s-2-1-2-3z" fill="#c7472e"/>' },
  ar: { n: 'Argentina', m: ['catedral'], f: '<rect width="30" height="7" fill="#74acdf"/><rect y="6.67" width="30" height="6.67" fill="#fff"/><rect y="13.33" width="30" height="6.67" fill="#74acdf"/><circle cx="15" cy="10" r="2" fill="#f6b40e"/><path d="M15 10L18.30 10.00" stroke="#f6b40e" stroke-width=".5"/><path d="M15 10L17.33 12.33" stroke="#f6b40e" stroke-width=".5"/><path d="M15 10L15.00 13.30" stroke="#f6b40e" stroke-width=".5"/><path d="M15 10L12.67 12.33" stroke="#f6b40e" stroke-width=".5"/><path d="M15 10L11.70 10.00" stroke="#f6b40e" stroke-width=".5"/><path d="M15 10L12.67 7.67" stroke="#f6b40e" stroke-width=".5"/><path d="M15 10L15.00 6.70" stroke="#f6b40e" stroke-width=".5"/><path d="M15 10L17.33 7.67" stroke="#f6b40e" stroke-width=".5"/>' },
  at: { n: 'Austria', m: ['kitzbuhel', 'stanton'], f: '<rect width="30" height="7" fill="#c8102e"/><rect y="6.67" width="30" height="6.67" fill="#fff"/><rect y="13.33" width="30" height="6.67" fill="#c8102e"/>' },
  ca: { n: 'Canadá', m: ['whistler'], f: '<rect width="30" height="20" fill="#d80621"/><rect x="7.5" width="15" height="20" fill="#fff"/><path fill="#d80621" d="M15 3.2l1.3 2.5 1.7-.8-.8 4 2-2 .5 1.200 2.300-.3-.8 2.200.9.6-3.500 2.900.4 1.300-3.600-.5.1 2.500h-1l.1-2.500-3.600.5.4-1.300-3.500-2.900.9-.6-.8-2.200 2.300.3.5-1.200 2 2-.8-4 1.700.8z"/>' },
  cl: { n: 'Chile', m: ['nevado'], f: '<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#d52b1e"/><rect width="10" height="10" fill="#0039a6"/><path fill="#fff" d="M5.00 2.40L5.58 4.20L7.47 4.20L5.94 5.31L6.53 7.10L5.00 5.99L3.47 7.10L4.06 5.31L2.53 4.20L4.42 4.20Z"/>' },
  fr: { n: 'Francia', m: ['chamonix', 'valdisere', 'valthorens'], f: '<rect width="10" height="20" fill="#0055a4"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ef4135"/>' },
  de: { n: 'Alemania', m: ['garmisch'], f: '<rect width="30" height="7" fill="#111"/><rect y="6.67" width="30" height="6.67" fill="#dd0000"/><rect y="13.33" width="30" height="6.67" fill="#ffce00"/>' },
  it: { n: 'Italia', m: ['cortina', 'valgardena'], f: '<rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/>' },
  jp: { n: 'Japón', m: ['niseko'], f: '<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>' },
  es: { n: 'España', m: ['baqueira', 'sierranevada'], f: '<rect width="30" height="20" fill="#c60b1e"/><rect y="5" width="30" height="10" fill="#ffc400"/>' },
  ch: { n: 'Suiza', m: ['verbier', 'zermatt'], f: '<rect width="30" height="20" fill="#d52b1e"/><path d="M13 4h4v4h4v4h-4v4h-4v-4H9V8h4z" fill="#fff"/>' },
  us: { n: 'Estados Unidos', m: ['aspen', 'jackson', 'vail'], f: '<rect width="30" height="20" fill="#fff"/><rect y="0.00" width="30" height="1.54" fill="#b22234"/><rect y="3.08" width="30" height="1.54" fill="#b22234"/><rect y="6.15" width="30" height="1.54" fill="#b22234"/><rect y="9.23" width="30" height="1.54" fill="#b22234"/><rect y="12.31" width="30" height="1.54" fill="#b22234"/><rect y="15.38" width="30" height="1.54" fill="#b22234"/><rect y="18.46" width="30" height="1.54" fill="#b22234"/><rect width="12" height="10.77" fill="#3c3b6e"/><circle cx="1.50" cy="1.60" r=".45" fill="#fff"/><circle cx="3.75" cy="1.60" r=".45" fill="#fff"/><circle cx="6.00" cy="1.60" r=".45" fill="#fff"/><circle cx="8.25" cy="1.60" r=".45" fill="#fff"/><circle cx="10.50" cy="1.60" r=".45" fill="#fff"/><circle cx="2.60" cy="3.50" r=".45" fill="#fff"/><circle cx="4.85" cy="3.50" r=".45" fill="#fff"/><circle cx="7.10" cy="3.50" r=".45" fill="#fff"/><circle cx="9.35" cy="3.50" r=".45" fill="#fff"/><circle cx="1.50" cy="5.40" r=".45" fill="#fff"/><circle cx="3.75" cy="5.40" r=".45" fill="#fff"/><circle cx="6.00" cy="5.40" r=".45" fill="#fff"/><circle cx="8.25" cy="5.40" r=".45" fill="#fff"/><circle cx="10.50" cy="5.40" r=".45" fill="#fff"/><circle cx="2.60" cy="7.30" r=".45" fill="#fff"/><circle cx="4.85" cy="7.30" r=".45" fill="#fff"/><circle cx="7.10" cy="7.30" r=".45" fill="#fff"/><circle cx="9.35" cy="7.30" r=".45" fill="#fff"/><circle cx="1.50" cy="9.20" r=".45" fill="#fff"/><circle cx="3.75" cy="9.20" r=".45" fill="#fff"/><circle cx="6.00" cy="9.20" r=".45" fill="#fff"/><circle cx="8.25" cy="9.20" r=".45" fill="#fff"/><circle cx="10.50" cy="9.20" r=".45" fill="#fff"/>' },
}, paisDe = m => Object.keys(PAIS).find(k => PAIS[k].m.includes(m)) || 'ad';
const foto = () => { // la portada es una foto de la montaña: no carga ni dibuja nada en 3D
  const f = $('foto'), k = pickd, gen = W?.es(k), src = gen ? W.portada(k) : `img/${k}-${innerWidth < innerHeight ? 'alta' : 'ancha'}.jpg`; if (f.dataset.k == k || !src && f.children.length) return; f.dataset.k = src ? k : ''; const i = new Image(), pon = () => { if (f.dataset.k != (src ? k : '')) return; i.className = 'pon'; f.append(i); while (f.children.length > 2) f.firstChild.remove(); setTimeout(() => { while (f.children.length > 1 && f.lastChild == i) f.firstChild.remove(); }, 900); };
  i.alt = ''; i.src = src || `img/grandvalira-${innerWidth < innerHeight ? 'alta' : 'ancha'}.jpg`; (i.decode ? i.decode() : Promise.resolve()).then(pon, pon);
};
let gl3d = false; // la vista 3D se prepara al empezar a jugar
function arranca(k, f) { // baja la montaña, monta la escena y entra
  const L = $('load'), lt = L.querySelector('span'), t0 = tx('Preparando la nieve…'); lt.textContent = t0; $('warn').hidden = true; $('title').classList.add('carga'); L.hidden = false;
  V.load(k, p => lt.textContent = p < 1 ? tx`Creando la montaña: ${Math.round(p * 100)} %` : t0).then(() => new Promise(r => setTimeout(r, 40))).then(() => {
    if (!gl3d) { try { V.init(cv); gl3d = true; } catch (e) { console.error(e); L.hidden = true; $('title').classList.remove('carga'); $('warn').hidden = false; $('warn').textContent = tx('Tu navegador no puede mostrar gráficos 3D (WebGL). Prueba con otro o activa la aceleración gráfica.'); return; } requestAnimationFrame(loop); document.fonts?.ready.then(() => playing && V.sync()); }
    play(f()); if (W?.es(k)) W.guarda(k); V.frame(.001); last = 0; L.hidden = true; $('title').classList.remove('carga'); $('title').hidden = true;
  }).catch(e => { console.error(e); L.hidden = true; $('title').classList.remove('carga'); failed(); });
}
const MODOS = [['new', 'cero'], ['sand', 'libre'], ['ready', 'lista']]; let otras = false, elegida = false, avance = 0, lis = null, nq = 0; // «Buscar otra»: abierta, con estación elegida y cuánto se ha creado
const LUPA = '<svg class="i" viewBox="0 0 28 28" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M17.500 17.500L24 24"/></svg>', lugar = m => [m.where && tx(m.where), m.p && W?.pais(m.p, L10.id)].filter(Boolean).join(', '), describe = k => { const m = base(k); return m.mundo ? m.tex ? tx`Montaña creada con el relieve, los bosques, los remontes y las pistas reales de ${m.n}.` : tx`Creando la montaña: ${Math.round(avance * 100)} %` : tx(m.d); };
function buscar(aviso) { // lista de resultados
  const q = $('bq').value.trim(), n = ++nq; $('bq').placeholder = $('bq').ariaLabel = tx('Estación, pueblo o país'); if (elegida) { $('bl').innerHTML = ''; return; }
  $('maps').innerHTML = ''; $('mapd').textContent = ''; W.lista().then(l => { lis = l; if (n != nq || elegida) return; const o = W.busca(l, q, L10.id); $('bl').innerHTML = o.map(e => `<button type="button" data-w="${e.id}"><b>${esc(e.n)}</b><small>${esc([e.r, W.pais(e.p, L10.id)].filter(Boolean).join(', '))}</small></button>`).join(''); $('bl').scrollTop = 0; $('mapd').textContent = aviso ? aviso : o.length ? '' : q ? tx('No encontramos ninguna estación con ese nombre. Prueba con el pueblo más cercano.') : tx`Escribe el nombre de tu estación: hay más de ${num(Math.floor(l.length / 100) * 100)} en todo el mundo.`; }).catch(() => { $('mapd').textContent = tx('No se ha podido cargar la montaña. Comprueba la conexión y vuelve a intentarlo.'); });
}
function elige(k) { // empieza a crearla ya, para enseñarla y que entrar sea inmediato
  const e = lis?.find(e => e.id == k); elegida = true; avance = 0; if (e) $('bq').value = e.n; $('bq').blur(); if (W.es(k) && !S.MAPS[k]?.tex) { S.MAPS[k] = { n: e.n, where: e.r, p: e.p, d: '', mundo: 1 }; const ve = () => otras && elegida && pickd == k; W.trae(k, p => { avance = p; if (ve()) $('mapd').textContent = describe(k); }).then(() => { if (ve()) choose(k, true); }, x => { console.error(x); if (ve()) { elegida = false; buscar(tx('No se ha podido traer esa montaña. Comprueba la conexión y vuelve a tocarla.')); drawModes(); } }); } choose(k);
}
const drawMaps = () => { base(pickd); const pa = otras ? '' : paisDe(pickd); $('busca').hidden = !otras; if (otras) buscar(); $('paises').innerHTML = Object.entries(PAIS).map(([k, p]) => `<button type="button" data-c="${k}" aria-pressed="${k == pa}"><svg viewBox="0 0 30 20" aria-hidden="true">${p.f}</svg>${tx(p.n)}</button>`).join('') + (W ? `<button type="button" class="otra" data-c="otra" aria-pressed="${otras}">${LUPA}${tx('Buscar otra')}</button>` : ''); if (!otras || elegida) $('maps').innerHTML = (otras ? [pickd] : PAIS[pa].m).map(k => [k, S.MAPS[k]]).map(([k, m]) => `<button type="button" data-m="${k}" aria-pressed="${k == pickd}"><i style="background-image:url(${minia(k)})"></i><span><b>${esc(m.n)}</b><small>${esc(lugar(m))}</small>${m.km ? `<small>${tx`${num(m.km)} km de pistas`}</small>` : ''}</span></button>`).join(''); };
const drawModes = () => { for (const [id, k] of MODOS) $(id).setAttribute('aria-pressed', mode == k); const no = otras && !elegida; $('go').disabled = no; $('go').textContent = no ? tx('Elige una estación') : tx`Empezar en ${base(pickd).n}`; };
function choose(k, quiet) { pickd = k; drawMaps(); $('paises').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); $('maps').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); drawModes(); if (!otras || elegida) $('mapd').textContent = describe(k); foto(); if (!quiet) sfx('tap'); }
$('paises').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; if (b.dataset.c == 'otra') { if (otras && !elegida) return $('bq').focus(); otras = true; elegida = false; $('bq').value = ''; sfx('tap'); drawMaps(); drawModes(); $('bq').focus({ preventScroll: true }); $('paises').scrollLeft = 1e5; return; } if (otras || b.dataset.c != paisDe(pickd)) { otras = elegida = false; choose(PAIS[b.dataset.c].m[0]); } };
$('bq').oninput = () => { elegida = false; buscar(); drawModes(); }; $('bq').onfocus = () => { if (elegida) $('bq').select(); }; $('bq').onkeydown = e => { if (e.key == 'Enter') $('bl').querySelector('[data-w]')?.click(); }; $('bl').onclick = e => { const b = e.target.closest('[data-w]'); if (b) elige(b.dataset.w); };
$('maps').onclick = e => { const b = e.target.closest('[data-m]'); if (b && b.dataset.m != pickd) choose(b.dataset.m); };
function title() { store(true); cloud = null; otras = elegida = !!W && (W.es(G.map) || !Object.values(PAIS).some(p => p.m.includes(G.map))); if (otras) $('bq').value = S.MAPS[G.map].n; choose(G.map, true); setTool(null); show(null); playing = false; for (const k of ['side', 'top', 'dock', 'goal', 'event', 'season']) $(k).hidden = true; $('tags').innerHTML = ''; $('title').hidden = false; $('pick').hidden = true; $('home').hidden = false; cont(); }
function play(g, intro) {
  load(g); if (!G.sand && !G.ret.n && !G.ret.s.some(Boolean)) RT.tick(); playing = true; $('side').hidden = $('top').hidden = $('dock').hidden = false; $('goal').classList.toggle('abre', !estrecha() && !g.skied && !g.ready && !G.sand && G.ret.n < 2); setSpeed(1); goal(); event(); hud(); musica();
  Object.assign(C, { x: 0, z: 0, tx: 0, tz: g.ready ? 20 : 74, d: 300, td: g.ready ? 170 : 90, yaw: 0, pitch: .5 }); store(); if (g.tuto) TU.entra();
}
for (const [id, k] of MODOS) $(id).onclick = () => { sfx('tap'); mode = k; drawModes(); };
$('nueva').onclick = () => { sfx('tap'); $('home').hidden = true; $('pick').hidden = false; $('title').scrollTop = 0; otras = elegida = false; { let u = ''; try { u = localStorage.getItem('estacion-ultima') || ''; } catch { } const l = Object.values(PAIS).flatMap(p => p.m).filter(k => k != u && k != pickd), k = l[Math.random() * l.length | 0]; choose(k, true); try { localStorage.setItem('estacion-ultima', k); } catch { } } }; $('atras').onclick = () => { sfx('tap'); $('pick').hidden = true; $('home').hidden = false; $('warn').hidden = true; };
$('go').onclick = () => { const f = () => arranca(pickd, () => mode == 'cero' ? S.fresh(pickd) : mode == 'libre' ? S.sandbox(pickd) : S.ready(pickd)); saves().length ? ask('¿Empezar otra estación?', 'De momento solo cabe una partida: la que tienes guardada se borrará.', 'Cancelar', 'Empezar', f) : f(); };
$('cont').onclick = () => { const g = newest(); arranca(g.map, () => g); };
const failed = () => { $('warn').hidden = false; $('warn').textContent = tx('No se ha podido cargar la montaña. Comprueba la conexión y vuelve a intentarlo.'); };
function mesActual() { // calendario mensual tanto en verano como en invierno
  const e = $('sem'), ver = !V.ride; if (e.hidden == ver) { e.hidden = !ver; document.body.classList.toggle('sem', ver); } if (!ver) return;
  const now=S.date(G.day),a=new Date(now.getFullYear(),now.getMonth(),1),fin=new Date(now.getFullYear(),now.getMonth()+1,0);
  const f = clamp(G.sum?(now.getDate()-.5)/fin.getDate():S.NOC.parte(G.h), 0, 1) * 100, barra = e.lastElementChild, k = (G.sum?'s':'w')+now.getFullYear()+'/'+now.getMonth()+L10.id;
  barra.style.setProperty('--f', f.toFixed(1) + '%'); barra.setAttribute('aria-valuenow', Math.round(f));
  if (e._k != k) {
    e._k = k; const loc = L10.loc[L10.id], nombre = new Intl.DateTimeFormat(loc, { month: 'long' }).format(a), mes = nombre.charAt(0).toLocaleUpperCase(loc) + nombre.slice(1), w = G.sum?null:S.semana();
    const fechas = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' });
    e.querySelector('b').textContent = mes; e.querySelector('span').textContent = fechas.format(a) + ' – ' + fechas.format(fin);
    barra.setAttribute('aria-label', mes); e.title = w?.n ? tx(w.n) : mes;
  }
}
function weeklyDate(i){const [a,b]=S.weatherDates(i),fmt=new Intl.DateTimeFormat(L10.loc[L10.id],{day:'numeric',month:'short'});return fmt.format(a)+' – '+fmt.format(b);}
function hud() {
  mesActual();
  const w = G.sum ? { k: 'sol', t: Math.round(S.temp(S.H0)) } : G.fc[0], n = G.sum ? null : G.fc[1], h = Math.floor(G.h % 24), mi = Math.floor(G.h % 1 * 6) * 10; $('rname').textContent = G.name; if ($('stars')._n != G.stars) { $('stars')._n = G.stars; $('stars').innerHTML = [1, 2, 3, 4, 5].map(i => STAR(i <= G.stars)).join(''); $('stars').setAttribute('aria-label', tx`${G.stars} de 5 estrellas`); }
  $('money').textContent = G.sand ? '∞' : eur(G.money); $('money').className = G.money < 0 ? 'neg' : ''; $('ppl').textContent = G.sum ? tx('Cerrada') : num(G.today | 0) + (innerWidth > 480 ? ' ' + tx(G.today == 1 ? 'visitante' : 'visitantes') : ''); $('rep').textContent = Math.round(G.rep); $('wxn').textContent = tx(G.sum ? 'Verano' : w.k == 'sol' && (G.h > 18.5 && G.h < 31) ? 'Despejado' : w.k == 'nieve' && !S.falling() ? 'Nublado' : S.WX[w.k].n); $('wxt').textContent = w.t + ' °C'; $('wx').title = !G.sum&&n&&n.week<S.largo()*4 ? `${weeklyDate(n.week)}: ${low(tx(S.WX[n.k].n))}, ${n.t} °C` : '';
  $('clock').textContent = G.sum ? innerWidth < 560 ? wk(S.left()) : tx`Quedan ${S.left()} sem.` : `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; $('date').textContent = S.date().toLocaleDateString(L10.loc[L10.id], G.sum ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' });  if (!G.sum) $('date').textContent = ''; if (estrecha()) { $('date').textContent = ''; if (G.sum) $('clock').textContent = ''; } $('hoy').textContent = !G.sum ? tx('Este mes') : estrecha() ? wk(S.left()) : tx('Hoy');
 
  const sb = $('season'), pe = S.pending(), np = G.sum ? pe.filter(q => !q[1].plan).length : pe.length + ['lifts', 'pistes', 'blds'].reduce((a, k) => a + G[k].filter(o => o.prox).length, 0), ver = !!G.sum || !S.libreObra() && G.day > 0; sb.hidden = !ver || !!V.ride || !!tool; document.body.classList.toggle('sum', ver); if (ver) { const t = `<b>${tx(G.sum ? 'Obras de verano' : 'Plan de obras')}</b>${G.sum ? np ? plural(np, 'obra en marcha', 'obras en marcha') : tx('Nada en marcha') : np ? plural(np, 'obra encargada', 'obras encargadas') : tx('Prepara el próximo verano')}`, [w, o] = sb.querySelectorAll('button'); if (sb._t != t + corre) { sb._t = t + corre; sb.firstElementChild.innerHTML = t; w.textContent = tx(G.sum ? 'Obras' : 'Planificar'); o.hidden = !G.sum; o.textContent = tx(corre ? 'Parar' : 'Abrir temporada'); } }
  if (!G.sand) { const f = RT.falta(), v = f ? Math.round(f[0] / f[1] * 100) : 100, e = $('pres'); if (e._v != v) { e._v = v; e.firstElementChild.style.width = v + '%'; e.title = tx('Prestigio'); } } $('pres').hidden = !!G.sand;
  V.raceSync?.(); goal(); if (!V.ride) { const gl = $('goal'); $('toasts').style.top = (estrecha() || getComputedStyle(gl).display == 'none' || gl.hidden ? $('top').getBoundingClientRect().bottom : gl.getBoundingClientRect().bottom) + 8 + 'px'; } if (!G.ev && !$('event').hidden) event(); if (panel && panel != 'menu' && !down && !$('sheet').contains(document.activeElement?.tagName == 'INPUT' ? document.activeElement : null)) { if (sel?.kind == 'guest' && sel.o.st == 'out') show(null); else show(panel, true); }
}
function tags() { // carteles de colas y averías
  const o = []; if (!V.ride && C.d < 420) for (const [q, w, k] of S.pending()) if (q && !w.plan && !tool && k != 'pistes') { const x = q.pts ? q.pts[q.pts.length >> 1] : q.ax != null ? [(q.ax + q.bx) / 2, (q.az + q.bz) / 2] : [q.x, q.z], s = V.screen(x[0], S.height(...x) + 3.4, x[1]); if (s) o.push([w.nv ? tx('Espera a que se vaya la nieve') : C.d < 130 ? k == 'lifts' && S.fase(w) || (k == 'blds' && w.k == 'nueva' && !['parking', 'acceso', 'canon'].includes(q.t) ? S.faseB(w) : S.obT(w)) : wk(Math.max(1, Math.ceil(w.w - (G.sum?.f || 0)))), s, 0]); }
  if (!V.ride && !G.sum && C.d < 400) for (const l of G.lifts) { const r = S.R.lift[l.id], t = l.ob ? '' : G.h > 18.5 && G.h < 30 && G.noc?.mec.includes(l.id) ? tx('En revisión') : r.down > 0 ? tx('Averiado') : l.closed ? tx('Cerrado') : r.q.length > 11 ? tx`${r.q.length} en cola` : ''; if (t) { const s = V.screen(l.ax, S.height(l.ax, l.az) + 2.4, l.az); if (s) o.push([t, s, r.down > 0 || r.q.length > 30]); } }
  const el = $('tags'); while (el.children.length > o.length) el.lastChild.remove(); while (el.children.length < o.length) el.append(document.createElement('span')); o.forEach(([t, s, b], i) => { const e = el.children[i]; if (e.textContent != t) e.textContent = t; e.className = b ? 'bad' : ''; e.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-100%)`; });
}
let last = 0, ht = 0, amb = 0, obt = 0, sucia = 0; // corre: el verano pasa deprisa hasta la temporada, sin saltos y se puede parar
function advance(dt) {
  let t = dt * (playing ? (G.sum ? { 0: 0, 1: .4, 2: .8, 3: 1.2 } : { 0: 0, 1: S.NOC.vel(), 2: S.NOC.vel() * 2, 3: S.NOC.vel() * S.NOC.mult(3) })[speed] : .32); if (V.ride && speed) t = dt * .32; if (corre && G.sum && !tool) t = dt * 7 / .62; if (playing && !V.ride && tool) t = 0;  // el tiempo espera mientras colocas algo
  V.corre = corre; V.quieto = !(t > 0);
  MOV.paso(t && !G.sum ? playing && !V.ride ? dt * S.NOC.VEL * S.NOC.mult(speed) : t : 0); // de noche el reloj corre más que la gente
  while (t > 0) { const s = Math.min(t, .06); S.tick(s); t -= s; }
  if (V.ride) { for (let k = Math.min(dt, .1); k > 0; k -= .017) BAJADA.step(Math.min(k, .017)); } else if (playing) { const f = dt * C.d * .7, x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); if (x || y) { C.tx = clamp(C.tx + (x * Math.cos(C.yaw) + y * Math.sin(C.yaw)) * f, -LIM, LIM); C.tz = clamp(C.tz + (y * Math.cos(C.yaw) - x * Math.sin(C.yaw)) * f, S.Z0 + 20, S.Z1 - 20); follow = null; } if (keys.KeyQ) C.yaw -= dt * 1.4; if (keys.KeyE) C.yaw += dt * 1.4; const aqui = follow && MOV.donde(follow); if (follow && !aqui) follow = null; if (aqui) { C.tx = aqui.x; C.tz = aqui.z; C.td = Math.min(C.td, 14); } }
  if ((obt += dt) > (corre ? .1 : .3) && !V.ride) { obt = 0; V.obras(false, corre); }
  if (dirty && (!corre || performance.now() - sucia > 1300)) { dirty = false; sucia = performance.now(); V.sync(); if (panel) show(panel, true); } if (snowy && performance.now() - painted > (touch ? 9000 : 2500)) { snowy = false; painted = performance.now(); const q = JSON.stringify([G.pistes.map(p=>[p.sec.map(V.calva),p.spill?.map(d=>Math.round(d)),Math.round(p.q/4),S.nightEligible(p)]),G.blds.filter(b=>b.t=='canon').map(b=>Math.round(b.snowMade||0)),G.lifts.map(l=>S.towSnow(l))]); if (q != psig) { psig = q; V.paint(true); } }
  if (porhacer.size) revela(); if (playing) { if ((ht += dt) > .4) { ht = 0; enseña(); hud(); } if ((saveT += dt) > 15) { saveT = 0; store(); } tags(); if (tool) { dragging(dt); if (otra > 0 && !grab && !drag && (otra -= dt) <= 0) framed(); } }
  TU.tic(dt); if ((amb += dt) > .5) { amb = 0; ambient(); }
}
function loop(t) { requestAnimationFrame(loop); if (window.HOLD || !playing) { last = 0; return; } const dt = Math.min(.1, (t - last) / 1000 || 0); if (!last) { last = t; return; } last = t; advance(dt); V.frame(dt); if (tool) pins(); }
addEventListener('resize', () => { if (gl3d) V.size(); if (!playing) { $('foto').dataset.k = ''; foto(); } });
const portada = () => { if (!G.tuto) return title(); const c = cloud, m = pickd; title(); cloud = c; choose(m, true); cont(); TU.sale(); }; // de una lección se vuelve a la portada tal como estaba
const TU = TUTORIAL({ S, V, tx, num, sfx, touch, show, select, place, load, arranca, title: portada, nueva: () => $('nueva').click(), otra: g => { setTool(null); show(null); corre = 0; play(g); }, get tool() { return tool; }, get pts() { return pts; }, get err() { return err; }, get panel() { return panel; }, get sel() { return sel; }, get corre() { return corre; }, get playing() { return playing && !V.ride; } });
$('langs').innerHTML = L10.ids.map(i => `<button type="button" data-l="${i}" lang="${i}" aria-label="${L10.names[i]}"><span>${L10.names[i]}</span><b>${i.toUpperCase()}</b></button>`).join(''); $('langs').onclick = e => { const b = e.target.closest('[data-l]'); if (b) speak(b.dataset.l); }; speak(L10.guess());
window.GAME = { pins, advance, ride, play, select, setSpeed, get G() { return G; } };
function boot(d) {
  choose(d?.save?.map || newest()?.map || pickd, true); $('start').hidden = false; cont(); if (d?.save) arranca(d.save.map, () => d.save);
}
setTimeout(() => boot({}), 30);
})();

