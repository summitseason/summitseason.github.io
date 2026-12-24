// Por dónde se anda y por dónde entran los coches: rodea edificios, casas y estaciones, y mide cuánto se sube a pie.
// Lo usan las reglas (sim.js) y lo que se ve moverse (movimiento.js). Se carga antes de sim.js.
(function (root) {
root.CAMINOS = (S, { dist, height, LIFTS, BLDS, CALLE, ATRAS, ROAD, LOT }) => {
  const C = { SUBE: 4, DURO: 8, vale: false }; // lo que se sube a pie sin protestar y lo más que se sube si no queda otra (unos 48 y 96 m); vale: el plano ya está al día en esta imagen
  // planta a ras de suelo, con terraza o entrada: [medio ancho, fondo, frente] en el nivel 1 y en los siguientes
  const PLANTA = { taquilla: [1.03, .84, 1.1], cafe: [1.2, .98, 1.72, 1.64, 1.12, 2.87], aseos: [.62, .54, .54, 1.09, .71, 1.11], alquiler: [1.26, .91, 1.14, 1.85, 1.08, 1.45], escuela: [1.43, .98, .98, 1.71, 1.12, 2.06], socorro: [.92, .78, .78, 1.43, .98, 1.7], garaje: [1.97, 1.19, 3.04, 2.28, 1.33, 3.01], taller: [1.43, .98, 1.48, 2.14, 1.22, 2.58], restaurante: [1.71, 1.18, 1.92, 1.98, 1.32, 3.08], terraza: [1.1, .64, 2.33, 1.72, .78, 3.84], hotel: [2.56, 1.46, 1.86, 2.73, 1.52, 2.41], spa: [1.6, .91, 2.28, 1.97, 1.05, 3.43] };
  const CASA = { casa: [1.5, 1.46], tienda: [1.71, 1.52], bloque: [2.32, 1.52], torre: [1.98, 1.52], borda: [1.26, 1.29] };
  // estaciones: [de, a] a lo ancho y a lo largo, con z hacia la otra estación
  const EST = { suelo: [[-.45, 1.2, -.4, 1.1], [-.6, .55, -.7, 1.1]], silla: [[-.9, 1.75, -.4, 1.45], [-1.7, .9, -1.2, 1.55]], rapido: [[-1.2, 2, -.45, 2.4], [-1.95, 1.2, -1, 2.3]], cabina: [[-1.15, 2.4, -1, 2.5], [-2.4, 1.15, -1.1, 2.9]], vaiven: [[-2.1, 2.1, -3, .6], [-2.1, 2.1, -3, .6]] };
  const Q = 4, MR = .6, clave = (i, j) => (i + 512) * 2048 + j + 1024; let muros = [], M = new Map(), hecho = null, partida = null, turno = 0;
  const pon = (x, z, a, u0, u1, v0, v1, puerta, coche) => { // puerta: hasta dónde llega quien va dentro. coche: solo estorba a los coches
    const k = Math.cos(a), s = Math.sin(a), b = { x, z, k, s, u0, u1, v0, v1, puerta, coche, v: 0 }; muros.push(b); let X0 = 1e9, X1 = -1e9, Z0 = 1e9, Z1 = -1e9;
    for (const u of [u0 - MR, u1 + MR]) for (const v of [v0 - MR, v1 + MR]) { const [X, Z] = fuera(b, u, v); X0 = Math.min(X0, X); X1 = Math.max(X1, X); Z0 = Math.min(Z0, Z); Z1 = Math.max(Z1, Z); }
    for (let i = Math.floor(X0 / Q); i <= X1 / Q; i++) for (let j = Math.floor(Z0 / Q); j <= Z1 / Q; j++) { const c = clave(i, j), l = M.get(c); l ? l.push(b) : M.set(c, [b]); } };
  const fuera = (b, u, v) => [b.x + u * b.k + v * b.s, b.z - u * b.s + v * b.k];
  C.valla = () => { const o = [], G = S.G; for (let x = -16; x < 30; x += 1.2) if (Math.abs(x - 5.5) > 6 && !G.blds.some(b => b.t != 'canon' && dist(b.x, b.z, x + .6, 87.6) < (BLDS[b.t]?.r || 1.6) + .7) && !G.lifts.some(l => S.segDist(x + .6, 87.6, l.ax, l.az, l.bx, l.bz) < 2.2) && !G.pistes.some(p => { const q = p.pts[p.pts.length - 1]; return q[1] > 80 && p.pts.slice(-6).some(q => dist(...q, x + .6, 87.6) < 2.6); })) o.push(x); return o; }; // la valla que separa el pueblo de la nieve se abre donde hay algo
  C.clave = () => { const G = S.G; let k = S.R.graph + '|' + S.pueblo + '|' + G.vil; for (const b of G.blds) k += ',' + b.id + (b.lv || 1) + (b.ob ? b.ob.plan ? 'p' : 'o' : ''); return k; };
  C.mira = () => { // rehace el plano si ha cambiado algo; dice cuál es el de ahora
    if (C.vale) return turno; const G = S.G, k = C.clave(); if (k === hecho && partida == G) return turno; hecho = k; partida = G; turno++; muros = []; M = new Map();
    for (const b of G.blds) { if (b.ob?.plan) continue; const p = PLANTA[b.t], a = b.a || 0; if (p) { const n = (b.lv || 1) > 1 && p[3] ? 3 : 0; pon(b.x, b.z, a, -p[n], p[n], -p[n + 1], p[n + 2], [0, p[n + 2] + .22]); } else if (b.t == 'parking') pon(b.x, b.z, a, -3.3, 3.3, -1.95, 1.95, null, 1); else if (b.t == 'acceso') { pon(b.x, b.z, a, -4.6, 4.6, -1.95, 1.95, null, 1); pon(b.x, b.z, a, -1.3, 1.7, 3.5, 5.4, [0, 3.15]); } }
    for (const [x, z, a, k, e = 1] of S.DECOR) if (k == 'iglesia') { pon(x, z, a, -1.2, 1.15, -3.1, 2.2); pon(x, z, a, -2.5, 1.15, -.1, 1.8); } else { const p = CASA[k]; pon(x, z, a, -p[0] * e, p[0] * e, -p[1] * e * 1.05, p[1] * e * 1.05); }
    for (const l of G.lifts) { const T = LIFTS[l.t], q = EST[T.cls == 'vaiven' || T.cls == 'tren' ? 'vaiven' : T.cls == 'suelo' ? l.t == 'cinta' || l.t == 'telecuerda' ? '' : 'suelo' : T.cls == 'cabina' || l.t == 'telemix' ? 'cabina' : l.t == 'rapido' || l.t == 'burbuja' ? 'rapido' : 'silla'], a = Math.atan2(l.bx - l.ax, l.bz - l.az); if (!q || l.ob?.plan) continue; pon(l.ax, l.az, a, ...q[0], [0, Math.min(-1.3, q[0][2] - .3)]); pon(l.bx, l.bz, a + Math.PI, ...q[1], [0, q[1][2] - .3]); }
    pon(LOT.x, LOT.z, 0, -4.6, 4.6, -2.15, 2.15, null, 1); pon(2, 93.2, 0, -.8, .8, -.8, .8); pon(1.4, 95.2, 0, -.9, .9, -.06, .06); for (const x of [-4, -1, 10.2, 12.2]) pon(x, 90.4, 0, -.7, .7, -.08, .08); // fuente, marquesina y portaesquís
    for (const x of C.valla()) pon(x + .6, 87.6, 0, -.62, .62, -.04, .04); pon(-28.3, 103.3, 0, -.1, .1, -3.5, 3.5); pon(-20.6, 104.2, 0, -.1, .1, -2.6, 2.6); // valla de la nieve y muro de la iglesia
    if (G.vil > 1) { pon(-7.8, 88.4, 0, -2.6, 2.6, -1.6, 1.6); pon(15.1, 93, 0, -4.2, 4.2, -.4, .5); } // pista de hielo y mercadillo
    return turno; };
  const en = (x, z, r, coche, no) => { const l = M.get(clave(Math.floor(x / Q), Math.floor(z / Q))); if (l) for (const b of l) { if (b == no || b.coche && !coche) continue; const X = x - b.x, Z = z - b.z, u = X * b.k - Z * b.s, v = X * b.s + Z * b.k; if (u > b.u0 - r && u < b.u1 + r && v > b.v0 - r && v < b.v1 + r) return b; } return null; };
  C.dentro = (x, z, r = 0) => { C.mira(); return !!en(x, z, r); };
  let marca = 0; const choca = (ax, az, bx, bz, r, coche) => { // lo primero que corta la recta
    marca++; const L = dist(ax, az, bx, bz), n = Math.max(1, Math.ceil(L)); let m = 2, o = null, c0 = -1;
    for (let i = 0; i <= n; i++) { const f = i / n; if (f > m + 4 / L) break; const c = clave(Math.floor((ax + (bx - ax) * f) / Q), Math.floor((az + (bz - az) * f) / Q)); if (c == c0) continue; c0 = c; const l = M.get(c); if (l) for (const b of l) { if (b.v == marca || b.coche && !coche) continue; b.v = marca;
      const X = ax - b.x, Z = az - b.z, u = X * b.k - Z * b.s, v = X * b.s + Z * b.k, dx = bx - ax, dz = bz - az, du = dx * b.k - dz * b.s, dv = dx * b.s + dz * b.k; let t0 = 0, t1 = 1;
      for (const [p, d, lo, hi] of [[u, du, b.u0 - r, b.u1 + r], [v, dv, b.v0 - r, b.v1 + r]]) { if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) { t0 = 2; break; } continue; } let s = (lo - p) / d, e = (hi - p) / d; if (s > e) [s, e] = [e, s]; if (s > t0) t0 = s; if (e < t1) t1 = e; }
      if (t0 < t1 - 1e-6 && t0 < m) { m = t0; o = b; } } }
    return o; };
  // de un punto que cae dentro de algo, a su puerta o al borde libre más cercano
  const saca = (x, z, r, coche) => { for (let n = 0; n < 5; n++) { const b = en(x, z, r, coche); if (!b) break; if (b.puerta && !n && en(x, z, 0, coche) == b) { const [X, Z] = fuera(b, ...b.puerta); if (!en(X, Z, r, coche)) return [X, Z]; }
    const X = x - b.x, Z = z - b.z, u = X * b.k - Z * b.s, v = X * b.s + Z * b.k, e = r + .03, l = [[u - b.u0, b.u0 - e, v], [b.u1 - u, b.u1 + e, v], [v - b.v0, u, b.v0 - e], [b.v1 - v, u, b.v1 + e]].sort((p, q) => p[0] - q[0]).map(q => fuera(b, q[1], q[2])); [x, z] = l.find(q => !en(q[0], q[1], r, coche)) || l[0]; } return [x, z]; };
  C.sal = (x, z) => { C.mira(); return saca(x, z, .12); };
  // Camino más corto de esquina en esquina, mirando solo lo que estorba. Sin camino, null. En campo abierto es una recta y no cuesta nada.
  C.ruta = (ax, az, bx, bz, r = .15, coche = false, tope = 140) => {
    C.mira(); const fin = saca(bx, bz, r, coche), ini = saca(ax, az, r, coche), sale = ini[0] != ax || ini[1] != az, e = r + .04; if (!choca(...ini, ...fin, r, coche)) return sale ? [ini, fin] : [fin];
    const N = [{ x: ini[0], z: ini[1], g: 0, f: 0, p: null }], visto = new Map(), abre = [N[0]];
    for (let n = 0; abre.length && n < tope; n++) { let k = 0; for (let i = 1; i < abre.length; i++) if (abre[i].f < abre[k].f) k = i; const q = abre[k]; abre[k] = abre[abre.length - 1]; abre.pop(); if (q.ya) continue; q.ya = 1;
      if (q.fin) { const o = []; for (let v = q; v.p; v = v.p) o.unshift([v.x, v.z]); return sale ? [ini, ...o] : o; }
      const b = choca(q.x, q.z, ...fin, r, coche); if (!b) { abre.push({ x: fin[0], z: fin[1], fin: 1, p: q, g: q.g + dist(q.x, q.z, ...fin), f: q.g + dist(q.x, q.z, ...fin) }); continue; }
      const pila = [b], ya = new Set(pila); for (let i = 0; i < pila.length && i < 26; i++) { const b = pila[i], mas = c => { if (c && !ya.has(c)) { ya.add(c); pila.push(c); } };
        for (const [u, v] of [[b.u0 - e, b.v0 - e], [b.u1 + e, b.v0 - e], [b.u1 + e, b.v1 + e], [b.u0 - e, b.v1 + e]]) { const [x, z] = fuera(b, u, v), d = dist(q.x, q.z, x, z); if (d < .02) continue; const t = en(x, z, r, coche); if (t) { mas(t); continue; } const c = choca(q.x, q.z, x, z, r, coche); if (c) { mas(c); continue; }
          const id = Math.round(x * 20) * 1e5 + Math.round(z * 20), g = q.g + d, w = visto.get(id); if (w && w.g <= g + 1e-6) continue; const m = { x, z, g, f: g + dist(x, z, ...fin), p: q }; if (w) w.ya = 1; visto.set(id, m); abre.push(m); } } }
    return null; };
  const redonda = (p, R) => { const o = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], A = dist(...a, ...b), B = dist(...b, ...c), k = Math.min(R, A / 2), q = Math.min(R, B / 2); if (A < .05 || B < .05) { o.push(b); continue; } const s = [b[0] + (a[0] - b[0]) * k / A, b[1] + (a[1] - b[1]) * k / A], t = [b[0] + (c[0] - b[0]) * q / B, b[1] + (c[1] - b[1]) * q / B]; o.push(s, [(s[0] + t[0] + b[0] * 2) / 4, (s[1] + t[1] + b[1] * 2) / 4], t); } o.push(p[p.length - 1]); return o; };
  /* ---------- Del pueblo a un aparcamiento ---------- */
  let entradas = new Map(), entK = -1; // [camino por carretera y calle, desvío hasta la boca del aparcamiento]
  C.entrada = (p, medio, preview = false) => { // medio: distancia del centro a cada boca
    const t = C.mira(); if (t != entK) { entK = t; entradas = new Map(); } if (!preview && entradas.has(p)) return entradas.get(p);
    let ja = ROAD.length - 1; ROAD.forEach((q, i) => { if (q[1] > 105 && Math.abs(q[1] - ATRAS.z) < Math.abs(ROAD[ja][1] - ATRAS.z)) ja = i; }); const lados = (c, x0) => [-1, 1].map(s => { const o = []; for (let X = x0; s < 0 ? X >= c.a : X <= c.b; X += s * 1.5) o.push([X, c.at(X)]); return o; });
    const rutas = [[ROAD, null], ...lados(CALLE, -4).map(o => [ROAD, o]), ...lados(ATRAS, ROAD[ja][0]).map(o => [ROAD.slice(0, ja + 1), o]), ...S.G.blds.filter(b => b.road && !b.ob).map(b => [S.roadRoute(b), null])];
    const k = Math.cos(p.a || 0), s = Math.sin(p.a || 0), c = [], bocas = [1, -1].map(d => [p.x + d * medio * k, p.z - d * medio * s]); for (const b of bocas) for (const [m, o] of rutas) (o || m).forEach((q, i) => { const d = dist(...q, ...b); if (d <= 9 && !S.VIA?.dentro(...q)) c.push([d, b, m, o, i]); });
    c.sort((a, b) => a[0] - b[0]); let mejor = null, m = 1e9; for (const r of [.52, .3]) { let n = 0; for (const [d, b, w, o, i] of c) { if (d >= m || n++ > 24) break; const q = (o || w)[i], u = C.ruta(...q, ...b, r, true, 60); if (!u) continue; let L = 0, v = q; for (const y of u) { L += dist(...v, ...y); v = y; } if (dist(...v, ...b) > .3 || L > 9 || C.sube(...q, ...b) > 2.5) continue; if (L < m) { m = L; mejor = { via: o ? w : w.slice(0, i + 1), calle: o ? o.slice(0, i + 1) : [], desvio: [q, ...u] }; } } if (mejor) break; }
    if (mejor) mejor.desvio = redonda(mejor.desvio, .7); if (!preview) entradas.set(p, mejor); return mejor; };
  C.desvios = () => S.G.blds.filter(b => b.t == 'parking' && !b.ob).map(b => C.entrada(b, 3.85)).filter(Boolean).map(q => q.desvio); // para pintar el asfalto
  C.cara = () => JSON.stringify([C.valla(), C.desvios()]); // cuando cambia, hay que volver a dibujar el pueblo
  /* ---------- Subir a pie ---------- */
  C.sube = (ax, az, bx, bz) => { const n = Math.max(1, Math.ceil(dist(ax, az, bx, bz) / 4)); let h = height(ax, az), s = 0; for (let i = 1; i <= n; i++) { const y = height(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (y > h) s += y - h; h = y; } return s; };
  C._d = () => muros;
  return C;
};
})(typeof window != 'undefined' ? window : globalThis);
