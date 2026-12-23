// Interfaz: paneles, ratón y dedos, guardado, esquiar.
(function () {
const S = SIM, V = VIEW, L10 = LANG, tx = L10.tx, H = L10.html, low = L10.low, { DIFF, LIFTS, BLDS, STAFF, ADS, dist, clamp } = S, $ = id => document.getElementById(id), KEYSAVE = 'cota-alta-2';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const eur = n => Math.round(n).toLocaleString(L10.loc[L10.id], { useGrouping: 'always' }) + ' €', num = n => Math.round(n).toLocaleString(L10.loc[L10.id], { useGrouping: 'always' }), sgn = n => `<b class="${n < 0 ? 'neg' : 'pos'}">${n > 0 ? '+' : ''}${eur(n)}</b>`;
const plural = (n, a, b) => `${num(n)} ${tx(n == 1 ? a : b)}`;
const dec = n => n.toFixed(1).replace('.', L10.id == 'en' ? '.' : ',');
const cv = $('c'); let G, playing = false, speed = 1, tool = null, sel = null, panel = null, raw = null, A = null, spot = null, rot = 0, undo = null, mute = false, follow = null;
const STAR = on => `<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="${on ? '#e9c46a' : '#4b535c'}" d="M10 1l2.7 5.8 6.3.7-4.700 4.300 1.300 6.200L10 14.900 4.400 18l1.300-6.200L1 7.500l6.300-.7z"/></svg>`;
const I = { piste: 'M7 3c10 4-6 8 3 12s6 5 4 9M12 3c9 5-5 7 3 11s6 6 4 10', lift: 'M2 9L26 3M14 6v6M8 12h12M9 12v8h10v-8M8 23h12', build: 'M4 14L14 5l10 9M7 12v11h14V12M12 23v-6h4v6', staff: 'M14 13a4.500 4.500 0 100-9 4.500 4.500 0 000 9zM5 24c0-6 4-8 9-8s9 2 9 8', money: 'M4 24V4M4 24h21M9 19v-5M15 19V9M21 19V6', people: 'M4 5h20v14H14l-6 5v-5H4zM9 10h10M9 14h6', menu: 'M4 7h20M4 14h20M4 21h20', snow: 'M14 3v22M4.500 8.500l19 11M23.500 8.500l-19 11M11 5l3 3 3-3M11 23l3-3 3 3' };
const DOCK = [['piste', 'Pista'], ['lift', 'Remontes'], ['build', 'Edificios'], ['snow', 'Nieve'], ['staff', 'Personal'], ['money', 'Cuentas'], ['people', 'Gente'], ['menu', 'Menú']];
const drawDock = () => { $('dock').innerHTML = DOCK.map(([k, n], i) => `<button data-p="${k}" title="${tx(n)} (${i + 1})"><svg class="i" viewBox="0 0 28 28" aria-hidden="true"><path d="${I[k]}"/></svg>${tx(n)}</button>`).join(''); };

/* ---------- Sonido ---------- */
let ac; const beep = (f, d = .1, t = 0, v = .05, type = 'sine') => { if (mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d); };
const sfx = k => ({ ok: () => [392, 523, 659].forEach((f, i) => beep(f, .22, i * .08, .05, 'triangle')), star: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .5, i * .13, .06, 'triangle')), bad: () => { beep(196, .3, 0, .06, 'square'); beep(147, .4, .16, .05, 'square'); }, tap: () => beep(700, .04, 0, .025), coin: () => { beep(988, .08, 0, .03); beep(1319, .2, .07, .03); } })[k]?.();
addEventListener('pointerdown', () => { try { ac = ac || new (window.AudioContext || webkitAudioContext)(); ac.resume(); } catch { } }, true);

/* ---------- Avisos ---------- */
function toast(html, cls = '', ms = 5200, btn) { const d = document.createElement('div'); d.className = 'toast ' + cls; d.innerHTML = H(`<span>${html}</span>`); if (btn) { const b = document.createElement('button'); b.textContent = tx(btn[0]); b.onclick = () => { btn[1](); d.remove(); }; d.append(b); } $('toasts').append(d); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), ms); }
S.on = (k, d) => {
  if (!playing) return;
  if (k == 'msg') { toast(esc(d.t), d.kind == 'bad' ? 'bad' : '', 6500, d.at && ['Ver', () => V.fly(d.at[0], d.at[1], 26)]); if (d.kind == 'bad') sfx('bad'); }
  if (k == 'built') { V.sync(); undo = d; sfx('ok'); toast(esc(d.o.ob ? tx`Obra encargada: ${S.nom(d.o)}, ${eur(d.o.cost)}. Lista en ${plural(d.o.ob.w, 'semana', 'semanas')}` : G.sand ? tx`Construido: ${S.nom(d.o)}.` : tx`Construido: ${S.nom(d.o)}, ${eur(d.o.cost)}`), '', 9000, ['Deshacer', () => { if (undo == d && G[d.kind].includes(d.o)) { S.remove(d.kind, d.o, true); sel = null; show(null); } }]); }
  if (k == 'removed') { V.sync(); if (sel?.o == d.o) { sel = null; show(null); } }
  if (k == 'mission') { toast(`<b>${tx(d.t)}</b>${tx`Conseguido: +${eur(d.r)}`}`, 'big', 6000); sfx('coin'); goal(); }
  if (k == 'star') { toast(`<b>${tx`${d} estrellas`}</b>Nuevas construcciones disponibles.`, 'big', 9000); sfx('star'); }
  if (k == 'dayend') { const o = d; if (o.v || o.net) toast(`<b>${tx`Balance del día ${o.d + 1}`}</b>${plural(o.v, 'visitante', 'visitantes')}${o.sat == null ? '' : ', ' + tx`satisfacción ${o.sat}`} · ${sgn(o.net).replace('class="neg"', 'style="display:inline;font-size:17px"').replace('class="pos"', 'style="display:inline;font-size:17px"')}`, 'big', 6000); store(true); V.paint(); }
  if (k == 'newday') { V.paint(); store(); }
  if (k == 'season') toast(`<b>${tx`Fin de la temporada ${d.n}`}</b>${tx`${plural(d.v, 'visitante', 'visitantes')} y ${eur(d.net)} de resultado.`}`, 'big', 12000);
  if (k == 'summer') { setTool(null); V.snow(true); V.sync(); show('works'); store(true); sfx('star'); }
  if (k == 'winter') { V.snow(true); dirty = true; if (panel == 'works') show(null); toast(`<b>${tx`Empieza la temporada ${G.season}`}</b>1 de diciembre. Las obras grandes vuelven en abril.`, 'big', 8000); C.tx = 0; C.tz = 76; C.td = 90; store(true); sfx('star'); }
  if (k == 'work' || k == 'done' || k == 'guns') dirty = true; if (k == 'snow') snowy = true;
  if (k == 'event') { event(); sfx('coin'); }
};
let dirty = false, snowy = false, painted = 0, psig = '';
function event() { const e = G.ev && S.EVENTS[G.ev.k]; $('event').hidden = !e || !!V.ride; if (e) $('event').innerHTML = H(`<h2>${e.t}</h2><p>${e.d}</p><div class="row"><button class="go" data-ev="1">${e.a}</button><button data-ev="">${e.b}</button></div>`); }
$('event').onclick = e => { const b = e.target.closest('[data-ev]'); if (b) { S.answer(!!b.dataset.ev); event(); sfx('tap'); } };
function goal() {
  const m = S.MISSIONS[G.mis], el = $('goal'); el.hidden = !m || !!V.ride; if (!m) return; const p = m.p?.();
  const h = `<h2>${tx(m.t)}</h2><p>${tx(m.d)}</p>${p ? `<div class="bar"><i style="width:${Math.min(100, p[0] / p[1] * 100)}%"></i></div><p>${tx`${num(Math.min(p[0], p[1]))} de ${num(p[1])}`}</p>` : ''}<small>${tx`Premio: ${eur(m.r)}`}</small>`; if (el._h != h) { el.innerHTML = h; el._h = h; }
}

