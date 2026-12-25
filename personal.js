// Personal por edificios: quién trabaja en cada uno, hasta dónde llega y qué pistas se quedan sin servicio. Sin pantalla.
(function (root) {
root.PERSONAL = (S, h) => { // h: lo que sim.js no publica: { tx, say, mood }
const { tx, say, mood } = h, P = {}, { BLDS, STAFF, dist, clamp } = S, PASO = 3; let G, R;
// k: puesto; n: plazas por nivel; r: alcance por nivel en unidades del mapa (0: toda la estación)
const SERV = S.SERV = {
  garaje: { k: 'pisa', n: [3, 6, 10], r: [130, 190, 260] },
  socorro: { k: 'soc', n: [2, 4, 8], r: [130, 190, 260] },
  taller: { k: 'mec', n: [3, 6, 12], r: [0, 0, 0] }
}, DE = P.DE = { pisa: 'garaje', soc: 'socorro', mec: 'taller' };
S.alcance = S.alcance || ((b, lv = b.lv || 1) => SERV[b.t]?.r[lv - 1] || BLDS[b.t]?.range || 0);
S.plazasDe = S.plazasDe || ((b, lv = b.lv || 1) => SERV[b.t]?.n[lv - 1] || 0);
const NOCHE = 300, sirve = b => SERV[b.t] && b.ob?.k != 'nueva', activo = b => sirve(b) && b.n > 0; // una ampliación o un traslado no cortan el servicio; NOCHE: unidades de pista que alisa cada máquina
P.activos = t => G.blds.filter(b => b.t == t && activo(b)); P.casas = t => G.blds.filter(b => b.t == t);
P.abiertas = () => G.pistes.filter(p => !p.ob && !p.closed);
P.tramos = (p, t, casas = P.activos(t)) => { // reparte la pista en grupos según qué edificios llegan a cada tramo: [[edificios], longitud]
  const m = new Map(), n = p.pts.length, q = Math.ceil(n / PASO), v = p.len / q; for (let i = 0; i < q; i++) { const [x, z] = p.pts[Math.min(n - 1, i * PASO + 1)]; let k = '', l = []; casas.forEach((b, j) => { if (dist(x, z, b.x, b.z) < S.alcance(b)) { k += j + ','; l.push(b); } }); const o = m.get(k); if (o) o[1] += v; else m.set(k, [l, v]); }
  if (p.her?.includes(t)) for (const o of m.values()) if (!o[0].length) o[0] = casas; return [...m.values()]; };
const memo = new Map(); P.cubre = (p, t) => { const k = p.id + t; if (!memo.has(k)) memo.set(k, P.tramos(p, t).reduce((a, [l, v]) => a + (l.length ? v : 0), 0) / (p.len || 1)); return memo.get(k); }; // de 0 a 1: parte de la pista con servicio
P.total = (t, casas) => { let a = 0, b = 0; for (const p of P.abiertas()) { b += p.len; a += casas ? P.tramos(p, t, casas).reduce((s, [l, v]) => s + (l.length ? v : 0), 0) : P.cubre(p, t) * p.len; } return b ? a / b : 0; };
P.sin = t => P.abiertas().filter(p => P.cubre(p, t) < .5).sort((a, b) => P.cubre(a, t) - P.cubre(b, t));
P.cuenta = () => { memo.clear(); G.staff = { pisa: 0, soc: 0, mec: 0 }; for (const b of G.blds) if (SERV[b.t]) { b.n = clamp(b.n | 0, 0, S.plazasDe(b)); if (sirve(b)) G.staff[SERV[b.t].k] += b.n; } };
S.contrata = (b, d) => { b.n = clamp((b.n | 0) + d, 0, S.plazasDe(b)); P.cuenta(); };
// Cuánta gente vendría bien en total con la estación de hoy
P.pide = k => k == 'pisa' ? Math.ceil(P.abiertas().reduce((a, p) => a + p.len*S.widthMean(p), 0) / NOCHE) : k == 'mec' ? Math.ceil(G.lifts.length / 2) : Math.ceil(Math.max(0, ...G.hist.slice(-4).map(r => r.v)) / 160);
P.sugiere = (t, x, z, r) => { // plantilla con la que abre un edificio nuevo
  const k = SERV[t].k, max = SERV[t].n[0]; if (k == 'mec') return clamp(P.pide(k) - G.staff.mec, 1, max); if (k == 'soc') return 1;
  let l = 0; const otros = P.activos(t); for (const p of P.abiertas()) for (const [c, v] of P.tramos(p, t, [...otros, { t, x, z, lv: 1 }])) if (c.length == 1 && !c[0].id) l += v*S.widthMean(p); return clamp(Math.ceil(l / NOCHE), 1, max); };
S.checkServ = (t, x, z) => { if (t != 'taller') return; const H = S.HUB; if (dist(x, z, H.x, H.z) < 70 || G.blds.some(b => b.road && dist(x, z, b.x, b.z) < 60) || G.lifts.some(l => dist(x, z, l.ax, l.az) < 50)) return; return tx('El taller tiene que estar cerca de la base de un remonte'); };

S.baseDe = (k, x, z) => { let m = null, u = 1e9; for (const b of P.activos(DE[k])) { const d = dist(b.x, b.z, x, z), r = S.alcance(b); if (d < u && (!r || d < r)) { u = d; m = [b.x, b.z]; } } return m; }; // edificio con personal que cubre ese punto, o null

/* ---------- Trabajo de cada día ---------- */
P.noche = () => { // cada máquina alisa solo lo que tiene a mano; las peores pistas, primero
  const can = new Map(P.activos('garaje').map(b => [b, b.n * NOCHE])); R.groom = []; R.groomJobs = [];
  for (const p of [...G.pistes].sort((a, b) => a.q - b.q)) { if (p.q > 92 || p.closed || p.ob) continue; let f = 0;
    for (const [l, v] of P.tramos(p, 'garaje')) { let q = v*S.widthMean(p); for (const b of [...l].sort((a, c) => can.get(c) - can.get(a))) { const u = Math.min(q, can.get(b)); if (u <= 0) break; can.set(b, can.get(b) - u); q -= u; f += u; const job=R.groomJobs.find(j=>j.b==b.id&&j.p==p.id);if(job)job.len+=u;else R.groomJobs.push({b:b.id,p:p.id,len:u}); } }
    if (f > 0) { p.q = clamp(p.q + 62 * f / (p.len*S.widthMean(p)), 0, 97); R.groom.push(p); } } };
P.herido = g => { // va el puesto que antes llegue
  const l = P.activos('socorro'); let t = 1e9, m; for (const b of l) { const d = dist(b.x, b.z, g.x, g.z); if (d > S.alcance(b) && !g.p?.her?.includes('socorro')) continue; const k = R.guests.filter(o => o.st == 'hurt' && o.puesto == b).length, u = (6 + Math.min(d, 160) * .045) / Math.sqrt(b.n) * (1 + Math.floor(k / b.n)); if (u < t) { t = u; m = b; } }
  g.puesto = m; if (m) { g.t = t; return mood(g, -10, 'Me caí, pero me atendieron'); }
  g.t = 40; mood(g, l.length ? -22 : -35, l.length ? 'Me hice daño y tardaron mucho' : 'Me hice daño y nadie vino'); if (R.warnSoc) return; R.warnSoc = 1;
  say(l.length ? tx`Rescate muy lento en ${g.p?.name || ''}: ningún puesto de socorro llega hasta ahí.` : tx('Alguien se ha hecho daño y no hay puesto de socorro. Construye uno con socorristas.'), 'bad', [g.x, g.z]); };

/* ---------- Partidas de antes: su personal pasa a edificios sin que nadie pierda servicio ---------- */
const hueco = (t, x, z, r = 30) => { for (let q = 0; q < r; q += 2) for (let k = 0; k < (q ? 14 : 1); k++) { const u = +(x + Math.cos(k * .449) * q).toFixed(2), v = +(z + Math.sin(k * .449) * q).toFixed(2); if (!S.checkBld(t, u, v)) return [u, v]; } };
P.reparte = () => { // coloca edificios gratis para el personal que ya había: los menos posibles que cubran las pistas
  const s = { ...G.staff }, caja = G.money, H = S.HUB; G.money = 1e9;
  const pon = (t, x, z, n) => { const q = hueco(t, x, z); if (!q) return; const b = { id: G.nid++, t, x: q[0], z: q[1], a: 0, use: 0, earn: 0, ob: null, n, her: 1, cost: 0, day: G.day }; G.blds.push(b); return b; };
  for (const t in SERV) { const k = SERV[t].k; let n = s[k] | 0; if (!n) continue; const l = P.casas(t).filter(b => b.ob?.k != 'nueva');
    if (t == 'taller') { while (n > 0 && l.length < 8) { const b = pon(t, H.x + 14, H.z + 4, 0); if (!b) break; b.lv = SERV[t].n.findIndex(c => c >= n) + 1 || 3; b.n = Math.min(n, S.plazasDe(b)); n -= b.n; l.push(b); } }
    else { const pts = G.pistes.flatMap(p => p.pts.filter((_, i) => i % 6 == 1)); let rem = pts; const quita = b => rem = rem.filter(q => dist(...q, b.x, b.z) >= S.alcance(b)); for (const b of l) { b.lv = 3; quita(b); }
      const sit = [[H.x - 16, H.z + 4], ...G.lifts.flatMap(o => [[o.ax, o.az], [o.bx, o.bz]])], R3 = SERV[t].r[2] - 20;
      while (l.length < Math.min(n, 6) && (!l.length || rem.length > pts.length * .02)) { let m, v = -1; for (const c of sit) { if (c.no) continue; const u = rem.reduce((a, q) => a + (dist(...q, ...c) < R3), 0) + (c == sit[0] ? .5 : 0); if (u > v) { v = u; m = c; } } if (!m || l.length && v < 1) break; const b = pon(t, ...m, 0); m.no = 1; if (!b) continue; b.lv = 3; quita(b); l.push(b); }
      if (!l.length) continue; for (const b of l) { b.n = n > 0 ? 1 : 0; n--; } // el nivel baja al menor que sigue llegando a lo suyo
      const cerca = new Map(l.map(b => [b, []])); for (const q of pts) { let m, d = 1e9; for (const b of l) { const u = dist(...q, b.x, b.z); if (u < d) { d = u; m = b; } } cerca.get(m).push(d); }
      const peso = b => cerca.get(b).length + 1; for (; n > 0; n--) { const b = l.filter(b => b.n < SERV[t].n[2]).sort((a, c) => (a.n + 1) / peso(a) - (c.n + 1) / peso(c))[0]; if (!b) break; b.n++; }
      for (const b of l) { const far = Math.max(0, ...cerca.get(b).filter(d => d < SERV[t].r[2])); b.lv = [1, 2, 3].find(v => SERV[t].r[v - 1] > far && SERV[t].n[v - 1] >= b.n) || 3; } } }
  G.money = caja; S.rebuild(); for (const p of G.pistes) { const f = Object.keys(DE).filter(k => k != 'mec' && s[k] && P.cubre(p, DE[k]) < .995).map(k => DE[k]); if (f.length) p.her = f; } P.cuenta(); };
P.start = (g, r) => { G = g; R = r; if (!g.per) { g.nper = 1; g.staff = g.staff || { pisa: 1, soc: 0, mec: 0 }; } };
P.alta = () => { if (!G.nper) return; delete G.nper; if (G.ready && !G.pistes.length) return; G.per = 1; const viejo = G.pistes.length || G.visitors; P.reparte(); if (viejo && !G.ready) S.on('personal'); };
return P; };

// Paneles del personal: reciben de ui.js las piezas con las que se dibujan los demás
root.PERSONALUI = ({ S, V, tx, num, eur, esc, kv, bar, head }) => {
  const U = { k: 'pisa' }, P = S.PER, { BLDS, STAFF, SERV, mt } = S, pc = v => Math.round(v * 100) + ' %', km = v => (mt(v) / 1000).toLocaleString(S.loc(), { maximumFractionDigits: 1 }), G = () => S.G;
  const FALTA = { pisa: 'Sin pisapistas', soc: 'Lejos del socorro' };
  const paso = b => `<div class="step"><div><b>${tx(STAFF[SERV[b.t].k].n)}</b><small>${tx`${b.n} de ${S.plazasDe(b)} plazas`}${G().sand ? '' : `. ${tx`${STAFF[SERV[b.t].k].w} € por semana`}`}</small></div><div><button data-a="contrata" data-id="${b.id}" data-n="-1" aria-label="${tx('Despedir')}" ${b.n ? '' : 'disabled'}>−</button><output>${b.n}</output><button data-a="contrata" data-id="${b.id}" data-n="1" aria-label="${tx('Contratar')}" ${b.n < S.plazasDe(b) ? '' : 'disabled'}>+</button></div></div>`;
  const lejos = k => { const l = P.sin(P.DE[k]); return l.length ? `<h3>${tx(FALTA[k])}</h3>` + l.slice(0, 6).map(p => `<button class="line" data-a="go" data-k="pistes" data-id="${p.id}"><span><span class="dot" style="background:${S.DIFF[p.diff].color}"></span>${esc(p.name)}</span><small>${tx`${pc(P.cubre(p, P.DE[k]))} con servicio`}</small></button>`).join('') + (l.length > 6 ? `<p>${tx`Y ${l.length - 6} pistas más.`}</p>` : '') : ''; };
  const carga = k => { const n = G().staff[k], q = P.pide(k); return `<p class="${n < q ? 'neg' : ''}">` + (k == 'pisa' ? tx`Cada noche alisan hasta ${km(n * 300)} km. Tus pistas suman ${km(q ? P.abiertas().reduce((a, p) => a + p.len*S.widthMean(p), 0) : 0)} km.` : k == 'mec' ? tx`Mantienen al día ${num(n * 2)} remontes. Tienes ${num(G().lifts.length)}.` : tx`Recomendados para la gente que viene: ${num(Math.max(1, q))}.`) + '</p>'; };
  U.panel = () => { const k = U.k, t = P.DE[k], l = P.casas(t), c = P.total(t);
    return head('Personal') + `<div class="tabs">${Object.entries(STAFF).map(([q, o]) => `<button data-a="puesto" data-k="${q}" class="${q == k ? 'on' : ''}">${tx(o.n)}</button>`).join('')}</div><p>${tx(STAFF[k].d)}</p>` + (l.length ? carga(k) : '')
      + (k != 'mec' && P.abiertas().length ? kv('Pistas con servicio', pc(c)) + bar(c * 100, 1) + `<div class="row tight"><button data-a="zona">${tx('Ver las zonas en el mapa')}</button></div>` : '')
      + (l.length ? l.map(b => `<div class="casa"><button class="line" data-a="go" data-k="blds" data-id="${b.id}"><span>${tx(BLDS[t].n)}</span><small>${b.ob?.k == 'nueva' ? tx('En obras') : (S.NIVEL ? tx(S.NIVEL[b.lv || 1]) : tx`Nivel ${b.lv || 1}`) + (S.alcance(b) ? ', ' + tx`llega a ${num(mt(S.alcance(b)))} m` : '')}</small></button>${b.ob?.k == 'nueva' ? '' : paso(b)}</div>`).join('') : `<p class="neg">${tx(k == 'pisa' ? 'No tienes garaje: nadie alisa las pistas por la noche.' : k == 'soc' ? 'No tienes puesto de socorro: nadie atiende a los heridos.' : 'No tienes taller: los remontes se estropean más y tardan en arreglarse.')}</p>`)
      + `<div class="row"><button class="${l.length && c > .98 ? '' : 'go'}" data-a="tool" data-k="build" data-t="${t}">${tx(BLDS[t].n)}: ${G().sand ? tx('Gratis') : eur(BLDS[t].cost)}</button></div>` + (k == 'mec' ? '' : lejos(k)); };
  U.ficha = b => SERV[b.t] ? (b.ob?.k == 'nueva' ? '' : paso(b)) + (S.alcance(b) ? kv('Alcance', num(mt(S.alcance(b))) + ' m') + kv('Pistas con servicio', pc(P.total(b.t))) + bar(P.total(b.t) * 100, 1) : kv('Alcance', 'Toda la estación')) : '';
  U.pista = p => p.ob ? '' : ['garaje', 'socorro'].map(t => { const c = P.cubre(p, t); return kv(t == 'garaje' ? 'Con pisapistas' : 'Con socorro cerca', c < .5 ? `<b class="neg">${pc(c)}</b>` : pc(c)); }).join('');
  U.coloca = (t, x, z, mv) => { // al colocar: cuánto cubriría la estación con este edificio
    if (!S.alcance({ t }) || !SERV[t] || !P.abiertas().length) return ''; const l = P.activos(t).filter(b => b != mv), a = P.total(t, l), b = P.total(t, [...l, { t, x, z, lv: mv?.lv || 1 }]); return `<p class="${b > a + .005 ? 'pos' : ''}">${tx`Pistas con servicio: ${pc(b)}. Sin él, ${pc(a)}.`}</p>`; };
  U.zona = (tool, pts, panel, sel) => { // qué zonas se pintan sobre la montaña
    const t = tool ? tool.k == 'build' && tool.t : panel == 'staff' || U.ver ? P.DE[U.k] : panel == 'sel' && sel?.kind == 'blds' && sel.o.t; if (!SERV[t] || !S.alcance({ t })) return V.zonas(null);
    const l = P.activos(t).filter(b => b != tool?.mv); V.zonas(t, l, tool && pts[0] ? { t, x: pts[0][0], z: pts[0][1], lv: tool.mv?.lv || 1 } : null); };
  U.centro = () => { const q = [...P.abiertas().flatMap(p => p.pts.filter((_, i) => i % 9 == 0)), [S.HUB.x, S.HUB.z]], x = q.map(a => a[0]), z = q.map(a => a[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...z), d = Math.max(...z); return [(a + b) / 2, (c + d) / 2, Math.min(560, Math.max(120, Math.max(b - a, d - c) * (innerWidth < innerHeight ? 1.9 : 1.3)))]; };
  return U; };
})(typeof window != 'undefined' ? window : globalThis);
if (typeof module != 'undefined') module.exports = globalThis.PERSONAL;
