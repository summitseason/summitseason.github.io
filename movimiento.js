// Lo que se ve moverse va a su ritmo realista aunque la semana pase deprisa. sim.js lleva las cuentas con su reloj;
// aquí cada remonte, esquiador, peatón y coche tiene una copia para la vista que avanza a la velocidad de siempre.
window.MOV = (() => {
'use strict';
const S = SIM, { dist, clamp, height, LIFTS } = S, M = { dt: 0, gente: [], coches: [] };
const PIE = 6.4, DESLIZA = 9.5, ESQUI = [8.6, 14, 18, 21.5], CAM = S.CAM;
let G, R, D, cam, cerca, dir = null, W = new Map(), lif = {}, esq = [], tgt = {}, occ = {}, sueltos = [], dia = -1, t0 = 0, listo = 0, plano = 0, cupo = 0;
M.paso = V => M.dt += V; // lo llama ui.js con el tiempo de movimiento de cada imagen
const lejos = (x, y, z) => { if (listo < 1) return true; const a = x - cam.position.x, b = y - cam.position.y, c = z - cam.position.z, l = Math.hypot(a, b, c); return l > cerca || (a * dir.x + b * dir.y + c * dir.z) / l < .7; }; // aparece y desaparece gente solo donde no se nota
const copia = (g, o) => Object.assign(Object.create(g), { g }, o);
const fin = e => { e.fin = 1; if (e.g.vis == e) e.g.vis = null; };

/* ---------- Remontes ---------- */
function remonte(l) {
  const r = R.lift[l.id], T = LIFTS[l.t]; if (!r) return; let v = lif[l.id];
  if (v && v.r != r && v.car.length == r.n) v.r = r; // al rehacer la red, el mismo remonte sigue como estaba
  if (!v || v.r != r) v = lif[l.id] = { r, ph: r.ph, w: 0, car: Array.from({ length: r.n }, () => []), ok: [] };
  let n = 0; for (const c of r.car) n += c.length; const real = clamp(n / Math.max(1, T.cap * r.n / 2), 0, 1); occ[l.id] = listo < 1 ? real : (occ[l.id] || 0) + (real - (occ[l.id] || 0)) * Math.min(1, D * .8);
  const pool = n ? r.car.flat() : r.q, abre = !S.off(l) && !l.ob && G.h < 16.8 && pool.length > 0, L2 = r.L * 2, sp = L2 / r.n;
  const carga = c => { c.length = 0; if (!abre) return; const k = Math.min(T.cap, Math.floor(occ[l.id] * T.cap + Math.random())); for (let i = 0; i < k; i++) c.push(copia(pool[Math.random() * pool.length | 0], { x: l.ax, z: l.az })); };
  let llenas = 0;
  for (let i = 0; i < r.n; i++) { const d = (v.ph + i * sp) % L2, up = d < r.L, c = v.car[i]; // las que nadie está mirando se ponen al día de golpe
    if (up && (!v.ok[i] && abre && n || G.h > 17.5 && c.length || listo < 1)) { const f = d / r.L, x = l.ax + (l.bx - l.ax) * f, z = l.az + (l.bz - l.az) * f; if (G.h > 20.5 || lejos(x, height(x, z) + 3, z)) { if (G.h > 17.5) c.forEach(fin), c.length = 0; else carga(c); v.ok[i] = 1; } }
    llenas += c.length; }
  const noche = G.h > S.CLOSE + .2; let vel = T.sp / (T.rit || 1) * S.vel(l) * (G.fc[0]?.k == 'ventisca' ? T.wind : 1);
  if (r.down > 0 || l.ob || G.sum || S.off(l) && !llenas) vel = 0; else if (noche && !llenas) vel = G.h > 18.8 && G.h < 23.5 && G.noc?.mec.includes(l.id) ? vel * .3 : 0;
  if (v.w > 0) { v.w -= D * S.vel(l); return; }
  const paso = vel * D; if (!paso) return;
  for (let i = 0; i < r.n; i++) { const d0 = (v.ph + i * sp) % L2, d1 = d0 + paso, c = v.car[i];
    if (d0 < r.L && d1 >= r.L) { for (const e of c) { fin(e); if (G.h < 18.5) baja(l, r, e.g); } c.length = 0; v.ok[i] = 0; }
    if (d1 >= L2) { v.ok[i] = 1; carga(c); if (T.dwell) v.w = T.dwell * (T.rit || 1); } }
  v.ph = (v.ph + paso) % L2;
}
M.fase = l => { const r = S.R.lift[l.id], v = lif[l.id]; return v && v.r == r ? v.ph : r.ph; };
const NADIE = [];
M.car = (l, i) => { const v = lif[l.id]; return v && v.r == S.R.lift[l.id] && v.car[i] || NADIE; };

/* ---------- Esquiadores ---------- */
const nace = (g, p, i) => { const e = copia(g, { st: 'ski', p, s: i * 2, v: 3, lane: (Math.random() - .5) * 1.1, w: Math.random() * 6, x: p.pts[0][0], z: p.pts[0][1], dir: 0, ent: 1, paso: null, hx: 0, hz: 0 }); esq.push(e); tgt[p.id] && tgt[p.id].v++; return e; };
function baja(l, r, g) { // al llegar arriba sale esquiando por una de las pistas que nacen ahí
  const c = r.out.filter(o => S.openP(o.p) && tgt[o.p.id] && tgt[o.p.id].v < tgt[o.p.id].n * 1.5 + 2); if (c.length) { const o = c[Math.random() * c.length | 0], e = nace(g, o.p, o.i); e.x = l.bx; e.z = l.bz; e.dir = Math.atan2(l.bx - l.ax, l.bz - l.az); e.ent = 0; e.paso = o.p.pts[o.i]; }
}
function esquia(e) {
  if (e.paso) { const f = anda(e, ...e.paso); e.st = e.des ? 'ski' : 'walk'; if (f > .3) return; e.paso = null; e.st = 'ski'; e.v = e.des ? 6 : 3; e.ent = 0; const [x, z] = e.p.pts[Math.min(e.p.pts.length - 1, Math.floor(e.s / 2))]; e.hx = e.x - x; e.hz = e.z - z; } // del remonte a la pista, o de una pista a otra, sin saltos
  const pts = e.p.pts, last = pts.length - 1, i = Math.min(last - 1, Math.floor(e.s / 2)), f = clamp(e.s / 2 - i, 0, 1), a = pts[i], b = pts[i + 1];
  const s = (height(a[0], a[1]) - height(b[0], b[1])) / 2, want = ESQUI[e.skill] * clamp(.55 + s * 1.3, .45, 1.45);
  e.v += (want - e.v) * Math.min(1, D * 1.5); e.s += e.v * D; e.w += D * (1.6 + e.v * .16);
  const tx = (b[0] - a[0]) / 2, tz = (b[1] - a[1]) / 2, off = (e.lane + Math.sin(e.w) * (e.skill == 0 ? .6 : .45)) * (e.ent = Math.min(1, e.ent + D * 1.2));
  e.x = a[0] + (b[0] - a[0]) * f - tz * off + e.hx * (1 - e.ent); e.z = a[1] + (b[1] - a[1]) * f + tx * off + e.hz * (1 - e.ent); e.dir = Math.atan2(tx, tz) - Math.cos(e.w) * .55;
  if (e.s < last * 2) return;
  let l, m = 1e9, sb = 0; for (const q of G.lifts) if (!S.off(q)) { const d = dist(q.ax, q.az, e.x, e.z); if (d > 120) continue; const u = CAM.sube(e.x, e.z, q.ax, q.az), k = d + u * 12; if (k < m) { m = k; l = q; sb = u; } } if (sb > CAM.DURO && R.lift[l.id]?.llega) l = null;
  const c = R.pj[e.p.id]?.end.filter(o => S.openP(o.p) && o.up <= CAM.SUBE) || []; if (c.length && (m > 28 || Math.random() < .4)) { const o = c[Math.random() * c.length | 0]; e.p = o.p; e.s = o.i * 2; e.paso = o.p.pts[o.i]; return; }
  e.st = 'walk'; e.acaba = 1; e.gear = true; [e.tx, e.tz] = l && G.h < 16.8 ? [l.ax, l.az] : [S.HUB.x, S.HUB.z]; sueltos.push(e); // se quita los esquís y va a la cola o a la plaza
}
function esquiadores() {
  const real = {}; for (const g of R.guests) if (g.st == 'ski') (real[g.p.id] ||= []).push(g);
  for (const p of G.pistes) { const t = tgt[p.id] ||= { n: 0, v: 0 }, q = (real[p.id]?.length || 0) * 1.5; t.n = listo < 1 ? q : t.n + (q - t.n) * Math.min(1, D * .8); t.v = 0; }
  for (const e of esq) if (tgt[e.p.id]) tgt[e.p.id].v++;
  for (const p of G.pistes) { const t = tgt[p.id], g = real[p.id]; if (!g || G.h > 17.5) continue; let k = listo < 1 ? 60 : 2;
    while (k-- > 0 && t.v < Math.floor(t.n)) { const i = Math.random() * (p.pts.length - 2) | 0, [x, z] = p.pts[i]; if (!lejos(x, height(x, z), z)) continue; const e = nace(g[Math.random() * g.length | 0], p, i); e.x = x; e.z = z; e.v = 8; } }
  esq = esq.filter(e => { const t = tgt[e.p.id]; if (!G.pistes.includes(e.p) || G.h > 21 || (G.h > 17.5 || t.v > t.n * 1.5 + 3) && lejos(e.x, height(e.x, e.z), e.z)) { if (t) t.v--; fin(e); return false; } esquia(e); return !e.acaba; });
}

/* ---------- A pie ---------- */
function refugio(e, x, z) { // si entre medias hay una montaña, no la sube: va a la estación de remonte más a mano y allí entra
  if (dist(e.x, e.z, x, z) < 40 || CAM.sube(e.x, e.z, x, z) <= CAM.DURO) return null; let o = null, m = 1e9; for (const l of G.lifts) if (!l.ob) for (const [a, b] of [[l.ax, l.az], [l.bx, l.bz]]) { const d = dist(a, b, e.x, e.z); if (d < 160) { const k = d + 12 * CAM.sube(e.x, e.z, a, b); if (k < m) { m = k; o = [a, b]; } } } return o;
}
function anda(e, x, z) { // hacia su sitio rodeando lo que haya en medio; devuelve lo que le falta. Cuesta abajo y con esquís, se desliza; cuesta arriba, va a pie y más despacio
  if (!e.ruta || Math.abs(e.rx - x) + Math.abs(e.rz - z) > .9 || e.plano != plano) { if (cupo > 0 || !e.ruta) { cupo--; const r = refugio(e, x, z); e.oculta = false; e.refugio = !!r; e.ruta = CAM.ruta(e.x, e.z, ...(r || [x, z])) || [r || [x, z]]; e.k = 0; e.rx = x; e.rz = z; e.plano = plano; } }
  else if (!e.refugio && (e.rx != x || e.rz != z)) { const u = e.ruta[e.ruta.length - 1], v = CAM.sal(x, z); if (dist(...u, ...v) > 1) e.ruta = null; else { e.rx = x; e.rz = z; e.ruta = [...e.ruta.slice(0, -1), v]; e.k = Math.min(e.k, e.ruta.length - 1); } }
  if (!e.ruta) return dist(e.x, e.z, x, z);
  let falta = 0, a = e.x, b = e.z; for (let i = e.k; i < e.ruta.length; i++) { falta += dist(a, b, ...e.ruta[i]); [a, b] = e.ruta[i]; } if (falta < .02 || !D) return falta;
  const p = e.ruta[Math.min(e.k, e.ruta.length - 1)], l = dist(e.x, e.z, ...p) || 1, o = Math.min(l, .8), cu = (height(e.x + (p[0] - e.x) / l * o, e.z + (p[1] - e.z) / l * o) - height(e.x, e.z)) / o;
  e.des = e.gear !== false && (e.des ? cu < .03 && falta > .6 : cu < -.07 && falta > 4); if (e.des) e.w = (e.w || 0) + D * 2.4;
  const quiere = e.des ? DESLIZA * clamp(.6 - cu * 1.6, .6, 1.4) : PIE * clamp(1 - 1.5 * cu, .4, 1); e.vp = (e.vp || PIE) + (quiere - (e.vp || PIE)) * Math.min(1, D * 3); let v = e.vp * D; falta = Math.max(0, falta - v);
  while (e.k < e.ruta.length) { const [qx, qz] = e.ruta[e.k], dx = qx - e.x, dz = qz - e.z, d = Math.hypot(dx, dz); if (d > .03) { let g = Math.atan2(dx, dz) - e.dir; g = Math.atan2(Math.sin(g), Math.cos(g)); e.dir += g * Math.min(1, D * 9); } if (d > v) { e.x += dx / d * v; e.z += dz / d * v; break; } e.x = qx; e.z = qz; v -= d; e.k++; }
  return falta;
}
const PIES = { walk: 1, queue: 1, think: 1, hurt: 1, stop: 1, home: 1 }, nuevo = (g, x, z) => { [x, z] = CAM.sal(x, z); return copia(g, { x, z, dir: g.dir, ruta: null, des: false, vp: PIE, w: g.w }); };
function peatones() {
  const vivos = new Set(R.guests);
  for (const [g, e] of W) if (!vivos.has(g) || !PIES[g.st]) { W.delete(g); e.leave = g.leave; e.gear = g.gear; e.tx = e.rx ?? e.x; e.tz = e.rz ?? e.z; sueltos.push(e); }
  for (const g of R.guests) { if (!PIES[g.st]) continue; let e = W.get(g);
    if (e && e.oculta) { if (g.st == 'walk' && Math.abs(e.rx - g.tx) + Math.abs(e.rz - g.tz) < .9) continue; fin(e); W.delete(g); e = null; } // ya se fue en remonte
    if (!e) { if (g.car && !g.leave) { const c = autos.get(g.car); if (c && c.st == 'in') continue; } e = nuevo(g, g.x, g.z); W.set(g, e); } // no sale del coche hasta que se le ve aparcar
    if (g.st == 'hurt') { e.x = g.x; e.z = g.z; e.st = 'hurt'; e.ruta = null; continue; }
    const d = dist(e.x, e.z, g.x, g.z); if (d > 30 && !e.refugio) { if (lejos(e.x, height(e.x, e.z), e.z) && lejos(g.x, height(g.x, g.z), g.z)) { [e.x, e.z] = CAM.sal(g.x, g.z); e.ruta = null; } else if (d > 90) { e.tx = e.rx ?? e.x; e.tz = e.rz ?? e.z; sueltos.push(e); W.set(g, nuevo(g, g.x, g.z)); continue; } }
    const va = g.st == 'walk', f = va ? anda(e, g.tx, g.tz) : anda(e, g.x, g.z); if (f > (va ? .02 : .5)) e.st = e.des ? 'ski' : 'walk'; else if (e.refugio) e.oculta = true; else { e.st = va ? 'think' : g.st; e.des = false; if (!va) { let k = g.dir - e.dir; k = Math.atan2(Math.sin(k), Math.cos(k)); e.dir += k * Math.min(1, D * 8); } } }
  sueltos = sueltos.filter(e => { if (listo < 1 || G.h > 22 || lejos(e.x, height(e.x, e.z), e.z) || anda(e, e.tx, e.tz) < .1) { fin(e); return false; } e.st = e.des ? 'ski' : 'walk'; return true; });
}

/* ---------- Paseo de noche: gente por las calles del pueblo mientras los locales están abiertos ---------- */
let noct = [], molde = [];
function paseo() {
  if (R.guests.length > 20) molde = R.guests.slice(0, 40); const h = G.h; if (h < 17 && noct.length) noct = [];
  const calles = [S.CALLE, S.ATRAS], bares = G.blds.filter(b => !b.ob && S.enPueblo(b)).length, tope = h < 17 || !molde.length ? 0 : Math.min(34, 8 + G.stars * 3 + bares * 3) * (h < 20 ? (h - 17) / 3 : h < 24 ? 1 : clamp(1 - (h - 24) / 2.5, .08, 1));
  for (let k = listo < 1 ? 40 : 1; k-- > 0 && noct.length < Math.floor(tope);) { const c = calles[Math.random() < .7 ? 0 : 1], x = c.a + 2 + Math.random() * (c.b - c.a - 4), l = Math.random() < .5 ? -1 : 1, z = c.at(x) + l * 1.13; if (!lejos(x, height(x, z), z) && Math.random() < .97) continue; noct.push(copia(molde[Math.random() * molde.length | 0], { x, z, c, l, v: (Math.random() < .5 ? -1 : 1) * (2.6 + Math.random() * 2), st: 'walk', gear: false, leave: false, noct: 1, w: 0, dir: 0 })); }
  noct = noct.filter((e, i) => { if (i >= tope && (h > 26 || lejos(e.x, height(e.x, e.z), e.z))) return false;
    if (e.w > 0) { e.w -= D; e.st = 'stop'; return true; } e.st = 'walk'; const x = e.x + e.v * D; if (x < e.c.a + 1 || x > e.c.b - 1) { e.v = -e.v; return true; } if (Math.random() < D * .05) e.w = 1 + Math.random() * 4; // se para a mirar un escaparate
    const z = e.c.at(x) + e.l * 1.13; e.dir = Math.atan2(x - e.x, z - e.z); e.x = x; e.z = z; return true; });
}

/* ---------- Coches ---------- */
let autos = new Map(); const plz = c => { const [x, z] = S.slot(c.lot, c.i); return [x, height(x, z), z]; };
const largo = p => p.reduce((a, q, i) => i ? a + dist(q[0], q[1], p[i - 1][0], p[i - 1][1]) : 0, 0);
function pon(c) { let d = c.s; const atras = c.st == 'out' && !c.bus && d < c.sale ? Math.PI : 0; for (let i = 1; i < c.path.length; i++) { const [ax, az] = c.path[i - 1], [bx, bz] = c.path[i], l = dist(ax, az, bx, bz); if (d <= l) { const f = d / (l || 1); let k = Math.atan2(bx - ax, bz - az) + atras - c.dir; k = Math.atan2(Math.sin(k), Math.cos(k)); c.dir += k * Math.min(1, D * 60 * .35 + .02); c.x = ax + (bx - ax) * f; c.z = az + (bz - az) * f; const lat = Math.abs(c.z - S.ATRAS.at(c.x)) < .5 && c.x > S.ATRAS.a - 1 && c.x < S.ATRAS.b + 1 && S.roadD(c.x, c.z) > 1.2 ? .05 : Math.abs(c.z - S.CALLE.at(c.x)) < .6 || S.roadD(c.x, c.z) < 1 ? .36 : c.bus || (c.st == 'in' ? c.L - c.s : c.s) < 1.5 ? 0 : .26; c.lat += (lat - c.lat) * Math.min(1, D * 4); return true; } d -= l; } return false; }
function aparca(c) { c.st = 'park'; c.lat = 0; [c.x, c.z] = S.slot(c.lot, c.i); c.dir = c.end + Math.PI; c.t = 0; }
function coches() {
  for (const q of R.cars) if (!autos.has(q)) { const ida = q.st == 'out' ? [...q.path].reverse() : q.path, L = largo(ida), c = { q, bus: q.bus, lot: q.lot, i: q.i, end: q.end, col: q.col, ida, path: ida, L, rl: Math.min(ida.road || 0, L), s: listo < 1 ? q.s : 0, st: 'in', dir: q.dir, x: q.x, z: q.z, v: 20, t: 0, lat: .36, sale: 0 };
    if (q.st == 'out') { if (listo >= 1) continue; c.path = q.path; c.st = 'out'; } autos.set(q, c); if (q.st == 'park') aparca(c); else if (q.st == 'stop') { c.st = 'stop'; c.s = L; pon(c); } }
  const todos = [...autos.values()], via = c => c.st == 'in' ? c.s < c.rl - 2 : c.st == 'out' && c.s > c.L - c.rl + 3;
  for (const c of todos) { const vuelve = c.q.st == 'out' || c.q.st == 'gone' || !R.cars.includes(c.q);
    if (c.st == 'park' || c.st == 'stop') { c.t += D; if (vuelve && c.t > (c.bus ? 6 : 2)) { c.path = c.q.st == 'out' && !c.bus && c.q.path.length > 1 ? c.q.path : [...c.ida].reverse(); c.L = largo(c.path); c.sale = dist(...c.path[0], ...c.path[1]); c.v = 1; c.s = 0; c.st = 'out'; } continue; }
    const r = via(c), far = c.st == 'in' ? c.rl - c.s : c.s - (c.L - c.rl), gap = c.bus ? 3 : 1.6, sx = Math.sin(c.dir), cz = Math.cos(c.dir); let de = null, cerca = 9; if (c.st == 'in' || c.s > c.sale) for (const o of todos) if (o != c && (o.st == 'in' || o.st == 'out')) { const x = o.x - c.x, z = o.z - c.z, d = Math.hypot(x, z); if (d < cerca && d < Math.max(gap, o.bus ? 3 : 0) * (1 + c.v * .03) && x * sx + z * cz > d * .75 && Math.sin(o.dir) * sx + Math.cos(o.dir) * cz > .3) { de = o; cerca = d; } }
    if (de && c.v < .4) { if ((c.esp = (c.esp || 0) + D) > 1.6) { c.esp = -.8; } } else if (!de) c.esp = 0; if (c.esp < 0) { de = null; c.esp = Math.min(0, c.esp + D); } // quien lleva un rato parado se abre paso despacio
    const plaza = c.st == 'in' ? c.L - c.s : c.s; c.v += ((c.esp < 0 ? 3 : de ? cerca < (c.bus || de.bus ? 2 : 1.25) ? 0 : de.v * .85 : r ? clamp(9 + far * .25, 10, 36) : plaza < 4 ? 4.5 : 9.5) - c.v) * Math.min(1, D * (de ? 9 : 2)); const antes = c.s; c.s += c.v * D; if (D && lejos(c.x, height(c.x, c.z), c.z)) { if (c.st == 'out' || vuelve) { if (c.s > 4 || vuelve) { autos.delete(c.q); continue; } } else if (!c.bus && lejos(...plz(c))) { aparca(c); continue; } else if (c.s < c.L - 25) { c.s = Math.min(c.L - 25, c.s + 40 * D * 8); pon(c); if (todos.some(o => o != c && o.st == 'in' && o.s > antes && dist(o.x, o.z, c.x, c.z) < 1.7)) c.s = antes; } } // por donde nadie mira, el viaje se acorta
    if (pon(c)) continue;
    if (c.st == 'out') autos.delete(c.q); else if (c.bus) { c.st = 'stop'; c.t = 0; } else aparca(c); }
  M.coches = [...autos.values()];
}

/* ---------- Cada imagen ---------- */
M.sigue = (camara, ve) => {
  G = S.G; R = S.R; cam = camara; cerca = ve; D = Math.min(M.dt, .2); M.dt = 0; dir ||= cam.position.clone(); cam.getWorldDirection(dir);
  if (M.G != G || M.R != R || Math.abs(G.t - t0) > 6 || G.day != dia) { if (M.G != G || M.R != R || Math.abs(G.t - t0) > 6) { lif = {}; autos = new Map(); } for (const e of esq) fin(e); if (M.G != G) { noct = []; molde = []; } W = new Map(); esq = []; sueltos = []; tgt = {}; for (const [q, c] of autos) if (c.st != 'out') autos.delete(q); M.G = G; M.R = R; for (const id in lif) lif[id].ok = []; dia = G.day; listo = 0; } t0 = G.t; // partida nueva o salto de tiempo: todo en su sitio de golpe
  if (!D && listo && !G.sum) return; // en pausa, todo quieto
  if (G.sum) { M.gente = []; M.coches = []; lif = {}; return; }
  plano = CAM.mira(); CAM.vale = true; cupo = 14; coches(); esquiadores(); for (const l of G.lifts) remonte(l); peatones(); paseo(); CAM.vale = false; listo = 1; M.gente = [...[...W.values()].filter(e => !e.oculta), ...esq, ...sueltos, ...noct];
};
M.cada = f => { for (const e of M.gente) if (!e.noct) f(e); for (const id in lif) for (const c of lif[id].car) for (const e of c) f(e); };
return M;
})();