/* ---------- Idioma ---------- */
const fixed = []; // textos fijos de index.html, con su original en español
for (const e of document.querySelectorAll('[data-i]')) fixed.push([e, null, e.textContent]); for (const a of ['aria-label']) for (const e of document.querySelectorAll('[' + a + ']')) fixed.push([e, a, e.getAttribute(a)]);
function speak(id) { // cambia todo lo que se ve al idioma elegido
  L10.set(id); document.documentElement.lang = id; for (const [e, a, t] of fixed) a ? e.setAttribute(a, tx(t)) : e.textContent = tx(t); for (const q of $('langs').children) q.setAttribute('aria-pressed', q.dataset.l == id);
  drawDock(); drawMaps(); $('mapd').textContent = tx(S.MAPS[pickd].d); $('warn').hidden = true; $('goal')._h = $('season')._t = $('stars')._n = null; if (G && playing) { hud(); goal(); event(); if (panel) show(panel, true); } else cont();
}

/* ---------- Paneles ---------- */
const head = t => `<h2>${tx(t)}</h2><button class="x" data-a="close" aria-label="Cerrar">×</button>`, kv = (a, b) => `<div class="kv"><span>${tx(a)}</span>${/^<b/.test(b) ? b : `<b>${tx(b)}</b>`}</div>`, bar = (v, g) => `<div class="bar ${g ? 'g' : ''}"><i style="width:${clamp(v, 0, 100)}%"></i></div>`;
const coste = v => G.sand ? tx('Gratis') : eur(v);
const wk = n => plural(n, 'semana', 'semanas');
const shop = (list, k) => { let g; return Object.entries(list).map(([id, o]) => {
  const star = o.star > G.stars, win = !S.abierto(o.inv), late = !S.cabe(o.w), lock = star || win || late, on = tool?.t == id, h = o.g && o.g != g ? `<h3>${g = o.g}</h3>` : '';
  return `${h}<button class="card ${on ? 'on' : ''}" data-a="tool" data-k="${k}" data-t="${id}" ${lock ? 'disabled' : ''}><b>${o.n}</b><em>${G.sand ? tx('Gratis') : o.cost ? eur(o.cost) : tx`desde ${eur(o.base + o.per * 28)}`}</em><span>${tx(o.d)} ${star ? tx`Se desbloquea con ${o.star} estrellas.` : late ? tx`No da tiempo: son ${wk(o.w)} de obra.` : [...(G.sand ? [] : [tx`${eur(o.up)} al día`]), ...(o.max ? [tx`hasta ${num(S.mt(o.max))} m`, tx`${num(S.rate(id, Math.min(o.max, 180)) * 125)} viajes al día`] : []), ...(o.w && !G.sand ? [tx`${wk(o.w)} de obra`] : [])].join(', ').replace(/^(.)/, m => m.toUpperCase()).replace(/$/, G.sand && !o.max ? '' : '.')}</span></button>`; }).join(''); };
