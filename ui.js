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
  if (!playing) return;
  if (k == 'msg') { if (corre && d.kind != 'bad') return; toast(esc(d.t), d.kind == 'bad' ? 'bad' : '', 6500, d.at && ['Ver', () => V.fly(d.at[0], d.at[1], 26)]); if (d.kind == 'bad') sfx('bad'); }
  if (k == 'built') { V.sync(); undo = d; sfx('ok'); toast(esc(d.o.ob ? tx`Obra encargada: ${S.nom(d.o)}, ${coste(d.o.cost)}.` + ' ' + (d.o.ob.plan ? tx('Empieza al acabar la temporada.') : cuando(d.o, d.o.ob)) : G.sand ? tx`Construido: ${S.nom(d.o)}.` : tx`Construido: ${S.nom(d.o)}, ${eur(d.o.cost)}`), '', 9000, ['Deshacer', () => { if (undo == d && G[d.kind].includes(d.o)) { S.remove(d.kind, d.o, true); sel = null; show(null); } }]); }
  if (k == 'removed') { V.sync(); if (sel?.o == d.o) { sel = null; show(null); } }
  if (k == 'mission') { toast(`<b>${esc(d.t)}</b>${tx`Conseguido: +${eur(d.r)}`}`, 'big', 6000); sfx('coin'); goal(); }
  if (k == 'parcial') toast(`<b>${esc(d.t)}</b>${tx`Conseguido en parte: +${eur(d.r)}`}`, 'big', 9000);
  if (k == 'anticipo') { toast(`<b>${esc(d.t)}</b>${tx`Anticipo del proyecto: +${eur(d.r)}`}`, 'big', 7000); sfx('coin'); goal(); }
  if (k == 'aval') toast(tx`El ayuntamiento te presta apoyo: +${eur(d)}`, 'big', 9000);
  if (k == 'paso') { sfx('star'); goal(); }
  if (k == 'libre') { const c = d.c, l = c && G.lifts.find(q => q == c.o); toast(`<b>${tx(NOV(d.t).n)}</b>${!c ? tx('Ya puedes construirlo.') : c.cola ? tx`En ${esc(S.nom(l))} la espera es de ${c.cola} s. Con esto subiría ${dec(c.g)} veces más gente.` : tx`En lugar de ${esc(S.nom(l))} subiría ${dec(c.g)} veces más gente.`}`, 'big', 12000, c && ['Ver', () => { const r = S.R.lift[l.id]; V.fly((l.ax + l.bx) / 2, (l.az + l.bz) / 2, clamp(r.L * 1.3, 40, 300)); select({ kind: 'lifts', o: l }); }]); sfx('ok'); goal(); }
  if (k == 'reto') goal();
  if (k == 'star') { toast(`<b>${tx`${d} estrellas`}</b>${G.sand ? '' : tx`Conseguido: +${eur(RT.BONO[d] || 0)}`}`, 'big', 9000); sfx('star'); }
  if (k == 'dayend') { const o = d; if (o.v || o.net) toast(`<b>${tx`Balance del día ${o.d + 1}`}</b>${plural(o.v, 'visitante', 'visitantes')}${o.sat == null ? '' : ', ' + tx`satisfacción ${o.sat}`} · ${sgn(o.net).replace('class="neg"', 'style="display:inline;font-size:17px"').replace('class="pos"', 'style="display:inline;font-size:17px"')}`, 'big', 6000); store(true); V.paint(); }
  if (k == 'newday') { V.paint(); store(); }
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
const PLAZO = ['Hoy', 'Esta temporada', 'Proyecto'];
function goal() { // los tres retos; plegado en el móvil solo se ve el que está más cerca
  const el = $('goal'), l = G.sand ? [] : G.ret.s.map((o, i) => o && { o, i, a: RT.avance(o) }).filter(Boolean), nov = !G.sand && G.elige > 0; el.hidden = !l.length && !nov || !!V.ride; if (el.hidden) return;
  const guia = l.find(q => RT.K[q.o.k].tut), top = guia || l.reduce((m, q) => !m || q.a.f > m.a.f + .001 ? q : m, null), hoy = G.season * 100 + (G.sum ? 99 : G.day);
  const h = (nov ? `<button class="go nov" data-r="nuevo">${tx('Elige tu próxima novedad')}</button>` : '') + l.map(q => { const { o, i, a } = q, m = v => RT.dinero(o) ? eur(v) : num(v), T = RT.K[o.k].tut;
    return `<div class="reto ${q == top ? 'cerca' : ''}"><small>${tx(T ? 'Primeros pasos' : PLAZO[i])}</small><em>+${eur(o.r - (o.ant || 0))}</em><h2>${esc(RT.titulo(o))}</h2>${a.n > 1 || a.enc ? `<div class="bar g"><i style="width:${Math.round(a.f * 100)}%"></i></div>` : ''}<p>${esc(RT.texto(o))}</p><footer>${a.enc ? tx('En obras') : a.n > 1 ? tx`${m(Math.floor(a.v))} de ${m(a.n)}` : ''}<span></span>${!T && !a.enc && G.ret.cam != hoy ? `<button data-r="cambia" data-i="${i}">${tx('Cambiar de reto')}</button>` : ''}${RT.go(o) ? `<button data-r="ir" data-i="${i}" ${T ? 'class="go"' : ''}>${tx(enObra(RT.go(o)) ? 'Construir' : 'Ver')}</button>` : ''}</footer></div>`; }).join('');
  el.classList.toggle('guia', !!guia); if (el._h != h) { el.innerHTML = h; el._h = h; }
}

$('goal').onclick = e => {
  const b = e.target.closest('[data-r]'); sfx('tap'); if (!b) { $('goal').classList.toggle('abre'); return hud(); } const i = b.dataset.i;
  if (b.dataset.r == 'nuevo') { setTool(null); return show('nuevo'); } if (b.dataset.r == 'cambia') { S.cambiaReto(+i); goal(); } if (b.dataset.r == 'ir') { const o = G.ret.s[i]; if (o && RT.go(o)) { setTool(null); show(RT.go(o)); } }
};

/* ---------- Idioma ---------- */
const fixed = []; // textos fijos de index.html, con su original en español
for (const e of document.querySelectorAll('[data-i]')) fixed.push([e, null, e.textContent]); for (const a of ['aria-label']) for (const e of document.querySelectorAll('[' + a + ']')) fixed.push([e, a, e.getAttribute(a)]);
function speak(id) { // cambia todo lo que se ve al idioma elegido
  L10.set(id); document.documentElement.lang = id; for (const [e, a, t] of fixed) a ? e.setAttribute(a, tx(t)) : e.textContent = tx(t); for (const q of $('langs').children) q.setAttribute('aria-pressed', q.dataset.l == id);
  drawDock(); drawMaps(); drawModes(); $('mapd').textContent = tx(S.MAPS[pickd].d); $('warn').hidden = true; $('son').setAttribute('aria-label', tx(mute ? 'Activar sonido' : 'Silenciar')); if (tool) { $('plan')._h = null; panelObra(); } $('goal')._h = $('season')._t = $('stars')._n = null; if (G && playing) { hud(); goal(); event(); if (panel) show(panel, true); } else cont();
}

