// Cruces a distinto nivel: donde una pista (o un arrastre) coincide con una carretera, la carretera pasa por debajo en un túnel corto y la nieve queda entera.
// Los túneles no se guardan: salen siempre de las carreteras y las pistas que haya. Se carga antes de sim.js.
(function (root) {
const HONDO = 1.05, RAMPA = 11, BOCA = 2.3, LARGO = 24, LIBRE = 7; // lo que baja la calzada, en cuánto baja, margen a cada lado de la pista, túnel más largo y lo que debe quedar al aire junto al aparcamiento
root.CARRETERAS = (S, e) => {
  const { tx, dist, segDist, height, HM, RD, N, HALF, Z0, Z1, smooth, clamp, ROAD, LIFTS, BLDS, even, slope, grad, obras, HUB, CALLE, ATRAS } = e, C = { HONDO, BOCA };
  const ancho = (p,i) => 1.9*S.widthAt(p,i), obsP = p => p.pts.slice(1).map((b,i)=>({l:[p.pts[i],b],w:Math.max(ancho(p,i),ancho(p,i+1))})), largos = r => { const s = [0]; for (let i = 1; i < r.length; i++) s.push(s[i - 1] + dist(...r[i], ...r[i - 1])); return s; };
  const G = () => S.G, planeada = p => p.ob && p.ob.plan;
  C.obstaculos = () => [...G().pistes.filter(p => !planeada(p)).flatMap(obsP), ...G().lifts.filter(l => !planeada(l) && LIFTS[l.t].cls == 'suelo').map(l => ({ l: [[l.ax, l.az], [l.bx, l.bz]], w: 1.2 }))];
  // rejilla con los tramos de pista, para no comparar todo con todo
  const Q = 8, clave = (i, j) => i * 4096 + j, rejilla = obs => { const m = new Map(); for (const o of obs) for (let k = 1; k < o.l.length; k++) { const a = o.l[k - 1], b = o.l[k], w = o.w + 1, t = [...a, ...b, o.w]; for (let i = Math.floor((Math.min(a[0], b[0]) - w + HALF) / Q); i <= Math.floor((Math.max(a[0], b[0]) + w + HALF) / Q); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - w - Z0) / Q); j <= Math.floor((Math.max(a[1], b[1]) + w - Z0) / Q); j++) { const c = clave(i, j); m.has(c) ? m.get(c).push(t) : m.set(c, [t]); } } return m; };
  const pisa = (m, x, z) => { const l = m.get(clave(Math.floor((x + HALF) / Q), Math.floor((z - Z0) / Q))); if (l) for (const t of l) if (segDist(x, z, t[0], t[1], t[2], t[3]) < t[4]) return true; return false; };
  const en = (r, s, d) => { let i = 1; while (i < s.length - 1 && s[i] < d) i++; const f = clamp((d - s[i - 1]) / (s[i] - s[i - 1] || 1), 0, 1), a = r[i - 1], b = r[i], l = dist(...a, ...b) || 1; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const cortes = (r, m) => { // tramos [de, a] de una carretera que van bajo algo, medidos desde su principio
    const s = largos(r), L = s[s.length - 1], o = []; let i = 1; for (let d = 0; d <= L; d += .75) { while (i < s.length - 1 && s[i] < d) i++; const f = (d - s[i - 1]) / (s[i] - s[i - 1] || 1), x = r[i - 1][0] + (r[i][0] - r[i - 1][0]) * f, z = r[i - 1][1] + (r[i][1] - r[i - 1][1]) * f; if (!pisa(m, x, z)) continue; const u = o[o.length - 1]; if (u && d - BOCA - u[1] < 6) u[1] = d + BOCA; else o.push([d - BOCA, d + BOCA]); }
    return o.map(q => [Math.max(0, q[0]), Math.min(L, q[1])]);
  };
  const todas = () => [ROAD, ...G().blds.filter(b => b.road).map(b => b.road)];
  C.prueba = (r, obs) => { const s = largos(r), L = s[s.length - 1], t = cortes(r, rejilla(obs || C.obstaculos())); return { t, n: t.length, largo: t.reduce((a, q) => a + q[1] - q[0], 0), max: Math.max(0, ...t.map(q => q[1] - q[0])), mal: t.some(q => q[1] - q[0] > LARGO || q[1] > L - LIBRE) }; };
  const roadH = p => { let h = p.map(q => height(q[0], q[1])); const a = h[0], z = h[h.length - 1]; for (let k = 0; k < 40; k++) h = h.map((v, i) => i == 0 ? a : i >= h.length - 1 ? z : (h[i - 1] + v * 2 + h[i + 1]) / 4); return h; };
  /* ---------- Trazado de los accesos ---------- */
  // El campo dice, desde cualquier punto de la montaña, por dónde se llega mejor a una carretera o al borde del mapa. Se calcula una vez y vale hasta que cambie algo.
  const K = 4, W = HALF * 2 / K, w1 = W + 1, n = w1 * w1, X = k => k % w1 * K - HALF, Z = k => Math.floor(k / w1) * K + Z0, id = (u, v) => clamp(Math.round((v - Z0) / K), 0, W) * w1 + clamp(Math.round((u + HALF) / K), 0, W);
  const J = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((i || j) && !(Math.abs(i) == 2 && j % 2 == 0) && !(Math.abs(j) == 2 && i % 2 == 0)) J.push([i, j, Math.hypot(i, j) * K]);
  let campo = null;
  /* ---------- Curvas ---------- */
  // Busca el camino recordando hacia dónde mira la carretera: en cada paso gira 45 grados como mucho, así las horquillas salen anchas y los tramos separados.
  const GI = J.map(q => [...q, Math.atan2(q[1], q[0])]).sort((p, q) => p[3] - q[3]); C.rumbo = (dx, dz) => ((Math.round(Math.atan2(dz, dx) / Math.PI * 8) + 7) % 16 + 16) % 16;
  C.giro = ({ hs, no, llano, max, peso, salidas, fin, zona }) => {
    const D = new Float32Array(n * 16).fill(1e9), P = new Int32Array(n * 16).fill(-1), F = new Uint8Array(n * 16), hd = [], hk = [];
    const push = (d, k) => { let i = hd.length; hd.push(d); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hd[p] <= d) break; hd[i] = hd[p]; hk[i] = hk[p]; i = p; } hd[i] = d; hk[i] = k; };
    const pop = () => { const t = hk[0], d = hd.pop(), k = hk.pop(), L = hd.length; if (L) { let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && hd[c + 1] < hd[c]) c++; if (hd[c] >= d) break; hd[i] = hd[c]; hk[i] = hk[c]; i = c; } hd[i] = d; hk[i] = k; } return t; };
    for (const [k, r, c] of salidas) for (let d = 0; d < 16; d++) { if (r >= 0 && Math.min((d - r + 16) % 16, (r - d + 16) % 16) > 1) continue; const q = k * 16 + d; if (c < D[q]) { D[q] = c; push(c, q); } }
    while (hd.length) { const q = pop(); if (F[q]) continue; F[q] = 1; const d = q & 15, k = q >> 4, i = k % w1, j = (k - i) / w1; if (P[q] >= 0 && fin(k, d)) { const o = []; for (let v = q; v >= 0; v = P[v]) o.unshift(v >> 4); return o; }
      for (let t = -2; t <= 2; t++) { const e = d + t & 15, [u, v, l] = GI[e], p = i + u, r = j + v; if (p < 0 || p > W || r < 0 || r > W) continue; const m = r * w1 + p, s = m * 16 + e; if (F[s] || no[m] == 2 || zona && !zona[m]) continue; const g = Math.abs(hs[k] - hs[m]) / l; if (g > max) continue; const c = D[q] + l * (peso(g) + llano(m) + no[m] * 30) + (t ? t & 1 ? 1 : 5 : 0); if (c < D[s]) { D[s] = c; P[s] = q; push(c, s); } } }
    return null;
  };
  C.redonda = p => { let o = p; for (let k = 0; k < 3; k++) { const q = [o[0]]; for (let i = 0; i < o.length - 1; i++) { const A = o[i], B = o[i + 1]; q.push([A[0] * .75 + B[0] * .25, A[1] * .75 + B[1] * .25], [A[0] * .25 + B[0] * .75, A[1] * .25 + B[1] * .75]); } q.push(o[o.length - 1]); o = q; } return o; };
  C.fea = r => { // curva demasiado cerrada o tramos que se pisan
    const s = largos(r); for (let i = 1; i < r.length - 1; i++) { const a = r[i - 1], b = r[i], c = r[i + 1], A = dist(...a, ...b), B = dist(...b, ...c), k = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); if (A > 1.5 && B > 1.5 && A * B * dist(...a, ...c) < 2.6 * 2 * k) return true; }
    for (let i = 0; i < r.length; i++) for (let j = i + 4; j < r.length; j++) if (s[j] - s[i] > 14 && dist(...r[i], ...r[j]) < 6) return true; return false; };
  C.principal = (Y0, evita) => { // carretera del pueblo: sale hacia abajo y busca el borde del mapa
    const hs = new Float32Array(n), no = new Uint8Array(n), sin = new Float32Array(n); for (let k = 0; k < n; k++) { hs[k] = height(X(k), Z(k)); if (Z(k) < Y0) no[k] = 2; }
    for (const [u, v, R] of evita) { const c = Math.ceil(R / K); for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) { const k = id(u + i * K, v + j * K); if (dist(X(k), Z(k), u, v) < R && !(Math.abs(X(k) + 7) < 5 && Z(k) < 128)) no[k] = 2; } }
    const s = id(-7, 122), f = max => C.giro({ hs, no, max, llano: k => sin[k], peso: g => 1 + g * 9 + g * g * 130 + (g > .15 ? 8 : 0), salidas: [[s, C.rumbo(0, 1), 0]], fin: k => { const i = k % w1, j = (k - i) / w1; return i == 0 || i == W || j == W; } });
    const o = f(.3) || f(.5); return o && o.reverse().map(k => [X(k), Z(k)]);
  };
  const mira = (ot, menos) => {
    const key = [S.R.graph, G().pistes.length, G().lifts.length, G().blds.length, ot.map(b => b.id), menos && menos.id].join('|'); if (campo && campo.key == key && campo.g == G()) return campo;
    const D = new Float32Array(n).fill(1e9), P = new Int32Array(n).fill(-1), done = new Uint8Array(n), no = new Uint8Array(n), hs = new Float32Array(n), sl = new Float32Array(n).fill(-1), heap = []; for (let k = 0; k < n; k++) hs[k] = height(X(k), Z(k));
    const ban = (u, v, R, t) => { const c = Math.ceil(R / K); for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) { const k = id(u + i * K, v + j * K); if (dist(X(k), Z(k), u, v) < R) no[k] = Math.max(no[k], t); } };
    for (const o of C.obstaculos()) for (let i = 1; i < o.l.length; i++) { const a = o.l[i - 1], b = o.l[i], l = dist(...a, ...b); for (let f = 0; f < l; f += 2) ban(a[0] + (b[0] - a[0]) * f / l, a[1] + (b[1] - a[1]) * f / l, o.w + 1.6, 1); }
    for (const [u, v, R] of obras()) if (!menos || u != menos.x || v != menos.z) ban(u, v, R + 2.4, 2); for (const l of G().lifts) { ban(l.ax, l.az, 3.4, 2); ban(l.bx, l.bz, 3.4, 2); }
    for (const c of [CALLE, ATRAS]) for (let u = c.a; u < c.b; u += 3) ban(u, c.at(u), 3, 2); ban(HUB.x, HUB.z, 9, 2);
    const push = (d, k) => { let i = heap.push([d, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= d) break; heap[i] = heap[p]; heap[p] = [d, k]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return t; };
    const via = new Uint8Array(n), sale = (k, d) => { if (no[k] == 2 && !via[k] || d >= D[k]) return; D[k] = d; push(d, k); }; // cruzar una pista se puede, pero pesa como tres kilómetros de rodeo
    const une = q => { const k = id(...q); via[k] = 1; sale(k, 0); }; ROAD.forEach(q => { if (q[1] > 118) une(q); }); for (const b of ot) b.road.forEach((q, i) => { if (i < b.road.length - 5) une(q); });
    for (let i = 0; i <= W; i++) { sale(i, 0); sale(W * w1 + i, 90); sale(i * w1, 90); sale(i * w1 + W, 90); }
    const llega = t => { while (heap.length && !done[t]) { const [, k] = pop(); if (done[k]) continue; // sigue donde se quedó, solo hasta el punto pedido
      done[k] = 1; const i = k % w1, j = (k - i) / w1; for (const [u, v, l] of J) { const p = i + u, q = j + v; if (p < 0 || p > W || q < 0 || q > W) continue; const m = q * w1 + p; if (done[m] || no[m] == 2) continue; const g = Math.abs(hs[k] - hs[m]) / l; if (g > .3) continue; if (sl[m] < 0) sl[m] = Math.max(0, slope(X(m), Z(m)) - .5) * 5; const c = D[k] + l * (1 + (g / .1) ** 2 + (g > .15 ? 8 : 0) + sl[m] + no[m] * 30); if (c < D[m]) { D[m] = c; P[m] = k; push(c, m); } } } return done[t]; };
    return campo = { key, g: G(), D, P, no, via, llega, hs, plano: m => sl[m] < 0 ? sl[m] = Math.max(0, slope(X(m), Z(m)) - .5) * 5 : sl[m] };
  };
  S.planAcc = (x, z, ya) => { // por dónde llegaría la carretera. ya: acceso que ya existe y las carreteras a las que se puede unir
    const T = BLDS.acceso, [gx, gz] = grad(x, z), a = ya ? ya.b.a || 0 : Math.hypot(gx, gz) > .02 ? Math.atan2(gx, gz) : 0; // el aparcamiento se pone a lo largo de la ladera, con la taquilla cuesta arriba
    const r = { x, z, a, err: ya ? '' : S.checkBld('acceso', x, z) }; if (r.err) return r; const nada = () => { r.err = tx('No hay forma de llevar una carretera hasta aquí'); return r; };
    const ot = ya ? ya.ot : G().blds.filter(b => b.road), { D, P, no, via, llega, hs, plano } = mira(ot, ya && ya.b), kx = Math.cos(a), kz = -Math.sin(a), lados = [1, -1].map(s => [id(x + kx * 8.5 * s, z + kz * 8.5 * s), s]).filter(q => llega(q[0])).sort((p, q) => D[p[0]] + no[p[0]] * 1e5 - D[q[0]] - no[q[0]] * 1e5);
    let peor = null; for (const [k0, s] of lados) { const v = traza(k0, s); if (!v.err) return v; peor = peor || v; } return peor || nada();
    function traza(k0, s) {
      const r = { x, z, a, err: '' }; let o = [], k = k0; for (; k >= 0; k = P[k]) o.unshift([X(k), Z(k)]);
      const hacia = C.rumbo(-kx * s, -kz * s), pasillo = R => { const m = new Uint8Array(n), c = Math.ceil(R / K); for (const [u, v] of o) for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) if (i * i + j * j <= c * c) m[id(u + i * K, v + j * K)] = 1; return m; };
      let fino = null; for (const R of [28, 64]) { const zona = pasillo(R), sal = []; for (let q = 0; q < n; q++) if (zona[q] && q != k0) { const i = q % w1, j = (q - i) / w1; if (via[q]) sal.push([q, -1, 0]); else if (no[q] != 2 && (i == 0 || i == W || j == 0 || j == W)) sal.push([q, -1, j == 0 ? 0 : 90]); } fino = C.giro({ hs, no, zona, max: .3, llano: plano, peso: g => 1 + (g / .1) ** 2 + (g > .15 ? 8 : 0), salidas: sal, fin: (q, d) => q == k0 && Math.min((d - hacia + 16) % 16, (hacia - d + 16) % 16) < 4 }); if (fino) break; }
      if (!fino) { r.err = tx('No hay forma de llevar una carretera hasta aquí'); return r; } o = fino.map(q => [X(q), Z(q)]); const e = id(...o[0]);
      if (via[e]) { const cerca = q => Math.min(...[null, ...ot].map(b => { let m = 1e9; (b ? b.road : ROAD).forEach((p, i, l) => { if (!(b && i > l.length - 5)) m = Math.min(m, dist(...p, ...q)); }); return m; })); while (o.length > 3 && cerca(o[1]) < 6.5) o.shift(); } // el desvío sale de donde se separa de la otra carretera, sin ir pegado a ella
      let pre = null; if (via[e]) { let m = 1e9, b0, i0; for (const b of [null, ...ot]) (b ? b.road : ROAD).forEach((q, i, l) => { const d = dist(q[0], q[1], ...o[0]); if (d < m && !(b && i > l.length - 5)) { m = d; b0 = b; i0 = i; } }); o[0] = [...(b0 ? b0.road : ROAD)[i0]]; r.main = !b0 || b0.main; if (b0) pre = b0.road.slice(0, i0); }
      o[o.length - 1] = [x + kx * 9 * s, z + kz * 9 * s]; o.push([x + kx * 5.2 * s, z + kz * 5.2 * s]); o = C.redonda(o);
      o = even(o, 3); if (o.length > 2 && dist(...o[o.length - 1], ...o[o.length - 2]) < 1) o.splice(o.length - 2, 1); const h = roadH(o); r.grade = 0; for (let i = 2; i < o.length; i++) r.grade = Math.max(r.grade, Math.abs(h[i] - h[i - 2]) / dist(...o[i], ...o[i - 2]));
      r.len = o.length * 3; r.neu = o; r.road = [...(pre || []), ...o].map(q => [+q[0].toFixed(1), +q[1].toFixed(1)]); r.main = !!r.main; const t = C.prueba(r.road), u = C.prueba(o); r.tun = t.n; r.cost = Math.round((T.cost + T.per * r.len) / 100) * 100 + C.precio(u.n, u.largo);
      if (t.mal || t.n > 2) r.err = tx('No hay forma de llevar una carretera hasta aquí'); else if (r.grade > (S.R.quiet ? .27 : .2)) r.err = tx('La carretera tendría demasiada cuesta'); else if (G().money < r.cost) r.err = tx('No te llega el dinero'); return r;
    }
  };
  C.precio = (n, largo) => n ? Math.round((n * 1500 + largo * 220) / 100) * 100 : 0;
  // Explana una carretera. Dentro del túnel no toca el terreno; antes y después baja poco a poco hasta la boca.
  const talla = (r, h, far, soft, t) => {
    const s = largos(r), y = h.map((v, i) => v - HONDO * Math.max(0, ...t.map(q => smooth(1 - Math.max(0, q[0] - s[i], s[i] - q[1]) / RAMPA)))), m = Math.ceil(far), cut = new Map();
    for (let q = 0; q < r.length - 1; q++) { const a = r[q], b = r[q + 1], dx = b[0] - a[0], dz = b[1] - a[1], ll = dx * dx + dz * dz || 1; for (let j = Math.floor(Math.min(a[1], b[1])) - m; j <= Math.max(a[1], b[1]) + m; j++) for (let i = Math.floor(Math.min(a[0], b[0])) - m; i <= Math.max(a[0], b[0]) + m; i++) { if (Math.abs(i) > HALF || j < Z0 || j > Z1) continue; const f = clamp(((i - a[0]) * dx + (j - a[1]) * dz) / ll, 0, 1), d = dist(i, j, a[0] + dx * f, a[1] + dz * f), k = (j - Z0) * (N + 1) + i + HALF, c = cut.get(k); if (!c || d < c[0]) cut.set(k, [d, y[q] + (y[q + 1] - y[q]) * f, s[q] + (s[q + 1] - s[q]) * f]); } }
    for (const [k, [d, v, u]] of cut) { if (t.some(q => u > q[0] + .8 && u < q[1] - .8)) continue; HM[k] += (v - HM[k]) * smooth((far - d) / soft); if (d < RD[k]) RD[k] = d; }
    return d => { let i = 1; while (i < s.length - 1 && s[i] < d) i++; return y[i - 1] + (y[i] - y[i - 1]) * clamp((d - s[i - 1]) / (s[i] - s[i - 1] || 1), 0, 1); };
  };
  C.bocas = []; C.tuneles = [];
  C.explana = () => { // la llama S.rebuild con el terreno ya limpio
    const m = rejilla(C.obstaculos()); C.bocas = []; C.tuneles = [];
    const pon = (r, h, far, soft, b) => { const t = cortes(r, m), s = largos(r); if (r == ROAD && !t.length) return; const y = talla(r, h, far, soft, t);
      for (const [a, z] of t) { const o = []; for (let d = a; d < z; d += 1.5) o.push(en(r, s, d).slice(0, 2)); o.push(en(r, s, z).slice(0, 2)); if (C.tuneles.some(q => dist(...q.l[0], ...o[0]) < 3 && dist(...q.l[q.l.length - 1], ...o[o.length - 1]) < 3)) continue; const T = { l: o, b }; C.tuneles.push(T);
        for (const [d, k] of [[a, 1], [z, -1]]) if (d > 0 && d < s[s.length - 1]) { const [x, w, ux, uz] = en(r, s, d); C.bocas.push({ x, z: w, y: y(d), a: Math.atan2(-ux * k, -uz * k), b }); } } };
    pon(ROAD, ROAD.map(q => height(q[0], q[1])), 1.55 * 3.6, 3.6); for (const b of G().blds) if (b.road) pon(b.road, roadH(b.road), 3.4, 2.2, b);
  };
  C.dentro = (x, z) => C.tuneles.some(t => { const a = t.l[0], b = t.l[t.l.length - 1]; if (Math.min(dist(x, z, ...a), dist(x, z, ...b)) < .45 || dist(x, z, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) > LARGO * 2) return false; for (let i = 1; i < t.l.length; i++) if (segDist(x, z, ...t.l[i - 1], ...t.l[i]) < .7) return true; return false; });
  C.abierta = r => { // trozos de carretera a la vista, para pintarlos
    const t = cortes(r, rejilla(C.obstaculos())), s = largos(r), o = []; let d0 = 0; for (const [a, b] of [...t, [s[s.length - 1], 0]]) { if (a > d0 + .5) o.push([en(r, s, d0).slice(0, 2), ...r.filter((_, i) => s[i] > d0 + .1 && s[i] < a - .1), en(r, s, a).slice(0, 2)]); d0 = b; } return o;
  };
  const cerca = (pts, r) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return r.some(q => q[0] > a - 4 && q[0] < b + 4 && q[1] > c - 4 && q[1] < d + 4); };
  C.pista = (pts,widths) => { // qué pasa si se dibuja esta pista: túneles nuevos, precio y, si no puede ser, por qué
    const o = { n: 0, largo: 0, cost: 0, err: '' }, rs = todas().filter(r => cerca(pts, r)); if (!rs.length) return o; const obs=obsP({pts,widths}), m = rejilla(obs), todo = rejilla([...C.obstaculos(), ...obs]), vis = [];
    for (const r of rs) { const s = largos(r), L = s[s.length - 1], pueblo = r == ROAD ? r.findIndex(q => q[1] < 134) : -1;
      const juntos = cortes(r, todo); for (const [a, b] of cortes(r, m)) { const u = juntos.find(q => q[0] <= a + .1 && q[1] >= b - .1) || [a, b], c = en(r, s, (a + b) / 2), p = c.slice(0, 2); if (vis.some(q => dist(...q, ...p) < 4)) continue; vis.push(p);
        if (u[1] > L - LIBRE || pueblo >= 0 && b > s[pueblo]) o.err = o.err || tx('Una pista no puede cruzar la carretera'); else if (u[1] - u[0] > LARGO) o.err = o.err || tx('La pista va demasiado rato por encima de la carretera: crúzala de frente');
        else if ([0, pts.length - 1].some(i => segCerca(pts[i], r) < 5)) o.err = o.err || tx('La pista no puede empezar ni acabar en la carretera');
        if (!C.tuneles.some(t => t.l.some(q => dist(...q, ...p) < 2))) { o.n++; o.largo += b - a; } } }
    o.cost = C.precio(o.n, o.largo); return o;
  };
  const segCerca = (p, r) => { let m = 1e9; for (let i = 1; i < r.length; i++) m = Math.min(m, segDist(...p, ...r[i - 1], ...r[i])); return m; };
  /* ---------- Accesos de las estaciones ya construidas ---------- */
  const accesos = () => G().blds.filter(b => b.road);
  C.bases = () => { const o = [], l = G().lifts.filter(l => dist(l.ax, l.az, HUB.x, HUB.z) > 130).map(l => [l.ax, l.az, S.near(l.ax, l.az) * 14 - (height(l.ax, l.az) - S.H0) * .5]).sort((a, b) => b[2] - a[2]); for (const q of l) if (!o.some(p => dist(...p, q[0], q[1]) < 40)) o.push([q[0], q[1]]); return o; }; // remontes bajos que quedan lejos del pueblo
  C.lejos = (x, z, d = 150) => !accesos().some(b => dist(b.x, b.z, x, z) < d);
  C.busca = (x, z) => { // cerca de ese punto, un sitio donde la carretera no toque pistas; si no lo hay, como mucho con un túnel
    let m = null; for (let r = 0; r < 41; r += 3) for (let k = 0; k < (r ? 16 : 1); k++) { const u = +(x + Math.cos(k * .3927) * r).toFixed(2), v = +(z + Math.sin(k * .3927) * r).toFixed(2); if (S.checkBld('acceso', u, v)) continue; const q = S.planAcc(u, v), f = q.tun + (q.grade > .2 ? .5 : 0) + (!q.err && C.fea(q.neu) ? .6 : 0); if (q.err || q.tun > 1) continue; if (!f) return q; if (!m || f < m.f) { m = q; m.f = f; } } return m;
  };
  C.suelta = b => b.main && !ROAD.some(q => dist(...q, ...b.road[0]) < 2.5); // salía de la carretera del pueblo, que ahora va por otro sitio
  C.arregla = () => { // partidas de antes: si un acceso cortaba pistas, tenía curvas imposibles o quedó suelto, su carretera busca otro camino; si no lo hay, el acceso se traslada gratis al sitio bueno más cercano
    const g = G(); if (g.vias == 2) return; const antes = g.vias; g.vias = 2; const l = accesos(), obs = C.obstaculos(), mal = b => C.suelta(b) || C.fea(b.road); if (!l.some(b => mal(b) || !antes && C.prueba(b.road, obs).n)) return;
    const hechas = [], malas = [], R = S.R, q = R.quiet, m = g.money; R.quiet = 1; g.money = 1e9; let n = 0; const usa = (b, r) => { b.road = r.road; b.main = r.main; };
    for (const b of l) { const v = C.prueba(b.road, obs), f = mal(b), r = v.n || f ? S.planAcc(b.x, b.z, { b, ot: hechas }) : null; if (r && !r.err && r.tun < 2) { usa(b, r); hechas.push(b); } else !antes && (v.n > 1 || v.mal) || C.suelta(b) ? malas.push(b) : hechas.push(b); }
    const todos = g.blds; for (const b of malas) { g.blds = todos.filter(o => o != b && !malas.includes(o) || hechas.includes(o)); const c = C.bases().sort((p, q) => dist(...p, b.x, b.z) - dist(...q, b.x, b.z)); for (const [p, d] of [...c.map(p => [p, 150]), ...c.map(p => [p, 80])]) { const r = C.lejos(...p, d) && C.busca(...p); if (r) { Object.assign(b, { x: r.x, z: r.z, a: r.a }); usa(b, r); n++; break; } } hechas.push(b); } g.blds = todos;
    R.quiet = q; g.money = m; R.viaMov = n; S.rebuild();
  };
  return C;
};
// Boca de túnel: muro de piedra con hueco oscuro, aletas y nieve encima. Todas van en una sola llamada de dibujo.
root.CARRETERAS.boca = c => { const { STONE, CONC, SNOW } = c, N = '#0b0e12', H = 3.3, W = 3.7, M = 7; return [
  ['box', N, [0, H / 2 - 1, -.8], [W * 2, H + 2, .3]], ...[-1, 1].flatMap(s => [['box', STONE, [s * (W + .5), H + .7 - M / 2, -3], [1, M, 6]], ['box', STONE, [s * (W + 2.6), H - .5 - M / 2, -.2], [4, M, .8], [0, s * -.45, 0]], ['box', SNOW, [s * (W + 2.6), H - .42, -.2], [4.1, .22, 1], [0, s * -.45, 0]]]),
  ['box', STONE, [0, H + .35, -3], [W * 2 + 2, .7, 6]], ['box', CONC, [0, H + .3, .1], [W * 2 + 2.3, .8, .35]], ['box', SNOW, [0, H + .8, -3], [W * 2 + 2.3, .26, 6.3]]]; };
})(typeof window != 'undefined' ? window : globalThis);