const winter = () => S.abierto() ? '' : '<p class="note">En invierno solo se pueden poner los elementos pequeños. Las obras grandes se hacen de abril a noviembre.</p>';
const lvl = d => `<b class="${d < 10 ? 'neg' : ''}">${Math.round(d)} cm</b>`;
const zones = p => { const q = S.secs(p), n = q.length, t = n < 3 ? ['Arriba', 'Abajo'] : ['Arriba', 'En medio', 'Abajo'], w = t.map((_, i) => q.slice(Math.floor(i * n / t.length), Math.floor((i + 1) * n / t.length)).sort((a, b) => a.d - b.d)[0]); return '<table class="snow"><tr><th>Tramo</th><th>Nieve</th><th>Calidad</th></tr>' + w.map((x, i) => `<tr><td>${t[i]}<small>${num(x.m)} m</small></td><td>${lvl(x.d)}</td><td>${x.d < 3 ? 'Sin nieve' : x.k}</td></tr>`).join('') + '</table>'; };
const gunTxt = p => tx(p.gun == 2 ? 'Con cañones de cualquier temperatura' : p.gun ? S.R.guns?.[p.id] ? 'Cañones fabricando nieve' : 'Con cañones' : 'Sin cañones');
const jobs = (kind, o) => { const j = S.jobs(o); return o.ob ? `<h3>En obras</h3><p>${S.obT(o.ob)}: ${o.ob.w > 0 ? tx`quedan ${wk(o.ob.w)}` : tx('a punto de acabar')}.</p>` + bar((1 - o.ob.w / o.ob.W) * 100, 1) : !S.abierto() ? '' : j.map((q, i) => `<button class="card" data-a="job" data-i="${i}" ${G.money < q.c || !S.cabe(q.w) ? 'disabled' : ''}><b>${q.t}</b><em>${coste(q.c)}</em><span>${tx(q.d)}${G.sand ? '' : ` ${S.cabe(q.w) ? '' : tx('No da tiempo este año:') + ' '}${wk(q.w)}.`}</span></button>`).join(''); };
const ups = o => o.ob ? '' : Object.keys(LIFTS).filter(t => S.canUp(o, t)).map(t => { const c = S.upCost(o, t), L = LIFTS[t], late = !S.cabe(L.w); return `<button class="card" data-a="up" data-t="${t}" ${G.money < c || late ? 'disabled' : ''}><b>${L.n}</b><em>${coste(c)}</em><span>${tx`${num(S.rate(t, S.R.lift[o.id].L) * 125)} viajes al día`}.${G.sand ? '' : ` ${late ? tx('No da tiempo este año:') + ' ' : ''}${wk(L.w)}.`}</span></button>`; }).join('');
const FIN = { forfaits: 'Forfaits', servicios: 'Restauración y servicios', hotel: 'Hotel', premios: 'Premios', remontes: 'Remontes', pistas: 'Cuidado de pistas', personal: 'Sueldos', edificios: 'Edificios', nieve: 'Agua y luz de los cañones', verano: 'Remontes en verano', otros: 'Intereses y otros', obras: 'Obras' };
const grandes = () => (S.works().length ? '<h3>El pueblo y el agua</h3>' + S.works().map((w, i) => `<button class="card" data-a="big" data-i="${i}" ${G.money < w.c || !S.cabe(w.w) ? 'disabled' : ''}><b>${w.t}</b><em>${coste(w.c)}</em><span>${w.d}${G.sand ? '' : ` ${wk(w.w)}.`}</span></button>`).join('') : '');
const P = {
  lift: () => head('Remontes') + winter() + shop(LIFTS, 'lift'), build: () => head('Edificios') + winter() + shop(BLDS, 'build') + (G.sand ? grandes() : ''),
  works: () => {
    const p = S.pending(), row = (k, o, t) => `<button class="line" data-a="go" data-k="${k}" data-id="${o.id}"><span>${esc(S.nom(o))}</span><small>${t}</small></button>`, l = G.lifts.filter(o => !o.ob), q = G.pistes.filter(o => !o.ob && S.jobs(o).length), b = G.blds.filter(o => !o.ob && BLDS[o.t] && S.jobs(o).length);
    return head('Obras de verano') + `<p>${tx`Remontes, pistas y edificios grandes solo se tocan de abril a noviembre. Quedan ${wk(S.left())} hasta la temporada.`}</p>` + bar(G.sum.w / S.SUMMER * 100)
      + '<h3>En marcha</h3>' + (p.map(([o, w]) => kv(esc(o ? S.nom(o) : tx(w.t)), wk(w.w)) + bar((1 - w.w / w.W) * 100, 1)).join('') || '<p>Ninguna obra. Elige debajo qué quieres remodelar.</p>')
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
    const nx = S.STARS[G.stars + 1];
    return head('Opiniones') + kv('Fama', tx`${Math.round(G.rep)} de 100`) + kv('En la estación ahora', num(here.length)) + kv('Caben al día', num(S.capacity())) + kv('Demanda de hoy', num(S.demand()))
      + (nx ? `<h3>${tx`Para ${G.stars + 1} estrellas`}</h3>` + kv('Visitantes en total', tx`${num(G.visitors)} de ${num(nx.v)}`) + bar(G.visitors / nx.v * 100) + kv('Fama', tx`${Math.round(G.rep)} de ${nx.r}`) + bar(G.rep / nx.r * 100) : '<p>Tienes las cinco estrellas.</p>')
      + (here.length ? '<h3>Quién ha venido</h3>' + S.SKILL.map((n, i) => kv(n, num(sk[i]))).join('') : '') + '<h3>Quejas</h3>' + (li('-') || '<p>Nadie se queja.</p>') + '<h3>Lo que gusta</h3>' + (li('+') || '<p>Aún no hay opiniones.</p>');
  },
  menu: () => head('Menú') + `<label for="lg">Idioma</label><select id="lg">${L10.ids.map(i => `<option value="${i}" ${i == L10.id ? 'selected' : ''}>${L10.names[i]}</option>`).join('')}</select><div style="height:8px"></div><label for="rn">Nombre de la estación</label><input id="rn" maxlength="24" value="${esc(G.name)}"><div class="row"><button data-a="save">Guardar ahora</button><button data-a="mute">${mute ? 'Activar sonido' : 'Silenciar'}</button><button data-a="quit">Ir a la portada</button></div>${G.sum ? '' : `<h3>Temporada</h3><p>${tx`El invierno dura ${S.SEASON} días de juego, del 1 de diciembre a finales de marzo. Va por el ${G.day + 1}. Si lo cierras ya, pasas a las obras de verano.`}</p><div class="row tight"><button data-a="endw">Cerrar la temporada</button></div>`}
    <h3>Cámara</h3><p>Arrastra para moverte, botón derecho para girar y rueda para acercarte. También WASD, Q y E. En el móvil, dos dedos.</p><h3>Atajos</h3><p>Teclas 1 a 8 para los paneles, espacio para la pausa, R gira un edificio y Escape cancela.</p>
    <h3>Las pistas</h3><p>El color sale solo de la pendiente que dibujes. Para suavizarla, haz curvas. Una pista sirve si empieza junto a la salida de un remonte y acaba cerca de otro o del pueblo.</p><h3>La nieve</h3><p>Cada altura tiene su nieve. Arriba suele quedar polvo; abajo puede llover y dejar la nieve húmeda o helada. Si un tramo baja de 10 cm, la pista cierra. Los cañones la reponen cuando hiela y los pisapistas la dejan lisa.</p><h3>El verano</h3><p>Al acabar marzo se cierra la estación. Es el momento de construir remontes y pistas, cambiar un remonte por otro mejor y ampliar edificios. En invierno esas obras no se pueden hacer.</p><h3>El mapa</h3><p>El relieve, las fotos, los bosques y los trazados de los remontes son reales; también las pistas de «Estación construida». Los edificios, los precios y el estado de la nieve son inventados. No es un producto oficial de ninguna estación.</p><p>Relieve: Terrain Tiles, con datos EU-DEM producidos con información de Copernicus financiada por la Unión Europea, y SRTM (USGS). Foto del terreno: contiene datos modificados de Copernicus Sentinel (2023 a 2026). Bosque: © ESA WorldCover 2021, con datos Copernicus Sentinel. Remontes y pistas: © colaboradores de OpenStreetMap y Overture Maps Foundation (ODbL).</p>`,
  sel: () => {
    const { kind, o } = sel, R = S.R;
    if (kind == 'pistes') return head(`<span class="dot" style="background:${DIFF[o.diff].color}"></span>${esc(o.name)}`) + `<input id="on" maxlength="24" value="${esc(o.name)}" aria-label="Nombre de la pista"><div style="height:8px"></div>`
      + kv('Dificultad', DIFF[o.diff].k) + kv('Longitud', num(S.mt(o.len)) + ' m') + kv('Desnivel', num(S.mt(o.drop)) + ' m') + (G.sum ? '' : zones(o)) + kv('Nieve artificial', gunTxt(o)) + (o.wide ? kv('Trazado', 'Ensanchada') : '') + kv('Estado del piso', Math.round(o.q) + ' %') + bar(o.q, 1) + kv('Bajadas hoy', num(o.today | 0)) + (G.best[o.id] ? kv('Tu mejor tiempo', dec(G.best[o.id]) + ' s') : '')
      + (S.linked(o) ? '' : '<p class="neg">Nadie puede llegar: no empieza junto a la salida de un remonte ni en otra pista.</p>') + (S.exits(o) ? '' : '<p class="neg">Acaba lejos de todo. Pon un remonte al final o alárgala.</p>') + (!G.sum && !o.closed && o.sn < S.need(o) ? `<p class="neg">${tx`Cerrada por falta de nieve: necesita ${S.need(o)} cm en todos los tramos.`}</p>` : '') + `<div class="row">${G.sum || o.sn < 3 ? '' : '<button class="go" data-a="ride">Esquiarla</button>'}${o.gun ? '' : `<button data-a="gun" data-id="${o.id}" ${G.money < S.gunCost(o) ? 'disabled' : ''}>${G.sand ? tx('Poner cañones') : tx`Poner cañones: ${eur(S.gunCost(o))}`}</button>`}<button data-a="toggle">${o.closed ? 'Abrir' : 'Cerrar'}</button>${S.abierto() ? '<button data-a="del">Eliminar</button>' : ''}</div>` + jobs('pistes', o) + (S.abierto() ? '' : '<p class="note">En verano podrás ensancharla o eliminarla.</p>');
    if (kind == 'lifts') { const r = R.lift[o.id], L = LIFTS[o.t]; return head(esc(S.nom(o))) + kv('Tipo', L.n) + kv('Estado', o.ob ? 'En obras' : G.sum ? 'Parado hasta diciembre' : o.closed ? 'Cerrado' : r.down > 0 ? '<b class="neg">Averiado</b>' : 'En marcha') + kv('Gente en la cola', num(r.q.length)) + kv('Viajes hoy', num(r.today)) + kv('Longitud', num(S.mt(r.L)) + ' m') + (G.sand ? '' : kv('Coste diario', eur(L.up))) + kv('Mantenimiento', Math.round(o.cond * 100) + ' %') + bar(o.cond * 100, 1) + (r.out.length || r.links.length ? '' : '<p class="neg">Arriba no hay ninguna pista. Dibuja una desde la salida.</p>') + (r.q.length > 25 ? '<p>La cola es larga: pon otro remonte al lado o uno más rápido.</p>' : '') + `<div class="row">${r.down > 0 ? `<button class="go" data-a="fix">${G.sand ? tx('Reparar ya') : tx`Reparar ya: ${eur(800)}`}</button>` : o.cond < .9 ? `<button data-a="serv">${G.sand ? tx('Revisión') : tx`Revisión: ${eur(L.up * 2)}`}</button>` : ''}<button data-a="toggle">${o.closed ? 'Abrir' : 'Cerrar'}</button>${S.canDel('lifts', o) ? '<button data-a="del">Eliminar</button>' : ''}</div>` + jobs('lifts', o) + (S.abierto() ? ups(o) && '<h3>Cambiarlo por otro</h3><p>Se aprovecha el trazado y parte de lo que costó.</p>' + ups(o) : '<p class="note">En verano podrás cambiarlo por otro modelo, revisarlo a fondo o quitarlo.</p>'); }
    if (kind == 'blds') { const L = BLDS[o.t]; if (!L) return head('Taquilla') + `<p>${tx`Todo el mundo pasa por aquí. Hoy han comprado forfait ${plural(G.today | 0, 'persona', 'personas')} a ${eur(G.price)}.`}</p><div class="row"><button class="go" data-a="money">Cambiar el precio</button></div>`; return head(L.n) + `<p>${L.d}</p>` + (L.cap ? kv('Dentro ahora', tx`${o.in | 0} de ${S.capOf(o)}`) + kv('Clientes desde que abrió', num(o.use | 0)) : '') + (L.pay ? kv('Ingresos desde que abrió', eur(o.earn | 0)) : '') + (G.sand ? '' : kv('Coste diario', eur(L.up))) + ((o.lv || 1) > 1 ? kv('Tamaño', o.lv == 2 ? 'Ampliado' : 'Reforma completa') : '') + (S.canDel('blds', o) ? `<div class="row"><button data-a="del">Eliminar</button></div>` : '') + jobs('blds', o) + (S.abierto() || !S.jobs(o).length ? '' : '<p class="note">En verano podrás ampliarlo.</p>'); }
    const g = o; return head(esc(g.name)) + `<p>${tx`«${tx(g.th)}»`}</p>` + kv('Nivel', S.SKILL[g.skill]) + kv('Satisfacción', tx`${Math.round(g.sat)} de 100`) + bar(g.sat, 1) + kv('Hambre', '') + bar(g.hun) + kv('Ganas de baño', '') + bar(g.wc) + kv('Cansancio', '') + bar(g.tir) + kv('Bajadas', num(g.runs)) + `<div class="row"><button data-a="follow">${follow == g ? 'Dejar de seguir' : 'Seguir'}</button></div>`;
  }
};
const priceTxt = () => { if (!S.totalLen()) return tx('Abre una pista con remonte para que venga alguien.'); const f = S.fair(), r = G.price / f; return tx(r > 1.25 ? 'Caro para lo que ofreces.' : r < .8 ? 'Una ganga para lo que ofreces.' : 'Razonable para lo que ofreces.') + ' ' + tx`Lo justo serían unos ${f} €. A este precio querrían venir hoy ${num(S.demand())} personas.`; };
let down = false;
function show(p, keep) { panel = p; const s = $('sheet'); s.hidden = !p; document.body.classList.toggle('open', !!p); if (p) { const y = keep ? s.scrollTop : 0; s.innerHTML = H(P[p]()); s.scrollTop = y; } dock(); if (p != 'sel' && sel) { const was = sel.kind == 'pistes'; sel = null; follow = null; if (was) { V.sel = null; V.paint(); } } }
function dock() { for (const b of $('dock').children) b.classList.toggle('on', b.dataset.p == (tool?.k || panel)); }
function select(s) { const was = V.sel; sel = s; V.sel = s?.kind == 'pistes' ? s.o : null; if (was != V.sel) V.paint(); follow = null; show(s ? 'sel' : null); }
function setTool(t) {
  tool = t; raw = A = spot = null; V.ribbon(null); V.ghost(null); $('tip').hidden = true; document.body.classList.toggle('draw', !!t); $('hint').hidden = !t; V.rings(null); V.guide(false);
  if (t) { sel = null; V.sel = null; hint(); marks(); } dock();
}
const touch = matchMedia('(pointer:coarse)').matches;
function hint(extra = '') { const t = { piste: 'Arrastra cuesta abajo desde la salida de un remonte.', lift: A ? 'Ahora marca dónde acaba.' : tx`${tx(LIFTS[tool.t]?.n || '')}: marca dónde empieza. En ámbar, los remontes que existen de verdad.`, build: touch ? tx`${tx(BLDS[tool.t]?.n || '')}: toca dónde lo quieres.` : tx`${tx(BLDS[tool.t]?.n || '')}: haz clic para construir. R lo gira.` }[tool.k]; $('hint').innerHTML = H(`<span>${t}</span>${extra}<button data-h="x">Cancelar</button>`); }
function marks() { // zonas que conectan
  const m = [[S.HUB.x + 2, S.HUB.z + 2, 9, '#f4f6f8']];
  V.guide(tool.k == 'lift');
  if (tool.k == 'piste') for (const l of G.lifts) m.push([l.bx, l.bz, 2.6, '#f0b23c']); else if (tool.k == 'lift') for (const p of G.pistes) { const e = p.pts[p.pts.length - 1]; m.push([e[0], e[1], 2.6, '#f0b23c']); } else return; V.rings(m);
}
$('hint').onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; if (b.dataset.h == 'x') setTool(null); if (b.dataset.h == 'ok') placeBld(); if (b.dataset.h == 'r') { rot += Math.PI / 4; ghost(); } };
$('dock').onclick = e => { const b = e.target.closest('[data-p]'); if (b) openP(b.dataset.p); };
function openP(k) { sfx('tap'); if (k == 'piste') { show(null); if (!S.abierto()) { setTool(null); return refuse('Las pistas nuevas se abren en verano, de abril a noviembre'); } return setTool(tool?.k == 'piste' ? null : { k: 'piste' }); } setTool(null); show(panel == k ? null : k); }
$('sheet').addEventListener('pointerdown', () => down = true); addEventListener('pointerup', () => down = false); addEventListener('pointercancel', () => down = false);
$('sheet').onclick = e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset, o = sel?.o; sfx('tap');
  if (a.a == 'close') return show(null);
  if (a.a == 'tool') { setTool({ k: a.k, t: a.t }); show(innerWidth < 820 ? null : a.k); return; }
  if (a.a == 'staff') G.staff[a.k] = Math.max(0, G.staff[a.k] + +a.n);
  if (a.a == 'ad') S.advert(a.k); if (a.a == 'loan') S.loan(+a.n); if (a.a == 'money') return show('money');
  if (a.a == 'save') { store(true); toast('Partida guardada.'); } if (a.a == 'mute') mute = !mute; if (a.a == 'quit') return title();
  if (a.a == 'toggle') { o.closed = !o.closed; S.rebuild(); V.paint(); } if (a.a == 'ride') return ride(o);
  if (a.a == 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = G.sand ? tx('¿Seguro? Pulsa otra vez') : tx`¿Seguro? Recuperas ${eur(o.cost * .4)}`; b.className = 'go'; down = true; setTimeout(() => down = false, 2500); return; } const e = S.remove(sel.kind, o); if (e) refuse(e); return; }
  if (a.a == 'fix' && G.money >= 800) { S.pay(-800, 'otros'); S.R.lift[o.id].down = .01; } if (a.a == 'serv') { const c = LIFTS[o.t].up * 2; if (G.money >= c) { S.pay(-c, 'otros'); o.cond = 1; } }
  if (a.a == 'job') { const e = S.order(o, S.jobs(o)[a.i]); if (e) refuse(e); else sfx('ok'); } if (a.a == 'up') { const e = S.order(o, { k: 'mod', t: '', c: S.upCost(o, a.t), w: LIFTS[a.t].w, to: a.t }); if (e) refuse(e); else sfx('ok'); }
  if (a.a == 'big') { const e = S.order(null, S.works()[a.i]); if (e) refuse(e); else sfx('ok'); } if (a.a == 'guns') G.guns = G.guns ? 0 : 1; if (a.a == 'open') return openP(a.k);
  if (a.a == 'gun') { const p = G.pistes.find(q => q.id == a.id), e = S.addGuns(p); if (e) refuse(e); else { sfx('ok'); toast(tx`Cañones puestos en ${esc(p.name)}.`); } }
  if (a.a == 'go') { const q = G[a.k].find(q => q.id == a.id); if (!q) return; const [x, z] = q.pts ? q.pts[q.pts.length >> 1] : q.ax != null ? [(q.ax + q.bx) / 2, (q.az + q.bz) / 2] : [q.x, q.z]; V.fly(x, z, q.pts || q.ax != null ? clamp((q.len || S.R.lift[q.id].L) * 1.3, 40, 300) : 26); return select({ kind: a.k, o: q }); }
  if (a.a == 'endw') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = tx('¿Seguro? Se acaba el invierno'); b.className = 'go'; down = true; setTimeout(() => down = false, 2500); return; } return S.closeSeason(); }
  if (a.a == 'follow') follow = follow == o ? null : o;
  show(panel, true);
};
$('season').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; sfx('tap'); if (b.dataset.s == 'works') { setTool(null); return show(panel == 'works' ? null : 'works'); } if (!G.lifts.length || !G.pistes.length) return refuse('Antes necesitas al menos un remonte y una pista'); if (!b.dataset.sure && S.left() > 9) { b.dataset.sure = 1; const t = b.textContent; b.textContent = tx('¿Saltar a diciembre?'); setTimeout(() => { delete b.dataset.sure; b.textContent = t; }, 3000); return; } delete b.dataset.sure; b.textContent = tx('Abrir temporada'); S.openSeason(); };
$('sheet').onchange = e => { if (e.target.id == 'lg') { e.target.blur(); speak(e.target.value); } };
$('sheet').oninput = e => { if (e.target.id == 'price') { G.price = +e.target.value; $('pv').textContent = G.price + ' €'; $('pd').textContent = priceTxt(); } if (e.target.id == 'rn') G.name = e.target.value || 'Mi estación'; if (e.target.id == 'on' && sel) sel.o.name = e.target.value || 'Pista'; };