/* ---------- Paneles ---------- */
const head = t => `<header class="cab"><h2>${tx(t)}</h2><button class="x" data-a="close" aria-label="Cerrar">×</button></header>`, kv = (a, b) => `<div class="kv"><span>${tx(a)}</span>${/^<b/.test(b) ? b : `<b>${tx(b)}</b>`}</div>`, bar = (v, g) => `<div class="bar ${g ? 'g' : ''}"><i style="width:${clamp(v, 0, 100)}%"></i></div>`;
const tabs = k => head('Construir') + `<div class="tabs">${OBRA.map(([q, n]) => `<button data-a="open" data-k="${q}" class="${q == k ? 'on' : ''}">${tx(n)}</button>`).join('')}</div>`;
const coste = v => G.sand ? tx('Gratis') : eur(v);
const wk = n => plural(n, 'semana', 'semanas');
const FOTOS = {}, porhacer = new Set(), foto1 = id => { if (!FOTOS[id]) porhacer.add(id); return FOTOS[id] ? `style="background-image:url(${FOTOS[id]})"` : ''; }; // las fotos se hacen de una en una, sin parar el juego
const revela = () => { for (const id of porhacer) { porhacer.delete(id); if (!panel) return porhacer.clear(); FOTOS[id] = V.thumb(id); for (const e of $('sheet').querySelectorAll(`[data-f="${id}"]`)) e.style.backgroundImage = `url(${FOTOS[id]})`; return; } };
const shop = (list, k) => { let g; return Object.entries(list).filter(([id, o]) => !o.fuera && (id == 'acceso') == (k == 'acc')).map(([id, o]) => {
  const star = !S.libre(id), late = !o.inv && !S.cabe(o.w), lock = star, alm = G.alm.some(a => a.t == id) && !G.sand, on = tool?.t == id, h = o.g && o.g != g ? `<h3>${g = o.g}</h3>` : '';
  if (lock) return `${h}<div class="cerr"><svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="M7 13h14v10H7zM10 13V9a4 4 0 018 0v4"/></svg><b>${o.n}</b><small>${tx('Llegará con el prestigio.')}</small></div>`;
  const datos = [...(o.max ? [tx`hasta ${num(S.mt(o.max))} m`, tx`${num(S.rate(id, Math.min(o.max, 180)) * 125)} viajes al día`] : []), ...(G.sand ? [] : [tx`${eur(o.up)} al día`]), ...(o.w && !S.libreObra() ? [tx`${wk(o.w)} de obra`] : [])].map(t => `<u>${t[0].toUpperCase() + t.slice(1)}</u>`).join('');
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
const gunTxt = p => tx(p.gun == 2 ? 'Con cañones de cualquier temperatura' : p.gun ? S.R.guns?.[p.id] ? 'Cañones fabricando nieve' : 'Con cañones' : 'Sin cañones');
const jobs = (kind, o) => { const j = S.jobs(o); return o.ob?.plan || o.prox ? encargo(o) : o.ob ? `<h3>En obras</h3><p>${S.obT(o.ob)}: ${o.ob.w > 0 ? tx`quedan ${wk(o.ob.w)}` : tx('a punto de acabar')}.</p>` + bar(S.hecho(o.ob) * 100, 1) + (kind == 'lifts' && S.fase(o.ob) ? kv('Ahora', S.fase(o.ob)) : '') + `<p>${cuando(o, o.ob)}</p>` : j.map((q, i) => `<button class="card" data-a="job" data-i="${i}" ${G.money < q.c ? 'disabled' : ''}><b>${q.t}</b><em>${coste(q.c)}</em><span>${tx(q.d)}${S.libreObra() ? '' : ` ${wk(q.w)}.${S.cabe(q.w, o) ? '' : ' ' + tx('No llega a este invierno.')}`}</span></button>`).join(''); };
const ups = o => o.ob || o.prox ? '' : Object.keys(LIFTS).filter(t => S.canUp(o, t)).map(t => { const c = S.upCost(o, t), L = LIFTS[t], late = !S.cabe(L.w, o); return `<button class="card" data-a="up" data-t="${t}" ${G.money < c ? 'disabled' : ''}><b>${L.n}</b><em>${coste(c)}</em><span>${tx`${num(S.rate(t, S.R.lift[o.id].L) * 125)} viajes al día`}.${S.libreObra() ? '' : ` ${wk(L.w)}.${late ? ' ' + tx('No llega a este invierno.') : ''}`}</span></button>`; }).join('');
const FIN = { forfaits: 'Forfaits', servicios: 'Restauración y servicios', hotel: 'Hotel', premios: 'Premios', remontes: 'Remontes', pistas: 'Cuidado de pistas', personal: 'Sueldos', edificios: 'Edificios', nieve: 'Agua y luz de los cañones', verano: 'Remontes en verano', otros: 'Intereses y otros', obras: 'Obras' };
const grandes = () => (S.works().length ? '<h3>El pueblo y el agua</h3>' + S.works().map((w, i) => `<button class="card" data-a="big" data-i="${i}" ${G.money < w.c ? 'disabled' : ''}><b>${w.t}</b><em>${coste(w.c)}</em><span>${w.d}${S.libreObra() ? '' : ` ${wk(w.w)}.${S.cabe(w.w) ? '' : ' ' + tx('No llega a este invierno.')}`}</span></button>`).join('') : '');
const P = {
  lift: () => tabs('lift') + winter() + almacen() + shop(LIFTS, 'lift'), build: () => tabs('build') + winter() + shop(BLDS, 'build') + (G.sand ? grandes() : ''),
  acc: () => { const l = G.blds.filter(b => b.road); return tabs('acc') + winter() + '<p>Con otra entrada, la gente llega repartida y no tiene que cruzar toda la estación. La carretera busca sola el camino menos empinado.</p>' + shop(BLDS, 'acc') + (l.length ? '<h3>Tus accesos</h3>' + l.map((b, i) => `<button class="line" data-a="go" data-k="blds" data-id="${b.id}"><span>${tx`Acceso ${i + 1}`}, ${num(S.metres(S.height(b.x, b.z)))} m</span><small>${b.ob ? tx(b.ob.plan ? 'Encargada' : 'En obras') : S.useful(b) ? tx('Abierto') : tx('Sin remontes cerca: no viene nadie')}</small></button>`).join('') : ''); },
  piste: () => { return tabs('piste') + winter() + `<p>Marca por dónde baja, tocando la montaña. El color sale solo de la pendiente.</p><div class="row tight"><button class="go" data-a="tool" data-k="piste">Trazar una pista</button></div>` + (G.pistes.length ? '<h3>Tus pistas</h3>' + G.pistes.map(p => `<button class="line" data-a="go" data-k="pistes" data-id="${p.id}"><span><span class="dot" style="background:${DIFF[p.diff].color}"></span>${esc(p.name)}</span><small>${num(S.mt(p.len))} m, ${tx`${num(S.mt(p.drop))} m de desnivel`}</small></button>`).join('') : ''); },
  works: () => {
    const row = (k, o, t) => `<button class="line" data-a="go" data-k="${k}" data-id="${o.id}"><span>${esc(S.nom(o))}</span><small>${t}</small></button>`, l = G.lifts.filter(o => !o.ob && !o.prox), q = G.pistes.filter(o => !o.ob && !o.prox && S.jobs(o).length), b = G.blds.filter(o => !o.ob && !o.prox && BLDS[o.t] && S.jobs(o).length);
    const cal = calendario();
    return head(G.sum ? 'Obras de verano' : 'Plan de obras') + (G.sum ? `<p>${tx`Es el momento de rediseñar la estación. Quedan ${wk(S.left())} hasta la temporada.`}</p>` + (cal ? '' : bar(G.sum.w / S.SUMMER * 100)) : `<p>${tx('Prepara ahora el verano. Cada obra empezará cuando se acabe la temporada y se vaya la nieve de su cota.')}</p>`) + (G.sum ? '' : mejoras())
      + `<h3>${tx('Calendario')}</h3>` + (cal || '<p>Ninguna obra. Elige debajo qué quieres remodelar.</p>')
      + '<h3>Obra nueva</h3><div class="row tight"><button data-a="open" data-k="lift">Remonte</button><button data-a="open" data-k="piste">Pista</button><button data-a="open" data-k="build">Edificio</button></div>'
      + (l.length ? '<h3>Remodelar un remonte</h3>' + l.map(o => row('lifts', o, tx`${tx(LIFTS[o.t].n)}, ${Math.round(o.cond * 100)} % de mantenimiento`)).join('') : '')
      + (q.length ? '<h3>Remodelar una pista</h3>' + q.map(o => row('pistes', o, `${tx(DIFF[o.diff].k)}, ${num(S.mt(o.len))} m. ${gunTxt(o)}`)).join('') : '') + (b.length ? '<h3>Ampliar un edificio</h3>' + b.map(o => row('blds', o, (o.lv || 1) == 1 ? 'Tal como se construyó' : 'Ampliado')).join('') : '')
      + grandes();
  },
  snow: () => {
    const c = S.cota(), top = S.metres(S.hi), W = S.WATER[G.res], ys = [1, .75, .5, .25, 0].map(f => S.H0 + (S.hi - S.H0) * f * .96), w = G.fc[0];
    return head('Nieve') + (G.sum ? '<p>La nieve vuelve en otoño. Prepara ahora los cañones: en verano cuestan menos.</p>' : `<p>${S.falling() ? c > S.MAP.h0 + 60 ? tx`Ahora mismo nieva por encima de ${num(c)} m y más abajo llueve.` : tx`Ahora mismo nieva por encima de ${num(c)} m.` : w.s && G.h < w.a ? tx`Hoy nevará desde las ${Math.round(w.a)}:00 por encima de ${num(w.c)} m.` : 'Hoy no nieva más.'}</p>`)
      + '<table class="snow"><tr><th>Altura</th><th>Nieve</th><th>Calidad</th><th>Ahora</th></tr>' + ys.map(y => `<tr><td>${num(S.metres(y))} m</td><td>${lvl(S.depth(y))}</td><td>${S.kind(y)[0]}</td><td>${Math.round(S.temp(y))} °C</td></tr>`).join('') + '</table>'
      + (G.sum ? '' : '<h3>Previsión</h3>' + G.fc.slice(1, 4).map((q, i) => kv(['Mañana', 'En 2 días', 'En 3 días'][i], `${tx(S.WX[q.k].n)}, ${q.t} °C${q.s ? ', ' + tx`cota ${num(q.c)} m` : ''}`)).join(''))
      + `<h3>Cañones de nieve</h3><p>Llenan una pista hasta 55 cm cuando hiela. Gastan agua de la balsa.</p>` + kv('Agua en la balsa', tx`${num(G.water)} de ${num(W)} m³`) + bar(G.water / W * 100) + `<div class="row tight"><button data-a="guns">${G.guns ? 'Apagar todos' : 'Encender todos'}</button></div>`
      + (G.pistes.length ? '<h3>Tus pistas</h3>' + G.pistes.map(p => `<div class="prow"><button class="line" data-a="go" data-k="pistes" data-id="${p.id}"><span><span class="dot" style="background:${DIFF[p.diff].color}"></span>${esc(p.name)}</span><small>${G.sum ? '' : `<span class="${p.sn < S.need(p) ? 'neg' : ''}">${tx`${Math.round(p.sn)} cm donde menos hay`}</span>. `}${gunTxt(p)}</small></button>${p.gun ? '' : `<button data-a="gun" data-id="${p.id}" ${G.money < S.gunCost(p) ? 'disabled' : ''}>Cañones<small>${coste(S.gunCost(p))}</small></button>`}</div>`).join('') : '<p>Aún no tienes pistas.</p>');
  },
  staff: () => head('Personal') + (G.sand ? '' : '<p>Los sueldos se pagan al cerrar cada día.</p>') + Object.entries(STAFF).map(([k, o]) => `<div class="step"><div><b>${o.n}</b><small>${tx(o.d)}${G.sand ? '' : ` ${tx`${o.w} € al día`}.`}</small></div><div><button data-a="staff" data-k="${k}" data-n="-1" aria-label="Despedir" ${G.staff[k] ? '' : 'disabled'}>−</button><output>${G.staff[k]}</output><button data-a="staff" data-k="${k}" data-n="1" aria-label="Contratar">+</button></div></div>`).join(''),
  money: () => {
    const f = G.fin, l = G.lastFin, h = G.hist.slice(-30), mx = Math.max(1, ...h.map(r => Math.abs(r.net))), w = 308 / Math.max(h.length, 12);
    return head('Cuentas') + `<h3>${tx('Forfait de un día:')} <span id="pv">${G.price} €</span></h3><input type="range" id="price" min="5" max="90" value="${G.price}" aria-label="Precio del forfait"><p id="pd">${priceTxt()}</p>`
      + (h.length ? `<h3>Resultado por día</h3><svg class="chart" viewBox="0 0 308 92">${h.map((r, i) => { const y = Math.abs(r.net) / mx * 44; return `<rect x="${i * w + 1}" y="${r.net < 0 ? 46 : 46 - y}" width="${w - 2}" height="${Math.max(1, y)}" fill="${r.net < 0 ? '#f0716f' : '#79c69a'}"><title>${tx`Día ${r.d + 1}`}: ${eur(r.net)}</title></rect>`; }).join('')}<path d="M0 46h308" stroke="#9aa0ae"/></svg><p>${tx`Barra más alta: ${eur(mx)}.`}</p>` : '')
      + (l ? '<h3>Ayer</h3>' + Object.keys(FIN).filter(k => l[k]).map(k => kv(FIN[k], sgn(l[k]))).join('') : '') + `<h3>Hoy, por ahora</h3>` + (Object.keys(FIN).filter(k => f[k]).map(k => kv(FIN[k], sgn(f[k]))).join('') || '<p>Sin movimientos.</p>')
      + '<h3>Publicidad</h3>' + (G.ad ? `<p>${tx`En marcha: ${tx(ADS[G.ad.k].n)}. Quedan ${plural(G.ad.left, 'día', 'días')}.`}</p>` : Object.entries(ADS).map(([k, a]) => `<button class="card" data-a="ad" data-k="${k}" ${G.money < a.cost ? 'disabled' : ''}><b>${a.n}</b><em>${coste(a.cost)}</em><span>${tx`+${Math.round(a.f * 100 - 100)} % de demanda durante ${a.days} días.`}</span></button>`).join(''))
      + (G.sand ? '' : `<h3>Préstamo</h3><p>${tx`Debes ${eur(G.loan)}. El interés es del 0,4 % diario y el máximo, 60.000 €.`}</p><div class="row"><button data-a="loan" data-n="10000" ${G.loan >= 60000 ? 'disabled' : ''}>Pedir 10.000 €</button><button data-a="loan" data-n="-10000" ${G.loan && G.money > 0 ? '' : 'disabled'}>Devolver 10.000 €</button></div>`);
  },
  people: () => {
    const R = S.R, o = Object.keys(G.ops).length ? G.ops : G.lastOps, e = Object.entries(o).sort((a, b) => b[1] - a[1]), li = s => e.filter(x => x[0][0] == s).slice(0, 6).map(x => kv(x[0].slice(1), num(x[1]))).join(''), here = R.guests.filter(g => g.st != 'out'), sk = [0, 1, 2, 3].map(k => here.filter(g => g.skill == k).length);
    const nx = RT.falta();
    return head('Opiniones') + kv('Fama', tx`${Math.round(G.rep)} de 100`) + kv('En la estación ahora', num(here.length)) + kv('Caben al día', num(S.capacity())) + kv('Demanda de hoy', num(S.demand()))
      + (G.sand ? '' : `<h3>${tx('Prestigio')}</h3><p>${tx('Sube con los retos y con cada visitante que se va contento. No baja nunca.')}</p>` + (nx ? kv('Próxima novedad', tx`${num(nx[0])} de ${num(nx[1])}`) + bar(nx[0] / nx[1] * 100, 1) : '') + (G.elige > 0 ? `<div class="row tight"><button class="go" data-a="open" data-k="nuevo">${tx('Elige tu próxima novedad')}</button></div>` : ''))
      + (here.length ? '<h3>Quién ha venido</h3>' + S.SKILL.map((n, i) => kv(n, num(sk[i]))).join('') : '') + '<h3>Quejas</h3>' + (li('-') || '<p>Nadie se queja.</p>') + '<h3>Lo que gusta</h3>' + (li('+') || '<p>Aún no hay opiniones.</p>');
  },
  menu: () => head('Menú') + `<label for="lg">Idioma</label><select id="lg">${L10.ids.map(i => `<option value="${i}" ${i == L10.id ? 'selected' : ''}>${L10.names[i]}</option>`).join('')}</select><div style="height:8px"></div><label for="rn">Nombre de la estación</label><input id="rn" maxlength="24" value="${esc(G.name)}"><div style="height:8px"></div><label for="mv">${tx('Música')}</label><input id="mv" type="range" min="0" max="1" step=".05" value="${mvol}"><div class="row"><button data-a="save">Guardar ahora</button><button data-a="mute">${mute ? 'Activar sonido' : 'Silenciar'}</button><button data-a="quit">Ir a la portada</button></div>${G.sand ? `<h3>Sandbox</h3>` + realista(G.real) : ''}${G.sum ? '' : `<h3>Temporada</h3><p>${tx`La temporada dura ${S.largo()} días de juego y va por el ${G.day + 1}. Si la cierras ya, pasas a las obras de verano.`}</p><div class="row tight"><button data-a="endw">Cerrar la temporada</button></div>`}${G.pistes.some(p => !p.ob) ? `<h3>${tx('Plano de pistas')}</h3><p>${tx('Tu estación dibujada como un plano de verdad, para guardarla o compartirla.')}</p><div class="row tight"><button data-a="plano">${tx('Plano de pistas')}</button></div>` : ''}<p class="cred"><a href="legal.html">Privacidad y cookies</a><a href="legal.html#creditos">Créditos</a></p>
    <div class="mas"><details><summary>Cómo se maneja</summary><h3>Cámara</h3><p>Arrastra para moverte, botón derecho para girar y rueda para acercarte. También WASD, Q y E. En el móvil, con dos dedos: júntalos o sepáralos para el zoom, gíralos para girar y súbelos o bájalos a la vez para inclinar la vista.</p><h3>Atajos</h3><p>Teclas 1 a 8 para los paneles, espacio para la pausa, R gira un edificio, Intro construye y Escape cancela.</p></details><details><summary>Cómo funciona la estación</summary><h3>Las pistas</h3><p>El color sale solo de la pendiente que dibujes. Para suavizarla, haz curvas. Una pista sirve si empieza junto a la salida de un remonte y acaba cerca de otro o del pueblo.</p><h3>La nieve</h3><p>Cada altura tiene su nieve. Arriba suele quedar polvo; abajo puede llover y dejar la nieve húmeda o helada. Si un tramo baja de 10 cm, la pista cierra. Los cañones la reponen cuando hiela y los pisapistas la dejan lisa.</p><h3>El verano</h3><p>Al acabar la temporada se cierra la estación y empiezan las obras grandes. Es el momento de rediseñar: cambiar un remonte por otro, trasladar edificios o volver a trazar pistas. En invierno puedes dejarlas encargadas.</p></details><details><summary>Datos y créditos</summary><p>El relieve, las fotos y los bosques son reales; en «Estación construida», también los remontes y las pistas. Los edificios, los precios y el estado de la nieve son inventados. No es un producto oficial de ninguna estación.</p><p>Relieve: Terrain Tiles, con datos EU-DEM producidos con información de Copernicus financiada por la Unión Europea, y SRTM (USGS). Foto del terreno: contiene datos modificados de Copernicus Sentinel (2023 a 2026). Bosque: © ESA WorldCover 2021, con datos Copernicus Sentinel. Remontes y pistas: © colaboradores de OpenStreetMap y Overture Maps Foundation (ODbL).</p><p>${tx('Música: piano Salamander Grand Piano V3, de Alexander Holm, y arpa, violín y contrabajo de VSCO 2 Community Edition, de Versilian Studios, en la edición tonejs-instruments de N. Brosowsky. Notas grabadas con licencia CC BY 3.0, modificadas.')}</p></details></div>`,
  nuevo: () => { const l = G.elige > 0 ? RT.oferta() : []; return head('Elige tu próxima novedad') + (l.length ? `<p>${tx('La otra seguirá disponible la próxima vez.')}</p>` + l.map(t => `<button class="card nov" data-a="elige" data-t="${t}"><i style="background-image:url(${V.thumb(t, 1)})"></i><b>${tx(NOV(t).n)}</b><span>${tx(NOV(t).d)}</span></button>`).join('') : `<p>${tx('Llegará con el prestigio.')}</p>`); },
  sel: () => {
    const { kind, o } = sel, R = S.R;
    if (kind == 'pistes') return head(`<span class="dot" style="background:${DIFF[o.diff].color}"></span>${esc(o.name)}`) + `<input id="on" maxlength="24" value="${esc(o.name)}" aria-label="Nombre de la pista"><div style="height:8px"></div>`
      + `<div class="row">${G.sum || o.sn < 3 || o.ob ? '' : '<button class="go" data-a="ride">Esquiarla</button>'}${o.gun || o.ob?.plan ? '' : `<button data-a="gun" data-id="${o.id}" ${G.money < S.gunCost(o) ? 'disabled' : ''}>${G.sand ? tx('Poner cañones') : tx`Poner cañones: ${eur(S.gunCost(o))}`}</button>`}${o.ob?.plan ? '' : `<button data-a="toggle">${o.closed ? 'Abrir' : 'Cerrar'}</button>`}${quitar('pistes', o)}</div>`
     
      + kv('Dificultad', DIFF[o.diff].k) + kv('Longitud', num(S.mt(o.len)) + ' m') + kv('Desnivel', num(S.mt(o.drop)) + ' m') + (G.sum ? '' : zones(o)) + kv('Nieve artificial', gunTxt(o)) + (o.wide ? kv('Trazado', 'Ensanchada') : '') + kv('Estado del piso', Math.round(o.q) + ' %') + bar(o.q, 1) + kv('Bajadas hoy', num(o.today | 0)) + (G.best[o.id] ? kv('Tu mejor tiempo', dec(G.best[o.id]) + ' s') : '')
      + (S.linked(o) ? '' : '<p class="neg">Nadie puede llegar: no empieza junto a la salida de un remonte ni en otra pista.</p>') + (S.exits(o) ? '' : '<p class="neg">Acaba lejos de todo. Pon un remonte al final o alárgala.</p>') + (!G.sum && !o.closed && o.sn < S.need(o) ? `<p class="neg">${tx`Cerrada por falta de nieve: necesita ${S.need(o)} cm en todos los tramos.`}</p>` : '') + jobs('pistes', o) + (o.ob || o.prox ? '' : S.abierto() ? `<button class="card" data-a="retraza"><b>${tx('Volver a trazarla')}</b><span>${tx('Conserva el nombre, el ancho y los cañones.')}</span></button>` : `<p class="note">${tx('En verano podrás volver a trazarla.')}</p>`);
    if (kind == 'lifts') { const r = R.lift[o.id], L = LIFTS[o.t]; return head(esc(S.nom(o))) + kv('Tipo', L.n) + kv('Estado', o.ob ? o.ob.plan ? 'Encargada' : 'En obras' : G.sum ? 'Parado hasta diciembre' : o.closed ? 'Cerrado' : r.down > 0 ? '<b class="neg">Averiado</b>' : 'En marcha') + kv('Gente en la cola', num(r.q.length)) + kv('Viajes hoy', num(r.today)) + kv('Longitud', num(S.mt(r.L)) + ' m') + (G.sand ? '' : kv('Coste diario', eur(L.up))) + kv('Mantenimiento', Math.round(o.cond * 100) + ' %') + bar(o.cond * 100, 1) + (r.out.length || r.links.length ? '' : '<p class="neg">Arriba no hay ninguna pista. Dibuja una desde la salida.</p>') + (r.q.length > 25 ? '<p>La cola es larga: pon otro remonte al lado o uno más rápido.</p>' : '') + `<div class="row">${r.down > 0 ? `<button class="go" data-a="fix">${G.sand ? tx('Reparar ya') : tx`Reparar ya: ${eur(800)}`}</button>` : o.cond < .9 ? `<button data-a="serv">${G.sand ? tx('Revisión') : tx`Revisión: ${eur(L.up * 2)}`}</button>` : ''}${o.ob?.plan ? '' : `<button data-a="toggle">${o.closed ? 'Abrir' : 'Cerrar'}</button>`}${quitar('lifts', o)}</div>` + jobs('lifts', o) + (ups(o) && '<h3>Cambiarlo por otro</h3><p>Se aprovecha el trazado y parte de lo que costó.</p>' + ups(o)); }
    if (kind == 'blds') { const L = BLDS[o.t]; if (!L) return head('Taquilla') + `<p>${tx`Todo el mundo pasa por aquí. Hoy han comprado forfait ${plural(G.today | 0, 'persona', 'personas')} a ${eur(G.price)}.`}</p><div class="row"><button class="go" data-a="money">Cambiar el precio</button></div>`; return head(L.n) + `<p>${L.d}</p>` + (L.cap ? kv('Dentro ahora', tx`${o.in | 0} de ${S.capOf(o)}`) + kv('Clientes desde que abrió', num(o.use | 0)) : '') + (L.pay ? kv('Ingresos desde que abrió', eur(o.earn | 0)) : '') + (G.sand ? '' : kv('Coste diario', eur(L.up))) + ((o.lv || 1) > 1 ? kv('Tamaño', o.lv == 2 ? 'Ampliado' : 'Reforma completa') : '') + `<div class="row">${!o.ob && !o.prox && o.t != 'acceso' && S.abierto(L.inv) ? `<button data-a="mueve" ${G.money < S.mueveCost(o) && !G.sand ? 'disabled' : ''}>${G.sand ? tx('Trasladar') : tx`Trasladar: ${eur(S.mueveCost(o))}`}</button>` : ''}${quitar('blds', o)}</div>` + jobs('blds', o); }
    const g = o; return head(esc(g.name)) + `<p>${tx`«${tx(g.th)}»`}</p>` + kv('Nivel', S.SKILL[g.skill]) + kv('Satisfacción', tx`${Math.round(g.sat)} de 100`) + bar(g.sat, 1) + kv('Hambre', '') + bar(g.hun) + kv('Ganas de baño', '') + bar(g.wc) + kv('Cansancio', '') + bar(g.tir) + kv('Bajadas', num(g.runs)) + `<div class="row"><button data-a="follow">${follow == g ? 'Dejar de seguir' : 'Seguir'}</button></div>`;
  }
};
const priceTxt = () => { if (!S.totalLen()) return tx('Abre una pista con remonte para que venga alguien.'); const f = S.fair(), r = G.price / f; return tx(r > 1.25 ? 'Caro para lo que ofreces.' : r < .8 ? 'Una ganga para lo que ofreces.' : 'Razonable para lo que ofreces.') + ' ' + tx`Lo justo serían unos ${f} €. A este precio querrían venir hoy ${num(S.demand())} personas.`; };
let down = false;
function show(p, keep) { panel = p; const s = $('sheet'); s.hidden = !p; s.classList.toggle('quiet', !!keep); document.body.classList.toggle('open', !!p); if (p) { const y = keep ? s.scrollTop : 0; s.innerHTML = H(P[p]()); s.scrollTop = y; } dock(); if (p != 'sel' && sel) { const was = sel.kind == 'pistes'; sel = null; follow = null; if (was) { V.sel = null; V.paint(); } } }
function dock() { for (const b of $('dock').children) b.classList.toggle('on', b.dataset.p == panel || b.dataset.p == 'lift' && enObra(panel)); }
function select(s) { const was = V.sel; sel = s; V.sel = s?.kind == 'pistes' ? s.o : null; if (was != V.sel) V.paint(); follow = null; show(s ? 'sel' : null); }
const touch = matchMedia('(pointer:coarse)').matches;
/* ---------- Colocar una obra: se marca, se ajusta con los tiradores y se confirma ---------- */
let pts = [], info = null, err = '', via = null, pencil = false, grab = null;
const T1 = () => tool.k == 'lift' ? LIFTS[tool.t].n : tool.k == 'piste' ? 'Pista nueva' : BLDS[tool.t].n, acceso = () => tool?.t == 'acceso', listo = () => tool && pts.length >= (tool.k == 'build' ? 1 : 2);
function setTool(t) {
  tool = t; pts = t?.pts || []; info = via = raw = grab = null; err = ''; pencil = false; V.ribbon(null); V.ghost(null); V.rings(null); V.guide(false); $('tip').hidden = true; document.body.classList.toggle('draw', !!t); $('plan').hidden = !t; $('plan')._h = null; if (playing && !V.ride) $('dock').hidden = $('side').hidden = !!t;
  V.flat.value = t?.k == 'build' && BLDS[t.t].r > 1 ? BLDS[t.t].flat || .34 : 0; if (t) { sel = null; V.sel = null; marks(); V.guide(t.k == 'lift' && !!G.ready); refresh(); } pins(true); dock(); if (!t && G && playing && !V.ride) hud();
}
function marks() { // zonas que conectan
  const m = [[S.HUB.x + 2, S.HUB.z + 2, 9, '#f4f6f8']]; for (const b of G.blds) if (b.road) m.push([b.x, b.z, 9, '#f4f6f8']);
  if (tool.k == 'piste') for (const l of G.lifts) m.push([l.bx, l.bz, 2.6, '#f0b23c']); else if (tool.k == 'lift') for (const p of G.pistes) { const e = p.pts[p.pts.length - 1]; m.push([e[0], e[1], 2.6, '#f0b23c']); } else if (acceso()) { m.length = 0; for (const l of G.lifts) m.push([l.ax, l.az, 5, '#f0b23c']); } else return; V.rings(m);
}
const curve = p => { // línea suave que pasa por todos los puntos marcados
  if (p.length < 3) return p; const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.ceil(dist(...b, ...c) / 3)); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } o.push(p[p.length - 1]); return o; };
const thin = (p, e = 2.2) => { // deja solo los puntos que dan forma a un trazo
  if (p.length < 3) return p; const [ax, az] = p[0], [bx, bz] = p[p.length - 1]; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = S.segDist(p[i][0], p[i][1], ax, az, bx, bz); if (d > m) { m = d; k = i; } } return m > e ? [...thin(p.slice(0, k + 1), e).slice(0, -1), ...thin(p.slice(k), e)] : [p[0], p[p.length - 1]]; };
const run = p => S.makePts(curve(p)), line = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
const connects = e => dist(e[0], e[1], S.HUB.x, S.HUB.z) < S.CERCA || G.blds.some(b => b.road && dist(b.x, b.z, ...e) < S.REACH) || G.lifts.some(l => dist(l.ax, l.az, e[0], e[1]) < S.REACH) || G.pistes.some(p => p.pts.some(q => dist(q[0], q[1], e[0], e[1]) < 18));
function calc(p, quick) { // qué saldría con estos puntos: dibuja la línea y dice si se puede
  const r = { err: '', info: null, via: null };
  if (tool.k == 'lift') { r.info = S.liftInfo(tool.t, ...p[0], ...p[1]); r.err = S.checkLift(tool.t, r.info) || ''; V.ribbon(line([r.info.ax, r.info.az], [r.info.bx, r.info.bz]), r.err ? '#e2434c' : '#35c878', .8); }
  else if (tool.k == 'piste') { const q = tool.re && String(p) == tool.ini ? tool.re.pts : run(p); r.info = S.pisteInfo(q); r.info.pts = q; r.err = (tool.re ? S.checkRetraza(tool.re, q) : S.checkPiste(q)) || ''; if (tool.re) r.info.cost = S.retrazaCost(tool.re, q); V.ribbon(q, r.err ? '#e2434c' : DIFF[r.info.diff].color); }
  else if (acceso()) { if (!quick) { r.via = r.info = S.planAcc(p[0][0], p[0][1]); r.err = r.via.err || ''; rot = r.via.a; V.ribbon(r.via.neu, r.err ? '#e2434c' : '#35c878', 1.5); } else { r.err = S.checkBld(tool.t, ...p[0]) || ''; V.ribbon(null); } V.ghost(tool.t, p[0][0], p[0][1], rot, !r.err); }
  else { r.err = (tool.mv ? S.checkMueve(tool.mv, p[0][0], p[0][1]) : S.checkBld(tool.t, p[0][0], p[0][1])) || ''; V.ghost(tool.t, p[0][0], p[0][1], rot, !r.err); }
  return r;
}
function refresh(quick) { if (!tool) return; if (listo()) ({ err, info, via } = calc(pts, quick)); else { info = via = null; err = ''; V.ribbon(null); V.ghost(null); } panelObra(quick); }
const perfil = () => { // corte de la montaña bajo el remonte o la pista
  const p = tool.k == 'lift' ? line([info.ax, info.az], [info.bx, info.bz], 60) : tool.k == 'piste' ? info.pts : via?.neu; if (!p || p.length < 3) return ''; const h = p.map(q => S.height(q[0], q[1])), a = Math.min(...h), P = tool.k == 'lift' && S.trazo(tool.t, info), b = Math.max(...h, a + 4, ...(P ? P.y : [])), X = i => (i / (p.length - 1) * 300).toFixed(1), Y = v => (42 - (v - a) / (b - a) * 36).toFixed(1), d = h.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v)}`).join('');
  return `<svg class="perfil" viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L300 46L0 46Z" fill="rgba(255,255,255,.13)"/><path d="${d}" fill="none" stroke="${tool.k == 'piste' ? ['#3cc47c', '#4c93ea', '#f0525c', '#e6eaee'][info.diff] : '#c4d0da'}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${P ? `<path d="${P.f.slice(1, -1).map((f, i) => `M${(f * 300).toFixed(1)} ${Y(P.y[i + 1])}V${Y(S.height(info.ax + (info.bx - info.ax) * f, info.az + (info.bz - info.az) * f))}`).join('')}" stroke="#9fb2c2" stroke-width="1.5" vector-effect="non-scaling-stroke"/><path d="${h.map((_, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(P.cable(i / 60))}`).join('')}" fill="none" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` : ''}</svg>`; };