/* ---------- Ratón y dedos ---------- */
const ptr = new Map(); let drag = null, pinch = null, hover = null;
const LIM = S.HALF - 20, C = V.cam, tip = (x, y, h) => { const t = $('tip'); t.hidden = !h; if (h) { t.innerHTML = H(h); t.style.left = Math.min(x, innerWidth - 230) + 'px'; t.style.top = Math.min(y, innerHeight - 110) + 'px'; } };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (!playing || V.ride) return; document.activeElement?.blur?.(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size == 2) { drag = null; raw = null; V.ribbon(null); $('tip').hidden = true; const [a, b] = [...ptr.values()]; pinch = { d: dist(...a, ...b), a: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, cd: C.td, yaw: C.yaw }; return; }
  const p = V.pick(e.clientX, e.clientY); drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, p, moved: 0 };
  if (e.button || !p) return;
  if (tool?.k == 'piste') { let s = p, m = 14; for (const l of G.lifts) { const d = dist(l.bx, l.bz, p[0], p[1]); if (d < m) { m = d; s = [l.bx, l.bz]; } } raw = [s]; }
  if (tool?.k == 'lift' && !A) { A = p; drag.first = true; hint(); }
});
cv.addEventListener('pointermove', e => {
  if (!playing || V.ride) return; hover = [e.clientX, e.clientY]; const was = ptr.get(e.pointerId);
  if (was) ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && ptr.size == 2) { const [a, b] = [...ptr.values()], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; C.td = clamp(pinch.cd * pinch.d / Math.max(20, dist(...a, ...b)), 5, 560); let t = Math.atan2(b[1] - a[1], b[0] - a[0]) - pinch.a; t = Math.atan2(Math.sin(t), Math.cos(t)); C.yaw = pinch.yaw + t; pan(x - pinch.x, y - pinch.y); pinch.x = x; pinch.y = y; return; }
  if (drag && was) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved = Math.max(drag.moved, dist(e.clientX, e.clientY, drag.sx, drag.sy));
    if (drag.b) { C.yaw -= dx * .006; C.pitch = clamp(C.pitch + dy * .004, .16, 1.45); return; }
    if (!tool || tool.k == 'build') { if (drag.moved > 5) { pan(dx, dy); follow = null; return; } }
    if (tool?.k == 'piste' && raw) { const p = V.pick(e.clientX, e.clientY), l = raw[raw.length - 1]; if (p && dist(p[0], p[1], l[0], l[1]) > 3) { raw.push(p); prevPiste(e); } return; }
  }
  if (e.pointerType == 'touch' && !drag) return; preview(e);
});
const pan = (dx, dy) => { const k = C.d * (innerWidth < innerHeight * .8 ? 1.1 : .77) / innerHeight, s = Math.sin(C.yaw), c = Math.cos(C.yaw), f = dy * k / Math.max(.4, Math.sin(C.pitch)); C.tx = clamp(C.tx - dx * k * c - f * s, -LIM, LIM); C.tz = clamp(C.tz + dx * k * s - f * c, S.Z0 + 20, S.Z1 - 20); };
function prevPiste(e) {
  const pts = S.makePts(raw), i = S.pisteInfo(pts), err = S.checkPiste(pts); V.ribbon(pts, err ? '#e2434c' : DIFF[i.diff].color);
  const el = raw[raw.length - 1], ok = dist(el[0], el[1], S.HUB.x, S.HUB.z) < S.CERCA || G.lifts.some(l => dist(l.ax, l.az, el[0], el[1]) < S.REACH) || G.pistes.some(p => p.pts.some(q => dist(q[0], q[1], el[0], el[1]) < 18));
  tip(e.clientX, e.clientY, `<b><span class="dot" style="background:${DIFF[i.diff].color}"></span>${tx('Pista ' + DIFF[i.diff].k)}</b>${num(S.mt(i.len))} m, ${coste(i.cost)}<br>${err ? `<span class="neg">${err}</span>` : ok ? '<span class="pos">Conecta. Suelta para construir</span>' : 'Sigue hasta un remonte o el pueblo'}`);
}
function preview(e) {
  const p = V.pick(e.clientX, e.clientY); if (!tool || !p) return tip(0, 0, '');
  if (tool.k == 'lift' && A) { const i = S.liftInfo(tool.t, A[0], A[1], p[0], p[1]), err = S.checkLift(tool.t, i); const n = 24, l = Array.from({ length: n + 1 }, (_, k) => [A[0] + (p[0] - A[0]) * k / n, A[1] + (p[1] - A[1]) * k / n]); V.ribbon(l, err ? '#e2434c' : '#35c878', .7); tip(e.clientX, e.clientY, `<b>${i.name ? esc(i.name) : tx(LIFTS[tool.t].n)}</b>${tx`${num(S.mt(i.len))} m, sube ${num(S.mt(i.rise))} m`}<br>${err ? `<span class="neg">${err}</span>` : coste(i.cost)}`); }
  else if (tool.k == 'build' && e.pointerType != 'touch') { spot = p; ghost(e); } else tip(0, 0, '');
}
function ghost(e) { if (!spot) return; const err = S.checkBld(tool.t, spot[0], spot[1]); V.ghost(tool.t, spot[0], spot[1], rot, !err); if (e) tip(e.clientX, e.clientY, `<b>${BLDS[tool.t].n}</b>${err ? `<span class="neg">${err}</span>` : coste(BLDS[tool.t].cost)}`); return err; }
function placeBld() { const err = S.checkBld(tool.t, spot[0], spot[1]); if (err) return refuse(err); S.addBld(tool.t, +spot[0].toFixed(2), +spot[1].toFixed(2), rot); const again = BLDS[tool.t].range; if (again) { spot = null; V.ghost(null); hint(); } else { setTool(null); show(null); } }
const refuse = t => { toast(esc(tx(t)) + '.', 'bad', 3200); sfx('bad'); };
function up(e) {
  if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); if (pinch) { if (!ptr.size) pinch = null; return; } const d = drag; drag = null; if (!d || d.b || e.type == 'pointercancel') { raw = null; return; }
  const p = V.pick(e.clientX, e.clientY);
  if (tool?.k == 'piste') { if (raw) { const pts = S.makePts(raw), err = S.checkPiste(pts), tapped = raw.length < 3; raw = null; V.ribbon(null); $('tip').hidden = true; if (tapped) return; if (err) return refuse(err); const o = S.addPiste(pts); setTool(null); if (!S.linked(o)) toast('Esta pista no empieza junto a la salida de un remonte: nadie llegará a ella.', 'bad', 7000); else if (!S.exits(o)) toast('Esta pista acaba lejos de todo. Pon un remonte al final.', 'bad', 7000); } return; }
  if (tool?.k == 'lift' && p) { if (d.first && dist(p[0], p[1], A[0], A[1]) < 12) return; const i = S.liftInfo(tool.t, A[0], A[1], p[0], p[1]), err = S.checkLift(tool.t, i); if (err) { refuse(err); A = null; V.ribbon(null); $('tip').hidden = true; hint(); return; } S.addLift(tool.t, i); setTool(null); show(null); return; }
  if (d.moved > 6) return;
  if (tool?.k == 'build' && p) { spot = p; if (e.pointerType == 'touch') { ghost(); hint('<button data-h="r">Girar</button><button class="go" data-h="ok">Construir</button>'); } else placeBld(); return; }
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
  if (!playing || typing() || e.ctrlKey || e.metaKey) return; keys[e.code] = 1; if (/Arrow|Space/.test(e.code) && document.activeElement?.type != 'range') e.preventDefault(); if (V.ride) { if (e.code == 'Escape') endRide(); return; } if (e.repeat) return;
  if (e.code == 'Escape') tool ? setTool(null) : show(null); if (e.code == 'Space') setSpeed(speed ? 0 : lastSp); if (e.code == 'KeyR' && tool?.k == 'build') { rot += Math.PI / 4; ghost(); } if (/^Digit[1-8]$/.test(e.code)) openP(DOCK[e.code[5] - 1][0]);
});
addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
let lastSp = 1; function setSpeed(v) { if (v) lastSp = v; speed = v; for (const b of $('speed').children) b.classList.toggle('on', +b.dataset.v == v); }
$('speed').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { setSpeed(+b.dataset.v); b.blur(); } };