const plazo = () => { // cuánto tarda y cuándo estaría lista
  plazo.plan = 0; const t = tool, B = t.k == 'lift' ? LIFTS[t.t] : t.k == 'piste' ? { w: 2 } : BLDS[t.t], w = t.mv ? Math.ceil((B.w || 0) / 2) : B.w; if (!w || S.libreObra()) return ''; const o = t.k == 'lift' ? info : t.k == 'piste' ? { pts: info.pts } : { x: pts[0][0], z: pts[0][1] }, q = { w, W: w, inv: B.inv }; if (B.inv && !G.sum) return `<p>${tx`${wk(w)} de obra`}.</p>`;
  const p = S.prevision(o, q); plazo.plan = !G.sum || p.tarde && !B.inv; if (G.sum && p.tarde) return `<p class="neg">${tx`Son ${wk(w)} y no llega a este invierno: quedará encargada para el próximo verano.`}</p>`;
  return `<p>${wk(w)}: ${tx`del ${dia(p.ini)} al ${dia(p.fin)}`}.${p.ini > (G.sum ? G.sum.w + 1.5 : 1.5) ? ' ' + tx('Antes hay que esperar a que se vaya la nieve.') : ''}</p>`; };
function panelObra(quick) {
  if (!tool) return; const n = pts.length, k = tool.k, dato = (a, b) => `<div><dt>${tx(a)}</dt><dd>${b}</dd></div>`, m = v => num(S.mt(v)) + ' m'; let h = `<header>${k == 'piste' && info ? `<span class="dot" style="background:${DIFF[info.diff].color};margin:0"></span>` : ''}<h2>${k == 'piste' && info ? tx('Pista ' + DIFF[info.diff].k) : info?.name ? esc(info.name) : tx(T1())}</h2><button data-h="x" class="ib" aria-label="${tx('Cancelar')}"><svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="M8 8l12 12M20 8L8 20"/></svg></button></header>`;
  const paso = k == 'lift' ? n ? 'Ahora toca dónde acaba, arriba.' : G.ready ? 'Toca la montaña donde empieza. En ámbar, los remontes que existen de verdad.' : 'Toca la montaña donde empieza el remonte, abajo.' : k == 'piste' ? pencil ? 'Dibuja con un dedo cuesta abajo. Con dos, mueves el mapa.' : n ? 'Sigue tocando cuesta abajo, punto a punto.' : propia() ? 'Toca la salida de un remonte para empezar arriba, o deja que te propongamos una bajada.' : 'Toca la salida de un remonte para empezar arriba.' : acceso() ? 'Toca un sitio llano cerca de un remonte. En verde, donde se puede.' : BLDS[tool.t].r > 1 ? 'Toca dónde lo quieres. En verde, el terreno que sirve.' : 'Toca dónde lo quieres.';
  if (!listo()) h += `<p>${tx(paso)}</p>`; else {
    const d = []; if (k == 'lift') d.push(dato('Longitud', m(info.len)), dato('Desnivel', m(info.rise)), dato('Viajes al día', num(S.rate(tool.t, info.len) * 125))); if (k == 'piste') d.push(dato('Longitud', m(info.len)), dato('Desnivel', m(info.drop)), dato('Pendiente máx.', Math.round(info.max * 100) + ' %'));
    if (via?.len) d.push(dato('Carretera', m(via.len)), dato('Cuesta máx.', Math.round(via.grade * 100) + ' %'), dato('Remontes cerca', num(S.near(...pts[0])))); d.push(dato('Coste', coste(info?.cost ?? (tool.mv ? S.mueveCost(tool.mv) : BLDS[tool.t]?.cost) ?? 0))); h += `<dl>${d.join('')}</dl>`; if (info && k != 'build') h += perfil(); if (!err && !quick) h += plazo();
    h += err ? `<p class="neg">${err}.</p>` : k == 'piste' ? connects(info.pts[info.pts.length - 1]) ? `<p class="pos">${tx('Conecta. ¿La construyes así?')}</p>` : `<p>${tx('Sigue hasta un remonte, un acceso o el pueblo.')}</p>` : acceso() && !quick && !S.near(...pts[0]) ? `<p>${tx('No hay remontes a mano: pon uno al lado para que venga gente.')}</p>` : `<p>${tx(k == 'lift' ? '¿Lo construyes así? Arrastra los extremos para modificarlo.' : '¿Lo construyes aquí? Arrástralo para moverlo.')}</p>`; }
  if (k == 'piste') h += `<div class="chips"><button data-h="lapiz" class="${pencil ? 'on' : ''}">${tx('Dibujar a mano')}</button><button data-h="auto" ${n < 2 && !propia() ? 'disabled' : ''}>${tx('Proponer bajada')}</button><button data-h="menos" ${n ? '' : 'disabled'}>${tx('Quitar punto')}</button></div>`;
  if (listo()) h += `<div class="row">${k == 'build' && !acceso() ? `<button data-h="r">${tx('Girar')}</button>` : `<button data-h="otra">${tx('Empezar otra vez')}</button>`}<button class="go" data-h="ok" ${err || quick && acceso() ? 'disabled' : ''}>${tx(tool.mv ? 'Trasladar' : listo() && !err && !tool.re && plazo.plan ? 'Encargar' : 'Construir')}</button></div>`;
  const el = $('plan'); if (el._h != h) { el._h = h; el.innerHTML = h; }
}
const propia = () => { // de la salida de un remonte a su base: el que aún no tiene pista, o el que esté más cerca del primer punto
  const p = pts[0], l = p ? G.lifts.filter(l => dist(l.bx, l.bz, ...p) < 12)[0] : G.lifts.filter(l => !G.pistes.some(q => dist(l.bx, l.bz, ...q.pts[0]) < 12)).pop(); return l ? [p || [l.bx, l.bz], [l.ax + 2, l.az + 2]] : null; };
$('plan').onclick = e => {
  const b = e.target.closest('[data-h]'); if (!b || b.disabled) return; const h = b.dataset.h; sfx('tap');
  if (h == 'x') return setTool(null); if (h == 'ok') return build(); if (h == 'r') { rot += Math.PI / 4; return refresh(); }
  if (h == 'otra') pts = []; if (h == 'menos') pts.pop(); if (h == 'lapiz') pencil = !pencil; if (h == 'auto') { if (pts.length < 2) pts = propia(); const a = pts[0], z = pts[pts.length - 1], q = S.route(...a, ...z, 1 + Math.random() * 6 | 0); if (q) pts = [a, ...thin(q, 2.6).slice(1, -1), z]; } refresh(); pins(true); if (h == 'auto') { framed(); otra = .8; }
};
function build() {
  if (!listo() || err) return; const t = tool;
  if (t.mv) { S.mueve(t.mv, +pts[0][0].toFixed(2), +pts[0][1].toFixed(2), rot); setTool(null); return select({ kind: 'blds', o: t.mv }); }
  if (t.re) { S.retraza(t.re, info.pts); setTool(null); return select({ kind: 'pistes', o: t.re }); }
  if (t.k == 'lift') { S.addLift(t.t, info); setTool(null); show(null); }
  else if (t.k == 'piste') { const o = S.addPiste(info.pts); setTool(null); if (!S.linked(o)) toast('Esta pista no empieza junto a la salida de un remonte: nadie llegará a ella.', 'bad', 7000); else if (!S.exits(o)) toast('Esta pista acaba lejos de todo. Pon un remonte al final.', 'bad', 7000); }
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
  if (tool.k == 'piste' && i == 0) { let m = 11; const p = pts[0]; for (const l of G.lifts) { const d = dist(l.bx, l.bz, ...p); if (d < m) { m = d; pts[0] = [l.bx, l.bz]; } } }
  if (tool.k == 'lift' && pts[1]) { const q = S.liftInfo(tool.t, ...pts[0], ...pts[1]); if (q.name) pts = dist(q.ax, q.az, ...pts[0]) < dist(q.bx, q.bz, ...pts[0]) ? [[q.ax, q.az], [q.bx, q.bz]] : [[q.bx, q.bz], [q.ax, q.az]]; }
}
let otra = 0; // cuando la cámara se para, comprueba otra vez que se ve todo
function framed() { // que lo marcado no quede tapado por el panel ni fuera de la pantalla
  const s = pts.map(p => V.screen(p[0], S.height(...p), p[1])).filter(Boolean); if (!s.length) return; const xs = s.map(q => q[0]), ys = s.map(q => q[1]), T = Math.max($('top').getBoundingClientRect().bottom, $('toasts').getBoundingClientRect().bottom) + 86, B = innerHeight - $('plan').offsetHeight - 40, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.max((x1 - x0) / (innerWidth - 90), (y1 - y0) / Math.max(80, B - T));
  if (k > 1) { C.td = Math.min(560, C.td * k * 1.08); C.tx = pts.reduce((a, p) => a + p[0], 0) / pts.length; C.tz = pts.reduce((a, p) => a + p[1], 0) / pts.length; pan(0, (T + B - innerHeight) / 2 * k); return; }
  pan(x0 < 45 ? 45 - x0 : x1 > innerWidth - 45 ? innerWidth - 45 - x1 : 0, y0 < T ? T - y0 : y1 > B ? B - y1 : 0);
}
function place(p) { // toque en el mapa con una obra en la mano
  if (tool.k == 'lift' && pts.length == 2) return; if (tool.k == 'build') pts = [p]; else { const l = pts[pts.length - 1]; if (l && dist(...l, ...p) < 2) return; pts.push(p); snap(pts.length - 1); }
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
  if (a.a == 'close') return show(null);
  if (a.a == 'tool') { show(null); setTool({ k: a.k, t: a.t }); return; }
  if (a.a == 'staff') G.staff[a.k] = Math.max(0, G.staff[a.k] + +a.n);
  if (a.a == 'ad') S.advert(a.k); if (a.a == 'loan') S.loan(+a.n); if (a.a == 'money') return show('money');
  if (a.a == 'save') { store(true); toast('Partida guardada.'); } if (a.a == 'mute') sonido(); if (a.a == 'quit') return title();
  if (a.a == 'toggle') { o.closed = !o.closed; S.rebuild(); V.paint(); } if (a.a == 'ride') return ride(o);
  if (a.a == 'real') { S.realista(!G.real); sfx('ok'); return show('menu', true); }
  if (a.a == 'elige') { S.elige(a.t); return show(G.elige > 0 ? 'nuevo' : null); } if (a.a == 'vende') S.vende(+a.i); if (a.a == 'anula') { const p = o.ob?.plan; S.cancela(sel.kind, o); if (p) return; }
  if (a.a == 'mueve') { const r = o.a || 0; show(null); setTool({ k: 'build', t: o.t, mv: o, pts: [[o.x, o.z]] }); rot = r; refresh(); return framed(); } if (a.a == 'retraza') { const p = thin(o.pts, 1.2); show(null); setTool({ k: 'piste', re: o, pts: p, ini: String(p) }); return framed(); }
  if (a.a == 'plano') { b.disabled = true; setTimeout(() => MAPA.share().catch(() => { }).then(() => b.disabled = false), 30); return; }
  if (a.a == 'del' && !S.canDel(sel.kind, o)) { S.remove(sel.kind, o); return show('sel', true); }
  if (a.a == 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = G.sand ? tx('¿Seguro? Pulsa otra vez') : sel.kind == 'lifts' ? tx('¿Seguro? Va al almacén') : tx`¿Seguro? Recuperas ${eur(o.cost * .4)}`; b.className = 'go'; down = true; setTimeout(() => down = false, 2500); return; } const e = S.remove(sel.kind, o); if (e) refuse(e); return; }
  if (a.a == 'fix' && G.money >= 800) { S.pay(-800, 'otros'); S.R.lift[o.id].down = .01; } if (a.a == 'serv') { const c = LIFTS[o.t].up * 2; if (G.money >= c) { S.pay(-c, 'otros'); o.cond = 1; } }
  if (a.a == 'job') { const e = S.order(o, S.jobs(o)[a.i]); if (e) refuse(e); else sfx('ok'); } if (a.a == 'up') { const e = S.order(o, { k: 'mod', t: '', c: S.upCost(o, a.t), w: LIFTS[a.t].w, to: a.t }); if (e) refuse(e); else sfx('ok'); }
  if (a.a == 'big') { const e = S.order(null, S.works()[a.i]); if (e) refuse(e); else sfx('ok'); } if (a.a == 'guns') G.guns = G.guns ? 0 : 1; if (a.a == 'open') { setTool(null); return show(a.k); }
  if (a.a == 'gun') { const p = G.pistes.find(q => q.id == a.id), e = S.addGuns(p); if (e) refuse(e); else { sfx('ok'); toast(tx`Cañones puestos en ${esc(p.name)}.`); } }
  if (a.a == 'go') { const q = G[a.k].find(q => q.id == a.id); if (!q) return; const [x, z] = q.pts ? q.pts[q.pts.length >> 1] : q.ax != null ? [(q.ax + q.bx) / 2, (q.az + q.bz) / 2] : [q.x, q.z]; V.fly(x, z, q.pts || q.ax != null ? clamp((q.len || S.R.lift[q.id].L) * 1.3, 40, 300) : 26); return select({ kind: a.k, o: q }); }
  if (a.a == 'endw') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = tx('¿Seguro? Se acaba el invierno'); b.className = 'go'; down = true; setTimeout(() => down = false, 2500); return; } return S.closeSeason(); }
  if (a.a == 'follow') follow = follow == o ? null : o;
  show(panel, true);
};
$('season').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; sfx('tap'); if (corre && b.dataset.s == 'open') { corre = 0; return hud(); } if (b.dataset.s == 'works') { setTool(null); return show(panel == 'works' ? null : 'works'); } if (!G.lifts.length || !G.pistes.length) return refuse('Antes necesitas al menos un remonte y una pista'); const va = () => { corre = 1; if (!speed) setSpeed(1); show(null); hud(); }, mal = S.pending().filter(([o, w]) => !w.plan && !w.inv && S.prevision(o, w).tarde), sin = !G.lifts.some(l => !l.ob || !l.ob.plan && !mal.some(q => q[0] == l)) || !G.pistes.some(l => !l.ob || !l.ob.plan && !mal.some(q => q[0] == l));
  if (sin) return ask('Abrirías sin nada que esquiar', 'Ningún remonte con su pista estará listo este invierno. Los pequeños se montan en pocas semanas.', 'Seguir con las obras', 'Abrir igualmente', va); if (mal.length) return ask('Hay obras que no llegan a tiempo', mal.map(([o, w]) => o ? S.nom(o) : tx(w.t)).join(', ') + '. ' + tx('Quedarán a medias hasta el próximo verano.'), 'Seguir con las obras', 'Abrir igualmente', va); va(); };