/* ---------- Esquiar ---------- */
let back = null; const held = { l: 0, r: 0, b: 0 };
for (const [id, k] of [['kl', 'l'], ['kr', 'r'], ['kb', 'b']]) { $(id).onpointerdown = e => { held[k] = 1; e.target.setPointerCapture(e.pointerId); }; $(id).onpointerup = $(id).onpointercancel = () => held[k] = 0; }
$('kx').onclick = () => endRide();
function ride(p) {
  const k = Math.min(2, p.pts.length >> 2), a = p.pts[k], b = p.pts[k + 2], d = Math.atan2(b[0] - a[0], b[1] - a[1]); back = [speed, C.tx, C.tz, C.td]; setTool(null); show(null); setSpeed(1);
  V.ride = { x: a[0], z: a[1], dir: d, look: d, v: 1.2, lean: 0, p, t: 0, stop: 0, top: 0, fall: 0 }; V.rideIn = true; for (const k of ['top', 'dock', 'goal', 'event', 'season']) $(k).hidden = true; $('ski').hidden = false; $('toasts').style.top = '136px'; $('tags').innerHTML = ''; $('kl').hidden = $('kr').hidden = $('kb').hidden = !touch;
  toast(touch ? 'Gira con las flechas y llega al final de la pista.' : 'Flechas o A y D para girar, abajo para frenar, arriba para remar. Llega al final de la pista.', '', 6000);
}
function endRide(done) {
  const m = V.ride; if (!m) return; V.ride = null; $('ski').hidden = true; $('top').hidden = $('dock').hidden = false; setSpeed(back[0] || 1); C.x = C.tx = m.x; C.z = C.tz = m.z; C.d = 12; C.td = 60; goal(); event();
  if (done) { G.skied++; const o = G.best[m.p.id], rec = !o || m.t < o; if (rec) G.best[m.p.id] = m.t; sfx('star'); toast(`<b>${tx`${dec(m.t)} s en ${esc(m.p.name)}`}</b>${tx`Punta de ${Math.round(m.top * 11)} km/h.`}${rec && o ? ' ' + tx('¡Nuevo récord!') : ''}`, 'big', 9000); }
}
function stepRide(dt) {
  const m = V.ride, L = keys.ArrowLeft || keys.KeyA || held.l, Rr = keys.ArrowRight || keys.KeyD || held.r, br = keys.ArrowDown || keys.KeyS || held.b, push = keys.ArrowUp || keys.KeyW, turn = (L ? 1 : 0) - (Rr ? 1 : 0);
  m.t += dt; if (m.fall > 0) { m.fall -= dt; m.lean = 1.3; if (m.fall <= 0) { m.lean = 0; m.v = .8; } return; }
  m.dir += turn * dt * 2.1 / (1 + m.v * .09); m.lean += (turn * .5 - m.lean) * Math.min(1, dt * 7); let k = m.dir - m.look; m.look += k * Math.min(1, dt * 3.2);
  const g = S.grad(m.x, m.z), s = -(g[0] * Math.sin(m.dir) + g[1] * Math.cos(m.dir)); let on = 99; for (const p of G.pistes) for (const q of p.pts) { const d = dist(q[0], q[1], m.x, m.z); if (d < on) on = d; }
  const off = on > 1.7; m.v += (s * 5.6 - .1 - .05 * m.v * m.v - Math.abs(turn) * m.v * .13 - (off ? m.v * .4 : 0) - (br ? 4 : 0) + (push || m.v < .5 && !br ? Math.max(0, 1.2 - m.v) * 3 : 0)) * dt; m.v = clamp(m.v, 0, 12); m.top = Math.max(m.top, m.v);
  m.x = clamp(m.x + Math.sin(m.dir) * m.v * dt, -S.HALF + 10, S.HALF - 10); m.z = clamp(m.z + Math.cos(m.dir) * m.v * dt, S.Z0 + 10, S.Z1 - 10);
  for (const t of V.treesNear(m.x, m.z)) if (dist(t.x, t.z, m.x, m.z) < .17) { m.fall = 1.3; m.v = 0; m.x += (m.x - t.x) * 1.2 + .05; m.z += (m.z - t.z) * 1.2 + .05; sfx('bad'); }
  $('kmh').textContent = Math.round(m.v * 11); $('skit').textContent = `${dec(m.t)} s · ${tx`${num(S.metres(S.height(m.x, m.z)))} m de altitud`}${off ? ' · ' + tx('fuera de pista') : ''}`;
  const e = m.p.pts[m.p.pts.length - 1]; if (dist(e[0], e[1], m.x, m.z) < 2.2) return endRide(true); if (m.v < .5 && S.alti(m.x, m.z) < 2.5) { m.stop += dt; if (m.stop > 5) endRide(false); } else m.stop = 0;
}