$('sheet').onchange = e => { if (e.target.id == 'lg') { e.target.blur(); speak(e.target.value); } };
$('sheet').oninput = e => { if (e.target.id == 'price') { G.price = +e.target.value; $('pv').textContent = G.price + ' €'; $('pd').textContent = priceTxt(); } if (e.target.id == 'mv') { mvol = +e.target.value; MUSICA.volumen(mvol); musica(); try { localStorage.setItem('estacion-musica', mvol); } catch { } } if (e.target.id == 'rn') G.name = e.target.value || 'Mi estación'; if (e.target.id == 'on' && sel) sel.o.name = e.target.value || 'Pista'; };

/* ---------- Ratón y dedos ---------- */
const gesto = () => { if (!gesto.v) { gesto.v = 1; try { localStorage.setItem('estacion-gesto', 1); } catch { } } }; try { gesto.v = +localStorage.getItem('estacion-gesto') || 0; } catch { }
const enseña = () => { if (gesto.v || tool || panel || V.ride || corre || G.t < 25 || C.td > 200) return; gesto(); toast(tx(touch ? 'Con dos dedos arriba o abajo inclinas la vista. Girándolos, la giras.' : 'Arrastra con el botón derecho para girar e inclinar la vista.'), '', 9000); }; // una sola vez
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
    if (raw) { const p = V.pick(e.clientX, e.clientY), l = raw[raw.length - 1]; if (p && dist(p[0], p[1], l[0], l[1]) > 2) { raw.push(p); V.ribbon([...(pts.length > 1 ? run(pts) : []), ...raw], '#f4f6f8'); } return; }
    if (drag.moved > (e.pointerType == 'touch' ? 9 : 5)) { pan(dx, dy); follow = null; $('tip').hidden = true; } return;
  }
  if (e.pointerType != 'touch' && tool) preview(e);
});
const pan = (dx, dy) => { const k = C.d * (innerWidth < innerHeight * .8 ? 1.1 : .77) / innerHeight, s = Math.sin(C.yaw), c = Math.cos(C.yaw), f = dy * k / Math.max(.4, Math.sin(C.pitch)); C.tx = clamp(C.tx - dx * k * c - f * s, -LIM, LIM); C.tz = clamp(C.tz + dx * k * s - f * c, S.Z0 + 20, S.Z1 - 20); };
function preview(e) { // con ratón, enseña cómo quedaría antes de hacer clic
  if (pencil || tool.k == 'lift' && pts.length != 1 || tool.k == 'piste' && !pts.length || tool.k == 'build' && (pts.length || acceso())) return tip(0, 0, ''); const p = V.pick(e.clientX, e.clientY); if (!p) return tip(0, 0, '');
  const r = calc(tool.k == 'build' ? [p] : [...pts, p], true), i = r.info; tip(e.clientX, e.clientY, `<b>${tool.k == 'piste' ? tx('Pista ' + DIFF[i.diff].k) : i?.name ? esc(i.name) : tx(T1())}</b>${tool.k == 'lift' ? tx`${num(S.mt(i.len))} m, sube ${num(S.mt(i.rise))} m` + '<br>' : tool.k == 'piste' ? `${num(S.mt(i.len))} m<br>` : ''}${r.err ? `<span class="neg">${r.err}</span>` : coste(i?.cost ?? BLDS[tool.t].cost)}`);
}
const refuse = t => { toast(esc(tx(t)) + '.', 'bad', 3200); sfx('bad'); };
function up(e) {
  if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); if (pinch) { if (!ptr.size) pinch = null; return; } const d = drag; drag = null; if (!d || d.b || e.type == 'pointercancel') { raw = null; return; }
  const p = V.pick(e.clientX, e.clientY);
  if (raw) { const q = thin(raw); raw = null; if (q.length > 1) { pts = pts.length ? [...pts, ...q.slice(1)] : q; snap(0); } refresh(); pins(true); return; }
  if (d.moved > (e.pointerType == 'touch' ? 9 : 6)) return; if (tool) { if (p) place(p); return; }
  if (!tool) click(e.clientX, e.clientY, p);
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (!V.ride) C.td = clamp(C.td * Math.exp(clamp(e.deltaY, -120, 120) * .0016), 5, 560); }, { passive: false });
function click(sx, sy, p) {
  let best = null, m = touch ? 20 : 13; for (const g of S.R.guests) if (g.st != 'in' && g.st != 'out' && g.vy != null) { const s = V.screen(g.x, g.vy + .22, g.z); if (s) { const d = dist(s[0], s[1], sx, sy); if (d < m) { m = d; best = g; } } }
  if (best && C.d < 60) return select({ kind: 'guest', o: best }); if (!p) return select(null);
  for (const b of G.blds) if (dist(b.x, b.z, p[0], p[1]) < (BLDS[b.t]?.r || 1.8) + .5) return select({ kind: 'blds', o: b });
  for (const l of G.lifts) { let near = S.segDist(p[0], p[1], l.ax, l.az, l.bx, l.bz) < .9; for (let i = 0; i <= 30 && !near; i++) { const f = i / 30, s = V.screen(l.ax + (l.bx - l.ax) * f, S.R.lift[l.id].path.cable(f), l.az + (l.bz - l.az) * f); near = s && dist(s[0], s[1], sx, sy) < 14; } if (near) return select({ kind: 'lifts', o: l }); }
  let bp, bd = Math.max(2, C.d * .025); for (const q of G.pistes) for (const a of q.pts) { const d = dist(a[0], a[1], p[0], p[1]); if (d < bd) { bd = d; bp = q; } } select(bp ? { kind: 'pistes', o: bp } : null);
}
const keys = {}; const typing = () => /INPUT/.test(document.activeElement?.tagName) && document.activeElement.type != 'range';
addEventListener('keydown', e => {
  if (!playing || typing() || e.ctrlKey || e.metaKey) return; keys[e.code] = 1; if (/Arrow|Space/.test(e.code) && document.activeElement?.type != 'range') e.preventDefault(); if (V.ride || !$('ask').hidden) return; if (e.repeat) return;
  if (e.code == 'Escape') tool ? setTool(null) : show(null); if (e.code == 'Space') setSpeed(speed ? 0 : lastSp); if (e.code == 'KeyR' && tool?.k == 'build' && !acceso()) { rot += Math.PI / 4; refresh(); } if (e.code == 'Enter' && document.activeElement?.tagName != 'BUTTON') build(); if (e.code == 'Backspace' && tool) { pts.pop(); refresh(); pins(true); } if (/^Digit[1-8]$/.test(e.code)) openP(TECLA[e.code[5] - 1]);
});
addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
let lastSp = 1; function setSpeed(v) { if (v) lastSp = v; speed = v; for (const b of $('speed').children) b.classList.toggle('on', +b.dataset.v == v); }
$('speed').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { setSpeed(+b.dataset.v); b.blur(); } };