/* ---------- Guardado ---------- */
let db = null, uid = null, cloud = null, busy = false, saveT = 0;
const local = () => { try { return JSON.parse(localStorage.getItem(KEYSAVE)); } catch { return null; } };
function store(far) { if (!playing) return; const s = S.save(); try { localStorage.setItem(KEYSAVE, JSON.stringify(s)); } catch { } if (far && db && !busy) { busy = true; db.doc(`data/users/${uid}/cota-alta`).set({ json: JSON.stringify(s), saved: s.saved }).catch(() => { }).finally(() => busy = false); } }
const newest = () => { const a = local(), b = cloud; return !a ? b : !b ? a : b.saved > a.saved ? b : a; };
function cont() { const s = newest(), b = $('cont'); b.hidden = !s; if (s) b.textContent = s.sum ? tx`Continuar en ${s.name}, obras de verano` : tx`Continuar en ${s.name}, día ${s.day + 1}`; }
addEventListener('visibilitychange', () => { if (document.hidden) store(true); }); addEventListener('pagehide', () => store());

/* ---------- Portada y arranque ---------- */
function load(g) { V.reset = true; S.start(g); V.snow(true); G = S.G; V.sel = null; V.sync(); }
let pickd = 'cerler', mode = 'cero'; const shows = {};
function demo() { // la montaña elegida, ya montada, de fondo en la portada
  playing = false; let g = shows[pickd] ? JSON.parse(shows[pickd]) : S.ready(pickd); shows[pickd] = shows[pickd] || JSON.stringify(g); g.h = 9; S.start(g); S.openSeason(); g = S.G; g.h = 9; g.fc[0] = { ...g.fc[0], k: 'sol', t: -5, s: 0 };
  for (let i = 0; i < 700; i++) S.tick(.06); G = g; V.snow(true); V.reset = true; V.sync(); Object.assign(C, { x: 0, tx: 0, z: -30, tz: -30, d: 330, td: 330, yaw: 0, pitch: .3 });
}
const REAL = {}; const drawMaps = () => { $('maps').innerHTML = Object.entries(S.MAPS).map(([k, m]) => `<button type="button" data-m="${k}" aria-pressed="${k == pickd}"><i style="background-image:url(img/${k}.jpg)"><svg viewBox="0 0 480 480" preserveAspectRatio="xMidYMid slice">${(REAL[k] = REAL[k] || m.real).map(q => `<path d="M${q[2] + 240} ${q[3] + 240}L${q[4] + 240} ${q[5] + 240}"/>`).join('')}</svg></i><span><b>${m.n}</b><small>${tx(m.where)}</small><small>${tx`${num(m.km)} km de pistas`}</small></span></button>`).join(''); };
function choose(k, quiet) { pickd = k; for (const b of $('maps').children) b.setAttribute('aria-pressed', b.dataset.m == k); $('mapd').textContent = tx(S.MAPS[k].d); if (!quiet) { sfx('tap'); $('mapd').textContent += ' ' + tx('Cargando…'); V.load(k).then(() => { if (pickd != k || playing) return; demo(); $('mapd').textContent = tx(S.MAPS[k].d); }, failed); } }
$('maps').onclick = e => { const b = e.target.closest('[data-m]'); if (b && b.dataset.m != pickd) choose(b.dataset.m); };
function title() { store(true); cloud = null; choose(G.map, true); setTool(null); show(null); playing = false; for (const k of ['top', 'dock', 'goal', 'event', 'season']) $(k).hidden = true; $('tags').innerHTML = ''; demo(); $('title').hidden = false; cont(); }
function play(g, intro) {
  load(g); playing = true; $('title').hidden = true; $('top').hidden = $('dock').hidden = false; setSpeed(1); goal(); event(); hud();
  Object.assign(C, { x: 0, z: 0, tx: 0, tz: g.ready ? 20 : 74, d: 300, td: g.ready ? 170 : 90, yaw: 0, pitch: .5 }); store();
}
let sure = null; for (const [id, k] of [['new', 'cero'], ['sand', 'libre'], ['ready', 'lista']]) $(id).onclick = () => {
  if (newest() && sure != k) { sure = k; $('warn').hidden = false; $('warn').textContent = tx('Se borrará la partida guardada. Pulsa otra vez para confirmarlo.'); return; }
  sure = null; $('warn').hidden = true; V.load(pickd).then(() => play(k == 'cero' ? S.fresh(pickd) : k == 'libre' ? S.sandbox(pickd) : S.ready(pickd), true), failed);
};
$('cont').onclick = () => { const g = newest(); V.load(g.map).then(() => play(g), failed); };
const failed = () => { $('warn').hidden = false; $('warn').textContent = tx('No se ha podido cargar la montaña. Comprueba la conexión y vuelve a intentarlo.'); };
function hud() {
  const w = G.sum ? { k: 'sol', t: Math.round(S.temp(S.H0)) } : G.fc[0], n = G.sum ? null : G.fc[1], h = Math.floor(G.h % 24), mi = Math.floor(G.h % 1 * 6) * 10; $('rname').textContent = G.name; if ($('stars')._n != G.stars) { $('stars')._n = G.stars; $('stars').innerHTML = [1, 2, 3, 4, 5].map(i => STAR(i <= G.stars)).join(''); $('stars').setAttribute('aria-label', tx`${G.stars} de 5 estrellas`); }
  $('money').textContent = G.sand ? '∞' : eur(G.money); $('money').className = G.money < 0 ? 'neg' : ''; $('ppl').textContent = G.sum ? tx('Cerrada') : num(G.today | 0) + (innerWidth > 480 ? ' ' + tx(G.today == 1 ? 'visitante' : 'visitantes') : ''); $('rep').textContent = Math.round(G.rep); $('wxn').textContent = tx(G.sum ? 'Verano' : w.k == 'nieve' && !S.falling() ? 'Nublado' : S.WX[w.k].n); $('wxt').textContent = w.t + ' °C'; $('wx').title = n ? `${tx('Mañana')}: ${low(tx(S.WX[n.k].n))}, ${n.t} °C` : '';
  $('clock').textContent = G.sum ? tx`Quedan ${S.left()} sem.` : `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; $('date').textContent = S.date().toLocaleDateString(L10.loc[L10.id], G.sum ? { day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
  const sb = $('season'), np = G.sum ? S.pending().length : 0; sb.hidden = !G.sum || !!V.ride || !!tool; if (G.sum) { const t = `<b>${tx('Obras de verano')}</b>${np ? plural(np, 'obra en marcha', 'obras en marcha') : tx('Nada en marcha')}`; if (sb._t != t) { sb._t = t; sb.firstElementChild.innerHTML = t; } }
  goal(); if (!V.ride) { const gl = $('goal'); $('toasts').style.top = (getComputedStyle(gl).display == 'none' || gl.hidden ? $('top').getBoundingClientRect().bottom : gl.getBoundingClientRect().bottom) + 8 + 'px'; } if (!G.ev && !$('event').hidden) event(); if (panel && panel != 'menu' && !down && !$('sheet').contains(document.activeElement?.tagName == 'INPUT' ? document.activeElement : null)) { if (sel?.kind == 'guest' && sel.o.st == 'out') show(null); else show(panel, true); }
}
function tags() { // carteles de colas y averías
  const o = []; if (!V.ride && !G.sum && C.d < 400) for (const l of G.lifts) { const r = S.R.lift[l.id], t = l.ob ? '' : r.down > 0 ? tx('Averiado') : l.closed ? tx('Cerrado') : r.q.length > 11 ? tx`${r.q.length} en cola` : ''; if (t) { const s = V.screen(l.ax, S.height(l.ax, l.az) + 2.4, l.az); if (s) o.push([t, s, r.down > 0 || r.q.length > 30]); } }
  const el = $('tags'); while (el.children.length > o.length) el.lastChild.remove(); while (el.children.length < o.length) el.append(document.createElement('span')); o.forEach(([t, s, b], i) => { const e = el.children[i]; if (e.textContent != t) e.textContent = t; e.className = b ? 'bad' : ''; e.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-100%)`; });
}
let last = 0, ht = 0;
function advance(dt) {
  let t = dt * (playing ? { 0: 0, 1: .32, 2: .8, 5: 3 }[speed] : .32); if (playing && !V.ride && raw) t = 0; // el tiempo espera mientras dibujas
  while (t > 0) { const s = Math.min(t, .06); S.tick(s); t -= s; }
  if (!playing) { C.yaw = Math.sin(performance.now() / 16000) * .28; if (!G.sum && G.h > 15.5) G.h = 9.5; }
  if (V.ride) stepRide(Math.min(dt, .05)); else if (playing) { const f = dt * C.d * .7, x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); if (x || y) { C.tx = clamp(C.tx + (x * Math.cos(C.yaw) + y * Math.sin(C.yaw)) * f, -LIM, LIM); C.tz = clamp(C.tz + (y * Math.cos(C.yaw) - x * Math.sin(C.yaw)) * f, S.Z0 + 20, S.Z1 - 20); follow = null; } if (keys.KeyQ) C.yaw -= dt * 1.4; if (keys.KeyE) C.yaw += dt * 1.4; if (follow) { C.tx = follow.x; C.tz = follow.z; C.td = Math.min(C.td, 14); } }
  if (dirty) { dirty = false; V.sync(); if (panel) show(panel, true); } if (snowy && performance.now() - painted > 2500) { snowy = false; painted = performance.now(); const q = G.pistes.map(p => p.sec.map(d => Math.min(12, d >> 2))).join(); if (q != psig) { psig = q; V.paint(); } }
  if (playing) { if ((ht += dt) > .4) { ht = 0; hud(); } if ((saveT += dt) > 15) { saveT = 0; store(); } tags(); }
}
function loop(t) { requestAnimationFrame(loop); if (window.HOLD) return; const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; advance(dt); V.frame(dt); }
addEventListener('resize', () => V.size());
$('langs').innerHTML = L10.ids.map(i => `<button type="button" data-l="${i}" lang="${i}">${L10.names[i]}</button>`).join(''); $('langs').onclick = e => { const b = e.target.closest('[data-l]'); if (b) speak(b.dataset.l); }; speak(L10.guess());
window.GAME = { advance, ride, play, select, setSpeed, get G() { return G; } };
function boot(d) {
  try { V.init(cv); } catch (e) { $('load').textContent = tx('Tu navegador no puede mostrar gráficos 3D (WebGL). Prueba con otro o activa la aceleración gráfica.'); return; }
  choose(d?.save?.map || newest()?.map || pickd, true);
  V.load(pickd).then(() => { if (d?.save) { $('load').hidden = true; $('start').hidden = false; play(d.save); } else { demo(); $('load').hidden = true; $('start').hidden = false; cont(); } requestAnimationFrame(loop); document.fonts?.ready.then(() => V.sync()); }, () => $('load').textContent = tx('No se ha podido cargar la montaña. Recarga la página para intentarlo otra vez.'));
}
setTimeout(() => boot({}), 30);
})();