/* ---------- Esquiar ---------- */
let back = null; const ride = p => BAJADA.start(p);
BAJADA.init({ dec, audio: () => mute ? null : ac, bad: () => sfx('bad'),
  begin: () => { MUSICA.esqui(true); back = [speed]; setTool(null); show(null); setSpeed(1); for (const k of ['side', 'top', 'dock', 'goal', 'event', 'season', 'toasts', 'tags']) $(k).hidden = true; },
  finish: m => { G.skied++; const o = G.best[m.p.id], rec = !o || m.t < o; if (rec) G.best[m.p.id] = m.t; sfx('star'); return { rec: rec && !!o, best: G.best[m.p.id] }; },
  end: m => { MUSICA.esqui(false); $('side').hidden = $('top').hidden = $('dock').hidden = $('toasts').hidden = $('tags').hidden = false; setSpeed(back[0] || 1); C.x = C.tx = m.x; C.z = C.tz = m.z; C.d = 12; C.td = 60; V.near(); goal(); event(); } });

/* ---------- Guardado ---------- */
let db = null, uid = null, cloud = null, busy = false, saveT = 0;
const local = () => { try { return JSON.parse(localStorage.getItem(KEYSAVE)); } catch { return null; } };
function store(far) { if (!playing) return; const s = S.save(); try { localStorage.setItem(KEYSAVE, JSON.stringify(s)); } catch { } if (far && db && !busy) { busy = true; db.doc(`data/users/${uid}/cota-alta`).set({ json: JSON.stringify(s), saved: s.saved }).catch(() => { }).finally(() => busy = false); } }
const newest = () => { const a = local(), b = cloud; return !a ? b : !b ? a : b.saved > a.saved ? b : a; };
const saves = () => [newest()].filter(Boolean); // hoy se guarda una sola partida; la portada ya recorre una lista
function cont() { const s = saves()[0], b = $('cont'); b.hidden = !s; $('nueva').textContent = tx(s ? 'Empezar otra estación' : 'Crear mi estación'); if (s) b.innerHTML = `<i style="background-image:url(img/${s.map}-mapa.jpg)"></i><b>${esc(s.name)}</b><small>${s.sum ? tx('Obras de verano') : tx`Temporada ${s.season}, día ${s.day + 1}`}. ${s.sand ? 'Sandbox' : eur(s.money)}</small><svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="M10 6l8 8-8 8"/></svg>`; }
const ask = (t, p, no, si, f) => { $('askt').textContent = tx(t); $('askp').textContent = tx(p); $('askn').textContent = tx(no); $('asky').textContent = tx(si); $('ask').hidden = false; $('askn').onclick = () => $('ask').hidden = true; $('asky').onclick = () => { $('ask').hidden = true; f(); }; $('asky').focus(); };
const SON = on => `<svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 11v6h4l6 5V6l-6 5zM${on ? '19 10.500c2 2 2 5 0 7M22 7.500c4 4 4 9 0 13' : '19 11l6 6M25 11l-6 6'}"/></svg>`;
function sonido(v = !mute) { mute = v; musica(); try { localStorage.setItem('estacion-sonido', mute ? '0' : '1'); } catch { } $('son').innerHTML = SON(!mute); $('son').classList.toggle('off', mute); $('son').setAttribute('aria-label', tx(mute ? 'Activar sonido' : 'Silenciar')); } sonido(mute); $('son').onclick = () => sonido();
addEventListener('visibilitychange', () => { if (document.hidden) { store(true); ac?.suspend?.(); } else ac?.resume?.(); }); addEventListener('pagehide', () => store());

/* ---------- Portada y arranque ---------- */
function load(g) { V.reset = true; S.start(g); V.snow(true); G = S.G; V.sel = null; V.sync(); }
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
  const f = $('foto'), k = pickd; if (f.dataset.k == k) return; f.dataset.k = k; const i = new Image(), pon = () => { if (f.dataset.k != k) return; i.className = 'pon'; f.append(i); while (f.children.length > 2) f.firstChild.remove(); setTimeout(() => { while (f.children.length > 1 && f.lastChild == i) f.firstChild.remove(); }, 900); };
  i.alt = ''; i.src = `img/${k}-${innerWidth < innerHeight ? 'alta' : 'ancha'}.jpg`; (i.decode ? i.decode() : Promise.resolve()).then(pon, pon);
};
let gl3d = false; // la vista 3D se prepara al empezar a jugar
function arranca(k, f) { // baja la montaña, monta la escena y entra
  const L = $('load'); $('warn').hidden = true; $('title').classList.add('carga'); L.hidden = false;
  V.load(k).then(() => new Promise(r => setTimeout(r, 40))).then(() => {
    if (!gl3d) { try { V.init(cv); gl3d = true; } catch (e) { console.error(e); L.hidden = true; $('title').classList.remove('carga'); $('warn').hidden = false; $('warn').textContent = tx('Tu navegador no puede mostrar gráficos 3D (WebGL). Prueba con otro o activa la aceleración gráfica.'); return; } requestAnimationFrame(loop); document.fonts?.ready.then(() => playing && V.sync()); }
    play(f()); V.frame(.001); last = 0; L.hidden = true; $('title').classList.remove('carga'); $('title').hidden = true;
  }).catch(e => { console.error(e); L.hidden = true; $('title').classList.remove('carga'); failed(); });
}
const MODOS = [['new', 'cero'], ['sand', 'libre'], ['ready', 'lista']]; const drawMaps = () => { const pa = paisDe(pickd); $('paises').innerHTML = Object.entries(PAIS).map(([k, p]) => `<button type="button" data-c="${k}" aria-pressed="${k == pa}"><svg viewBox="0 0 30 20" aria-hidden="true">${p.f}</svg>${tx(p.n)}</button>`).join(''); $('maps').innerHTML = PAIS[pa].m.map(k => [k, S.MAPS[k]]).map(([k, m]) => `<button type="button" data-m="${k}" aria-pressed="${k == pickd}"><i style="background-image:url(img/${k}-mapa.jpg)"></i><span><b>${m.n}</b><small>${tx(m.where)}</small><small>${tx`${num(m.km)} km de pistas`}</small></span></button>`).join(''); };
const realista = on => `<button type="button" class="interr" data-a="real" role="switch" aria-checked="${!!on}"><span><b>${tx('Obras realistas')}</b><small>${tx(on ? 'Gratis, pero cada obra tarda sus semanas y en invierno solo se planifica.' : 'Todo se construye al momento, también en invierno.')}</small></span><i></i></button>`;
let real = true; $('real').onclick = () => { sfx('tap'); real = !real; drawModes(); };
const drawModes = () => { $('real').hidden = mode != 'libre'; $('real').innerHTML = realista(real); for (const [id, k] of MODOS) $(id).setAttribute('aria-pressed', mode == k); $('go').textContent = tx`Empezar en ${S.MAPS[pickd].n}`; };
function choose(k, quiet) { pickd = k; drawMaps(); $('paises').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); $('maps').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); drawModes(); $('mapd').textContent = tx(S.MAPS[k].d); foto(); if (!quiet) sfx('tap'); }
$('paises').onclick = e => { const b = e.target.closest('[data-c]'); if (b && b.dataset.c != paisDe(pickd)) choose(PAIS[b.dataset.c].m[0]); };
$('maps').onclick = e => { const b = e.target.closest('[data-m]'); if (b && b.dataset.m != pickd) choose(b.dataset.m); };
function title() { store(true); cloud = null; choose(G.map, true); setTool(null); show(null); playing = false; for (const k of ['side', 'top', 'dock', 'goal', 'event', 'season']) $(k).hidden = true; $('tags').innerHTML = ''; $('title').hidden = false; $('pick').hidden = true; $('home').hidden = false; cont(); }
function play(g, intro) {
  load(g); if (!G.sand && !G.ret.n && !G.ret.s.some(Boolean)) RT.tick(); playing = true; $('side').hidden = $('top').hidden = $('dock').hidden = false; $('goal').classList.toggle('abre', !estrecha() && !g.skied && !g.ready && !G.sand && G.ret.n < 2); setSpeed(1); goal(); event(); hud(); musica();
  Object.assign(C, { x: 0, z: 0, tx: 0, tz: g.ready ? 20 : 74, d: 300, td: g.ready ? 170 : 90, yaw: 0, pitch: .5 }); store();
}
for (const [id, k] of MODOS) $(id).onclick = () => { sfx('tap'); mode = k; drawModes(); };
$('nueva').onclick = () => { sfx('tap'); $('home').hidden = true; $('pick').hidden = false; $('title').scrollTop = 0; { let u = ''; try { u = localStorage.getItem('estacion-ultima') || ''; } catch { } const l = Object.values(PAIS).flatMap(p => p.m).filter(k => k != u && k != pickd), k = l[Math.random() * l.length | 0]; choose(k, true); try { localStorage.setItem('estacion-ultima', k); } catch { } } }; $('atras').onclick = () => { sfx('tap'); $('pick').hidden = true; $('home').hidden = false; $('warn').hidden = true; };
$('go').onclick = () => { const f = () => arranca(pickd, () => mode == 'cero' ? S.fresh(pickd) : mode == 'libre' ? S.sandbox(pickd, real) : S.ready(pickd)); saves().length ? ask('¿Empezar otra estación?', 'De momento solo cabe una partida: la que tienes guardada se borrará.', 'Cancelar', 'Empezar', f) : f(); };
$('cont').onclick = () => { const g = newest(); arranca(g.map, () => g); };
const failed = () => { $('warn').hidden = false; $('warn').textContent = tx('No se ha podido cargar la montaña. Comprueba la conexión y vuelve a intentarlo.'); };
function hud() {
  const w = G.sum ? { k: 'sol', t: Math.round(S.temp(S.H0)) } : G.fc[0], n = G.sum ? null : G.fc[1], h = Math.floor(G.h % 24), mi = Math.floor(G.h % 1 * 6) * 10; $('rname').textContent = G.name; if ($('stars')._n != G.stars) { $('stars')._n = G.stars; $('stars').innerHTML = [1, 2, 3, 4, 5].map(i => STAR(i <= G.stars)).join(''); $('stars').setAttribute('aria-label', tx`${G.stars} de 5 estrellas`); }
  $('money').textContent = G.sand ? '∞' : eur(G.money); $('money').className = G.money < 0 ? 'neg' : ''; $('ppl').textContent = G.sum ? tx('Cerrada') : num(G.today | 0) + (innerWidth > 480 ? ' ' + tx(G.today == 1 ? 'visitante' : 'visitantes') : ''); $('rep').textContent = Math.round(G.rep); $('wxn').textContent = tx(G.sum ? 'Verano' : w.k == 'nieve' && !S.falling() ? 'Nublado' : S.WX[w.k].n); $('wxt').textContent = w.t + ' °C'; $('wx').title = n ? `${tx('Mañana')}: ${low(tx(S.WX[n.k].n))}, ${n.t} °C` : '';
  $('clock').textContent = G.sum ? innerWidth < 560 ? wk(S.left()) : tx`Quedan ${S.left()} sem.` : `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; $('date').textContent = S.date().toLocaleDateString(L10.loc[L10.id], G.sum ? { day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
  const sb = $('season'), pe = S.pending(), np = G.sum ? pe.filter(q => !q[1].plan).length : pe.length + ['lifts', 'pistes', 'blds'].reduce((a, k) => a + G[k].filter(o => o.prox).length, 0), ver = !!G.sum || !S.libreObra() && G.day > 0; sb.hidden = !ver || !!V.ride || !!tool; document.body.classList.toggle('sum', ver); if (ver) { const t = `<b>${tx(G.sum ? 'Obras de verano' : 'Plan de obras')}</b>${G.sum ? np ? plural(np, 'obra en marcha', 'obras en marcha') : tx('Nada en marcha') : np ? plural(np, 'obra encargada', 'obras encargadas') : tx('Prepara el próximo verano')}`, [w, o] = sb.querySelectorAll('button'); if (sb._t != t + corre) { sb._t = t + corre; sb.firstElementChild.innerHTML = t; w.textContent = tx(G.sum ? 'Obras' : 'Planificar'); o.hidden = !G.sum; o.textContent = tx(corre ? 'Parar' : 'Abrir temporada'); } }
  if (!G.sand) { const f = RT.falta(), v = f ? Math.round(f[0] / f[1] * 100) : 100, e = $('pres'); if (e._v != v) { e._v = v; e.firstElementChild.style.width = v + '%'; e.title = tx('Prestigio'); } } $('pres').hidden = !!G.sand;
  goal(); if (!V.ride) { const gl = $('goal'); $('toasts').style.top = (estrecha() || getComputedStyle(gl).display == 'none' || gl.hidden ? $('top').getBoundingClientRect().bottom : gl.getBoundingClientRect().bottom) + 8 + 'px'; } if (!G.ev && !$('event').hidden) event(); if (panel && panel != 'menu' && !down && !$('sheet').contains(document.activeElement?.tagName == 'INPUT' ? document.activeElement : null)) { if (sel?.kind == 'guest' && sel.o.st == 'out') show(null); else show(panel, true); }
}
function tags() { // carteles de colas y averías
  const o = []; if (!V.ride && C.d < 420) for (const [q, w, k] of S.pending()) if (q && !w.plan && !tool && k != 'pistes') { const x = q.pts ? q.pts[q.pts.length >> 1] : q.ax != null ? [(q.ax + q.bx) / 2, (q.az + q.bz) / 2] : [q.x, q.z], s = V.screen(x[0], S.height(...x) + 3.4, x[1]); if (s) o.push([w.nv ? tx('Espera a que se vaya la nieve') : (k == 'lifts' && C.d < 130 && S.fase(w) ? S.fase(w) + ', ' : '') + Math.floor(S.hecho(w) * 100) + ' %', s, 0]); }
  if (!V.ride && !G.sum && C.d < 400) for (const l of G.lifts) { const r = S.R.lift[l.id], t = l.ob ? '' : r.down > 0 ? tx('Averiado') : l.closed ? tx('Cerrado') : r.q.length > 11 ? tx`${r.q.length} en cola` : ''; if (t) { const s = V.screen(l.ax, S.height(l.ax, l.az) + 2.4, l.az); if (s) o.push([t, s, r.down > 0 || r.q.length > 30]); } }
  const el = $('tags'); while (el.children.length > o.length) el.lastChild.remove(); while (el.children.length < o.length) el.append(document.createElement('span')); o.forEach(([t, s, b], i) => { const e = el.children[i]; if (e.textContent != t) e.textContent = t; e.className = b ? 'bad' : ''; e.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-100%)`; });
}
let last = 0, ht = 0, amb = 0, obt = 0, sucia = 0; // corre: el verano pasa deprisa hasta la temporada, sin saltos y se puede parar
function advance(dt) {
  let t = dt * (playing ? { 0: 0, 1: .32, 2: .8, 5: 3 }[speed] : .32); if (corre && G.sum && !tool) t = dt * 7 / .62; if (playing && !V.ride && tool) t = 0; if (panel == 'works' && G.sum) t = Math.min(t, dt * .32); // el tiempo espera mientras colocas algo
  while (t > 0) { const s = Math.min(t, .06); S.tick(s); t -= s; }
  if (V.ride) { for (let k = Math.min(dt, .1); k > 0; k -= .017) BAJADA.step(Math.min(k, .017)); } else if (playing) { const f = dt * C.d * .7, x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); if (x || y) { C.tx = clamp(C.tx + (x * Math.cos(C.yaw) + y * Math.sin(C.yaw)) * f, -LIM, LIM); C.tz = clamp(C.tz + (y * Math.cos(C.yaw) - x * Math.sin(C.yaw)) * f, S.Z0 + 20, S.Z1 - 20); follow = null; } if (keys.KeyQ) C.yaw -= dt * 1.4; if (keys.KeyE) C.yaw += dt * 1.4; if (follow) { C.tx = follow.x; C.tz = follow.z; C.td = Math.min(C.td, 14); } }
  if ((obt += dt) > (corre ? .1 : .3) && !V.ride) { obt = 0; V.obras(false, corre); }
  if (dirty && (!corre || performance.now() - sucia > 1300)) { dirty = false; sucia = performance.now(); V.sync(); if (panel) show(panel, true); } if (snowy && performance.now() - painted > (touch ? 9000 : 2500)) { snowy = false; painted = performance.now(); const q = G.pistes.map(p => p.sec.map(d => Math.min(12, d >> 2))).join(); if (q != psig) { psig = q; V.paint(); } }
  if (porhacer.size) revela(); if (playing) { if ((ht += dt) > .4) { ht = 0; enseña(); hud(); } if ((saveT += dt) > 15) { saveT = 0; store(); } tags(); if (tool) { dragging(dt); if (otra > 0 && !grab && !drag && (otra -= dt) <= 0) framed(); } }
  if ((amb += dt) > .5) { amb = 0; ambient(); }
}
function loop(t) { requestAnimationFrame(loop); if (window.HOLD || !playing) { last = 0; return; } const dt = Math.min(.1, (t - last) / 1000 || 0); if (!last) { last = t; return; } last = t; advance(dt); V.frame(dt); if (tool) pins(); }
addEventListener('resize', () => { if (gl3d) V.size(); if (!playing) { $('foto').dataset.k = ''; foto(); } });
$('langs').innerHTML = L10.ids.map(i => `<button type="button" data-l="${i}" lang="${i}" aria-label="${L10.names[i]}"><span>${L10.names[i]}</span><b>${i.toUpperCase()}</b></button>`).join(''); $('langs').onclick = e => { const b = e.target.closest('[data-l]'); if (b) speak(b.dataset.l); }; speak(L10.guess());
window.GAME = { pins, advance, ride, play, select, setSpeed, get G() { return G; } };
function boot(d) {
  choose(d?.save?.map || newest()?.map || pickd, true); $('start').hidden = false; cont(); if (d?.save) arranca(d.save.map, () => d.save);
}
setTimeout(() => boot({}), 30);
})();
