// Reglas del juego, sin nada de pantalla. Se puede ejecutar también en Node para probar el equilibrio.
(function (root) {
const S = {}, L = root.LANG || require('./lang.js'), tx = L.tx, WORD = { Telesilla: { en: '{0} chairlift', fr: 'Télésiège {0}', de: 'Sessellift {0}', it: 'Seggiovia {0}', pt: 'Telecadeira {0}' }, Telecabina: { en: '{0} gondola', fr: 'Télécabine {0}', de: 'Gondelbahn {0}', it: 'Cabinovia {0}', pt: 'Telecabine {0}' } },
  // los remontes reales se guardan con su nombre en español; al mostrarlos se traduce solo la primera palabra
  nom = o => { if (!o.name) return tx(BLDS[o.t].n); const m = L.id != 'es' && MAP && MAP.real.some(q => q[0] == o.name) && /^(Telesilla|Telecabina) (.+)/.exec(o.name); return m ? WORD[m[1]][L.id].replace('{0}', m[2]) : o.name; }; S.nom = nom;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- Montaña ---------- */
// El mapa mide 960 x 960 unidades de 12 m. Los datos llegan a 24 m por celda y se afinan al doble alrededor del pueblo.
const HALF = 480, CELL = 1, N = HALF * 2 / CELL, ESC = 2, Z0 = -564, Z1 = Z0 + N;
const HUB = { x: 0, z: 84 }, H0 = 12, FAR = 2000, FN = 200, FZ = -2084, FC = 20;
const ROAD = [], LOT = { x: -14.5, z: 104, a: 0, n: 24 }, STOP = { x: 1.2, z: 96.2 };
// Las dos calles del pueblo, de oeste a este: at(x) es por dónde pasan y dir(x) su inclinación
const curva = f => ({ at: f, dir: x => (f(x + .5) - f(x - .5)) });
const CALLE = { z: 97, a: -43, b: 39, ...curva(x => 97 + 3.6 * smooth((-x - 17) / 25) + 2.5 * Math.sin(clamp((x - 15) / 24, 0, 1) * Math.PI * .95)) };
const ATRAS = { z: 109.4, a: -42, b: 37, ...curva(x => 109.4 + 3.4 * smooth((-x - 13) / 26) + 2.7 * Math.sin(clamp((x + 3) / 42, 0, 1) * Math.PI * .8)) };
// Casas del pueblo: x, z, giro (0 mira al sur), clase, tamaño. Siguen las calles sin alinearse y luego se quitan las que caen en cuesta.
const DECOR = [], HOUSES = (() => {
  const o = [], W = { bloque: 5, casa: 3.3, tienda: 3.7, torre: 4.4, borda: 2.9 }, r = (i, k) => hash(i * 7.3 + k, k * 3.1 + 5);
  const row = (st, side, x0, x1, off, list, wild = 1) => { // side: 1 al sur de la calle, -1 al norte
    let x = x0, i = 0; while (x < x1) {
      const n = o.length + 1, k = list[i++ % list.length], e = .9 + r(n, 1) * .22, w = W[k] * e; if (x + w > x1 + .5) break;
      const X = x + w / 2, d = st.dir(X), l = Math.hypot(1, d), q = side * (off + (e - 1) * 1.2 + r(n, 2) * .85 * wild), nx = -d / l, nz = 1 / l;
      o.push([+(X + nx * q).toFixed(2), +(st.at(X) + nz * q).toFixed(2), Math.atan2(-side * nx, -side * nz) + (r(n, 3) - .5) * .3 * wild, k, +e.toFixed(2)]);
      x += w + .15 + (r(n, 4) < .38 ? 1.1 + r(n, 5) * 1.9 : r(n, 5) * .5);
    } };
  row(CALLE, 1, .3, 39, 3.35, ['tienda', 'bloque', 'casa', 'tienda', 'borda', 'torre', 'tienda', 'casa', 'borda'], .55);
  row(CALLE, 1, -43, -29.4, 3.35, ['casa', 'tienda', 'torre', 'borda'], .55);
  row(ATRAS, -1, -.6, 37, 2.85, ['borda', 'casa', 'torre', 'casa', 'borda', 'casa', 'bloque'], .45); row(ATRAS, -1, -42, -21.8, 2.85, ['casa', 'borda', 'casa', 'borda'], .45);
  row(ATRAS, 1, .4, 36, 3.2, ['casa', 'borda', 'torre', 'casa', 'borda', 'casa']); row(ATRAS, 1, -41, -10.4, 3.2, ['borda', 'casa', 'torre', 'borda', 'casa']);
  row(ATRAS, 1, -36, -9.5, 7.6, ['casa', 'borda', 'casa'], 2.2); row(ATRAS, 1, 3, 32, 7.6, ['borda', 'casa', 'borda'], 2.2);
  for (let i = 0; i < 260 && o.length < 74; i++) { // casas sueltas alrededor, cada una mirando a su manera
    const x = -66 + r(i, 11) * 128, z = 99 + r(i, 12) * 40; if (Math.abs(x) < 47 && z < 119 || o.some(h => dist(h[0], h[1], x, z) < 4.6)) continue;
    o.push([+x.toFixed(2), +z.toFixed(2), (r(i, 13) - .5) * 1.7, r(i, 14) < .55 ? 'casa' : 'borda', +(.86 + r(i, 15) * .22).toFixed(2)]); }
  return o;
})(), IGLESIA = [-24.6, 103.5];
function hash(i, j) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const fbm = (x, z) => noise(x, z) * .55 + noise(x * 2.1 + 7, z * 2.1) * .3 + noise(x * 4.3, z * 4.3 + 3) * .15;
// Los mapas llegan en metros reales; una unidad del juego son MAP.sc metros, también en vertical.
const bytes = b => b.buffer ? b : typeof Buffer != 'undefined' ? new Uint8Array(Buffer.from(b, 'base64')) : Uint8Array.from(atob(b), c => c.charCodeAt(0));
const words = b => { if (b.buffer) return b; const u = bytes(b); return new Uint16Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)); };
const MAPS = root.MAPS || (typeof require != 'undefined' && require('./maps.js')), FM = new Float32Array((FN + 1) ** 2); let MAP;
const RD = new Float32Array((N + 1) ** 2), RD0 = new Float32Array((N + 1) ** 2); // distancia a la carretera
S.roadD = (x, z) => RD[clamp(Math.round(z - Z0), 0, N) * (N + 1) + clamp(Math.round(x + HALF), 0, N)];
function makeRoad(evita) { // la carretera baja por donde menos cuesta hasta el borde del mapa
  const K = 4, W = HALF * 2 / K, J0 = Math.ceil((118 - Z0) / K), n = (W + 1) ** 2, D = new Float32Array(n).fill(1e9), P = new Int32Array(n).fill(-1), open = new Set(), X = k => k % (W + 1) * K - HALF, Z = k => Math.floor(k / (W + 1)) * K + Z0;
  const s = Math.round((122 - Z0) / K) * (W + 1) + Math.round((-7 + HALF) / K); D[s] = 0; open.add(s); let e = -1;
  while (open.size) {
    let k = -1, d = 1e9; for (const q of open) if (D[q] < d) { d = D[q]; k = q; } open.delete(k); const i = k % (W + 1), j = Math.floor(k / (W + 1)); if (i == 0 || i == W || j == W) { e = k; break; }
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (!a && !b || Math.abs(a) == 2 && b % 2 == 0 || Math.abs(b) == 2 && a % 2 == 0) continue; const x = i + a, y = j + b; if (x < 0 || x > W || y < J0 || y > W) continue; const m = y * (W + 1) + x, l = Math.hypot(a, b) * K, g = Math.abs(height(X(k), Z(k)) - height(X(m), Z(m))) / l, c = d + l * (1 + g * 9 + g * g * 130); if (c < D[m]) { D[m] = c; P[m] = k; open.add(m); } }
  }
  let r = []; for (let k = e; k >= 0; k = P[k]) r.push([X(k), Z(k)]); r.push([-7, 114], [-5, 104], [-4, 97]);
  for (let k = 0; k < 3; k++) { const q = [r[0]]; for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } q.push(r[r.length - 1]); r = q; }
  r = even(r, 3); if (evita.length || VIA.fea(r)) { const q = VIA.principal(118, evita); if (q) { q[q.length - 1] = [-7, 120]; r = even(VIA.redonda([...q, [-7, 114], [-5, 104], [-4, 97]]), 3); } } // si las curvas salen cerradas, otro trazado más amplio
  ROAD.length = 0; ROAD.push(...r); RD.fill(99);
  let h = ROAD.map(q => height(q[0], q[1])); for (let k = 0; k < 14; k++) h = h.map((v, i) => i && i < h.length - 1 ? (h[i - 1] + v * 2 + h[i + 1]) / 4 : v);
  carve(ROAD, h, 1.55 * 3.6, 3.6); RD0.set(RD);
}
function carve(ROAD, h, far, soft) { // explana el terreno bajo una carretera de altura h y apunta a qué distancia queda
  const m = Math.ceil(far), cut = new Map(); for (let q = 0; q < ROAD.length - 1; q++) { const a = ROAD[q], b = ROAD[q + 1]; for (let j = Math.floor(Math.min(a[1], b[1])) - m; j <= Math.max(a[1], b[1]) + m; j++) for (let i = Math.floor(Math.min(a[0], b[0])) - m; i <= Math.max(a[0], b[0]) + m; i++) { if (Math.abs(i) > HALF || j < Z0 || j > Z1) continue; const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((i - a[0]) * dx + (j - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = dist(i, j, a[0] + dx * t, a[1] + dz * t), k = (j - Z0) * (N + 1) + i + HALF; const c = cut.get(k); if (!c || d < c[0]) cut.set(k, [d, h[q] + (h[q + 1] - h[q]) * t]); } }
  for (const [k, [d, y]] of cut) { HM[k] += (y - HM[k]) * smooth((far - d) / soft); if (d < RD[k]) RD[k] = d; }
}
function even(p, need) { const out = [p[0]]; let left = need; for (let i = 1; i < p.length; i++) { let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let d = dist(ax, az, bx, bz); while (d >= left) { const f = left / d; ax += (bx - ax) * f; az += (bz - az) * f; out.push([ax, az]); d -= left; left = need; } left -= d; } out.push(p[p.length - 1]); return out; }
const esc = (x, z) => [+(x * ESC).toFixed(2), +(HUB.z + (z - HUB.z) * ESC).toFixed(2)]; // de las coordenadas de los datos a las del juego
S.setMap = (id, evita = []) => { // evita: [x, z, radio] de lo que ya había construido donde ahora pasaría la carretera
  const cual = id + evita.join(); if (MAP && S.cual == cual) return; S.cual = cual; MAP = S.MAP = MAPS[id]; MAP.id = id; L.sur = !!MAP.sur; if (!MAP.esc) { MAP.esc = 1; MAP.sc /= ESC; MAP.real = MAP.real.map(q => [q[0], q[1], ...esc(q[2], q[3]), ...esc(q[4], q[5])]); } for (const T of Object.values(LIFTS)) T.max = T.m / MAP.sc; const y = m => H0 + (m / 10 + MAP.zero - MAP.h0) / MAP.sc, h = words(MAP.hm), f = words(MAP.far);
  MAP.treeA = MAP.treeA || bytes(MAP.tree); S.lo = 1e9; S.hi = -1e9; const M = N / ESC, g = (i, j) => h[(j < 0 ? 0 : j > M ? M : j) * (M + 1) + (i < 0 ? 0 : i > M ? M : i)], cu = (a, b, c, d) => (9 * (b + c) - a - d) / 16, fila = (i, j) => i % 2 ? cu(g((i - 3) / 2, j), g((i - 1) / 2, j), g((i + 1) / 2, j), g((i + 3) / 2, j)) : g(i / 2, j);
  const raw = new Float32Array((N + 1) ** 2); for (let j = 0; j <= N; j += 2) for (let i = 0; i <= N; i++) raw[j * (N + 1) + i] = fila(i, j / 2); for (let j = 1; j < N; j += 2) for (let i = 0; i <= N; i++) { const q = a => raw[clamp(a, 0, N) * (N + 1) + i]; raw[j * (N + 1) + i] = cu(q(j - 3), q(j - 1), q(j + 1), q(j + 3)); }
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = i * CELL - HALF, z = j * CELL + Z0, k = j * (N + 1) + i, e = y(raw[k]);
    // explanada del pueblo
    const pad = smooth(1.5 - Math.hypot(Math.max(0, Math.abs(x + 2) - 27) / 30, Math.max(0, Math.abs(z - 100) - 12) / 24) * 1.8);
    HM[k] = e + (H0 - e) * pad; if (HM[k] < S.lo) S.lo = HM[k]; if (HM[k] > S.hi) S.hi = HM[k];
  }
  makeRoad(evita);
  trazaPueblo();
  HM0.set(HM);
  for (let k = 0; k < FM.length; k++) FM[k] = y(f[k]);
};
const HM0 = new Float32Array((N + 1) ** 2);
function level(x, z, r, y = height(x, z)) { // allana el suelo bajo un edificio
  const m = Math.ceil(r * 2.1), ci = Math.round(x + HALF), cj = Math.round(z - Z0);
  for (let j = Math.max(0, cj - m); j <= Math.min(N, cj + m); j++) for (let i = Math.max(0, ci - m); i <= Math.min(N, ci + m); i++) { const w = smooth((r * 2.1 - Math.hypot(i - HALF - x, j + Z0 - z)) / (r * .9)), k = j * (N + 1) + i; HM[k] += (y - HM[k]) * w; }
}
S.forest = (x, z) => { const fx = clamp((x + HALF) / 4, 0, HALF / 2 - .01), fz = clamp((z - Z0) / 4, 0, HALF / 2 - .01), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = MAP.treeA, w = HALF / 2 + 1, k = j * w + i; return ((a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v) / 255; };
S.farH = (x, z) => { const fx = clamp((x + FAR) / FC, 0, FN - .01), fz = clamp((z - FZ) / FC, 0, FN - .01), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * (FN + 1) + i; return (FM[k] * (1 - u) + FM[k + 1] * u) * (1 - v) + (FM[k + FN + 1] * (1 - u) + FM[k + FN + 2] * u) * v; };
S.FM = FM; S.FN = FN; S.H0 = H0; S.words = words;
const HM = new Float32Array((N + 1) * (N + 1));
function height(x, z) {
  const fx = clamp((x + HALF) / CELL, 0, N - .001), fz = clamp((z - Z0) / CELL, 0, N - .001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, w = N + 1;
  const a = HM[j * w + i], b = HM[j * w + i + 1], c = HM[(j + 1) * w + i], d = HM[(j + 1) * w + i + 1];
  // misma diagonal que la malla que se dibuja
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
function grad(x, z, e = 1.5) { return [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)]; }
const slope = (x, z) => Math.hypot(...grad(x, z, 2));
const metres = h => Math.round(MAP.h0 + (h - H0) * MAP.sc), mt = u => Math.round(u * MAP.sc / 10) * 10, alti = (x, z) => height(x, z) - H0;

/* ---------- Solares del pueblo ---------- */
// El centro antiguo (iglesia, plaza y sus casas) no se toca. Junto a las calles quedan solares para los edificios del jugador: calle, lado (1 al sur, -1 al norte), x, radio que admite y estrellas con las que se abre.
const CASAS = [], SOLAR = [], VENTAJA = { demanda: .12, gusto: .3, ronda: .45 }, SOLARES = [
  [ATRAS, -1, 2.9, 1.75, 1], [CALLE, 1, 18.2, 2.85, 1], [ATRAS, 1, 5.4, 2.05, 1], [ATRAS, 1, -13.6, 2.05, 1],
  [CALLE, -1, -21.5, 2.85, 1], [CALLE, -1, 23.6, 2.85, 1], [CALLE, -1, 31.6, 2.05, 1], [CALLE, -1, -30.5, 3.35, 1],
  [CALLE, 1, 27.6, 2.05, 2], [ATRAS, -1, 22.6, 2.85, 3], [ATRAS, 1, 14.6, 2.05, 3], [ATRAS, 1, -23.2, 2.85, 4], [ATRAS, -1, 32.4, 2.05, 4], [ATRAS, 1, 23.4, 2.85, 5]];
// Un edificio menor que su solar se arrima a la calle, para que las fachadas sigan la línea
// y los que tienen terraza o piscina delante, a la distancia de la calle que piden ya mejorados al máximo
const FRENTE = { cafe: 4.3, restaurante: 4.5, spa: 4.5, terraza: 5, escuela: 3.3, garaje: 4.1 }, FONDO = r => r < 2 ? 1.2 : r < 2.5 ? 1.1 : r < 3 ? .8 : .35;
const enSolar = ([st, l, X, , ], r, j = 0, lejos = 0) => { const d = st.dir(X), k = Math.hypot(1, d), q = l * Math.max(r + 1.32, lejos), nx = -d / k, nz = 1 / k; return [+(X + nx * q).toFixed(2), +(st.at(X) + nz * q).toFixed(2), +(Math.atan2(-l * nx, -l * nz) + j).toFixed(3)]; };
function trazaPueblo() { // qué casas y qué solares caben en esta montaña; el suelo de todos queda llano desde el principio
  CASAS.length = SOLAR.length = 0; DECOR.length = 0;
  SOLARES.forEach((q, i) => { const j = (hash(i, 77) - .5) * .12, [x, z, a] = enSolar(q, q[3], j); if (S.roadD(x, z) < q[3] + 1.25 || Math.abs(height(x, z) - H0) > 2.5 || relieve(x, z, q[3]) > .2) return; const [xf, zf] = enSolar(q, q[3], 0, q[3] + 1.32 + FONDO(q[3])); SOLAR.push({ i, x, z, a, xf, zf, f: FONDO(q[3]), r: q[3], e: q[4], j }); });
  for (const d of [[...IGLESIA, 0, 'iglesia'], ...HOUSES]) { const [x, z, , k] = d; if (!(Math.hypot(height(x + 2, z) - height(x - 2, z), height(x, z + 2) - height(x, z - 2)) < 1.7 && Math.abs(height(x, z) - H0) < 7 && S.roadD(x, z) > 2.9)) continue; // solo casas en suelo llano
    if (k != 'iglesia' && SOLAR.some(s => dist(x, z, s.x, s.z) < s.r + 1.78 || dist(x, z, s.xf, s.zf) < Math.min(s.r, 2) + 1.78)) continue;
    CASAS.push([...d, 1]); }
  const lejos = ([x, z, , k]) => k == 'iglesia' ? -9 : Math.max(0, Math.abs(x + 4) - 27) / 5 + Math.max(0, z - 116) / 3.2 + hash(x, z) * 1.3, l = [...CASAS].sort((a, b) => lejos(a) - lejos(b)), n = Math.round(Math.min(20, l.length * .62)); // las del centro están siempre; el resto llega repartido entre las estrellas 2 y 5
  l.forEach((d, i) => d[5] = i < n ? 1 : 2 + Math.floor((i - n) / (l.length - n) * 4));
  for (const [x, z] of CASAS) level(x, z, 1.5); for (const s of SOLAR) { level(s.xf, s.zf, s.r, height(s.x, s.z)); level(s.x, s.z, s.r); }
}
S.crece = () => { // casas que hay con las estrellas de ahora; donde el jugador ya tiene algo no aparece ninguna
  const n = DECOR.length; DECOR.length = 0; for (const d of CASAS) { const [x, z, , k, , e] = d; if (e > G.stars || k != 'iglesia' && (G.blds.some(b => dist(x, z, b.x, b.z) < (BLDS[b.t]?.r || 1.6) + 1.7) || S.roadD(x, z) < 2.6 || G.lifts.some(l => segDist(x, z, l.ax, l.az, l.bx, l.bz) < 2.6) || G.pistes.some(p => p.pts.some(q => dist(q[0], q[1], x, z) < 3)))) continue; DECOR.push(d); }
  S.pueblo = [MAP.id, G.stars, DECOR.length].join(); return DECOR.length - n;
};
S.hueco = t => t == 'terraza' ? 2.7 : BLDS[t].r; // la terraza se alarga hacia delante al mejorarla: pide un solar grande
S.solares = (t, no) => { const hay = G.blds.filter(b => b != no), m = G.money; G.money = 1e12; const o = sin('blds', no, () => SOLAR.map(s => { // t: qué edificio se quiere poner; no: el que se está trasladando. ok: libre y cabe. cerrado: faltan estrellas
  const R0 = t ? S.hueco(t) : 0, [x, z] = t ? enSolar(SOLARES[s.i], Math.min(R0 + .12, s.r), 0, FRENTE[t]) : [s.x, s.z], b = hay.find(b => dist(b.x, b.z, s.x, s.z) < (BLDS[b.t]?.r || 1.6) + s.r - .3);
  return { ...s, cx: s.x, cz: s.z, x, z, b, cerrado: s.e > G.stars, cabe: R0 <= s.r, ok: !b && s.e <= G.stars && R0 <= s.r && !S.checkBld(t || 'aseos', x, z) }; })); G.money = m; return o; };
S.enPueblo = b => b.x > CALLE.a && b.x < CALLE.b && Math.min(Math.abs(b.z - CALLE.at(b.x)), Math.abs(b.z - ATRAS.at(b.x))) < 7.2;
S.ambiente = () => { // de 0 a 1: cuánta vida dan al pueblo los edificios del jugador; cuenta más la variedad que repetir
  if (!G) return 0; const v = {}; for (const b of G.blds) { const T = BLDS[b.t]; if (T && !b.ob && (T.cap || T.beds) && S.enPueblo(b)) (v[b.t] = v[b.t] || []).push(1 + ((b.lv || 1) - 1) * .3); }
  let p = 0; for (const k in v) v[k].sort((a, b) => b - a).forEach((n, i) => p += n * (i ? .35 : 1)); return clamp(p / 8, 0, 1);
};
const ronda = g => { // al acabar de esquiar, parte de la gente se queda a tomar algo en el pueblo
  if (g.did.ronda || G.h > 16.6 || g.sat < 40 || dist(g.x, g.z, HUB.x, HUB.z) > 60) return; g.did.ronda = 1; const l = G.blds.filter(b => (b.t == 'cafe' || b.t == 'restaurante' || b.t == 'terraza') && !b.ob && S.enPueblo(b) && (b.in | 0) < capOf(b)); if (!l.length || Math.random() > .15 + VENTAJA.ronda * S.ambiente()) return; const b = pick(l); goTo(g, b.x, b.z, 'enter', b); return true; };

/* ---------- Catálogo ---------- */
const DIFF = [
  { k: 'verde', color: '#1f9d55' }, { k: 'azul', color: '#1769d2' }, { k: 'roja', color: '#dc2430' }, { k: 'negra', color: '#17171c' }];
// max: longitud máxima en metros reales; S.setMap la pasa a la escala de cada mapa.
// cls: suelo, silla, cabina, vaiven (dos coches que suben y bajan a la vez). wind: a qué ritmo sigue con ventisca. w: semanas de obra.
const LIFTS = {
  telecuerda: { n: 'Telecuerda', g: 'De arrastre', d: 'Una cuerda y a sujetarse. Lo más barato para el jardín de nieve.', base: 1200, per: 30, sp: 2.6, gap: 2.6, cap: 1, up: 50, max: 250, grad: .3, star: 1, cls: 'suelo', y: .3, w: 1, inv: 1, wind: .6 },
  cinta: { n: 'Cinta', g: 'De arrastre', d: 'Para debutantes. Corta y cómoda.', base: 3000, per: 55, sp: 2.8, gap: 3, cap: 1, up: 110, max: 300, grad: .3, star: 1, cls: 'suelo', y: 0, w: 2, inv: 1, wind: .6 },
  telesqui: { n: 'Telesquí de plato', g: 'De arrastre', d: 'Arrastra uno a uno. A los debutantes no les gusta.', base: 6500, per: 80, sp: 4.6, gap: 5, cap: 1, up: 240, max: 1500, grad: .6, star: 1, cls: 'suelo', y: .95, w: 3, wind: .6, joy: -.05 },
  ancla: { n: 'Telesquí de ancla', g: 'De arrastre', d: 'Arrastra de dos en dos: el doble de gente que el de plato.', base: 9000, per: 95, sp: 4.8, gap: 5, cap: 2, up: 300, max: 1600, grad: .55, star: 1, cls: 'suelo', y: 1, w: 3, wind: .6, joy: -.05 },
  biplaza: { n: 'Telesilla biplaza', g: 'Telesillas', d: 'Antiguo y tranquilo, pero llega a donde no llega un telesquí.', base: 14000, per: 140, sp: 4.6, gap: 7, cap: 2, up: 420, max: 1700, grad: 1, star: 1, cls: 'silla', y: 1.5, w: 5, wind: .5 },
  telesilla: { n: 'Telesilla triplaza', g: 'Telesillas', d: 'Pinza fija y tres plazas.', base: 20000, per: 190, sp: 5.4, gap: 8.5, cap: 3, up: 620, max: 1900, grad: 1, star: 2, cls: 'silla', y: 1.6, w: 6, wind: .55 },
  cuatro: { n: 'Telesilla cuatriplaza', g: 'Telesillas', d: 'El caballo de batalla de cualquier estación.', base: 26000, per: 220, sp: 5.6, gap: 8.5, cap: 4, up: 740, max: 2200, grad: 1, star: 2, cls: 'silla', y: 1.6, w: 7, wind: .6, joy: .1 },
  rapido: { n: 'Telesilla desembragable', g: 'Telesillas', d: 'Seis plazas y el doble de veloz.', base: 48000, per: 320, sp: 9.5, gap: 13, cap: 6, up: 1150, max: 3000, grad: 1, star: 3, cls: 'silla', y: 1.6, w: 8, wind: .65, joy: .3, fair: 1 },
  burbuja: { n: 'Telesilla con burbuja', g: 'Telesillas', d: 'Ocho plazas con cubierta y asiento caliente. Encanta los días de frío.', base: 72000, per: 400, sp: 11, gap: 15, cap: 8, up: 1500, max: 3000, grad: 1, star: 4, cls: 'silla', y: 1.7, w: 9, wind: .85, joy: .5, warm: 1, fair: 1.8 },
  telemix: { n: 'Telemix', g: 'Cabinas', d: 'Mezcla sillas y cabinas en el mismo cable: cada cual elige.', base: 80000, per: 420, sp: 10.5, gap: 14, cap: 8, up: 1600, max: 3000, grad: 1.1, star: 4, cls: 'silla', y: 1.9, w: 9, wind: .75, joy: .5, warm: .5, fair: 2 },
  cabina: { n: 'Telecabina', g: 'Cabinas', d: 'Diez plazas a cubierto: gusta aunque haga frío.', base: 95000, per: 460, sp: 11, gap: 19, cap: 10, up: 1900, max: 4000, grad: 1.1, star: 3, cls: 'cabina', y: 2.2, w: 10, wind: 1, joy: .5, warm: 1, fair: 2.5 },
  tricable: { n: 'Telecabina tricable', g: 'Cabinas', d: 'Cabinas de 28 plazas sobre tres cables. Salva valles enteros y no la para el viento.', base: 240000, per: 700, sp: 15, gap: 36, cap: 28, up: 3400, max: 4500, grad: 1.1, star: 5, cls: 'cabina', y: 3.4, w: 13, wind: 1, joy: .8, warm: 1, fair: 5 },
  funicular: { fuera: 1, n: 'Funicular', g: 'Grandes obras', d: 'Dos trenes sobre raíles. Ni el viento ni la niebla lo detienen.', base: 110000, per: 380, sp: 13, cap: 60, dwell: 5, up: 1700, max: 2500, grad: .9, star: 3, cls: 'tren', y: .2, w: 12, wind: 1, joy: .5, warm: 1, fair: 2.5 },
  teleferico: { n: 'Teleférico', g: 'Grandes obras', d: 'Dos cabinas de 45 plazas y casi sin torres. Con ventisca no funciona.', base: 160000, per: 300, sp: 17, cap: 45, dwell: 6, up: 2300, max: 3700, grad: 1.2, star: 4, cls: 'vaiven', y: 3.6, w: 12, wind: 0, joy: .9, warm: 1, fair: 4 }
};
const RIT = 1.1; for (const T of Object.values(LIFTS)) { T.m = T.max; T.per /= ESC; T.sp *= RIT; if (T.dwell) T.dwell /= 1.4; if (T.gap) T.gap *= RIT / 1.4; } // velocidad y separación bajan a la vez: suben despacio pero cabe la misma gente por hora
S.rate = (t, L, v = 1) => { const T = LIFTS[t]; return T.dwell ? T.cap / (L / T.sp / v + T.dwell / v) : T.cap * T.sp * v / T.gap; }; // personas por segundo de juego
const BLDS = {
  cafe: { n: 'Cafetería', d: 'Quita el hambre.', cost: 5000, up: 70, r: 1.6, cap: 14, need: 'hun', pay: 8, joy: 4, star: 1, w: 2, inv: 1 },
  aseos: { n: 'Aseos', d: 'Nadie los pide hasta que faltan.', cost: 1800, up: 20, r: 1.1, cap: 8, need: 'wc', pay: 0, joy: 2, star: 1, w: 1, inv: 1 },
  alquiler: { n: 'Alquiler de esquís', d: 'Cuatro de cada diez vienen sin material.', cost: 6500, up: 80, r: 1.6, cap: 20, need: 'gear', pay: 15, joy: 5, star: 1, w: 2, inv: 1 },
  acceso: { n: 'Acceso por carretera', d: 'Carretera, aparcamiento y taquilla en otro punto de la montaña. Reparte a la gente y caben 90 visitantes más.', cost: 9000, per: 60, up: 60, r: 4.4, park: 90, star: 1, w: 5, flat: .31 },
  parking: { n: 'Aparcamiento', d: 'Caben 60 visitantes más.', cost: 4000, up: 20, r: 3.3, park: 60, star: 1, w: 3, flat: .27 },
  escuela: { n: 'Escuela de esquí', d: 'Los debutantes aprenden y se atreven con más.', cost: 9000, up: 130, r: 1.7, cap: 12, need: 'learn', pay: 24, joy: 10, star: 2, w: 4 },
  garaje: { n: 'Garaje de pisapistas', d: 'De aquí salen cada noche las máquinas que alisan las pistas de su zona.', cost: 5000, up: 30, r: 2, star: 1, w: 2, inv: 1 },
  socorro: { n: 'Puesto de socorro', d: 'Sus socorristas atienden a los heridos de las pistas cercanas.', cost: 2500, up: 20, r: 1.4, star: 1, w: 1, inv: 1 },
  taller: { n: 'Taller de mantenimiento', d: 'Sus mecánicos cuidan los remontes de toda la estación. Va cerca de la base de un remonte.', cost: 2500, up: 20, r: 1.8, star: 1, w: 1, inv: 1 },
  canon: { n: 'Cañón suelto', d: 'Fabrica nieve para las pistas que tenga al lado cuando hiela.', cost: 3200, up: 45, r: .5, star: 2, range: 40, w: 1, flat: .9 },
  restaurante: { n: 'Restaurante', d: 'Comida de verdad, mejor aún con vistas.', cost: 16000, up: 220, r: 2, cap: 34, need: 'hun', pay: 19, joy: 10, star: 3, w: 6 },
  terraza: { n: 'Terraza con música', d: 'Descanso y buen humor.', cost: 12000, up: 150, r: 1.9, cap: 26, need: 'tir', pay: 9, joy: 11, star: 3, w: 4 },
  hotel: { n: 'Hotel', d: '40 camas: ingresos cada noche y clientes fijos.', cost: 55000, up: 700, r: 2.8, beds: 40, star: 3, w: 12, flat: .28 },
  spa: { n: 'Balneario', d: 'El capricho que más se recuerda.', cost: 30000, up: 350, r: 2, cap: 22, need: 'tir', pay: 28, joy: 18, star: 4, w: 9 }
};
const STAFF = {
  pisa: { n: 'Pisapistas', d: 'Cada máquina deja lisos unos 3,5 km de pista por noche, en la zona de su garaje.', w: 110 },
  soc: { n: 'Socorristas', d: 'Atienden a quien se hace daño. Cuanto más cerca está su puesto, antes llegan.', w: 90 },
  mec: { n: 'Mecánicos', d: 'Cada uno mantiene al día dos remontes, estén donde estén.', w: 100 }
};
const ADS = {
  radio: { n: 'Cuña en la radio local', cost: 700, days: 2, f: 1.2 },
  redes: { n: 'Campaña en redes', cost: 2200, days: 4, f: 1.35 },
  tele: { n: 'Anuncio en televisión', cost: 7000, days: 6, f: 1.6 }
};
const STARS = [null, { v: 0, r: 0 }, { v: 300, r: 45 }, { v: 1800, r: 52 }, { v: 6000, r: 60 }, { v: 15000, r: 68 }];
const WX = {
  sol: { n: 'Soleado', f: 1.12 }, nubes: { n: 'Nublado', f: 1 }, nieve: { n: 'Nevando', f: .85 }, ventisca: { n: 'Ventisca', f: .4 }, lluvia: { n: 'Lluvia abajo', f: .6 } };
const PNAMES = ['El Rebeco', 'La Marmota', 'Los Abetos', 'La Umbría', 'Tubo Norte', 'El Collado', 'La Solana', 'Arroyo Helado', 'El Mirador', 'Las Nieves', 'La Cornisa', 'El Zorro', 'Paso del Lobo', 'La Chimenea', 'El Balcón', 'Loma Larga', 'La Ardilla', 'El Glaciar', 'Los Neveros', 'La Perdiz', 'El Armiño', 'Gran Diagonal', 'La Bajada', 'Pinar Alto', 'El Águila', 'La Garganta', 'Las Palas', 'El Buitre', 'Las Hayas', 'Luna Fría'];
const NAMES = ['Lucía', 'Mateo', 'Vega', 'Hugo', 'Carmen', 'Leo', 'Nora', 'Iker', 'Aitana', 'Pau', 'Inés', 'Bruno', 'Sara', 'Unai', 'Marta', 'Nico', 'Jimena', 'Álex', 'Rocío', 'Diego', 'Elsa', 'Marc', 'Irene', 'Gael'];
const SKILL = ['Debutante', 'Intermedio', 'Avanzado', 'Experto'];
const SUIT = [[1, .35, .02, 0], [.4, 1, .6, .08], [.12, .6, 1, .7], [.04, .3, .85, 1]];
S.dentro = (x, z) => Math.min(HALF - Math.abs(x), z - Z0, Z1 - z); // cuánto falta hasta el borde del mapa
Object.assign(S, { HALF, Z0, Z1, FAR, FZ, FC, REACH: 28 * ESC,  CELL, N, HM, HUB, ROAD, LOT, STOP, CALLE, ATRAS, IGLESIA, CASAS, SOLAR, mt, alti, MAPS, DECOR, DIFF, LIFTS, BLDS, STAFF, ADS, STARS, WX, NAMES, SKILL, height, grad, slope, metres, noise, fbm, clamp, smooth, dist });

const OPEN = 8.5, CLOSE = 17.5, { DAY, NIGHT, SEASON, STEP } = (root.TEMPORADA || require('./temporada.js'))(S, {}), REACH = 28 * ESC; // cada día con su noche es un mes del calendario
S.largo = () => SEASON; S.DAY = DAY; S.OPEN = OPEN; S.CLOSE = CLOSE; S.SEASON = SEASON;
let G, R, T;
S.on = () => { }; // avisos hacia la interfaz
const say = (t, kind, at) => S.on('msg', { t, kind, at });

/* ---------- Partida ---------- */
const newFin = () => ({ forfaits: 0, rent: 0, servicios: 0, hotel: 0, premios: 0, remontes: 0, pistas: 0, personal: 0, edificios: 0, obras: 0, otros: 0, nieve: 0, verano: 0, noche: 0 });
S.fresh = (map, name) => ({
  v: 4, map, name: name || MAPS[map].n, money: 60000, day: 0, h: 8.5, season: 1, rep: 50, stars: 1, visitors: 0, price: 22, loan: 0,
  lifts: [], pistes: [], blds: [{ id: 1, t: 'taquilla', x: 6, z: 90, a: 0 }], staff: { pisa: 1, soc: 0, mec: 0 },
  cal: SEASON, fc: [], sum: { w: 26 }, snow: null, water: 400, res: 0, vil: 1, obg: [], guns: 1,
  ad: null, boost: 0, corta: 1, fin: newFin(), hist: [], ops: {}, lastOps: {}, nid: 2, present: 0, best: {}, skied: 0, ev: null, evDay: 2, t: 0
});
S.start = g => {
  for (const b of g.blds) if (b.t == 'taquilla') Object.assign(b, { x: 6, z: 90, a: 0 }); // partidas de la primera versión
  S.setMap(g.map, g.desvio); if (!g.desvio) { const t = [...g.blds.filter(b => b.t != 'taquilla' && !b.road).map(b => [b.x, b.z, BLDS[b.t]?.r || 1.6]), ...g.lifts.flatMap(l => [[l.ax, l.az, 2], [l.bx, l.bz, 2]])]; if (t.some(q => S.roadD(q[0], q[1]) < q[2] + .8)) { g.desvio = t.map(q => [+q[0].toFixed(1), +q[1].toFixed(1), q[2] + 3.5]).filter(q => q[1] > 100); S.setMap(g.map, g.desvio); } else g.desvio = []; } // la carretera nueva rodea lo que ya estaba hecho
  G = S.G = g; if (g.sand && !g.tuto) g.real = 1; if(g.sum && g.sum.w>=SUMMER)g.sum.w=SUMMER-1; NOC.start(g, R); old(g); if (!g.sum && g.h>=CLOSE && g.noc && g.noc.ski==null) {g.noc.ski=0;g.noc.groomStart=19;} R = S.R = { guests: [], cars: [], lift: {}, come: [], ops: {}, sats: [], graph: 0, seen: 0, night: G.h > CLOSE }; NOC.start(g, R); T.start(G); PER.start(G, R);
  CAMPS.load(); S.rebuild(); PER.alta();
  S.crece(); VIA.arregla(); const back = G.present | 0; G.present = 0;
  if (G.h < 16) {
    const slots = S.lots().flatMap(p => Array.from({ length: S.plazas(p) }, (_, i) => [p, i])); let car = null;
    for (let i = 0; i < back; i++) { if (i % 3 == 0) { const q = slots.shift(); car = null; if (q) { const p = S.slot(...q); car = { lot: q[0], i: q[1], n: Math.min(3, back - i), back: 0, path: lane(p[0], p[1], q[0]), s: 0, st: 'park', x: p[0], z: p[1], dir: p[2] + Math.PI, end: p[2], col: i % 8 }; R.cars.push(car); } } spawn(true, null, car); }
    IA.restore(R.guests,G.profiles);
    for(const g of R.guests)decide(g);
    planArrivals(true);
  }
  delete G.profiles;
};
function old(g) { // completa las partidas de versiones anteriores
  if (g.v < 3) { g.v = 3; g.day = Math.min(g.day, 20); g.fc = []; g.sum = null; Object.assign(g, { water: 400, res: 0, vil: 1, obg: [], guns: 1 }); g.mis = 0; for (const p of g.pistes) p.sec = null; for (const l of g.lifts) if (!LIFTS[l.t]) l.t = 'telesilla'; g.skip = 1; }
  if (g.v < 4) { // mapa al doble: cada cosa sigue en el mismo sitio de la montaña y el pueblo no se mueve
    g.v = 4; for (const l of g.lifts) { [l.ax, l.az] = esc(l.ax, l.az); [l.bx, l.bz] = esc(l.bx, l.bz); } for (const p of g.pistes) { p.pts = even(p.pts.map(q => esc(q[0], q[1])), 2).map(a => [+a[0].toFixed(2), +a[1].toFixed(2)]); p.len = 0; p.sec = null; }
    for (const b of g.blds) if (b.z < 78 || Math.abs(b.x) > 56) [b.x, b.z] = esc(b.x, b.z); g.best = {}; }
  if (!g.snow) newSnow(); initWeather(g); for (const p of g.pistes) if (!p.sec) p.sec = secs(p).map(() => p.sn || 45); half = -1;
}
S.save = () => {
  const profiles=R.guests.filter(g=>g.st!=='out'&&!g.leave).map(IA.snapshot);
  G.present=profiles.length;G.saved=Date.now();
  return JSON.parse(JSON.stringify({...G,profiles}));
};
const fecha = (d = G.day) => G.sum ? new Date(2026 + G.season - 1, 4, 1 + Math.floor((G.sum.w+(G.sum.f||0))*7)) : new Date(2026 + G.season - 1, 11 + d, 1);
S.date = d => { const t = fecha(d); return MAP.sur ? new Date(t.getFullYear(), t.getMonth() - 6, t.getDate()) : t; }; // en el hemisferio sur la temporada va de junio a octubre
// En el modo sandbox nada cuesta dinero y todo está desbloqueado, pero las obras siguen el calendario normal.
const pay = (n, k) => { if (G.sand) { if (n > 0 && k != 'obras') G.fin[k] += n; return; } G.money += n; G.fin[k] += n; };
const libre = () => !!(R.quiet || G.tuto && G.sand && !G.real); // solo preparar estaciones y las lecciones rápidas de la montaña de prácticas
S.abierto = inv => !!(G.sum || inv || libre()); S.cabe = (w, o, g) => !w || !G.sum || libre() || S.prevision(o, { w, W: w, g }).fin <= SUMMER; S.libreObra = libre;
S.sandbox = map => { const g = S.fresh(map); return Object.assign(g, { sand: 1, real: 1, sum: { w: 9 }, corta: 0, money: 1e9, stars: 5, rep: 60, res: 2, water: S.WATER[2], staff: { pisa: 3, soc: 2, mec: 3 } }); };
S.pay = pay;
const star = () => G.stars;

/* ---------- Tiempo y nieve por alturas ---------- */
// La montaña se divide en franjas de altura. En cada una: d nieve asentada (cm), f nieve recién caída, w humedad (0-1), i hielo (0-1).
const B = 20, SUMMER = 31; S.SUMMER = SUMMER;
const bandY = b => S.lo + (S.hi - S.lo) * b / (B - 1), bandAt = y => clamp((y - S.lo) / (S.hi - S.lo) * (B - 1), 0, B - 1);
S.at = y => { const k = bandAt(y), i = Math.min(B - 2, Math.floor(k)), u = k - i, q = G.snow, m = a => a[i] * (1 - u) + a[i + 1] * u; return { d: m(q.d), f: m(q.f), w: m(q.w), i: m(q.i) }; };
S.depth = y => { const a = S.at(y); return a.d + a.f; };
const KIND = { polvo: ['Nieve polvo', 1.2], dura: ['Nieve compacta', 1], primavera: ['Nieve primavera', .85], humeda: ['Nieve húmeda', .72], hielo: ['Placas de hielo', .6], nada: ['Sin nieve', .3] };
S.kind = (y, dep) => { const a = S.at(y); return KIND[(dep ?? a.d + a.f) < 3 ? 'nada' : a.f > 6 && a.w < .3 ? 'polvo' : a.i > .45 ? 'hielo' : a.w > .7 ? 'humeda' : a.w > .35 ? 'primavera' : 'dura']; };
const seasonT = m => [-.8, -.2, 2.6, 5.5, 9.5, 13.5, 16.5, 16.5, 12, 7, 2, .2][m]; // media a 1.500 m
const cotaOf = t => Math.round((MAP.h0 + t / .0065 - 250) / 50) * 50;
const FUNDE = .095, CUNDE = 3.8; // la nieve sigue al calendario: si un día de juego vale más días, cunde más
const mesDe = d => new Date(2026, 11+d, 1).getMonth(), tDe = (y, mes) => seasonT(mes) - (metres(y) - 1500) * .0065 + MAP.t * .5; // temperatura media a esa altura
// Four independent weekly outlooks per compressed month. A winter's wetness and
// temperature anomalies are saved, so bad winters can genuinely happen.
const WEEKS=4, weatherBias=()=>({wet:(Math.random()-.5)*.24,temp:(Math.random()-.5)*2.8});
function weather(i,prev,bias={wet:0,temp:0}) {
  const month=mesDe(Math.min(Math.floor(i/WEEKS),SEASON-1)),base=seasonT(month)-(MAP.h0-1500)*.0065+MAP.t*.5+bias.temp;
  let t=base+(Math.random()-.5)*11;if(prev)t=t*.67+prev.t*.33;
  const probability=clamp(.37+bias.wet+(prev?.s>0?.12:-.035),.13,.68),wet=Math.random()<probability,storm=wet&&Math.random()<.14;
  const s=wet?(storm?24+Math.random()*18:6+Math.random()*14):0,a=.08+Math.random()*.38,b=Math.min(.99,a+.30+Math.random()*.38),c=cotaOf(t);
  return {week:i,k:!wet?(Math.random()<.58?'sol':'nubes'):c>MAP.h0+60?'lluvia':storm?'ventisca':'nieve',t:Math.round(t),s:Math.round(s),c,a,b,dc:Math.round((Math.random()-.6)*8)*50};
}
const wxPhase=h=>clamp(NOC.parte(h)*WEEKS,0,WEEKS-1e-8), wxIndex=(g,h=g.h)=>g.day*WEEKS+Math.floor(wxPhase(h));
function initWeather(g,reset=false){
  const i=wxIndex(g);if(reset||!g.wxClimate||g.fc?.[0]?.week!==i){g.wxClimate=reset||!g.wxClimate?weatherBias():g.wxClimate;g.fc=[];g.wxIndex=i;}
  g.wxIndex=i;while(g.fc.length<4)g.fc.push(weather(i+g.fc.length,g.fc.at(-1),g.wxClimate));
}
function weatherSync(i){
  if(G.wxIndex===i)return;
  if(i<G.wxIndex||i-G.wxIndex>WEEKS){initWeather(G);return;}
  while(G.wxIndex<i){G.fc.shift();G.wxIndex++;G.fc.push(weather(G.wxIndex+G.fc.length,G.fc.at(-1),G.wxClimate));}
}
S.weatherWeek=()=>G.wxIndex;
S.weatherDates=i=>{const m=S.date(Math.floor(i/WEEKS)),n=new Date(m.getFullYear(),m.getMonth()+1,0).getDate(),w=i%WEEKS;return [new Date(m.getFullYear(),m.getMonth(),1+Math.floor(w*n/WEEKS)),new Date(m.getFullYear(),m.getMonth(),Math.floor((w+1)*n/WEEKS))];};
S.weatherGenerate=(n=SEASON*WEEKS,bias=weatherBias())=>{const a=[];for(let i=0;i<n;i++)a.push(weather(i,a.at(-1),bias));return a;};
const weatherPhase=(w,h)=>w.week==null?h:clamp(wxPhase(h)-(w.week%WEEKS),0,1);
S.cota=(w=G.fc[0],h=G.h)=>w.c+w.dc*clamp((weatherPhase(w,h)-w.a)/Math.max(w.week==null?1:.001,w.b-w.a),0,1);
S.falling=()=>{const w=G.fc[0],f=w&&weatherPhase(w,G.h);return !G.sum&&w&&w.s&&f>w.a&&f<w.b?clamp(w.s/14,.35,1.8):0;};
S.temp=(y,h=G.h)=>(G.sum?seasonT(fecha().getMonth())-(MAP.h0-1500)*.0065+MAP.t*.5:G.fc[0].t)+2.6*Math.cos((h-14)/12*Math.PI)-(y-H0)*MAP.sc*.0065;
// Primera nieve: el 1 de diciembre hay hierba abajo y nieve arriba. Cada año llega antes o después (G.oto, en grados).
const primera = (y, s = G.oto) => { const x = -1 - tDe(H0, 11) * .25 + (metres(y) - MAP.h0) * .0065 - s; return x > 0 ? Math.min(110, 15 * Math.pow(x, .75)) : 0; };
const nevado0 = b => primera(bandY(b));
const otono = () => { G.oto = +((Math.random() + Math.random() - 1) * 1.1).toFixed(2); };
function newSnow() { // cómo está la montaña al empezar
  if (G.oto == null) otono(); G.snow = { d: [], f: [], w: [], i: [] }; for (let b = 0; b < B; b++) { const m = (bandY(b) - H0) * MAP.sc; G.snow.d.push(G.sum ? G.sum.w < 4 ? clamp(m * .1 - 40, 0, 90) : 0 : nevado0(b)); G.snow.f.push(0); G.snow.w.push(.1); G.snow.i.push(.05); }
}
const secPts = p => { const n = clamp(Math.round(p.pts.length / 20), 2, 9); return Array.from({ length: n }, (_, i) => p.pts[Math.round((i + .5) / n * (p.pts.length - 1))]); };
const secs = p => secPts(p).map(q => height(...q));
const secIndex = (p, i) => clamp(Math.floor(i / Math.max(1, p.pts.length - 1) * p.sec.length), 0, p.sec.length - 1);
S.secIndex = secIndex;
const snowFor = pts => { const a = secs({ pts }).map(y => S.depth(y) * .9); return { sec: a, sn: Math.min(...a) }; };
S.secs = p => secs(p).map((y, i) => ({ y, m: metres(y), d: p.sec[i], k: S.kind(y, p.sec[i])[0] }));
const looseGuns = () => G.blds.filter(b => b.t == 'canon' && !b.ob);
const guns = p => p.gun ? 1 : Math.min(.8, looseGuns().filter(b => p.pts.some(q => dist(...q, b.x, b.z) < BLDS.canon.range)).length * .3);
S.baseGun = b => dist(b.x, b.z, HUB.x, HUB.z) < 20;
S.gunPatch = b => [b.x + Math.sin(b.a || 0) * 3, b.z + Math.cos(b.a || 0) * 3];
S.towSnow = l => !G.sum && !off(l) && LIFTS[l.t].cls == 'suelo' ? 24 : 0;
// Índice espacial: las huellas de nieve se consultan también por los visitantes al caminar.
let snowGrid, snowGraph = -1, snowG;
S.snowAt = (x, z) => {
  let d = S.depth(height(x, z)); if (d >= 8) return d;
  const cell = (a, b) => Math.floor(a / 4) + ',' + Math.floor(b / 4);
  if (!snowGrid || snowG != G || snowGraph != R.graph) {
    snowGrid = new Map(); snowG = G; snowGraph = R.graph;
    const add = (a, b, q) => { const k = cell(a, b); if (!snowGrid.has(k)) snowGrid.set(k, []); snowGrid.get(k).push(q); };
    for (const p of G.pistes) if (!p.ob) p.pts.forEach((q, i) => add(...q, [q[0], q[1], p, i]));
    for (const l of G.lifts) if (LIFTS[l.t].cls == 'suelo' && !l.ob) { const n = Math.max(1, Math.ceil(dist(l.ax, l.az, l.bx, l.bz) / 2)); for (let i = 0; i <= n; i++) { const a = l.ax + (l.bx-l.ax)*i/n, b = l.az + (l.bz-l.az)*i/n; add(a,b,[a,b,l]); } }
    for (const b of looseGuns()) { const q = S.gunPatch(b); add(...q,[...q,b]); }
  }
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [a,b,o,k] of snowGrid.get(cell(x+i*4,z+j*4)) || []) {
    const r = dist(x,z,a,b);
    if (o.pts) { const s = secIndex(o,k); d = Math.max(d, r < 1.65*S.widthAt(o,k) ? o.sec[s] : r < 5*S.widthAt(o,k) ? (o.spill?.[s] || 0) * (1-r/(5*S.widthAt(o,k))) : 0); }
    else if (o.ax != null) { if (r < 1.2) d = Math.max(d,S.towSnow(o)); }
    else if (r < 8) d = Math.max(d,(o.snowMade || 0) * (1-r/8));
  }
  return d;
};
S.WATER = [400, 900, 2000]; const TARGET = 55; S.TARGET = TARGET;
S.pisada = p => clamp((p.q - 40) / 50, 0, 1); // de 0 a 1: cuánto han apretado la nieve los pisapistas
const solDe = d => (10 + clamp(-tDe(H0, 11), 0, 6) * 1.5) * smooth((d * STEP - 50) / 66); // desde febrero el sol calienta cada vez más
// Avanza dh horas la nieve q de la montaña. Devuelve, para cada franja, lo caído, lo fundido y la temperatura.
function franjas(q, w, h, dh, sol, ver, span) { // ver: en verano se funde al ritmo que espera S.prevision
  const dD=[], phase=span?(span[0]+span[1])/2:weatherPhase(w,h), c=w.c+w.dc*clamp((phase-w.a)/Math.max(w.week==null?1:.001,w.b-w.a),0,1), dq=ver?dh:dh*CUNDE, rate=span?w.s*Math.max(0,Math.min(span[1],w.b)-Math.max(span[0],w.a))/Math.max(.001,w.b-w.a):w.s&&h>w.a&&h<w.b?w.s/(w.b-w.a)*dq:0, on=rate>0, dia=Math.max(0,Math.cos((h-13)/12*Math.PI));
  for (let b = 0; b < B; b++) {
    const y = bandY(b), m = metres(y), t = w.t + 2.6 * Math.cos((h - 14) / 12 * Math.PI) - (m - MAP.h0) * .0065, ts = t + sol * dia * (w.k == 'sol' ? 1.6 : 1); let add = 0, melt = 0;
    if (on) { const cold = clamp((m - c) / 120 + .5, 0, 1); add = rate * cold * (1 + clamp((m - MAP.h0) / 1500, 0, 1) * .5); melt += rate * (1 - cold) * .3; q.w[b] += (1 - cold) * .07 * dh; q.i[b] *= 1 - .12 * cold * dh; }
    if (ts > 0) { melt += (ver ? .16 : FUNDE) * ts * dq * (w.k == 'sol' ? 1.25 : 1); q.w[b] += .035 * ts * dh; } else { if (q.w[b] > .25) q.i[b] += .035 * dh; q.w[b] -= .05 * dh * (1 - t * .1); }
    q.i[b] = clamp(q.i[b] - .004 * dh, 0, 1); q.w[b] = clamp(q.w[b], 0, 1); q.f[b] += add; const set = q.f[b] * Math.min(.5, .03 * dh); q.f[b] -= set; q.d[b] += set * .5;
    let k = melt; const mf = Math.min(q.f[b], k); q.f[b] -= mf; q.d[b] = clamp(q.d[b] - (k - mf), 0, 260); dD.push([add, melt, t]);
  }
  return dD;
}
const enPista = (d, add, melt, pis) => clamp(d + add * .8 - melt * (1.05 - .5 * pis), 0, 200); // la nieve pisada es más densa y se funde más despacio que la de fuera
const CHORRO = .6, RESERVA = TARGET, RESTART = 32; // cm por hora de un cañón a pleno rendimiento, y hasta dónde guardan nieve para el final del invierno
const frio = (gun, t) => gun == 2 ? t < 11 ? clamp((3 - t) / 6, .45, 1.15) : 0 : t < -1 ? clamp((1 - t) / 6, .33, 1.15) : 0; // cuanto más frío, más nieve fabrican
function snowStep(dh, w, h, span) { // avanza dh horas la nieve de la montaña y la de las pistas
  const dD = franjas(G.snow, w, h, dh, G.sum ? 0 : solDe(G.day), G.sum, span), dq = G.sum ? dh : dh * CUNDE;
  G.water = Math.min(S.WATER[G.res], G.water + dq * 5 * (1 + G.res)); R.guns = {}; R.gunSecs = {}; R.fab = R.fab || {}; let cost = 0;
  const loose = looseGuns(), made = new Map(), band = y => { const k = bandAt(y), j = Math.min(B - 2, Math.floor(k)), u = k - j; return a => dD[j][a] * (1-u) + dD[j+1][a]*u; };
  const make = (d, f, cov, v) => { const a = Math.max(0, Math.min(CHORRO * f * cov * dq, RESERVA - d, G.water / Math.max(.001,v))); G.water -= a*v; cost += a*v*9; return a; };
  for (const p of G.pistes) {
    const xy = secPts(p), ys = xy.map(q => height(...q)), pis = S.pisada(p), enabled = G.guns && !G.sum && !p.closed && !p.ob && !S.nightP?.(p); let fab = 0;
    if (!p.sec || p.sec.length != ys.length) p.sec = ys.map(() => p.sn || 0);
    if (!p.spill || p.spill.length != ys.length) p.spill = ys.map(() => 0);
    if (!p.gunDemand || p.gunDemand.length != ys.length) p.gunDemand = ys.map(() => 0);
    const running = R.gunSecs[p.id] = ys.map(() => 0);
    ys.forEach((y,i) => { const m = band(y), d0 = enPista(p.sec[i],m(0),m(1),pis), nearby = loose.filter(b => dist(...xy[i], b.x,b.z) < BLDS.canon.range), cov = p.gun ? 1 : Math.min(.8,nearby.length*.3);
      let d = d0; p.spill[i] = Math.max(0,p.spill[i]-m(1)*1.15);
      // Histéresis: se empieza a fabricar al bajar de 32 cm y se para con 55 cm, no al máximo de acumulación.
      p.gunDemand[i] = enabled && cov && d < RESERVA && (d < RESTART || p.gunDemand[i]) ? 1 : 0;
      if (p.gunDemand[i]) { const a = make(d,frio(p.gun,m(2)),cov,p.len/ys.length/100/ESC*S.widthAt(p,(i+.5)/ys.length*(p.pts.length-1))); if (a > 0) { d+=a; running[i]=1; fab+=a/ys.length; p.spill[i]=Math.min(45,p.spill[i]+a*.5); if (!p.gun) for (const b of nearby) made.set(b,Math.max(made.get(b)||0,a*.6)); } }
      if (d >= RESERVA-.01) p.gunDemand[i]=0; p.sec[i]=d;
    });
    R.guns[p.id]=+running.some(Boolean); if (fab) R.fab[p.id]=(R.fab[p.id]||0)+fab; p.sn=Math.min(...p.sec);
  }
  for (const b of loose) {
    const m=band(height(b.x,b.z)); b.snowMade=Math.max(0,(b.snowMade||0)-m(1)*1.15);
    let a=made.get(b)||0;
    if (G.guns && !G.sum && S.baseGun(b)) {
      const current=b.snowMade+S.depth(height(b.x,b.z));
      b.snowDemand=current<RESERVA && (current<RESTART || b.snowDemand) ? 1 : 0;
      if (b.snowDemand) a=Math.max(a,make(current,frio(1,m(2)),.6,.045));
    } else b.snowDemand=0;
    if(a>0) { b.snowMade=Math.min(RESERVA,b.snowMade+a); R.guns['b'+b.id]=1; }
  }
  if (cost) pay(-cost,'nieve');
}
const noviembre = (y, gun, s = G.oto) => gun == 2 ? TARGET : TARGET * (tDe(y, 11) + s < 3 ? clamp((2.6 - tDe(y, 11) - s) / 4, .75, 1) : 0); // hasta dónde pueden llenar los cañones antes de abrir, según el frío que haga a esa altura
function prepara() { // las cuatro últimas semanas antes de abrir, los cañones van dejando base en sus pistas
  R.guns = {}; R.gunSecs = {}; if (!G.guns) return; const f = clamp((G.sum.w - SUMMER + 4) / 4, 0, 1); let cost = 0, agua = S.WATER[G.res], loose = looseGuns(); 
  for (const p of G.pistes) { if (p.closed || p.ob) continue; const xy=secPts(p),ys=xy.map(q=>height(...q)),volume=p.len/ys.length/100/ESC;
    if(!p.spill||p.spill.length!=ys.length)p.spill=ys.map(()=>0);
    ys.forEach((y,i)=>{const v=volume*S.widthAt(p,(i+.5)/ys.length*(p.pts.length-1)),near=loose.filter(b=>dist(...xy[i],b.x,b.z)<BLDS.canon.range),cov=p.gun?1:Math.min(1,near.length*.42);if(!cov)return;const target=noviembre(y,p.gun)*cov, a=Math.min(Math.max(0,target*f-p.sec[i]),TARGET/2,agua/v);
      if(a>0){p.sec[i]+=a;p.spill[i]=Math.min(45,(p.spill[i]||0)+a*.5);agua-=a*v;cost+=a*v*9;R.guns[p.id]=1;(R.gunSecs[p.id]||=ys.map(()=>0))[i]=1;if(!p.gun)for(const b of near){b.snowMade=Math.min(TARGET,(b.snowMade||0)+a*.2);R.guns['b'+b.id]=1;}}});p.sn=Math.min(...p.sec); }
  for (const b of looseGuns().filter(S.baseGun)) { const a = Math.max(0,Math.min(noviembre(height(b.x,b.z),1)*f-(b.snowMade||0),agua/.045)); if(a>0){b.snowMade=(b.snowMade||0)+a;agua-=a*.045;cost+=a*.045*9;R.guns['b'+b.id]=1;} }
  if (cost) pay(-cost, 'nieve');
}
/* Cuándo suele haber nieve: veinticuatro inviernos de prueba por montaña, siempre los mismos */
let CLI, cliK; const AZAR = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function clima() { // para cada franja y día, en cuántos de los inviernos abriría una pista: sin cañones, con ellos y con los de cualquier temperatura
  const key = G.map + STEP + SEASON; if (cliK == key) return CLI; cliK = key; const N = 24, o = [0, 1, 2].map(() => Array.from({ length: SEASON }, () => new Float32Array(B))), rn = Math.random; Math.random = AZAR(77);
  try { for (let n = 0; n < N; n++) { const s = (Math.random() + Math.random() - 1) * 1.1, q = { d: [], f: [], w: [], i: [] }, P = [0, 1, 2].map(() => []); for (let b = 0; b < B; b++) { const y = bandY(b), a = primera(y, s); q.d.push(a); q.f.push(0); q.w.push(.1); q.i.push(.05); for (const g of [0, 1, 2]) P[g].push(Math.max(a * .85, g ? noviembre(y, g, s) : 0)); }
    let forecast=S.weatherGenerate(); for (let d = 0; d < SEASON; d++) { for (let g = 0; g < 3; g++) for (let b = 0; b < B; b++) if (P[g][b] >= 10) o[g][d][b] += 1 / N;
      for (let k=0;k<4;k++) for(let j=0;j<6;j++){const h=OPEN+k*6+j+.5,D=franjas(q,forecast[d*4+k],h,1,solDe(d),false,[j/6,(j+1)/6]); for (let g = 0; g < 3; g++) for (let b = 0; b < B; b++) { let v = enPista(P[g][b], D[b][0], D[b][1], .8); if (g && v < TARGET) v = Math.min(TARGET, v + CHORRO * frio(g, D[b][2]) * CUNDE); P[g][b] = v; } }
      for (const p of P) for (let b = 0; b < B; b++) p[b] = Math.max(0, p[b] - 1 - CUNDE); } } } finally { Math.random = rn; }
  return CLI = o;
}
S.vida = (p, gun = p.gun | 0) => S.vidaY(secs(p), gun);
S.vidaY = (ys, gun) => { // [primer día, último día] con nieve la mayoría de los inviernos en esas alturas, o null
  const c = clima()[gun], ks = [].concat(ys).map(bandAt); let a = -1, z = -1; for (let d = 0; d < SEASON; d++) if (ks.every(k => { const j = Math.min(B - 2, Math.floor(k)), u = k - j; return c[d][j] * (1 - u) + c[d][j + 1] * u >= .5; })) { if (a < 0) a = d; z = d; } return a < 0 ? null : [a, z]; };
S.conGun = p => p.gun ? p.gun : [p.ob, p.prox].some(w => w && (w.k == 'gun' || w.g)) ? 1 : 0; // cañones ya puestos, instalándose o encargados
S.gunYa = p => p.gun ? p.gun : p.ob && !p.ob.plan && (p.ob.k == 'gun' || p.ob.g) ? 1 : 0; // los que estarán listos este invierno
S.alDia = (p, g = S.gunYa(p)) => [0, 1, 2, 3].every(d => (c => secs(p).map(bandAt).every(k => { const j = Math.min(B - 2, Math.floor(k)), u = k - j; return c[j] * (1 - u) + c[j + 1] * u > (g ? .75 : .85); }))(clima()[g][d])); // ¿tendrá nieve casi seguro desde el primer día y en las semanas siguientes?
S.gunPor = p => !G.guns ? 'Cañones apagados' : R.guns?.[p.id] ? 'Cañones fabricando nieve' : G.sum ? 'Con cañones' : p.closed ? 'Con cañones' : p.sec?.every(d => d >= RESTART && !p.gunDemand?.some(Boolean)) ? 'Cañones en espera: ya hay buena base' : G.water < 5 ? 'Cañones parados: la balsa está vacía' : 'Cañones parados: no hiela lo bastante'; // qué hacen ahora
S.fechaDia = d => { const t = new Date(2026 + G.season - (G.sum && G.first != null ? 0 : 1), 11 + Math.round(d), 1); return MAP.sur ? new Date(t.getFullYear(), t.getMonth() - 6, t.getDate()) : t; };
S.lineaNieve = () => { for (let b = 0; b < 60; b++) { const y = H0 + (S.hi - H0) * b / 59; if (S.depth(y) >= 8) return b ? Math.round(metres(y) / 10) * 10 : 0; } return Infinity; }; // altura desde la que hay nieve; 0 si llega hasta abajo
let half=-1,snowHour=OPEN;
function snowClock(){
  const k=Math.floor(G.h*2),i=wxIndex(G),changed=i!==G.wxIndex;
  if(k===half&&!changed)return;
  if(half<0||G.h<snowHour)snowHour=Math.max(OPEN,G.h-.5);
  half=k;
  // Integrate elapsed time up to the exact weekly boundary before shifting the forecast.
  const endHour=Math.min(OPEN+24,G.h),from=Math.max(snowHour,endHour-4);
  for(let h=from;h<endHour-1e-8;){const end=Math.min(endHour,h+.5),a=wxPhase(h),b=wxPhase(end),span=b-a;
    if(span>0)for(let j=Math.floor(a);j<=Math.floor(b);j++){
      const lo=Math.max(a,j),hi=Math.min(b,j+1);if(hi<=lo)continue;
      weatherSync(G.day*WEEKS+j);const w=G.fc[0];snowStep((end-h)*(hi-lo)/span,w,(h+end)/2,w.week==null?undefined:[lo-j,hi-j]);
    }
    h=end;
  }
  snowHour=endHour;weatherSync(i);refreshNight();S.on('snow');
}

/* ---------- Verano y obras ---------- */
const VIL = [null, 0, 45000, 120000], RES = [0, 24000, 60000];
S.works = () => { // obras grandes que se pueden encargar: devuelve opciones por cada cosa
  const o = []; if (G.vil < 3) o.push({ k: 'vil', o: null, t: G.vil == 1 ? 'Pista de hielo y mercado en la plaza' : 'Plaza iluminada con guirnaldas y fuente', d: tx`El pueblo atrae más gente: +${G.vil == 1 ? 10 : 12} % de demanda.`, c: VIL[G.vil + 1], w: G.vil == 1 ? 8 : 12 });
  if (G.res < 2) o.push({ k: 'res', o: null, t: G.res ? 'Ampliar la balsa de agua' : 'Construir una balsa de agua', d: tx`Guarda ${S.WATER[G.res + 1]} m³ para los cañones, en vez de ${S.WATER[G.res]}.`, c: RES[G.res + 1], w: 6 }); return o.filter(x => !G.obg.some(q => q.k == x.k));
};
S.upCost = (l, t) => Math.round(Math.max(.4 * liftCost(t, l), liftCost(t, l) - .5 * (liftCost(l.t, l) + S.mejVale(l))) / 100) * 100; // las mejoras del antiguo no pasan al nuevo, pero descuentan la mitad
const liftCost = (t, l) => LIFTS[t].base + LIFTS[t].per * dist(l.ax, l.az, l.bx, l.bz);
S.tope = (t, n) => Math.max(LIFTS[t].max, ...MAP.real.filter(q => q[0] == n && q[1] == t).map(q => dist(...q.slice(2, 6)) + .1)); // los remontes que existen de verdad pueden medir lo que miden
S.canUp = (l, t) => { const T = LIFTS[t], L = dist(l.ax, l.az, l.bx, l.bz); return t != l.t && !T.fuera && LIFTS[t].base > LIFTS[l.t].base && S.libre(t) && L <= S.tope(t, l.name) && L >= 10 && Math.abs(height(l.bx, l.bz) - height(l.ax, l.az)) / L <= T.grad && sostiene(t, l); };
/* ---------- Mejoras de los remontes ---------- */
// l.mj = { vel, com }: 1 a 3, y si falta es 1. La fiabilidad va en l.over (0 a 2). Cada paso: [nombre, qué es]. Lo que no figura en un tipo, ese remonte no lo admite.
S.LINEAS = { vel: 'Velocidad', com: 'Comodidad', fia: 'Fiabilidad' };
const MEJ = (() => {
  const mot = ['Motor más potente', 'El cable corre más y sube más gente por hora.'], alf = ['Cinta de embarque', 'La gente sube ya en marcha y el cable puede ir más rápido.'], and = ['Estaciones más largas', 'Más sitio para frenar, subir y volver a acelerar.'], aco = ['Asientos acolchados', 'Se nota en cada subida.'], rep = ['Respaldo alto y reposapiés', 'Se sube descansando las piernas.'], cal = ['Asientos calefactados', 'Nadie llega arriba helado.'],
    fijo = { vel: [alf, mot], com: [aco, rep] }, cab = { vel: [mot, and], com: [aco, ['Calefacción y ventanales', 'Se viaja caliente y mirando la montaña.']] }, tel = { vel: [mot], com: [['Perchas con amortiguador', 'Arrancan sin tirón: a los debutantes deja de molestarles.']] };
  return { telecuerda: {}, cinta: { com: [['Galería cubierta', 'Un túnel transparente que resguarda del viento y la nieve.']] }, telesqui: tel, ancla: tel, biplaza: fijo, telesilla: fijo, cuatro: fijo, rapido: { vel: [mot, and], com: [aco, cal] }, burbuja: { vel: [mot, and], com: [rep, ['Butacas individuales', 'Cada plaza con su butaca, como en un buen coche.']] },
    telemix: cab, cabina: cab, tricable: cab, funicular: cab, teleferico: { vel: [mot, ['Andenes a los dos lados', 'Se sale por un lado y se entra por el otro.']], com: cab.com } };
})(), FIA = [['Gran revisión', 'Queda como nuevo y se avería la mitad.'], ['Motor de reserva', 'Si falla el principal, la gente sigue subiendo. Las paradas duran la mitad.']];
const VEL = [0, 1, 1.12, 1.25], CMX = [0, 0, .6, 1.3], AVE = [1, .5, .25], MEJC = { vel: [.12, .2], com: [.08, .16] }, MEJW = { vel: [2, 3], com: [1, 2], fia: [2, 2] };
const linea = (t, k) => k == 'fia' ? t == 'telecuerda' ? [] : FIA : MEJ[t]?.[k] || [];
S.mjn = (l, k) => k == 'fia' ? 1 + Math.min(2, +(l.over || 0)) : Math.min(l.mj?.[k] || 1, 1 + linea(l.t, k).length); // nivel actual, de 1 a 3
S.vel = l => VEL[S.mjn(l, 'vel')];
S.rateDe = (l, L) => S.rate(l.t, L ?? R.lift[l.id]?.L ?? dist(l.ax, l.az, l.bx, l.bz), S.vel(l));
S.upDe = l => Math.round(LIFTS[l.t].up * (1 + .06 * (S.mjn(l, 'vel') - 1) + .04 * (S.mjn(l, 'com') - 1)));
S.fairDe = l => LIFTS[l.t].cls == 'suelo' ? 0 : (LIFTS[l.t].fair || 0) + .3 * (S.mjn(l, 'vel') - 1) + .4 * (S.mjn(l, 'com') - 1);
S.averia = l => (.012 + (1 - l.cond) * .22) * AVE[S.mjn(l, 'fia') - 1]; // probabilidad de avería en un día
S.para = l => l.over > 1 ? 15 : 30; // cuánto dura parado
S.gusto = l => { const T = LIFTS[l.t]; return Math.round(clamp(52 + 26 * (T.joy || 0) + 6 * (T.warm || 0) + 11 * (S.mjn(l, 'com') - 1) + 5 * (S.mjn(l, 'vel') - 1) - Math.min(36, Math.max(0, (l.cola || 0) - 5) * 2), 5, 100)); }; // de 0 a 100, lo que opina quien lo usa: tipo, comodidad, rapidez y cola
const mejC = (l, k, n) => { const c = k == 'fia' ? LIFTS[l.t].base * [.08, .14][n - 1] + 500 : liftCost(l.t, l) * MEJC[k][n - 1]; return Math.max(400, Math.round(c / 100) * 100); }; // lo que cuesta pasar del nivel n al siguiente
S.mejVale = l => ['vel', 'com'].reduce((a, k) => { for (let n = 1; n < S.mjn(l, k); n++) a += mejC(l, k, n); return a; }, 0);
S.mejoras = l => { // filas del panel: qué nivel tiene cada línea y qué traería el siguiente
  const w = l.prox || l.ob, abre = !w || w.k == 'mej' && (l.prox || w.w == w.W && G.sum);
  return ['vel', 'com', 'fia'].filter(k => linea(l.t, k).length).map(k => {
    const n = S.mjn(l, k), max = 1 + linea(l.t, k).length, q = linea(l.t, k)[n - 1], r = { k, n: S.LINEAS[k], lv: n, max }; if (!q) return r;
    const f = k == 'fia' ? { ...l, over: n } : { ...l, mj: { ...l.mj, [k]: n + 1 } }, pc = o => (S.averia(o) * 100).toLocaleString(L.loc[L.id], { maximumFractionDigits: 1 }) + ' %', nu = v => Math.round(v).toLocaleString(L.loc[L.id], { useGrouping: 'always' });
    if (k == 'fia' && n == 1) f.cond = 1;
    return { ...r, t: q[0], d: q[1], c: mejC(l, k, n), w: MEJW[k][n - 1], enc: w?.k == 'mej' && !!w.m[k], abre: !!abre,
      cambia: [...(k == 'vel' ? [['Viajes al día', nu(S.rateDe(l) * 98), nu(S.rateDe(f) * 98)]] : []), ...(k == 'fia' ? [['Riesgo de avería por semana', pc(l), pc(f)]] : [['Satisfacción', S.gusto(l), S.gusto(f)]]), ...(k == 'fia' || G.sand ? [] : [['Coste semanal', nu(S.upDe(l)) + ' €', nu(S.upDe(f)) + ' €', 1]])] };
  });
};
S.mejora = (l, k) => { // encarga el siguiente paso de una línea; si ya hay otra mejora esperando, va en la misma obra
  const q = S.mejoras(l).find(m => m.k == k); if (!q?.t || !q.abre || q.enc) return; if (G.money < q.c) return tx('No te llega el dinero');
  const w = l.prox || l.ob; if (!w) return S.order(l, { k: 'mej', m: { [k]: q.lv + 1 }, w: q.w, c: q.c });
  pay(-q.c, 'obras'); l.cost = (l.cost || 0) + Math.round(q.c * .5); w.m[k] = q.lv + 1; w.c += q.c; w.w++; w.W++; S.on('work');
};
const mejHecha = (l, m) => { for (const k in m) if (k == 'fia') { l.over = m.fia - 1; if (l.over == 1) l.cond = 1; } else l.mj = { ...l.mj, [k]: m[k] }; };
/* ---------- Niveles de los edificios ---------- */
S.NIVEL = ['', 'Básico', 'Bueno', 'De primera']; // b.lv: 1 a 3; si falta es 1
S.LV = [null, { cap: 1, joy: 1, up: 1, pay: 1, al: .8, sp: 1 }, { cap: 1.6, joy: 1.3, up: 1.45, pay: 1.15, al: 1.15, sp: .85 }, { cap: 2.4, joy: 1.65, up: 2.1, pay: 1.35, al: 1.6, sp: .7 }]; // capacidad, gusto, coste diario, gasto por cliente, alcance y tiempo de espera
const lv = b => S.LV[b.lv || 1], capOf = b => Math.round(BLDS[b.t].cap * lv(b).cap), LEJOS = 50; S.capOf = capOf;
S.alcance = (b, n = b.lv || 1) => S.SERV?.[b.t] ? S.SERV[b.t].r[n - 1] : BLDS[b.t]?.need ? Math.round(LEJOS * S.LV[n].al) : 0; // desde dónde viene la gente, en unidades del mapa
S.plazasDe = (b, n = b.lv || 1) => { const T = BLDS[b.t]; return S.SERV?.[b.t] ? S.SERV[b.t].n[n - 1] : T.park ? T.park + (b.t == 'parking' ? (n - 1) * 40 : 0) : Math.round((T.beds || T.cap || 0) * S.LV[n].cap); };
const MEJB = { garaje: ['Más portones y máquinas', 'Gran base de pisapistas'], socorro: ['Más camillas y motos de nieve', 'Clínica de montaña'], taller: ['Más bancos de trabajo', 'Nave de mantenimiento'], cafe: ['Más mesas y cocina propia', 'Cafetería con mirador'], aseos: ['Más cabinas y calefacción', 'Aseos con vestuario'], alquiler: ['Material nuevo y taller', 'Tienda con material de competición'], parking: ['Segunda planta', 'Tercera planta'], escuela: ['Más monitores y aula', 'Escuela con jardín de nieve'], restaurante: ['Comedor más amplio', 'Cocina de autor y mirador'], terraza: ['Barra doble y estufas', 'Escenario y zona cubierta'], hotel: ['Una planta más', 'Hotel de cuatro estrellas'], spa: ['Piscina exterior más grande', 'Circuito termal completo'] };
S.amplia = o => { const n = o.lv || 1, T = BLDS[o.t]; if (!T || n > 2 || !(MEJB[o.t] || S.SERV?.[o.t])) return null; // la obra que lo sube de nivel
  return { k: 'lv', t: MEJB[o.t]?.[n - 1] || (n == 1 ? 'Ampliar el edificio' : 'Reforma completa'), d: S.SERV?.[o.t] ? '' : 'Cierra mientras duran las obras.', c: Math.round(T.cost * (n == 1 ? .8 : 1.4) / 100) * 100, w: T.inv ? n + 1 : n == 1 ? 4 : 6, ...(T.inv ? { inv: 1 } : {}) }; };
S.jobs = o => { // obras posibles sobre un remonte, un edificio o una pista
  if (o.ob || o.prox) return []; const j = [];
  if (o.pts) {
    const race=RACE.job(o); if(race)j.push(race);
    if (!o.lit) j.push({ k: 'light', t: 'Iluminación nocturna', d: 'Instala focos para abrir hasta las 22:00 con los remontes conectados.', c: Math.max(1800,Math.round(o.len*2)*10), w: 2 });
    if (!o.wide) j.push({ k: 'wide', t: o.widths ? 'Nivelar la pista' : 'Ensanchar y nivelar', d: o.widths ? 'Abre con 6 cm de nieve y se estropea menos.' : 'Abre con 6 cm de nieve, se estropea la mitad y cabe más gente.', c: Math.round(o.len * 3.5) * 10, w: 5 });
    if (o.gun == 1) j.push({ k: 'gun2', t: 'Cañones para cualquier temperatura', d: 'Fabrican nieve hasta con 11 °C: la pista aguanta toda la temporada.', c: Math.round(o.len * 7) * 10, w: 4 });
  } /* los remontes van en S.mejoras */ else if (BLDS[o.t]) { const q = S.amplia(o); if (q) j.push(q); }
  return j;
};
S.order = (o, j) => { // encarga una obra
  if (!j) return tx('Obra no disponible'); if(j.k==='race'){j=o&&RACE.job(o);if(!j)return tx('Obra no disponible');}
  const va = S.abierto(j.inv) && (S.cabe(j.w, o) || j.inv && G.sum); if (G.money < j.c) return tx('No te llega el dinero'); pay(-j.c, 'obras');
  const w = { k: j.k, w: j.w, W: j.w, to: j.to, t: j.t, c: j.c, m: j.m, ...(j.inv ? { inv: 1 } : {}) }; if (o && !va) { o.prox = w; o.cost = (o.cost || 0) + Math.round(j.c * .5); S.on('work'); return; } if (!o && !va) w.plan = 1; if (o) { o.ob = w; o.cost = (o.cost || 0) + Math.round(j.c * .5); S.rebuild(); } else G.obg.push(w); if (libre()) { w.w = 0; workWeeks(0); } S.on('work');
};
S.gunCost = p => Math.round(p.len * 2.1 * S.widthMean(p)) * 10; S.GUNW = 2;
S.addGuns = p => { // cañones fijos a lo largo de toda la pista: se instalan en verano, y en invierno quedan encargados
  const c = S.gunCost(p), n = S.GUNW, w = p.ob; if (S.conGun(p) || p.prox?.k == 'del') return; if (G.money < c) return tx('No te llega el dinero'); pay(-c, 'obras');
  const mas = q => { q.g = 1; q.w += n; q.W = (q.W || q.w - n) + n; }, plan = w?.plan; p.cost = (p.cost || 0) + Math.round(c * (plan ? 1 : .5));
  if (libre()) p.gun = 1; else if (w && (plan || S.cabe(w.w + n, p, 1))) mas(w); // la pista aún está en obras: van en la misma
  else if (p.prox) { mas(p.prox); p.prox.c = (p.prox.c || 0) + c; } else { const o = { k: 'gun', t: 'Instalar cañones', w: n, W: n, c }; if (G.sum && !w && S.cabe(n, p, 1)) p.ob = o; else p.prox = o; }
  S.on('guns', p); S.on('work');
};
S.canDel = (kind, o) => S.abierto() || (kind == 'lifts' ? !!LIFTS[o.t].inv : kind == 'blds' && !!BLDS[o.t].inv);
S.obT = w => w.k == 'mej' ? tx`Mejora: ${Object.keys(w.m).map(k => L.low(tx(S.LINEAS[k]))).join(', ')}` : w.k == 'nueva' ? tx('Construcción') : w.k == 'mod' ? tx`Cambio a ${L.low(tx(LIFTS[w.to].n))}` : tx(w.t); // qué obra es, en el idioma elegido
S.pending = () => [...G.obg.map(w => [null, w]), ...['lifts', 'pistes', 'blds'].flatMap(k => G[k].filter(o => o.ob).map(o => [o, o.ob, k]))];
function empieza() { for (const [, w] of S.pending()) delete w.plan; for (const k of ['lifts', 'pistes', 'blds']) for (const o of [...G[k]]) if (o.prox) { const w = o.prox; o.prox = null; if (w.k == 'del') S.remove(k, o); else if (o.ob && (w.k == 'gun' || w.g)) { o.ob.g = 1; o.ob.w += S.GUNW; o.ob.W += S.GUNW; } else o.ob = w; } }
S.cancela = (kind, o) => { // un encargo que aún no ha empezado se anula sin coste
  if (o.prox) { pay(o.prox.c || 0, 'obras'); o.cost -= Math.round((o.prox.c || 0) * .5); o.prox = null; S.on('work'); } else if (o.ob?.plan) S.remove(kind, o, true); };
/* La nieve manda en las obras: abajo se empieza antes que arriba */
const SUCIO = 12, CORTA = 45, TOPE = 15; // cm con los que no se empieza, cm con los que se para una obra en marcha y semana en la que las máquinas ya abren paso
S.cotas = o => o?.pts ? [o.pts[o.pts.length - 1], o.pts[0]].map(q => height(...q)) : o?.ax != null ? [height(o.ax, o.az), height(o.bx, o.bz)] : o?.x != null ? [height(o.x, o.z), height(o.x, o.z)] : [H0, H0]; // suelo de la parte baja y de la alta
S.hecho = w => clamp(1 - w.w / w.W + (G.sum && !w.nv && !w.plan ? (G.sum.f || 0) / w.W : 0), 0, .995); // de 0 a 1, contando la semana en curso
const frena = (w, W, d, sem, q) => { if ((q.g || q.k == 'gun') && sem > TOPE) return false; /* los cañones se rematan también con las primeras nieves */ const p = 1 - w / W; return (p > 0 ? d[p < .35 ? 0 : 1] > CORTA && sem > TOPE : sem < TOPE && d[0] > SUCIO) || p < .35 + .001 && 1 - (w - 1) / W > .35 && sem < TOPE && d[1] > SUCIO; };
function avanza(o, w) { if (!G.sum) return !!w.inv; const [a, b] = S.cotas(o); w.nv = +frena(w.w, w.W, [S.depth(a), S.depth(b)], G.sum.w, w); return !w.nv; }
S.fase = w => { if (w.plan || w.k != 'nueva' && w.k != 'mod') return ''; let p = S.hecho(w); if (w.k == 'mod') { if (p < .35) return tx('Desmontando el antiguo'); p = (p - .35) / .65; } return tx(p < .16 ? 'Cimentando las torres' : p < .7 ? 'Levantando las torres' : p < .88 ? 'Rematando las estaciones' : p < .95 ? 'Tendiendo el cable' : 'Últimos montajes y pruebas'); }; // de un remonte
S.faseB = w => { const p = S.hecho(w); return tx(p < .1 ? 'Preparando el terreno' : p < .19 ? 'Echando los cimientos' : p < .4 ? 'Levantando la estructura' : p < .6 ? 'Cerrando los muros' : p < .82 ? 'Montando el tejado' : 'Rematando la obra'); }; // de un edificio
S.prevision = (o, w) => { // en qué semana del verano empezará y acabará, con el tiempo normal de esa montaña
  const c = S.cotas(o), d = c.map(y => S.depth(y)), w0 = G.sum ? G.sum.w + (G.sum.f || 0) : 0; let q = w.w, ini = w.w < w.W ? 0 : null, s = Math.floor(w0);
  for (; s < 90 && q > .01; s++) { if (s >= SUMMER) { q -= 1; continue; } if (!frena(q, w.W, d, s, w)) { if (ini == null) ini = Math.max(w0, s); q -= 1; }
    const m = new Date(2026, 4, 8 + s * 7).getMonth(); d.forEach((v, i) => { const t = seasonT(m) - (metres(c[i]) - 1500) * .0065 + MAP.t * .5; d[i] = Math.max(0, v - 48 * .16 * Math.max(0, t) * 1.1 - 2 + (t < 1 && m > 8 ? (m > 9 ? 11 : 6) : 0)); }); }
  return { ini: ini ?? s, fin: s + q, tarde: s + q > SUMMER };
};
S.fechaSem = w => { const t = new Date(2026 + G.season - 1, 4, 1 + Math.round(w * 7)); return MAP.sur ? new Date(t.getFullYear(), t.getMonth() - 6, t.getDate()) : t; };
function workWeeks(n) {
  let ch = 0; for (const [o, w, kind] of S.pending()) { if (w.plan || n && !avanza(o, w)) continue; if ((w.w -= n) > .01) continue; ch = 1; const name = o ? nom(o) : '';
    if (o) o.ob = null; else G.obg = G.obg.filter(q => q != w);
    if (w.k == 'mod') { const auto = L.ids.some(i => o.name.startsWith(i == 'es' ? LIFTS[o.t].n : L.dict[i]?.[LIFTS[o.t].n] || '\n')); o.t = w.to; o.cond = 1; o.over = 1; o.mj = null; if (auto) o.name = tx(LIFTS[o.t].n) + ' ' + o.id; delete R.lift[o.id]; }
    if (w.k == 'mej') mejHecha(o, w.m); if (w.k == 'over') { o.cond = 1; o.over = 1; } if (w.k == 'lv') o.lv = (o.lv || 1) + 1; if (w.k == 'wide') o.wide = 1; if(w.k==='race') RACE.apply(o,w.m); if(w.k==='resize'){o.widths=w.m.widths.slice();o.q=Math.min(o.q,85);} if (w.k == 'light') { o.lit = 1; o.nightOff = 0; } if (w.k == 'gun' || w.g) o.gun = o.gun || 1; if (w.k == 'gun2') o.gun = 2; if (w.k == 'vil') G.vil++; if (w.k == 'res') G.res++;
    say(w.k == 'nueva' ? tx`Obra terminada: ${name}.` : o ? tx`Obra terminada en ${name}: ${S.obT(w)}.` : tx`Obra terminada: ${S.obT(w)}.`, 'ok', o ? o.pts ? o.pts[0] : [o.x ?? o.ax, o.z ?? o.az] : [0, 92]);
    S.on('done', { o, kind, w }); }
  if (ch) S.rebuild();
}
S.closeSeason = () => { // final del invierno
  if (G.sum) return; const days = G.hist.filter(r => r.s == G.season); S.on('season', { n: G.season, v: days.reduce((a, r) => a + r.v, 0), net: days.reduce((a, r) => a + r.net, 0) });
  for(const g of R.guests)if(g.st!=='out')IA.remember(g);
  CAMPS.reset(); G.raceSession=null; T.temporada(); empieza(); G.sum = { w: 0 }; R.guns = {}; G.h = 12; G.today = 0; G.ev = null; Object.assign(R, { guests: [], cars: [], come: [], night: false, groom: [] }); for (const id in R.lift) { const q = R.lift[id]; q.q = []; q.car.forEach(c => c.length = 0); q.down = 0; } for (const b of G.blds) b.in = 0;
  for (const p of G.pistes) p.today = 0; S.rebuild(); S.on('summer');
};
S.openSeason = () => { // llega el 1 de diciembre
  if (!G.sum) return; let n = 0; while (G.sum && n++ < 60) summerWeek();
};
function summerWeek() {
  const g = G.sum, w0 = Math.floor(g.w); g.w = w0 + 1; const m = fecha().getMonth(), t = seasonT(m) + (Math.random() - .5) * 4 - (MAP.h0 - 1500) * .0065 + MAP.t * .5, wet = Math.random() < .4, w = { k: wet ? 'nieve' : 'sol', t, s: wet ? (m == 10 || m == 9 ? 26 : 14) : 0, c: cotaOf(t), a: 0, b: 24, dc: 0 };
  for (let k = 0; k < 8; k++) snowStep(6, w, k % 4 * 6 + 2);
  const beds = G.blds.reduce((a, b) => a + (b.ob ? 0 : (BLDS[b.t]?.beds || 0) * (lv(b).cap || 1)), 0), up = G.lifts.filter(l => !off(l) && LIFTS[l.t].cls != 'suelo').length;
  if (m > 4 && m < 9) { if (beds) pay(Math.round(beds * 38), 'hotel'); if (up) pay(Math.min(up, 6) * 260, 'verano'); } pay(-Math.round(20 * Object.values(G.staff).reduce((a, b) => a + b, 0)), 'personal'); if (G.loan) pay(-Math.round(G.loan * .002), 'otros');
  if (g.w == SUMMER - 7) otono(); if (g.w > SUMMER - 6) { const f = (g.w - SUMMER + 6) / 6, q = G.snow; for (let b = 0; b < B; b++) { q.d[b] += (Math.min(nevado0(b) * f, CORTA - 1) - q.d[b]) * .6; q.f[b] *= .15; } } if (g.w > SUMMER - 4) prepara();
  workWeeks(1); if (g.w == SUMMER - 5) for (const [o, w] of S.pending()) if (o && !w.av && S.prevision(o, w).tarde) { w.av = 1; say(tx`${nom(o)} no llegará a tiempo: quedará a medias hasta el próximo verano.`, 'bad', o.pts ? o.pts[0] : [o.x ?? o.ax, o.z ?? o.az]); }
  S.on('snow'); S.on('week');
  if (g.w >= SUMMER) { // empieza la temporada
    G.lastFin = G.fin; G.fin = newFin(); G.sum = null; G.season++; IA.newSeason(); if (G.first == null) G.season = 1; G.day = 0; G.h = OPEN; G.evDay = 2; initWeather(G,true); CAMPS.reset();
    const ant = G.pistes.map(p => p.sec); R.guns = {}; newSnow(); G.pistes.forEach((p, i) => { const c = G.guns && !p.closed ? guns(p) : 0; p.sec = secs(p).map((y, k) => Math.max(S.depth(y) * .85, c && ant[i] ? Math.min(TARGET, ant[i][k] || 0) : 0)); p.sn = Math.min(...p.sec); p.gunDemand = p.sec.map(() => 0); p.q = 95; p.warn = +(p.sn < need(p)); });
    G.first ??= 1; { const n = G.pistes.filter(p => !p.ob && !p.closed), k = n.filter(p => !p.warn).length; if (k < n.length) say(k ? tx`Abren ${k} de ${n.length} pistas. Las demás esperan más nieve.` : tx('Todavía no hay nieve para abrir ninguna pista. Los cañones ayudan a empezar antes.'), k ? 'ok' : 'bad'); }
    G.water = S.WATER[G.res]; half = -1; S.rebuild(); R.planned = 0; planArrivals(); madruga(); S.on('newday'); S.on('winter');
  }
}

/* ---------- Geometría de pistas y remontes ---------- */
S.makePts = raw => { // suaviza un trazo a mano y lo reparte en puntos cada 2 unidades
  let p = raw.map(a => [a[0], a[1]]);
  for (let k = 0; k < 2; k++) {
    if (p.length < 3) break;
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
    q.push(p[p.length - 1]); p = q;
  }
  const out = [p[0].slice()]; let need = 2;
  for (let i = 1; i < p.length; i++) {
    let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let d = dist(ax, az, bx, bz);
    while (d >= need) { const f = need / d; ax += (bx - ax) * f; az += (bz - az) * f; out.push([ax, az]); d -= need; need = 2; }
    need -= d;
  }
  return out.map(a => [+a[0].toFixed(2), +a[1].toFixed(2)]);
};
// Anchuras relativas al trazado original. Las partidas antiguas conservan exactamente su huella.
S.WIDTHS = [.65, 1, 1.8];
S.widthAt = (p, i = 0) => {
  const w = p.widths; if (!w?.length) return p.wide ? 1.35 : 1;
  const k = clamp(i, 0, w.length - 1), a = Math.floor(k), b = Math.min(a + 1, w.length - 1);
  return clamp(w[a] + (w[b] - w[a]) * (k - a), .65, 1.8);
};
const means = new WeakMap();
S.widthMean = p => { if (!p.widths?.length) return p.wide ? 1.35 : 1; if (!means.has(p.widths)) means.set(p.widths, p.widths.reduce((a,b)=>a+b,0)/p.widths.length); return means.get(p.widths); };
S.widthProfile = (raw, pts, legs, fallback = 1) => {
  if (!legs?.length || raw.length < 2) return pts.map(()=>fallback);
  const d=[0]; for(let i=1;i<raw.length;i++)d.push(d[i-1]+dist(...raw[i-1],...raw[i]));
  const n=pts.length, total=d.at(-1)||1, cuts=d.slice(1,-1).map(v=>v/total*(n-1));
  let j=0; return pts.map((_,i)=>{while(j<cuts.length && i>=cuts[j])j++; let w=legs[j]??fallback;
    for(const k of [j-1,j]) if(k>=0&&k<cuts.length){const r=Math.max(.5,Math.min(3,(cuts[k]-(cuts[k-1]??0))/2,((cuts[k+1]??n-1)-cuts[k])/2)); if(Math.abs(i-cuts[k])<r){const t=clamp((i-cuts[k]+r)/(2*r),0,1),e=t*t*(3-2*t); w=(legs[k]??fallback)*(1-e)+(legs[k+1]??fallback)*e;break;}}
    return +w.toFixed(3);
  });
};
S.resampleWidths = (p, pts) => pts.map((_,i)=>+S.widthAt(p,i*(p.pts.length-1)/Math.max(1,pts.length-1)).toFixed(3));
S.widthRange = p => {const a=p.widths||[S.widthAt(p)];return [Math.min(...a),Math.max(...a)];};
// Los espacios familiares son pistas del propio juego, no recintos superpuestos.
S.family = p => p?.use === 'beginner' || p?.use === 'sled';
S.familyName = use => use === 'sled' ? 'Zona de trineos' : 'Zona de debutantes';
S.pisteColor = p => p.use === 'sled' ? '#e5a545' : DIFF[p.diff].color;
S.familyCap = p => Math.max(4, Math.min(42, Math.round(p.len * S.widthMean(p) * .44)));
S.pisteInfo = (pts, via, widths, use) => { // via: lo que dice VIA.pista de las carreteras que cruza
  const n = pts.length, h = pts.map(p => height(p[0], p[1])), g = [];
  let low = h[0], rise = 0;
  for (let i = 1; i < n; i++) { low = Math.min(low, h[i]); rise = Math.max(rise, h[i] - low); }
  const span = use ? Math.min(3, n - 1) : 8;
  for (let i = 0; span > 0 && i + span < n; i++) g.push((h[i] - h[i + span]) / (span * 2));
  g.sort((a, b) => a - b);
  const s = g.length ? g[Math.floor(g.length * .8)] : 0, max = g.length ? g[g.length - 1] : 0, len = (n - 1) * 2;
  const diff = s < .28 ? 0 : s < .43 ? 1 : s < .6 ? 2 : 3;
  const w = S.widthMean({ widths }); return { ...(use ? {use} : {}), len, max, drop: h[0] - h[n - 1], rise, s, diff, weeks: Math.max(1, Math.ceil(2 * w)), cost: Math.round(len / ESC * 55 * w / 10) * 10 + (via ? via.cost : 0), tun: via ? via.n : 0 };
};
const inside = (x, z) => S.dentro(x, z) > 14;
S.left = () => G.sum ? SUMMER - Math.floor(G.sum.w) : 0;
const late = (w, o) => w && !S.cabe(w, o) && tx`Son ${w} semanas de obra y no acabaría antes de la temporada`;
S.checkPiste = (pts, widths, use, autoLift=true) => {
  if (pts.length < (use ? 5 : 9)) return tx('Sigue arrastrando cuesta abajo');
  const v = VIA.pista(pts, widths), i = S.pisteInfo(pts, v, widths,use), track={pts,widths,use};
  if (pts.some(p => !inside(p[0], p[1]))) return tx('Se sale de la montaña');
  if (i.drop < (use ? .7 : 4)) return tx('Empieza arriba y dibuja cuesta abajo');
  if (use) {
    if (i.max > (use==='sled'?.34:.27) || i.rise > 1.5) return tx('Busca una pendiente más suave para esta zona');
    if (S.widthRange(track)[0] < .95) return tx('Esta zona necesita anchura normal o ancha');
    if (use==='sled') {
      const n=pts.length-1, k=Math.max(0,n-2);
      if ((height(...pts[k])-height(...pts[n])) / ((n-k)*2) > .20) return tx('Termina en una zona más llana para frenar los trineos');
    }
  }
  if(pts.some((q,i)=>RACE.blockPoint(...q,1.35*S.widthAt(track,i))))return tx('Choca con las instalaciones de competición');
  // Trineos y esquiadores no comparten carril. El cruce normal con telearrastres se conserva.
  for (const q of G.pistes) if (use==='sled'||q.use==='sled') {
    for(let k=0;k<pts.length;k++) for(let j=1;j<q.pts.length;j++)
      if(segDist(...pts[k], ...q.pts[j-1], ...q.pts[j]) < 1.5*(S.widthAt(track,k)+Math.max(S.widthAt(q,j-1),S.widthAt(q,j)))+.5)
        return tx('Separa la zona de trineos de las pistas');
  }
  if(use==='sled'&&G.lifts.some(l=>LIFTS[l.t].cls==='suelo'&&pts.some((q,k)=>segDist(...q,l.ax,l.az,l.bx,l.bz)<1.5*S.widthAt(track,k)+1.2)))return tx('Separa la zona de trineos de los remontes de superficie');
  if (i.rise > 6) return tx('Hay un tramo que sube demasiado');
  if (i.max > .95) return tx('Hay un cortado: nadie podría bajar por ahí');
  for (const [x, z, r] of obras()) if (pts.some((p,k) => dist(p[0], p[1], x, z) < r + 1.4*S.widthAt(track,k))) return tx('Choca con un edificio');
  if (v.err) return v.err; if (pts.some(p => [CALLE, ATRAS].some(c => p[0] > c.a && p[0] < c.b && Math.abs(p[1] - c.at(p[0])) < 2))) return tx('Una pista no puede cruzar la carretera');
  for (const l of G.lifts) for (const [x, z] of [[l.ax, l.az], [l.bx, l.bz]]) if (pts.some((p, k) => k > 4 && k < pts.length - 5 && dist(p[0], p[1], x, z) < 2*S.widthAt(track,k))) return tx('Pasa por encima de la estación de un remonte');
  const lift=use&&autoLift?S.familyLiftPlan(pts,widths,use):null;
  if(use&&autoLift&&!lift)return tx('Deja espacio en un lateral para instalar la cinta o telecuerda.');
  if (G.money < i.cost+(lift?.cost||0)) return tx('No te llega el dinero');
};
S.liftInfo = (t, ax, az, bx, bz, noSnap=false) => {
  if (height(ax, az) > height(bx, bz)) [ax, az, bx, bz] = [bx, bz, ax, az];
  let name; if (!noSnap && !R.quiet && G.ready) for (const q of MAP.real) if (dist(ax, az, q[2], q[3]) < 11 && dist(bx, bz, q[4], q[5]) < 11) { [name, , ax, az, bx, bz] = q; break; }
  const T = LIFTS[t], len = dist(ax, az, bx, bz), rise = height(bx, bz) - height(ax, az);
  return { name, ax, az, bx, bz, len, rise, cost: Math.round((T.base * (G.alm.some(a => a.t == t) ? .3 : 1) + T.per * len) / 100) * 100, alm: G.alm.some(a => a.t == t) };
};
S.checkLift = (t, i, ignoreFunds=false) => {
  const T = LIFTS[t];
  if (i.len < (['cinta','telecuerda'].includes(t)?6:10)) return tx('Demasiado corto');
  if (i.len > S.tope(t, i.name)) { const q = Object.keys(LIFTS).filter(k => !LIFTS[k].fuera && S.libre(k) && i.len <= LIFTS[k].max && i.rise / i.len <= LIFTS[k].grad).sort((a, b) => LIFTS[a].base - LIFTS[b].base)[0]; return tx`Máximo ${mt(T.max).toLocaleString(L.loc[L.id], { useGrouping: 'always' })} m para ${L.low(tx(T.n))}` + '. ' + (q ? tx`Hasta ahí llega: ${L.low(tx(LIFTS[q].n))}` : tx('Hazlo en dos tramos: pon otro remonte donde acabe este')); }
  if (!inside(i.ax, i.az) || !inside(i.bx, i.bz)) return tx('Se sale de la montaña');
  if (i.rise < (t==='cinta'?0:t==='telecuerda'?.2:3)) return tx('Tiene que subir');
  if (i.rise / i.len > T.grad) return tx('Demasiado empinado para este remonte');
  const E = [[i.ax, i.az], [i.bx, i.bz]], suelo = T.cls == 'suelo', ux = (i.bx - i.ax) / i.len, uz = (i.bz - i.az) / i.len, en = f => [i.ax + ux * f, i.az + uz * f];
  if (!i.name) for (const [x, z] of E) if (relieve(x, z, 1.4) > .8) return tx('Demasiada pendiente para poner ahí la estación');
  for (const [x, z, r] of obras()) { for (const e of E) if (dist(...e, x, z) < r + 1.3) return tx('La estación choca con un edificio'); if (segDist(x, z, i.ax, i.az, i.bx, i.bz) < r + .7) return tx('El remonte pasa por encima de un edificio'); }
  if(E.some(e=>RACE.blockPoint(...e,2.4)))return tx('Choca con las instalaciones de competición');
  for (const e of E) if (S.roadD(...e) < 2.4) return tx('La estación taparía la carretera');
  if (suelo || T.cls == 'tren') for (let f = 1; f < i.len; f++) if (S.roadD(...en(f)) < 1.7) return tx('Este remonte va por el suelo y cortaría la carretera');
  if ((suelo||T.cls==='tren')&&G.pistes.some(p=>(RACE.is(p)||RACE.pending(p))&&RACE.surfaceConflict(p,i)))return tx('El tramo de competición no puede cruzar un remonte de superficie.');
  if ((suelo||T.cls==='tren')&&G.pistes.some(p=>p.use==='sled'&&p.pts.some((q,k)=>segDist(...q,i.ax,i.az,i.bx,i.bz)<1.5*S.widthAt(p,k)+1.2)))return tx('Separa la zona de trineos de los remontes de superficie');
  if (T.cls == 'tren') for (let f = 5; f < i.len - 5; f++) { const [x, z] = en(f); for (const p of G.pistes) for (let k = 1; k < p.pts.length; k++) if (dist(x, z, p.pts[k][0], p.pts[k][1]) < 3 && cruza([i.ax, i.az], [i.bx, i.bz], p.pts[k - 1], p.pts[k])) return tx('Este remonte va por el suelo y cortaría una pista'); }
  const real = n => MAP.real.some(q => q[0] == n);
  if (!R.quiet) for (const l of G.lifts) if (!(i.name && real(l.name))) { if (cruza([i.ax, i.az], [i.bx, i.bz], [l.ax, l.az], [l.bx, l.bz])) return tx('Se cruza con otro remonte'); for (let f = 0; f <= i.len; f += 2) if (segDist(...en(f), l.ax, l.az, l.bx, l.bz) < 1.7) return tx('Va pegado a otro remonte'); }
  for (const l of G.lifts) for (const [x, z] of [[l.ax, l.az], [l.bx, l.bz]]) if (dist(x, z, i.ax, i.az) < 2.4 || dist(x, z, i.bx, i.bz) < 2.4) return tx('Demasiado cerca de otro remonte');
  if (!R.quiet && !sostiene(t, i)) return tx('Aquí el cable no se sostiene: harían falta torres demasiado altas. Prueba otro trazado u otro remonte');
  if (!ignoreFunds && G.money < i.cost) return tx('No te llega el dinero');
};
// Zona familiar: remonte corto situado al lado, nunca sobre la bajada.
const familyLineFits=(p,l)=>p.pts.every((pt,k)=>segDist(...pt,l.ax,l.az,l.bx,l.bz)>1.5*S.widthAt(p,k)+1.2);
S.familyLiftPlan=(pts,widths,use)=>{
  if(!use||pts.length<5)return null;
  const a=pts.at(-1),b=pts[0],d=dist(...a,...b);
  if(d<6)return null;
  const t=[(b[0]-a[0])/d,(b[1]-a[1])/d],n=[-t[1],t[0]],p={pts,widths,use},w=Math.max(...(widths||[1]));
  const types=use==='sled'||(height(...b)-height(...a))/d<.15?['cinta','telecuerda']:['telecuerda','cinta'];
  for(const extra of [0,1.3,2.7,4.2,6])for(const side of [1,-1]){
    const offset=side*(1.5*w+1.6+extra),u=a.map((v,j)=>v+n[j]*offset),v=b.map((v,j)=>v+n[j]*offset);
    if(height(...v)+.03<height(...u))continue;
    for(const k of types){
      if(!S.libre(k))continue;
      const i=S.liftInfo(k,...u,...v,true);
      if(dist(i.ax,i.az,...a)>12||dist(i.bx,i.bz,...b)>12)continue;
      if(!familyLineFits(p,i)||G.pistes.some(q=>!familyLineFits(q,i)))continue;
      if(!S.checkLift(k,i,true))return {...i,t:k};
    }
  }
  return null;
};
S.checkBld = (t, x, z, a = 0) => {
  if(RACE.blockPoint(x,z,S.BLDS[t]?.r||1.6))return tx('Choca con las instalaciones de competición');
  const T = BLDS[t];
  if (!inside(x, z)) return tx('Fuera de la estación');
  if (relieve(x, z, T.r) > (T.flat || .34)) return T.park ? tx('Demasiada pendiente para un aparcamiento') : tx('Demasiada pendiente');
  for (const [dx, dz] of DECOR) if (dist(x, z, dx, dz) < T.r + 1.7) return tx('Ahí ya hay una casa del pueblo');
  if (SOLAR.some(s => s.e > G.stars && dist(x, z, s.x, s.z) < s.r + T.r - .4)) return tx('Este solar se abrirá con más estrellas');
  if (S.roadD(x, z) < T.r + 1.2 || [CALLE, ATRAS].some(c => Math.abs(z - c.at(x)) < T.r + 1.1 && x > c.a && x < c.b)) return tx('Taparía la carretera');
  if (Math.abs(x - LOT.x) < 4.3 + T.r && Math.abs(z - LOT.z) < 2.6 + T.r) return tx('Ahí está el aparcamiento');
  for (const b of G.blds) if (dist(x, z, b.x, b.z) < T.r + (BLDS[b.t]?.r || 1.6) + .3) return tx('Choca con otro edificio');
  const cerca = S.checkServ(t, x, z); if (cerca) return cerca;
  for (const l of G.lifts) {
    for (const [a, c] of [[l.ax, l.az], [l.bx, l.bz]]) if (dist(x, z, a, c) < T.r + 1.3) return tx('Choca con un remonte');
    if (t != 'canon' && segDist(x, z, l.ax, l.az, l.bx, l.bz) < T.r + .5) return tx('Está bajo un remonte');
  }
  for (const p of G.pistes) if (p.pts.some((q,i) => dist(x, z, q[0], q[1]) < T.r + (t == 'canon' ? 1.5 : 1.6)*S.widthAt(p,i))) return tx('Está encima de una pista');
  if (t == 'parking' && !CAM.entrada({ x,z,a },3.85,true)) return tx('Construye primero una carretera junto al aparcamiento');
  if (G.money < T.cost) return tx('No te llega el dinero');
};
const obras = () => [...G.blds.filter(b => b.t != 'canon').map(b => [b.x, b.z, BLDS[b.t]?.r || 1.6]), ...DECOR.map(d => [d[0], d[1], d[3] == 'iglesia' ? 2.4 : 1.7]), [LOT.x - 2.4, LOT.z, 2.6], [LOT.x + 2.4, LOT.z, 2.6]]; // todo lo que ocupa sitio en el suelo
const relieve = (x, z, r) => { let a = 1e9, b = -1e9; for (let k = 0; k < 8; k++) { const h = height(x + Math.cos(k * .785) * r, z + Math.sin(k * .785) * r); a = Math.min(a, h); b = Math.max(b, h); } return (b - a) / (r * 2); }; // pendiente media bajo una obra de radio r
const cruza = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return dist(x, z, ax + dx * t, az + dz * t);
}
S.segDist = segDist;
// Torres y altura del cable
S.estY = t => ({ cabina: .87, telemix: .87, tricable: 1.4, teleferico: 2.3, telecuerda: .3, cinta: 0, funicular: .2 })[t] ?? (LIFTS[t].cls == 'silla' ? .8 : Math.min(LIFTS[t].y, 1.15)); // altura del cable en las estaciones: el asiento queda a medio metro de la nieve
// Lo que admite cada familia: torre más baja y más alta, vano habitual y máximo, cuánto puede alejarse del suelo, inclinación del cable y cuánto hueco pide debajo
const LINEA = {
  suelo: { lo: .95, hi: 1.7, v: 9, max: 15, aire: 2.2, g: .75, cl: .55, up: .14, sag: .0012 },
  silla: { lo: 1.4, hi: 3.2, v: 9, max: 24, aire: 5, g: 1.05, cl: 1.05, up: .1, sag: .0011 },
  cabina: { lo: 1.8, hi: 4.4, v: 13, max: 34, aire: 9, g: 1.15, cl: 1.2, up: .08, sag: .0009 },
  tricable: { lo: 2.8, hi: 7, v: 70, max: 230, aire: 60, g: 1.15, cl: 1.7, up: 0, sag: 0, sl: .022 },
  teleferico: { lo: 2.6, hi: 6.5, v: 150, max: 460, aire: 90, g: 1.3, cl: 1.7, up: 0, sag: 0, sl: .028 }
};
const HUECO = { rapido: 2.7, burbuja: 3, telemix: 3.2, cabina: 3.2, tricable: 4.6, teleferico: .9 }; S.LINEA = LINEA; const lineaDe = t => LINEA[t] || LINEA[t == 'telemix' ? 'cabina' : LIFTS[t].cls] || LINEA.silla;
// Reparte las torres por el terreno: busca el trazado con menos torres y más bajas que libra el suelo, y que no deja ninguna tirando del cable hacia abajo.
// ok: hay un trazado creíble. Sin él se devuelve el menos malo, para las partidas que ya lo tenían.
function tendido(l, L, at, E0) { // E0: lo que ocupa cada estación, donde el cable va a nivel
  const Q = lineaDe(l.t), N = Math.max(4, Math.round(L / Math.max(1, L / 150))), d = L / N, big = !Q.sag, sl = Q.sl || 0, sagOf = v => big ? v * sl : v * v * Q.sag, h0 = at(0), hN = at(1), tala = x => Math.max(0, x - E0 - .8) * 1.3, g = Array.from({ length: N + 1 }, (_, i) => Math.min(at(i / N), h0 + tala(i * d), hN + tala((N - i) * d))); // junto a las estaciones se excava
  const niv = [0, .3, .62, 1].map(k => Q.lo + (Q.hi - Q.lo) * k), e0 = S.estY(l.t), minV = big ? 18 : 4.5, paso = big ? 3 : 1, libreE = Math.max(1, Math.ceil((E0 + 1.6) / d));
  for (const malo of [0, 1]) { // segunda vuelta: sin límites, con castigo
    const best = []; let fin = null; best[0] = [{ c: 0, y: g[0] + e0, s: null, p: null, i: 0 }];
    for (let j = 1; j <= N; j++) { best[j] = []; const last = j == N; if (!last && j % paso) continue; for (const h of last ? [e0] : niv) { const y = g[j] + h; let w = null;
      for (let i = j - 1; i >= 0; i--) { const v = (j - i) * d; if (v > Q.max * (malo ? 1.5 : 1) && !(malo && i == j - 1)) break; if (v < minV && !(i == 0 && last)) continue;
        for (const a of best[i]) { const p0 = i == 0 ? Math.min(E0, v * .45) : 0, p1 = last ? Math.min(E0, v * .45) : 0, V = v - p0 - p1, s = (y - a.y) / V, sag = sagOf(v); let c = a.c; if (Math.abs(s) > Q.g) { if (!malo) continue; c += 40; }
          let falta = 0, aire = 0; for (let k = i + 1; k < j; k++) { const u = clamp(((k - i) * d - p0) / V, 0, 1), q = a.y + (y - a.y) * u - sag * 4 * u * (1 - u) - g[k]; const pide = i == 0 && k <= libreE || last && j - k <= libreE ? Math.min(Q.cl, e0 * .6) : Q.cl; if (q < pide) falta = Math.max(falta, pide - q); if (q > aire) aire = q; }
          if (falta > .02) { if (!malo) continue; c += 60 * falta; } if (aire > Q.aire) { if (!malo) continue; c += 10 * (aire - Q.aire); }
          // el cable tiene que apoyarse en la torre: si después sube más de lo que venía subiendo, la levantaría
          const s0 = s - 4 * sag / V, s1 = s + 4 * sag / V; if (a.s != null) { const tira = s0 - a.s; if (tira > Q.up) { if (!malo) continue; c += 30 * tira; } else if (tira > 0) c += tira * 8; }
          c += last ? 0 : (big ? 14 : 1) + (h - Q.lo) * (big ? 1.2 : .5); c += big ? 0 : ((v - Q.v) / Q.v) ** 2 * .7; if (!w || c < w.c) w = { c, y, s: s1, p: a, i: j }; } }
      if (w) best[j].push(w); } }
    fin = best[N][0]; if (!fin) continue; const T = []; for (let q = fin; q; q = q.p) T.unshift(q); return { ok: !malo, f: T.map(q => q.i / N), y: T.map(q => q.y), sagOf };
  }
  return { ok: false, f: [0, 1], y: [g[0] + e0, g[N] + e0], sagOf };
}
S.liftPath = l => {
  const T = LIFTS[l.t], L = dist(l.ax, l.az, l.bx, l.bz), ground = T.cls == 'suelo' || T.cls == 'tren', big = l.t == 'teleferico' || l.t == 'tricable', at = f => height(l.ax + (l.bx - l.ax) * f, l.az + (l.bz - l.az) * f), rio = l.t == 'telecuerda' || l.t == 'cinta' || T.cls == 'tren';
  // dentro de la estación el cable va a nivel; e: fracción de la línea que ocupa
  const e = ground ? 0 : Math.min(.2, (HUECO[l.t] || 1.4) / L);
  let F, y, ok = true, sagOf;
  if (rio) { const n = Math.max(1, Math.round(L / ({ telecuerda: 5 }[l.t] || 3))); F = Array.from({ length: n + 1 }, (_, i) => i / n); y = F.map((f, i) => at(f) + (i == 0 || i == n ? S.estY(l.t) : T.y)); sagOf = () => .02;
    if (T.cls == 'tren') for (let k = 0; k < 40; k++) for (let i = 1; i < n; i++) y[i] = Math.max(at(i / n) + .12, (y[i - 1] + y[i + 1]) / 2 * .5 + y[i] * .5); // la vía suaviza la cuesta y va sobre un viaducto donde haga falta
  } else ({ f: F, y, ok, sagOf } = tendido(l, L, at, e * L));
  const n = F.length - 1, sag = F.map((f, i) => i < n ? sagOf((F[i + 1] - f) * L) : 0);
  const vano = f => { let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; F[m] <= f ? a = m : b = m; } return a; };
  const recta = f => { f = clamp(f, 0, 1); const i = vano(f); let a = F[i], b = F[i + 1]; if (i == 0) a = Math.min(e, b * .45); if (i == n - 1) b = Math.max(1 - e, 1 - (1 - F[i]) * .45); const u = clamp((f - a) / (b - a), 0, 1); return y[i] * (1 - u) + y[i + 1] * u - 4 * u * (1 - u) * sag[i]; };
  const rq = (ground ? .25 : big ? .9 : .5) / L, cable = f => { f = clamp(f, 0, 1); const i = vano(f), k = f - F[i] < F[i + 1] - f ? i : i + 1; if (k < 1 || k >= n) return recta(f); const q = Math.min(rq, (F[k] - F[k - 1]) * .3, (F[k + 1] - F[k]) * .3), t = (f - F[k]) / q; if (Math.abs(t) >= 1) return recta(f); const u = (t + 1) / 2; return recta(F[k] - q) * (1 - u) * (1 - u) + 2 * u * (1 - u) * y[k] + recta(F[k] + q) * u * u; }; // en cada torre el cable se curva sobre el tren de poleas
  return { L, n, f: F, y, ok, cable };
};
const LIN = new Map(), trazo = S.trazo = (t, q) => { const k = [t, q.ax, q.az, q.bx, q.bz].map(v => v.toFixed ? v.toFixed(1) : v).join(); if (!LIN.has(k)) { if (LIN.size > 400) LIN.clear(); LIN.set(k, S.liftPath({ t, ax: q.ax, az: q.az, bx: q.bx, bz: q.bz })); } return LIN.get(k); }, sostiene = (t, q) => trazo(t, q).ok; // ¿hay un trazado de torres creíble?

/* ---------- Red: qué conecta con qué ---------- */
if (!root.CARRETERAS) require('./carreteras.js'); const VIA = S.VIA = root.CARRETERAS(S, { tx, dist, segDist, height, HM, RD, N, HALF, Z0, Z1, smooth, clamp, ROAD, LIFTS, BLDS, even, slope, grad, obras: () => obras(), HUB, CALLE, ATRAS });
if (!root.CAMINOS) require('./caminos.js'); const CAM = S.CAM = root.CAMINOS(S, { dist, height, LIFTS, BLDS, CALLE, ATRAS, ROAD, LOT });
if (!root.COLAS) require('./colas.js'); const COLA = S.COLA = root.COLAS(S, { dist, clamp, height, LIFTS, CAM });
if (!root.ENLACES) require('./enlaces.js'); const RED = root.ENLACES(S);
S.rebuild = () => {
  RACE.invalidate();
  HM.set(HM0); RD.set(RD0); for (const b of G.blds) if (b.t != 'canon') level(b.x, b.z, (BLDS[b.t]?.r || 1.6));
  VIA.explana(); // carreteras, con sus túneles bajo las pistas
  for (const l of G.lifts) { const r = { suelo: 1.3, vaiven: 2.6 }[LIFTS[l.t].cls] || 1.9; if (l.t != 'telecuerda' && l.t != 'cinta') { const L = dist(l.ax, l.az, l.bx, l.bz) || 1, y = height(l.ax, l.az), k = r + .3; level(l.ax - (l.bx - l.ax) / L * k, l.az - (l.bz - l.az) / L * k, r * .8, y); level(l.ax, l.az, r, y); level(l.bx, l.bz, r); const E = HUECO[l.t] || 0, y2 = height(l.bx, l.bz), ux = (l.bx - l.ax) / L, uz = (l.bz - l.az) / L; for (let s = 1; s < Math.min(E + .8, L * .3); s++) { level(l.ax + ux * s, l.az + uz * s, 1.5, y); level(l.bx - ux * s, l.bz - uz * s, 1.5, y2); } } }
  for (const p of G.pistes) if (!p.len) Object.assign(p, S.pisteInfo(p.pts,undefined,p.widths,p.use));
  for (const l of G.lifts) {
    let r = R.lift[l.id];
    if (!r) {
      const T = LIFTS[l.t], path = S.liftPath(l), n = T.dwell ? 2 : Math.max(2, Math.round(2 * path.L / T.gap));
      r = R.lift[l.id] = { ph: 0, q: [], car: Array.from({ length: n }, () => []), n, path, L: path.L, down: 0, today: 0 };
    }
  }
  RED.build();
  { // remontes a los que se llega sin una caminata cuesta arriba
    const cerca = (l, x, z) => dist(l.ax, l.az, x, z) < 46 * ESC && CAM.sube(x, z, l.ax, l.az) <= CAM.SUBE, puertas = [[HUB.x, HUB.z], ...G.blds.filter(b => b.road && !b.ob).map(b => [b.x, b.z])], cola = G.lifts.filter(l => R.lift[l.id].llega = puertas.some(q => cerca(l, ...q)));
    for (const l of cola) for (const m of [...R.lift[l.id].links, ...R.lift[l.id].out.flatMap(o => R.pj[o.p.id].va)]) if (!R.lift[m.id].llega) { R.lift[m.id].llega = true; cola.push(m); } }
  // valor de cada remonte para cada nivel de esquiador; una pista fácil también vale por el remonte al que lleva
  for (let pass = 0; pass < 3; pass++) for (const l of G.lifts) {
    const r = R.lift[l.id];
    r.val = [0, 1, 2, 3].map(s => Math.max(0, ...r.out.map(o => openP(o.p) && !RACE.reserved(o.p) ? SUIT[s][o.p.diff] : 0), ...r.links.filter(m => !off(m)).map(m => .7 * (R.lift[m.id].val?.[s] || 0)), ...r.out.map(o => .6 * paso(s, o.p, l))));
  }
  for (const id in R.lift) if (!G.lifts.some(l => l.id == id)) { for (const g of [...R.lift[id].q, ...R.lift[id].car.flat()]) freeGuest(g); delete R.lift[id]; }
  for (const g of R.guests) if (g.st == 'ski' && !G.pistes.includes(g.p) || g.family && !G.pistes.includes(g.family)) freeGuest(g);
  for (const g of R.guests) if ((g.st == 'in' || g.st == 'walk') && g.b && !G.blds.includes(g.b)) freeGuest(g);
  R.graph++; refreshNight(); if (G.per) PER.cuenta();
  if (!G.sum && !R.planned && (S.totalLen()||familyDemand()) && G.h < 13.5) { R.planned = 1; planArrivals(true); }
};
const need = p => p.wide ? 6 : 10, openP = p => !p.closed && !p.ob && p.sn >= need(p) && !RACE.restricted(p); S.need = need;
const off = l => l.closed || l.ob; S.off = off;
S.openP = openP;
// La apertura física (nieve, obras, cierre manual) es independiente de los horarios.
// De noche sólo suben los remontes con una bajada iluminada o enlace directo a uno que la tenga.
const NIGHT_END = 22, NIGHT_CLEAR = 23; S.nightEnd = NIGHT_END;
function refreshNight() {
  const valid = G.pistes.filter(p => p.lit && !p.nightOff && openP(p)), ids = new Set(valid.map(p=>p.id));
  const usable = G.lifts.filter(l=>!off(l) && R.lift[l.id]?.llega), lifts = new Set(usable.filter(l=>R.lift[l.id].out.some(o=>ids.has(o.p.id))).map(l=>l.id));
  let change=true;while(change){change=false;for(const l of usable)if(!lifts.has(l.id)&&R.lift[l.id].links.some(m=>lifts.has(m.id))){lifts.add(l.id);change=true;}}
  const reachable = new Set(valid.filter(p=>S.family(p)&&S.familyAccess(p)).map(p=>p.id)); for(const l of usable)if(lifts.has(l.id))for(const o of R.lift[l.id].out)if(ids.has(o.p.id))reachable.add(o.p.id);
  // Permite continuar por otra pista iluminada conectada pendiente abajo.
  for(let change=true;change;){change=false;for(const id of [...reachable])for(const o of [...(R.pj[id]?.end||[]),...(R.pj[id]?.br||[])])if(ids.has(o.p.id)&&!reachable.has(o.p.id)){reachable.add(o.p.id);change=true;}}
  R.nightPistes=reachable; R.nightLifts=lifts;
}
S.hasNight=()=>!G.sum && (!!R.nightLifts?.size||!!R.nightPistes?.size);
S.nightEligible=p=>!!R.nightPistes?.has(p.id);
S.nightLift=l=>!!R.nightLifts?.has(l.id);
S.nightP=p=>!G.sum && G.h>=CLOSE && G.h<NIGHT_CLEAR && G.noc?.ski && S.nightEligible(p);
S.setNight=p=>{if(!p.lit)return;p.nightOff=p.nightOff?0:1;refreshNight();S.on('work');};
const skiable=(g,p)=>openP(p)&&!RACE.reserved(p)&&(G.h<CLOSE||!g.nightSki&&G.h<20||G.h<NIGHT_CLEAR&&S.nightEligible(p));
if(!root.ESQUIADORES)require('./esquiadores.js');
const IA=S.IA=root.ESQUIADORES(S,{skiable,SUIT,secs,need});
const skiLift=l=>!off(l)&&(G.h<CLOSE||G.h<NIGHT_END&&G.noc?.ski&&S.nightLift(l));
S.liftOperating=l=>!G.sum&&G.h>=OPEN&&skiLift(l);
S.CERCA = 40 * ESC;
const paso = (s, p, l) => openP(p) && !RACE.reserved(p) && (p.diff <= s || SUIT[s][p.diff] >= .3) ? Math.max(0, ...R.pj[p.id].va.map(m => m == l || off(m) ? 0 : R.lift[m.id].val?.[s] || 0)) : 0;
// Se puede subir a pie por el lateral de una zona corta; no obliga a colocar un remonte.
S.familyAccess = p => {
  const e=p.pts[p.pts.length-1];
  const gates=[[HUB.x,HUB.z],...G.blds.filter(b=>b.road&&!b.ob).map(b=>[b.x,b.z]),...G.lifts.filter(l=>!l.ob&&R.lift[l.id]?.llega).map(l=>[l.ax,l.az])];
  return gates.some(q=>dist(...e,...q)<REACH*1.6&&CAM.sube(...q,...e)<=CAM.SUBE);
};
S.familyLift=p=>p?.familyLiftId==null?null:G.lifts.find(l=>l.id===p.familyLiftId)||null;
S.familySchool = p => G.blds.filter(b=>b.t==='escuela'&&!b.ob&&dist(b.x,b.z,...p.pts[p.pts.length-1])<35&&CAM.sube(b.x,b.z,...p.pts[p.pts.length-1])<=CAM.SUBE);
S.linked = p => (S.family(p)&&S.familyAccess(p)) || G.lifts.some(l => R.lift[l.id].out.some(o => o.p == p)) || G.pistes.some(q => R.pj[q.id].br.some(b => b.p == p) || R.pj[q.id].end.some(b => b.p == p));
S.exits = p => S.family(p) ? S.familyAccess(p) : !!(R.pj[p.id].base || R.pj[p.id].exits.length || R.pj[p.id].joins.length);

/* ---------- Construir ---------- */
const obra = (w, inv, o) => w && !libre() ? { k: 'nueva', w, W: w, ...(inv ? { inv } : {}), ...(inv || G.sum && S.cabe(w, o) ? {} : { plan: 1 }) } : null; // lo que no da tiempo a acabar antes del invierno, y lo grande si ya es invierno, queda encargado; lo pequeño se hace también con nieve
function built(kind, o, cost) { G[kind].push(o); pay(-cost, 'obras'); o.cost = cost; o.day = G.day; if (!R.quiet || kind == 'blds') S.rebuild(); S.on('built', { kind, o }); return o; }
S.addPiste = (pts, widths, use) => {
  const i = S.pisteInfo(pts, VIA.pista(pts,widths),widths,use), used = G.pistes.map(p => p.name);
  const plan=use?S.familyLiftPlan(pts,widths,use):null;
  if(use&&(!plan||G.money<i.cost+plan.cost||S.checkPiste(pts,widths,use,false)))return null;
  const p={ id: G.nid++, name: use ? tx(S.familyName(use))+' '+(G.pistes.filter(p=>p.use===use).length+1) : [...MAP.names, ...(L.names2?.[L.id] || PNAMES)].find(n => !used.includes(n)) || tx('Pista') + ' ' + (G.pistes.length + 1), pts, ...(widths ? {widths:widths.slice()} : {}), ...i, ...snowFor(pts), q: 90, ob: obra(i.weeks, 0, { pts }) };
  if(!plan)return built('pistes',p,i.cost);
  const t=plan.t,alm=plan.alm?G.alm.splice(G.alm.findIndex(a=>a.t===t),1)[0]:null;
  const l={id:G.nid++,t,ax:plan.ax,az:plan.az,bx:plan.bx,bz:plan.bz,cond:1,ob:obra(LIFTS[t].w,LIFTS[t].inv,plan),name:p.name+' · '+tx(LIFTS[t].n),familyPisteId:p.id,cost:plan.cost,day:G.day,...(alm?{alm}:{}),...(alm?.mj?{mj:{...alm.mj}}:{})};
  p.familyLiftId=l.id;p.cost=i.cost;p.day=G.day;
  G.pistes.push(p);G.lifts.push(l);pay(-i.cost-plan.cost,'obras');S.rebuild();S.on('built',{kind:'pistes',o:p,cost:i.cost+plan.cost});return p;
};
S.addLift = (t, i) => { const alm = i.alm ? G.alm.splice(G.alm.findIndex(a => a.t == t), 1)[0] : null; return built('lifts', { id: G.nid++, t, ...(alm ? { alm } : {}), ...(alm?.mj ? { mj: { ...alm.mj } } : {}), ax: i.ax, az: i.az, bx: i.bx, bz: i.bz, cond: 1, ob: obra(LIFTS[t].w, LIFTS[t].inv, i), name: i.name || tx(LIFTS[t].n) + ' ' + (G.lifts.filter(l => l.t == t).length + 1) }, i.cost); };
S.addBld = (t, x, z, a, via) => built('blds', { id: G.nid++, t, x, z, a, ...(S.SERV[t] ? { n: PER.sugiere(t, x, z) } : {}), use: 0, earn: 0, ob: obra(BLDS[t].w, BLDS[t].inv, { x, z }), ...(via ? { road: via.road, main: via.main } : {}) }, via ? via.cost : BLDS[t].cost);
S.remove = (kind, o, full) => {
  if (!full && !S.canDel(kind, o)) { o.prox = { k: 'del', c: 0 }; S.on('work'); return; } // en invierno queda apuntado para abril
  if(kind==='pistes'){if(G.raceSession?.pisteId===o.id)G.raceSession=null;const l=S.familyLift(o);if(l)S.remove('lifts',l,full);}
  if(kind==='lifts'&&o.familyPisteId!=null){const p=G.pistes.find(p=>p.id===o.familyPisteId);if(p)delete p.familyLiftId;}
  G[kind] = G[kind].filter(q => q != o); S.rebuild();
  let v = Math.round(o.cost * (full ? 1 : .4)); if (full && o.alm) G.alm.push(o.alm);
  if (!full && kind == 'lifts' && !G.sand) { const B = LIFTS[o.t].base, m = Math.min(B, Math.round(o.cost * B / liftCost(o.t, o))); G.alm.push({ t: o.t, v: m, n: nom(o), ...(o.mj ? { mj: o.mj } : {}) }); v = Math.max(0, Math.round((o.cost - m) * .4)); }
  pay(v, 'obras'); S.on('removed', { kind, o });
};

S.vende = i => { const a = G.alm.splice(i, 1)[0]; if (a) pay(Math.round(a.v * .4), 'obras'); S.on('work'); }; // vender un remonte guardado
const sin = (k, o, f) => { const l = G[k]; G[k] = l.filter(q => q != o); try{return f();}finally{G[k]=l;} };
S.retrazaCost = (p, pts, widths=S.resampleWidths(p,pts)) => { const n = S.pisteInfo(pts, VIA.pista(pts,widths),widths,p.use), g = p.gun ? Math.max(0, n.len - p.len) * 21*S.widthMean(p) : 0; return Math.round((Math.max(n.cost * .35, n.cost - S.pisteInfo(p.pts,undefined,p.widths,p.use).cost * .65) + g) / 10) * 10; };
S.checkRetraza = (p, pts, widths=S.resampleWidths(p,pts)) => { if (!S.abierto()) return tx('Esta obra solo se puede hacer en verano');if(S.familyLift(p))return tx('La zona tiene un remonte integrado.'); if(RACE.is(p)){const q={...p,...S.pisteInfo(pts,undefined,widths,p.use),pts,widths};const e=RACE.inspect(q).err;if(e)return tx(e);} const m = G.money, c = S.retrazaCost(p, pts); if (m < c) return tx('No te llega el dinero'); G.money = 1e9; const e = sin('pistes', p, () => S.checkPiste(pts,widths,p.use,false)); G.money = m; return e || late(S.pisteInfo(pts,undefined,widths,p.use).weeks, p) || undefined; };
S.retraza = (p, pts, widths=S.resampleWidths(p,pts)) => { const c = S.retrazaCost(p, pts,widths), i=S.pisteInfo(pts,VIA.pista(pts,widths),widths,p.use); pay(-c, 'obras'); Object.assign(p, { pts, widths, ...i, ...snowFor(pts), spill: null, gunDemand: null, cost: (p.cost || 0) + Math.round(c * .5), ob: libre() ? null : { k: 'retraza', w: i.weeks, W: i.weeks, t: 'Nuevo trazado' } }); delete G.best[p.id]; S.rebuild(); S.on('work'); }; // conserva nombre, cañones y ancho
// Una reforma de anchura se encarga como cualquier otra obra. No altera el itinerario ni la dificultad.
S.resizeJob = (p,widths) => {
  const change=widths.reduce((a,w,i)=>a+Math.abs(w-S.widthAt(p,i)),0)/widths.length;
  const added=widths.reduce((a,w,i)=>a+Math.max(0,w-S.widthAt(p,i)),0)/widths.length;
  const via=sin('pistes',p,()=>VIA.pista(p.pts,widths));
  return {k:'resize',t:'Modificar anchura',m:{widths:widths.slice()},c:Math.round((p.len/ESC*(18*change+42*added)+via.cost)/10)*10,w:Math.max(1,Math.ceil(1+3*change)),change};
};
S.checkResize = (p,widths) => {
  const l=S.familyLift(p);if(l&&!familyLineFits({...p,widths},l))return tx('Deja espacio en un lateral para instalar la cinta o telecuerda.');
  if(RACE.is(p)){const e=RACE.inspect({...p,widths}).err;if(e)return tx(e);}
  if(p.ob||p.prox)return tx('Obra no disponible');
  const j=S.resizeJob(p,widths); if(j.change<.01)return tx('No hay cambios de anchura');
  if(G.money<j.c)return tx('No te llega el dinero');
  const m=G.money; try {G.money=1e9; return sin('pistes',p,()=>S.checkPiste(p.pts,widths,p.use,false));} finally {G.money=m;}
};
S.mueveCost = b => b.her ? 0 : Math.round(BLDS[b.t].cost * .35 / 100) * 100;
S.checkMueve = (b, x, z, a = b.a || 0) => { if (b.t == 'taquilla' || b.t == 'acceso') return tx('Fuera de la estación'); if (!S.abierto(BLDS[b.t].inv)) return tx('Esta obra solo se puede hacer en verano'); const m = G.money; if (m < S.mueveCost(b)) return tx('No te llega el dinero'); G.money = 1e9; const e = sin('blds', b, () => S.checkBld(b.t, x, z, a)); G.money = m; return e || !BLDS[b.t].inv && late(Math.ceil((BLDS[b.t].w || 0) / 2), { x, z }) || undefined; };
S.mueve = (b, x, z, a) => { pay(-S.mueveCost(b), 'obras'); const w = Math.ceil((BLDS[b.t].w || 0) / 2); Object.assign(b, { x, z, a, ob: w && !libre() ? { k: 'mueve', w, W: w, t: 'Traslado', ...(BLDS[b.t].inv ? { inv: 1 } : {}) } : null }); S.rebuild(); S.on('work'); };

/* ---------- Accesos por carretera ---------- */
S.useful = b => !b.ob && G.lifts.some(l => !off(l) && dist(l.ax, l.az, b.x, b.z) < 46 * ESC && (R.lift[l.id]?.out.length || R.lift[l.id]?.links.length)); // solo viene gente si hay un remonte al lado
S.booth = b => { const s = Math.sin(b.a || 0), k = Math.cos(b.a || 0); return [b.x + 3.1 * s, b.z + 3.1 * k]; };
const ruta = b => { if (b.id && b._r && b._r[0] == b.road) return b._r[1]; let r = b.road; if (b.main) { let j = 0, m = 1e9; ROAD.forEach((q, i) => { const d = dist(q[0], q[1], r[0][0], r[0][1]); if (d < m) { m = d; j = i; } }); r = [...ROAD.slice(0, j), ...r]; } if (b.id) Object.defineProperty(b, '_r', { value: [b.road, r], enumerable: false, configurable: true, writable: true }); return r; };
S.roadRoute = ruta;
S.near = (x, z) => G.lifts.filter(l => dist(l.ax, l.az, x, z) < 46 * ESC).length; // remontes a los que se llega andando
const ACC = { cerler: [[-66, -198], [-256, -398]], masella: [[-334, -20], [-296, -44]], grandvalira: [[-425, -262], [-139.94, -301.94], [144.1, 124.1]] }; // Ampriu y Castanesa; La Molina; Pas de la Casa, Grau Roig y El Tarter

/* ---------- Trazado automático y estación ya montada ---------- */
S.route = (ax, az, bx, bz, seed = 1) => { // camino de bajada razonable entre dos puntos
  const K = 6, E0 = 450, W = 150, ZR = Z0 + 30, id = (x, z) => Math.round((z - ZR) / K) * (W + 1) + Math.round((x + E0) / K), n = (W + 1) ** 2, D = new Float32Array(n).fill(1e9), P = new Int32Array(n).fill(-1), done = new Uint8Array(n), busy = new Uint8Array(n), hs = new Float32Array(n);
  const X = k => k % (W + 1) * K - E0, Z = k => Math.floor(k / (W + 1)) * K + ZR; for (let k = 0; k < n; k++) hs[k] = height(X(k), Z(k));
  for (const p of G.pistes) for (const q of p.pts) for (let a = -6; a <= 6; a += 6) for (let b = -6; b <= 6; b += 6) { const k = id(q[0] + a, q[1] + b); if (k >= 0 && k < n) busy[k] = 1; }
  for (const b of G.blds) if (b.t != 'canon') for (let k = 0; k < n; k++) if (dist(X(k), Z(k), b.x, b.z) < (BLDS[b.t]?.r || 1.6) + 2.5) busy[k] = 2;
  const heap = [], push = (d, k) => { let i = heap.push([d, k]) - 1; while (i && heap[i >> 1 ? (i - 1) >> 1 : 0][0] > d) { const p = (i - 1) >> 1; heap[i] = heap[p]; heap[p] = [d, k]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return t; };
  const s = id(ax, az), e = id(bx, bz), J = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 1], [1, 2], [-2, 1], [-1, 2], [2, -1], [1, -2], [-2, -1], [-1, -2]]; D[s] = 0; push(0, s);
  while (heap.length) {
    const [d, k] = pop(); if (done[k]) continue; done[k] = 1; if (k == e) break; const i = k % (W + 1), j = Math.floor(k / (W + 1));
    for (const [a, b] of J) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x > W || y > W) continue; const m = y * (W + 1) + x; if (busy[m] == 2) continue; const l = Math.hypot(a, b) * K, g = (hs[k] - hs[m]) / l; const c = d + l * (1 + (g < 0 ? 4 - g * 40 : g < .07 ? .8 : 0) + Math.max(0, g - .36) * 7 + (busy[m] ? 1.3 : 0) + S.forest(X(m), Z(m)) * 2.6 + noise(x / 5 + seed * 9, y / 5) * .6); if (c < D[m]) { D[m] = c; P[m] = k; push(c, m); } }
  }
  if (P[e] < 0) return null; let r = [[bx, bz]]; for (let k = P[e]; k >= 0 && k != s; k = P[k]) r.push([X(k), Z(k)]); r.push([ax, az]); r.reverse();
  for (let k = 0; k < 2; k++) r = r.map((p, i) => i && i < r.length - 1 ? [(r[i - 1][0] + p[0] * 2 + r[i + 1][0]) / 4, (r[i - 1][1] + p[1] * 2 + r[i + 1][1]) / 4] : p);
  return S.makePts(r);
};
S.ponReal = q => { // tiende un remonte real; si su estación cae casi encima de otra, la separa un poco
  for (const v of [0, 1]) for (const e of [0, 3, 6]) for (const o of [0, 3, -3, 6, -6, 9, -9]) {
    const [ax, az, bx, bz] = v ? [q[4], q[5], q[2], q[3]] : q.slice(2, 6), L = dist(ax, az, bx, bz), ux = (bx - ax) / L, uz = (bz - az) / L, nx = uz * o, nz = -ux * o, i = S.liftInfo(q[1], ax + nx + ux * e, az + nz + uz * e, bx + nx - ux * e, bz + nz - uz * e);
    i.name = q[0]; if (!S.checkLift(q[1], i)) return S.addLift(q[1], i) || true; }
};
S.ready = (map, name) => { // remontes reales más representativos y pistas aproximadas
  const g = S.fresh(map, name); Object.assign(g, { money: 1e8, stars: 3, visitors: 1800, rep: 58, ready: 1, corta: 0, staff: { pisa: 9, soc: 3, mec: 6 } }); const on = S.on; S.on = () => { }; S.start(g); R.quiet = 1;
  const put = (t, x, z, a) => { for (let r = 0; r < 26; r += 1) for (let k = 0; k < 12; k++) { const u = x + Math.cos(k * .524) * r, v = z + Math.sin(k * .524) * r; if (!S.checkBld(t, u, v)) return S.addBld(t, u, v, a); } };
  for (const q of MAP.real) S.ponReal(q);
  let nn = 0; for (const [n, diff, p] of MAP.runs) { // pistas reales, con su nombre y su color: empiezan y acaban unas en otras
    const pts = S.makePts(Array.from({ length: p.length / 2 }, (_, i) => esc(p[i * 2], p[i * 2 + 1]))); G.pistes.push({ id: G.nid++, name: n || tx('Enlace') + ' ' + ++nn, pts, ...S.pisteInfo(pts), diff, ...snowFor(pts), q: 90, ob: null, day: 0 }); }
  S.rebuild(); const inutil = G.lifts.filter(l => !R.lift[l.id].out.length && !R.lift[l.id].links.length); if (inutil.length) { G.lifts = G.lifts.filter(l => !inutil.includes(l)); S.rebuild(); }
  put('cafe', 11, 88, 0); put('aseos', 13, 94, 0); put('alquiler', -9, 90, 0); for (const [x, z] of [[-24, 91], [19, 91], [-35, 91], [30, 91], ...(map == 'cerler' ? [] : [[41, 91], [-46, 91]])]) put('parking', x, z, 0); put('escuela', -14, 90, 0);
  let na = 0; for (const [x, z] of ACC[map] || VIA.bases()) { if (na > 2) break; const q = (ACC[map] || VIA.lejos(x, z)) && VIA.busca(x, z); if (q) { S.addBld('acceso', q.x, q.z, q.a, q); na++; } }
  const top = G.lifts.map(l => [l, height(l.bx, l.bz)]).sort((a, b) => b[1] - a[1])[1]; if (top) put('restaurante', top[0].bx + 4.5, top[0].bz, 0);
  for (const p of G.pistes.filter(p => alti(...p.pts[p.pts.length - 1]) < 14).slice(0, 4)) { const e = p.pts[p.pts.length - 7]; put('canon', e[0] + 2.6, e[1], 0); }
  for (const k of ['lifts', 'pistes', 'blds']) for (const o of G[k]) o.cost = Math.round((o.cost || 0) * .3);
  for (const p of G.pistes) { p.sn = 45; p.sec = p.sec.map(() => 45); } g.money = 90000; g.fin = newFin(); g.price = S.fair(); for (const p of G.pistes.filter(p => alti(...p.pts[p.pts.length - 1]) < 14).slice(0, 2)) p.gun = 1;
  G.staff = { pisa: 9, soc: 3, mec: 6 }; G.per = 1; PER.reparte(); const caja = G.money; S.openSeason(); G.money = caja; G.fin = newFin(); G.lastFin = null; S.on = on; g.vias = 2; return g; // la estación hecha se enseña ya nevada y abierta, el primer día de la temporada
};

/* ---------- Demanda ---------- */
S.totalLen = () => G.pistes.reduce((a, p) => a + (p.use!=='sled' && openP(p) && S.linked(p) ? p.len / ESC : 0), 0);
S.fair = () => Math.round(12 + 1.0 * Math.sqrt(S.totalLen()) + G.lifts.reduce((a, l) => a + (off(l) ? 0 : S.fairDe(l)), 0));
S.parkingAccess = b => b == LOT || (b.road ? !b.ob && S.useful(b) : !b.ob && !!CAM.entrada(b,3.85));
S.capacity = () => 70 + G.blds.reduce((a, b) => a + (b.ob ? 0 : (BLDS[b.t]?.park && S.parkingAccess(b) ? S.plazasDe(b) : 0) + (BLDS[b.t]?.beds || 0) * (lv(b).cap || 1)), 0);
const familyDemand=()=>G.pistes.filter(p=>S.family(p)&&S.openP(p)&&S.familyAccess(p)).reduce((n,p)=>n+Math.min(30,S.familyCap(p))*(p.use==='sled'?.8:.45),0);
S.demand = (w = G.fc[0]) => {
  const len = G.pistes.reduce((a,p)=>a+(p.use!=='sled'&&openP(p)&&!RACE.reserved(p)&&S.linked(p)?p.len/ESC*S.widthMean(p):0),0), extra=familyDemand(); if ((!len && !extra) || !w) return 0;
  const kinds = new Set(G.pistes.filter(p=>openP(p)&&!RACE.reserved(p)&&p.use!=='sled').map(p => p.diff)).size;
  let d = (20 + Math.pow(len, .74) * 1.15) * Math.pow(G.rep / 55, 1.3) * clamp(Math.pow(S.fair() / G.price, 1.7), .05, 1.7) * (.82 + .07 * kinds) * WX[w.k].f * (1 + (G.vil - 1) * .11) * (1 + VENTAJA.demanda * S.ambiente()) * clamp(.8 + S.depth(H0 + (S.hi - H0) * .5) / 300, .8, 1.15);
  d *= S.semana(G.sum ? 0 : G.day).f * 1.15;
  if (G.ad) d *= ADS[G.ad.k].f;
  return Math.round(d + G.boost + extra);
};
S.lots = () => [LOT, ...G.blds.filter(b => (b.t == 'parking' || b.t == 'acceso') && S.parkingAccess(b))];
const cols = p => p == LOT ? 12 : p.t == 'acceso' ? 14 : 10; S.plazas = p => cols(p) * 2;
S.slot = (p, i) => { // plaza i de un aparcamiento, en coordenadas del mapa
  const n = cols(p), c = i % n, r = Math.floor(i / n), lx = (c - (n - 1) / 2) * .63, lz = r ? 1.25 : -1.25, k = Math.cos(p.a || 0), s = Math.sin(p.a || 0);
  return [p.x + lx * k + lz * s, p.z - lx * s + lz * k, (p.a || 0) + (r ? Math.PI : 0)];
};
function lane(x, z, lot) {
  if (lot?.road) { const r = ruta(lot), k = Math.cos(lot.a || 0), q = Math.sin(lot.a || 0), u = (x - lot.x) * k - (z - lot.z) * q, path = [...even(r, 1.5), [lot.x + u * k, lot.z - u * q], [x, z]]; path.road = Math.max(0, r.length * 3 - 6); return path; } // de la carretera a un punto, por las calles del pueblo y entrando al aparcamiento por un lado
  if (lot) { const w = cols(lot) * .315 + .7, q = lot != LOT && CAM.entrada(lot, w); if (q) { const k = Math.cos(lot.a || 0), s = Math.sin(lot.a || 0), u = (x - lot.x) * k - (z - lot.z) * s, path = [...even([...q.via, ...q.calle], 1.5), ...q.desvio, [lot.x + u * k, lot.z - u * s], [x, z]]; path.road = q.via.length * 3 - 3; return path; } } // por la calle hasta donde sale el desvío, y de ahí a la boca sin atravesar nada
  const end = [[x, z]]; let e = [x, z];
  if (lot) { const w = cols(lot) * .315 + .7, k = Math.cos(lot.a || 0), q = Math.sin(lot.a || 0), at = d => [lot.x + d * k, lot.z - d * q], near = p => Math.min(Math.abs(p[1] - CALLE.at(p[0])), S.roadD(...p)), u = (x - lot.x) * k - (z - lot.z) * q; e = near(at(w)) < near(at(-w)) ? at(w) : at(-w); end.unshift(e, at(u)); }
  const side = (c, z0) => [-1, 1].map(s => { const o = [], x0 = z0; for (let X = x0; s < 0 ? X >= c.a : X <= c.b; X += s * 3) o.push([X, c.at(X)]); return o; });
  let ja = ROAD.length - 1; ROAD.forEach((q, i) => { if (q[1] > 105 && Math.abs(q[1] - ATRAS.z) < Math.abs(ROAD[ja][1] - ATRAS.z)) ja = i; });
  const ways = [[ROAD, null, 0], ...side(CALLE, -4).map(o => [ROAD, o]), ...side(ATRAS, ROAD[ja][0]).map(o => [ROAD.slice(0, ja + 1), o])]; let best, bd = 1e9;
  for (const [m, o] of ways) (o || m).forEach((q, i) => { const d = dist(q[0], q[1], e[0], e[1]) + (o ? .4 : 0); if (d < bd) { bd = d; best = o ? [m, o.slice(0, i + 1)] : [m.slice(0, i + 1), []]; } });
  const path = even([...best[0], ...best[1], ...end].filter((q, i, a) => !i || dist(q[0], q[1], a[i - 1][0], a[i - 1][1]) > .05), 1.5); path.road = best[0].length * 3 - 3; return path;
}
S.lane = lane;
function planArrivals(late) {
  R.planned = S.totalLen() > 0 || familyDemand()>0;
  const n = Math.min(620, S.capacity(), S.demand()), beds = G.blds.reduce((a, b) => a + (b.ob ? 0 : (BLDS[b.t]?.beds || 0) * (lv(b).cap || 1)), 0), free = [];
  R.turned = Math.max(0, S.demand() - S.capacity()); R.cars = R.cars.filter(c => late && c.st == 'park');
  for (const p of S.lots()) if (!p.road || S.useful(p)) { let n = 0; for (let i = 0; i < S.plazas(p); i++) if (!R.cars.some(c => c.lot == p && c.i == i)) free.push([p, i, n++ + Math.random() * 9]); } free.sort((a, b) => a[2] - b[2]); // se reparten entre todos los accesos
  let left = n - Math.min(Math.round(beds * .7), n), t = () => OPEN - 1 + Math.pow(Math.random(), 1.3) * 2.4; R.come = [];
  for (let k = n - left; k > 0; k -= 2) R.come.push({ t: t(), n: Math.min(2, k), hotel: 1 });
  while (left > 0) { const k = free.length ? Math.min(left, pick([2, 2, 3, 3, 4, 4])) : Math.min(left, 40); R.come.push(free.length ? { t: t(), n: k, slot: free.shift() } : { t: OPEN + Math.random() * 2, n: k, bus: 1 }); left -= k; }
  R.come = R.come.filter(c => !late || c.t > G.h).sort((a, b) => b.t - a.t);
}
/* ---------- Coches y autobuses ---------- */
function madruga() { while (R.come.length && R.come[R.come.length - 1].t <= OPEN) { const k = R.come.pop(), n = R.cars.length; arrive(k); const q = R.cars[n]; if (q) { let L = 0; q.path.forEach((p, i) => { if (i) L += dist(p[0], p[1], q.path[i - 1][0], q.path[i - 1][1]); }); q.s = L * clamp(.3 + (OPEN - k.t) * .75, 0, .97); along(q); } } } // al abrir ya hay coches llegando: la cola de primera hora
function arrive(c) {
  if (c.hotel) { const h = pick(G.blds.filter(b => BLDS[b.t]?.beds)); IA.group(Array.from({length:c.n},()=>spawn(false,h?[h.x,h.z]:[STOP.x,STOP.z],null,h))); return; }
  const [lot, i] = c.slot || [], p = lot ? S.slot(lot, i) : [STOP.x - 3, STOP.z + .6, 0];
  R.cars.push({ bus: c.bus, lot, i, n: c.n, back: 0, path: lane(p[0], p[1], lot), s: 0, st: 'in', x: ROAD[0][0], z: ROAD[0][1], dir: Math.PI, end: p[2], col: Math.floor(Math.random() * 8) });
}
function along(c, dt = 1) { // pone el coche en su punto del camino, por su carril; al salir de la plaza va marcha atrás
  if (!c.L) { c.L = largoDe(c.path); c.rl = Math.min(c.path.road || c.rl || 0, c.L); c.lat = c.lat ?? .36; c.v = c.v ?? 20; }
  let d = c.s; const atras = c.st == 'out' && !c.bus && d < c.sale ? Math.PI : 0;
  for (let i = 1; i < c.path.length; i++) { const [ax, az] = c.path[i - 1], [bx, bz] = c.path[i], l = dist(ax, az, bx, bz); if (d > l) { d -= l; continue; }
    const f = d / (l || 1); let k = Math.atan2(bx - ax, bz - az) + atras - c.dir; k = Math.atan2(Math.sin(k), Math.cos(k)); c.dir += k * Math.min(1, dt * 21 + .02); c.x = ax + (bx - ax) * f; c.z = az + (bz - az) * f;
    const via = S.roadD(c.x, c.z), lat = Math.abs(c.z - ATRAS.at(c.x)) < .5 && c.x > ATRAS.a - 1 && c.x < ATRAS.b + 1 && via > 1.2 ? .05 : Math.abs(c.z - CALLE.at(c.x)) < .6 || via < 1 ? .36 : c.bus || (c.st == 'in' ? c.L - c.s : c.s) < 1.5 ? 0 : .26; c.lat += (lat - c.lat) * Math.min(1, dt * 4); return true; }
  return false; }
const largoDe = p => p.reduce((a, q, i) => i ? a + dist(q[0], q[1], p[i - 1][0], p[i - 1][1]) : 0, 0);
function stepCar(c, dt) {
  c.t = c.t || 0; if (c.st == 'park') { c.t += dt; if ((c.back >= c.n || G.h > 18.6 && c.back) && c.t > 2) leaveCar(c); return; }
  if (c.st == 'stop') { if ((c.t -= dt) <= 0) leaveCar(c); return; }
  if (!c.L) along(c, 0);
  const carretera = q => q.st == 'in' ? q.s < q.rl - 2 : q.st == 'out' && q.s > q.L - q.rl + 3, r = carretera(c), far = c.st == 'in' ? c.rl - c.s : c.s - (c.L - c.rl), gap = c.bus ? 3 : 1.6, sx = Math.sin(c.dir), cz = Math.cos(c.dir); let de = null, cerca = 9;
  if (c.st == 'in' || c.s > c.sale) for (const o of R.cars) if (o != c && (o.st == 'in' || o.st == 'out')) { const x = o.x - c.x, z = o.z - c.z, d = Math.hypot(x, z); if (d < cerca && d < Math.max(gap, o.bus ? 3 : 0) * (1 + c.v * .03) && x * sx + z * cz > d * .75 && Math.sin(o.dir) * sx + Math.cos(o.dir) * cz > .3) { de = o; cerca = d; } } // guarda distancia con el de delante
  if (de && c.v < .4) { if ((c.esp = (c.esp || 0) + dt) > 1.6) c.esp = -.8; } else if (!de) c.esp = 0; if (c.esp < 0) { de = null; c.esp = Math.min(0, c.esp + dt); } // quien lleva un rato parado se abre paso despacio
  const plaza = c.st == 'in' ? c.L - c.s : c.s; c.v += ((c.esp < 0 ? 3 : de ? cerca < (c.bus || de.bus ? 2 : 1.25) ? 0 : (de.v || 0) * .85 : r ? clamp(9 + far * .25, 10, 36) : plaza < 4 ? 4.5 : 9.5) - c.v) * Math.min(1, dt * (de ? 9 : 2)); c.s += c.v * 1.4 * dt;
  if (along(c, dt)) return;
  if (c.st == 'out') { c.st = 'gone'; return; }
  const s = Math.sin(c.dir), k = Math.cos(c.dir), passengers=[];
  const sale = (i, u, v, car) => { const g = spawn(false, [c.x + k * u + s * v, c.z - s * u + k * v], car); passengers.push(g); g.dir = c.dir; g.baja = .15 + i * (c.bus ? .16 : .22) + Math.random() * .3; }; // bajan de uno en uno, cada cual por su puerta
  if (c.bus) { c.st = 'stop'; c.t = 6 + c.n * .1; for (let i = 0; i < c.n; i++) sale(i >> 1, .55, i % 2 ? .8 : -.7);
    for(let i=0;i+1<passengers.length;i+=5)IA.group(passengers.slice(i,i+2));
    for (const g of R.guests) if (g.st == 'stop') if (dist(g.x, g.z, c.x, c.z) > 14) out(g); else goTo(g, c.x + k * .6 + s * (g.id % 2 ? .8 : -.7), c.z - s * .6 + k * (g.id % 2 ? .8 : -.7), 'sube'); return; }
  c.st = 'park'; c.t = 0; c.lat = 0; [c.x, c.z] = S.slot(c.lot, c.i); c.dir = c.end + Math.PI; for (let i = 0; i < c.n; i++) sale(i, i % 2 ? .36 : -.36, i > 1 ? -.2 : .2, c);
  IA.group(passengers);
}
function leaveCar(c) { if (c.lot && !c.lot.road) c.path = lane(...S.slot(c.lot, c.i).slice(0, 2), c.lot); const via = c.path.road || c.rl; c.L = 0; c.path = [...c.path].reverse(); c.path.road = via; c.s = 0; c.v = 1; c.lat = 0; c.sale = c.bus ? 0 : dist(...c.path[0], ...c.path[1]); c.st = 'out'; }
const out = g => { IA.remember(g); clearFamily(g); g.st = 'out'; R.sats.push(g.sat); };

/* ---------- Visitantes ---------- */
let gid = 1;
function spawn(atHub, at, car, hotel) {
  const easy = G.pistes.some(p => openP(p) && p.diff < 1), r = Math.random(), hard = G.pistes.some(p => openP(p) && p.diff > 1);
  const familyOnly=G.pistes.some(p=>S.family(p)&&openP(p)&&S.familyAccess(p))&&!G.lifts.some(l=>!off(l)&&R.lift[l.id]?.out.some(o=>openP(o.p)));
  const skill = familyOnly?(G.pistes.some(p=>p.use==='sled'&&openP(p))&&r>.55?1:0):r < (easy ? S.semana().fam ? .56 : .42 : .2) ? 0 : r < .75 ? 1 : r < (hard ? .92 : .97) ? 2 : 3;
  const g = {
    id: gid++, name: pick(NAMES), skill, x: at ? at[0] : 0, z: at ? at[1] : 0, car, hotel, st: 'walk', sat: 56 + clamp((S.fair() - G.price) / S.fair(), -.8, .5) * 26,
    hun: Math.random() * 35, wc: Math.random() * 35, tir: Math.random() * 15, gear: atHub || Math.random() > .4, learn: skill == 0 && Math.random() < .5, col: Math.floor(Math.random() * 10), board: Math.random() < .3,
    leaveH: S.hasNight() && Math.random() < .32 ? 20.6 + Math.random() * .7 : 14.8 + Math.random() * 1.6, runs: 0, did: {}, brio: .88 + Math.random() * .24, baja: 0, th: 'Acabo de llegar', w: Math.random() * 6, dir: Math.PI
  };
  IA.init(g,atHub,familyOnly);
  if (atHub) { g.x = HUB.x + Math.random() * 10 - 5; g.z = HUB.z + Math.random() * 6; g.car = car; }
  else { g.b = car?.lot?.road ? car.lot : G.blds.find(b => b.t == 'taquilla'); if (hotel || !g.b || Math.random() > .35) { g.b = null; g.then = 'ticket'; g.tx = g.x; g.tz = g.z; } else goTo(g, ...COLA.meta(g.b), 'taq', g.b); } // unos pasan por la taquilla y otros ya traen el forfait
  R.guests.push(g); return g;
}
const goTo = (g, x, z, then, b) => { g.st = 'walk'; g.ruta = null; g.volvio = false; g.pose = 0; g.tx = x; g.tz = z; g.then = then; g.b = b; };
function mood(g, d, why) {
  g.sat = clamp(g.sat + d, 0, 100);
  if (why) { g.th = why; if (Math.abs(d) >= 2) { const k = (d < 0 ? '-' : '+') + why; if (!g.did[k]) { g.did[k] = 1; G.ops[k] = (G.ops[k] || 0) + 1; } } }
}
function freeGuest(g) { g.trip=null; clearFamily(g); g.st = 'walk'; g.b = null; goTo(g, g.x, g.z, 'think'); }
function goHome(g) { clearFamily(g); g.leave = true; let e = g.car && g.car.st == 'park' ? g.car : g.hotel || STOP; if (dist(e.x, e.z, g.x, g.z) > 90 || CAM.sube(g.x, g.z, e.x, e.z) > CAM.DURO) { let m = 1e9; for (const q of [STOP, ...G.blds.filter(b => b.road && !b.ob)]) { const d = dist(q.x, q.z, g.x, g.z) + 12 * CAM.sube(g.x, g.z, q.x, q.z); if (d < m) { m = d; e = q; } } } // si queda lejos, vuelve en la lanzadera desde el acceso más cercano
  const j = e == STOP || e.road ? 1.2 : .3; goTo(g, e.x + (Math.random() - .5) * j, e.z + (Math.random() - .5) * j, 'home'); }
function findBld(g, r, noLesson=false) {
  const wants = [];
  if (!g.gear) wants.push('gear');
  if (g.wc > 62) wants.push('wc'); if (IA.meal(g)) wants.push('hun'); if (!noLesson && g.learn && g.skill == 0) wants.push('learn'); if (g.tir > 60) wants.push('tir');
  for (const w of wants) {
    let best, m = r;
    for (const b of G.blds) { const T = BLDS[b.t]; if (T?.need == w && !b.ob && (b.in | 0) < capOf(b)) { const crowd=(b.in|0)/capOf(b),lunch=w==='hun'&&G.h>=12&&G.h<15;
      const d=(dist(b.x,b.z,g.x,g.z)-T.joy+(crowd*crowd)*9-(lunch&&b.t==='restaurante'?4:0))/lv(b).al; if (d < m && (!g.mountain || RED.local(g.x,g.z,b.x,b.z)) && CAM.sube(g.x, g.z, b.x, b.z) <= CAM.SUBE) { m = d; best = b; } } }
    if (best) { goTo(g, best.x, best.z, 'enter', best); return true; }
  }
  return false;
}
const atHub = g => dist(g.x, g.z, HUB.x, HUB.z) < 24 * ESC || G.blds.some(b => b.road && !b.ob && dist(g.x, g.z, b.x, b.z) < 14 * ESC);
function clearFamily(g) {
  if(g.lesson){g.lesson.in=Math.max(0,(g.lesson.in|0)-1);g.lesson=null;}
  g.family=null;
}
const familyReady = (g,p) => {const l=S.familyLift(p);return S.family(p)&&!G.sum&&skiable(g,p)&&S.familyAccess(p)&&(!l||skiLift(l)&&G.h<=ultima(l)&&R.lift[l.id]?.down<=0);};
function familyVisit(g) {
  const choices=G.pistes.filter(p=>familyReady(g,p)&&(!g.leave)&&(g.skill===0||p.use==='sled'&&g.skill===1)&&
    (g.did['family'+p.id]||0)<3&&(!g.mountain||RED.local(g.x,g.z,...p.pts[p.pts.length-1]))&&dist(g.x,g.z,...p.pts[p.pts.length-1])<45&&CAM.sube(g.x,g.z,...p.pts[p.pts.length-1])<=CAM.SUBE&&
    R.guests.filter(q=>q!==g&&q.family===p).length<S.familyCap(p));
  choices.sort((a,b)=>(g.learn&&a.use==='beginner'?-15:0)+dist(g.x,g.z,...a.pts[a.pts.length-1])-(g.learn&&b.use==='beginner'?-15:0)-dist(g.x,g.z,...b.pts[b.pts.length-1]));
  return choices[0];
}
function familySide(p,k,side=1) {
  const a=p.pts[Math.max(0,k-1)], b=p.pts[Math.min(p.pts.length-1,k+1)], l=dist(...a,...b)||1, w=(1.65*S.widthAt(p,k)+.6)*side;
  return [p.pts[k][0]-(b[1]-a[1])/l*w,p.pts[k][1]+(b[0]-a[0])/l*w];
}
function familyWalk(g,p){
  // Llega por abajo, remonta caminando fuera de la zona de bajada.
  g.family=p;const l=S.familyLift(p);
  if(l){g.l=l;return goTo(g,...COLA.final(l),'queue');}
  goTo(g,...familySide(p,p.pts.length-1),'familyBase');
}
function familyFinish(g,p) {
  const key='family'+p.id;g.did[key]=(g.did[key]||0)+1;
  p.today=(p.today|0)+1;p.q=Math.max(0,p.q-10*ESC/(p.len*S.widthMean(p)));g.runs++;
  if(g.lesson&&G.blds.includes(g.lesson)&&!g.lesson.ob){
    const b=g.lesson,v=Math.round(BLDS.escuela.pay*lv(b).pay);b.use=(b.use|0)+1;b.earn=(b.earn|0)+v;
    pay(v,'servicios');p.lessons=(p.lessons|0)+1;IA.lesson(g);mood(g,12,'La clase me ha venido genial');
  }else if(p.use==='sled'){pay(4,'servicios');mood(g,8,'He disfrutado de los trineos');}
  else mood(g,7,'He practicado en la zona de debutantes');
  IA.practice(g,p);clearFamily(g);
}
function decide(g) { // está de pie en algún sitio: ¿qué hace ahora?
  g.trip=null;
  if(g.mountain&&RED.plaza(g.x,g.z))g.mountain=false;
  const valley=g.runs>0&&!g.mountain&&RED.plaza(g.x,g.z);
  const hub = g.nuevo || atHub(g); g.nuevo = 0;
  if (G.h > g.leaveH || g.sat < 14 || G.h >= CLOSE && (!G.noc?.ski || G.h >= NIGHT_END || !S.hasNight())) return g.mountain ? assistedReturn(g) : ronda(g) || goHome(g);
  const family=familyVisit(g);
  if(family){
    if(family.use==='beginner'&&!g.gear&&findBld(g,45,true))return;
    if(IA.meal(g)||g.wc>70||g.tir>65)if(findBld(g,45,true))return;
    if(family.use==='beginner')g.gear=true;
    if(g.skill===0&&g.learn&&family.use==='beginner'){
      const b=S.familySchool(family).find(b=>(b.in|0)<capOf(b));
      if(b){g.lesson=b;b.in=(b.in|0)+1;}
    }
    return familyWalk(g,family);
  }
  if (findBld(g, hub ? 90 : 50)) return;
  if (g.hun > 82 && !g.did.h) { g.did.h = 1; mood(g, -9, 'Tengo hambre y no hay dónde comer'); }
  if (g.wc > 82 && !g.did.w) { g.did.w = 1; mood(g, -9, 'No encuentro un baño'); }
  if (!g.gear) { g.gear = true; mood(g, -7, 'No pude alquilar esquís aquí'); }
  const c = [];
  for (const l of G.lifts) {
    const r = R.lift[l.id], d = dist(l.ax, l.az, g.x, g.z);
    if(l.familyPisteId!=null)continue;
    if((g.mountain||g.runs>0)&&!RED.local(g.x,g.z,l.ax,l.az)&&!(valley&&RED.plaza(l.ax,l.az)))continue;
    if (!skiLift(l) || G.h > ultima(l) || r.down > 6 || d > (hub ? 46 * ESC : REACH)) continue;
    const v = r.val[g.skill]; if (v <= 0) continue;
    const up = CAM.sube(g.x, g.z, l.ax, l.az); if (up > CAM.SUBE && r.llega) continue; // arriba se llega en remonte
    const T = LIFTS[l.t], value=IA.lift(g,l);
    c.push([l, (up > CAM.DURO ? .15 : up > CAM.SUBE ? .35 : 1) * value / (1 + d * .01) * (1 + (T.joy || 0) + .1 * (S.mjn(l, 'com') - 1) + .06 * (S.mjn(l, 'vel') - 1) + (T.warm && G.fc[0].t < -5 ? .3 * T.warm : 0)), up]);
  }
  if (c.length) {
    const l=IA.agree(g,'lift',g.runs,c,roll),r=R.lift[l.id]; if (c.find(o => o[0] == l)[2] > CAM.SUBE) { g.tir += 8; mood(g, -4, 'Hay que andar mucho entre pistas'); }
    if (r.val[g.skill] < .15) mood(g, -5, g.skill == 0 ? 'No hay pistas fáciles para mí' : 'Las pistas se me quedan cortas');
    g.wait=0;g.l=l;return goTo(g,...COLA.final(l),'queue');
  }
  if (G.pistes.some(p=>familyReady(g,p))&&Object.keys(g.did).some(k=>k.startsWith('family'))) return goHome(g);
  if(g.mountain)return assistedReturn(g);
  if (!hub&&g.runs>0)return assistedReturn(g);
  if (!hub) {
    const far = G.lifts.filter(l => l.familyPisteId==null && skiLift(l) && G.h <= ultima(l) && R.lift[l.id].val[g.skill] > .1).map(l => [l, dist(l.ax, l.az, g.x, g.z)]).filter(o => o[1] < 60 * ESC).map(([l, d]) => [l, d, CAM.sube(g.x, g.z, l.ax, l.az)]).filter(o => o[2] <= CAM.DURO || !R.lift[o[0].id].llega).sort((a, b) => a[1] + a[2] * 12 - b[1] - b[2] * 12)[0];
    if (far) { g.tir += 8; if (far[1] > 42 * ESC || far[2] > CAM.SUBE) mood(g, -4, 'Hay que andar mucho entre pistas'); g.l = far[0]; return goTo(g, ...COLA.final(far[0]), 'queue'); }
    mood(g, -14, 'La pista acaba lejos de todo'); g.tir += 15; return goTo(g, HUB.x, HUB.z, 'think'); }
  if(G.h>=CLOSE)return goHome(g);
  g.wait = (g.wait | 0) + 1;
  if (g.wait > 2) { mood(g, -20, 'No hay ningún remonte para mí'); return goHome(g); }
  goTo(g, HUB.x + Math.random() * 9 - 4.5, HUB.z + Math.random() * 5, 'think');
}
function roll(c) { let s = 0; for (const o of c) s += o[1]; let r = Math.random() * s; for (const o of c) if ((r -= o[1]) <= 0) return o[0]; return c[0][0]; }
function startRun(g, p, i) {
  [g.x,g.z]=p.pts[i];g.st='ski';g.p=p;g.s=g.seg=i*2;g.v=3;g.lane=(Math.random()-.5)*1.1;
  g.pace=IA.pace(g,p);g.pose=0;g.bajo=null;g.mountain=true;
}
// Último recurso si el cierre deja al visitante aislado. Como en la lanzadera
// de accesos, el traslado asistido tarda tiempo y no se dibuja esquiando.
function assistedReturn(g,l) {
  clearFamily(g);g.trip=null;g.bajo=null;
  const x=l?l.ax:HUB.x,z=l?l.az:HUB.z;
  goTo(g,x,z,'return');g.oculto=1+dist(g.x,g.z,x,z)/10;
}
const canBoard = (g,l) => G.h<g.leaveH && R.lift[l.id] && skiLift(l) && G.h<=ultima(l) &&
  R.lift[l.id].down<=6 && R.lift[l.id].val[g.skill]>0;
function itinerary(g,o) {
  const trip=RED.plan(o,p=>skiable(g,p)&&SUIT[g.skill][p.diff]>=.1,
    l=>canBoard(g,l)?IA.lift(g,l):0);
  if(trip)trip.graph=R.graph;
  return trip;
}
function atTop(g, l) {
  const r = R.lift[l.id], hx = g.x - l.bx, hz = g.z - l.bz; g.bajo = Math.hypot(hx, hz) < 6 ? [hx, hz] : null;
  g.x = l.bx; g.z = l.bz; g.mountain=true;g.trip=null; if (S.mjn(l, 'vel') > 1 && !g.did.vel) { g.did.vel = 1; mood(g, S.mjn(l, 'vel'), 'Con este remonte se sube en nada'); }
  if(l.familyPisteId!=null){const p=g.family;if(p?.id===l.familyPisteId&&G.pistes.includes(p)&&skiable(g,p))return goTo(g,...p.pts[0],'familyRun');clearFamily(g);return decide(g);}
  if (G.h < g.leaveH && findBld(g, 44)) return;
  if(IA.meet(g,l)){
    g.st='regroup';g.pose='queue';g.regroup=1.5;g.l=l;return;
  }
  leaveTop(g, r, l);
}
function leaveTop(g, r, l) {
  const options=r.out.filter(o=>skiable(g,o.p)).map(o=>{
    const p=o.p, trip=itinerary(g,o);
    const weight=IA.piste(g,p)*(1+.35*paso(g.skill,p,l))*(trip?.l ? .35+.65*IA.waitFactor(g,trip.l) : 1);
    return [{...o,trip},weight];
  });
  const c=options.filter(([o])=>o.trip);
  // Solo se cambia andando entre terminales contiguas de la misma explanada.
  for(const m of r.links)if(canBoard(g,m)&&!c.some(([o])=>o.trip?.l===m))
    c.push([{m},IA.lift(g,m)*.7]);
  if(!c.length&&!options.length){
    mood(g,-18,'Subí y no había pista para bajar');return assistedReturn(g,l);
  }
  const o=IA.agree(g,'run',l.id,IA.suitable(g,c.length?c:options),roll);
  if(o.m){g.l=o.m;return goTo(g,...COLA.final(o.m),'queue');}
  aPista(g,o.trip||o);
}
function aPista(g,o) {
  g.trip=o.exit!=null?o:null;
  if(g.trip)g.trip.graph=R.graph;
  const q=o.p.pts[o.i];
  if(dist(g.x,g.z,...q)<.15)return startRun(g,o.p,o.i);
  goTo(g,...q,'run');g.rp=o;
}
function endRun(g) {
  const p = g.p, k = 'p' + p.id, frac = clamp((g.s - g.seg) / p.len, 0, 1);
  const suit = SUIT[g.skill][p.diff], ks = secs(p).map((y, i) => S.kind(y, p.sec[i])[1]), kq = ks.reduce((a, b) => a + b, 0) / ks.length, snow = clamp((p.q - 20) / 60, .1, 1.1) * clamp(p.sn / 25, .3, 1) * kq, nov = 1 / (1 + .3 * (g.did[k] | 0));
  g.did[k] = (g.did[k] | 0) + 1; p.today = (p.today | 0) + 1; p.q = Math.max(0, p.q - (p.wide ? 10.8 : 16) * ESC / (p.len*S.widthMean(p)));
  const len = clamp(p.len / 70 / ESC, .5, 1.6);
  if (suit < .1 && p.diff < g.skill && paso(g.skill, p) > .2) ; else if (suit < .1) mood(g, -10 * frac, g.skill < 2 ? 'Esa pista me daba miedo' : 'Demasiado fácil para mí');
  else mood(g, 12 * suit * snow * nov * len * frac, snow > .85 && suit > .7 ? kq > 1.1 ? '¡Nieve polvo, qué maravilla!' : '¡Qué bajada más buena!' : null); if (kq < .68 && Math.random() < .3) mood(g, -3, 'Había placas de hielo'); else if (kq < .8 && Math.random() < .2) mood(g, -2, 'La nieve estaba muy húmeda');
  if (p.q < 32) mood(g, -4, 'Las pistas están muy pisadas'); else if (p.sn < need(p) + 6) mood(g, -4, 'Asoman piedras: falta nieve');
  g.runs++;IA.practice(g,p);
  // Solo cuenta la experiencia compartida si han bajado juntos de verdad.
  if(g.party&&frac>.45&&!g.did.groupRun){
    const t=G.t,prev=g.party.finish;
    if(prev&&prev.p===p&&prev.g!==g&&t-prev.t<1.6){
      for(const a of [prev.g,g])if(!a.did.groupRun&&a.st!=='out'){
        a.did.groupRun=1;mood(a,2,'Hemos podido esquiar juntos');
      }
    }
    g.party.finish={t,p,g};
  }
  if(g.preference===2&&g.visited>=3&&!g.did.explored){
    g.did.explored=1;mood(g,2,'He descubierto nuevas pistas');
  }
}
function hurt(g) {
  g.st = 'hurt'; PER.herido(g); g.t *= .8;
}
const ultima = l => S.nightLift(l)&&S.hasNight() ? Math.min(21.3,NIGHT_END-R.lift[l.id].L*1.35/(LIFTS[l.t].sp*S.vel(l))/(DAY/(CLOSE-OPEN))) : Math.min(16.4, CLOSE - (R.lift[l.id].L * 1.6 / (LIFTS[l.t].sp * S.vel(l)) - NOC.seg(20)) / (DAY / (CLOSE - OPEN))); // última subida: la que deja bajar antes de que se haga de noche
function stepGuest(g, dt) {
  g.hun += dt * 1.05; g.wc += dt * .78; g.tir += dt * .42;
  if(g.st==='regroup'){
    const r=R.lift[g.l.id];
    if(!r)return freeGuest(g);
    if((g.regroup-=dt)>0&&IA.meet(g,g.l))return;
    g.pose=0;return leaveTop(g,r,g.l);
  }
  if (g.st == 'walk') {
    if(g.then==='return'){
      if((g.oculto-=dt)>0)return;
      g.x=g.tx;g.z=g.tz;g.oculto=0;g.mountain=!RED.plaza(g.x,g.z);
      if(g.mountain)return assistedReturn(g);
      return decide(g);
    }
    if (g.baja > 0) { g.baja -= dt; return; } // aún no ha salido del coche
    if (g.then == 'queue' && g.l && R.lift[g.l.id]) [g.tx, g.tz] = COLA.final(g.l); else if (g.then == 'taq' && g.b) [g.tx, g.tz] = COLA.meta(g.b); // va al final de la cola, esté donde esté
    if (!COLA.anda(g, dt)) return; g.bajo = null; if (g.then == 'enter') { g.x = g.tx; g.z = g.tz; }
    switch (g.then) {
      case 'familyBase': {
        const p=g.family;if(!G.pistes.includes(p)||!familyReady(g,p)){clearFamily(g);return decide(g);}
        goTo(g,...p.pts[0],'familyRun');
        g.ruta=p.pts.map((_,k)=>familySide(p,k)).reverse().concat([p.pts[0]]);g.k=0;g.ref=false;g.rx=g.tx;g.rz=g.tz;g.vp=1.5;return;
      }
      case 'familyRun': {const p=g.family;if(!G.pistes.includes(p)||!skiable(g,p)){clearFamily(g);return decide(g);}return startRun(g,p,0);}
      case 'taq': return COLA.pide(g.b, g);
      case 'sube': return out(g);
      case 'ticket': g.nuevo = 1; pay(G.price, 'forfaits'); G.visitors++; R.seen++; G.today = (G.today | 0) + 1;
        if (G.price > S.fair() * 1.25) mood(g, -4, 'El forfait es caro para lo que hay'); else if (G.price < S.fair() * .8) mood(g, 3, 'Buen precio');
        return decide(g);
      case 'enter': { const b = g.b, T = BLDS[b.t]; if (b.ob || (b.in | 0) >= capOf(b)) { g.b = null; return decide(g); } b.in = (b.in | 0) + 1; g.st = 'in'; g.t = (T.need == 'wc' || T.need == 'gear' ? 2.5 : 7) * lv(b).sp; return; }
      case 'queue': { const l = g.l, r = R.lift[l.id]; if (!r || !skiLift(l) || G.h > ultima(l)) { if(g.family)clearFamily(g);if(g.mountain)return decide(g);if (g.h2) return goHome(g); g.h2 = G.h > ultima(l); return G.h >= CLOSE || G.h > g.leaveH ? goHome(g) : decide(g); } g.st = 'queue'; COLA.entra(l, g); return; }
      case 'run': { const o = g.rp; return G.pistes.includes(o.p) && skiable(g,o.p) ? startRun(g, o.p, o.i) : decide(g); }
      case 'home': if (g.car && g.car.st == 'park') { g.car.back++; return out(g); } if (g.hotel) return out(g); g.st = 'stop'; return;
      default: return decide(g);
    }
  } else if (g.st == 'in') {
    if ((g.t -= dt) > 0) return;
    const b = g.b, T = BLDS[b.t]; b.in--; b.use = (b.use | 0) + 1; g.b = null; [g.x, g.z] = CAM.sal(b.x, b.z);
    if (T.pay) { const v = Math.round(T.pay * lv(b).pay); pay(v, 'servicios'); b.earn = (b.earn | 0) + v; }
    if (T.need == 'gear') g.gear = true; else if (T.need == 'learn') IA.lesson(g); else g[T.need] = 0;
    if(T.need==='hun'){g.wc+=15;g.ate=true;}
    const view = T.need == 'hun' && alti(b.x, b.z) > 44;
    mood(g, T.joy * (lv(b).joy || 1) * (view ? 1.6 : S.enPueblo(b) ? 1 + VENTAJA.gusto * S.ambiente() : 1), T.need == 'learn' ? 'La clase me ha venido genial' : view ? 'Comer con estas vistas es otra cosa' : { hun: 'He comido bien', wc: 'Baños limpios, por fin', gear: 'Ya tengo mis esquís', tir: 'Esto sí que es descansar' }[T.need]);
    // si el edificio está arriba, junto a la salida de un remonte, puede volver a esquiar desde ahí
    const top = G.lifts.filter(l=>l.familyPisteId==null).map(l => [l, dist(l.bx, l.bz, g.x, g.z)]).filter(([l]) => RED.local(g.x,g.z,l.bx,l.bz) && R.lift[l.id].out.length).sort((a, c) => a[1] - c[1])[0];
    if (top && alti(g.x, g.z) > 10) return goTo(g, top[0].bx, top[0].bz, 'think'), g.up = top[0], g.then = 'top';
    decide(g);
  } else if (g.st == 'queue') {
    g.t += dt; if (g.t > 11) { g.sat -= dt * .3; if (g.t > 20 && !g.fed) { g.fed = 1; mood(g, -5, 'Hay demasiada cola'); } }
    const l = g.l, r = R.lift[l.id], i = r.q.indexOf(g);
    if (!skiLift(l) || r.down > 8 || g.t > 60 || G.h > ultima(l)) { r.q.splice(i, 1); if(g.family)clearFamily(g);mood(g, -4, 'He esperado para nada'); decide(g); }
  } else if (g.st == 'ski') {
    if(!skiable(g,g.p))return assistedReturn(g);
    const p=g.p,pts=p.pts,last=pts.length-1, i0=Math.min(last-1,Math.floor(g.s/2)),a=pts[i0],b=pts[i0+1];
    const s = (height(a[0], a[1]) - height(b[0], b[1])) / 2, want = (g.family===p ? (p.use==='sled'?8:6.5) : [11.2, 18.2, 23, 27][g.pace??g.skill]) * clamp(.55 + s * 1.3, .45, 1.45);
    // Si cambia la red, aún se pueden tomar los desvíos que quedan por delante.
    if(g.trip&&(g.trip.graph!==R.graph||g.trip.next&&!skiable(g,g.trip.next.p)||g.trip.l&&!canBoard(g,g.trip.l)))
      g.trip=itinerary(g,{p,i:g.s/2});
    g.v += (want - g.v) * Math.min(1, dt * 1.5); g.s += g.v * dt; g.w += dt * (1.6 + g.v * .16);
    // Primero se avanza, después se interpola, sin saltarse un desvío a velocidad alta.
    const exit=g.trip?.exit??last;
    g.s=Math.min(g.s,exit*2);
    const k=g.s/2,i=Math.min(last-1,Math.floor(k)),f=k-i,A=pts[i],B=pts[i+1];
    const dx=B[0]-A[0],dz=B[1]-A[1],L=Math.hypot(dx,dz)||1;
    const edge=Math.min(1,(g.s-g.seg)/4,(exit*2-g.s)/4);
    const turn=g.family?.use==='sled' ? .13 : g.skill===0 ? .6 : .45;
    const offset=(g.lane+Math.sin(g.w)*turn)*S.widthAt(p,k)*edge;
    g.x=A[0]+dx*f-dz/L*offset;g.z=A[1]+dz*f+dx/L*offset;
    g.dir=Math.atan2(dx,dz)-Math.cos(g.w)*(g.family?.use==='sled' ? .12 : .55)*edge;
    R.pj[p.id].n2 = (R.pj[p.id].n2 | 0) + 1;
    if(g.family===p){
      if(g.s>=last*2){g.x=pts[last][0];g.z=pts[last][1];familyFinish(g,p);return decide(g);}
      return;
    }
    const risk = dt * 6e-4 * (1 + Math.max(0, p.diff - g.skill) * 5) * (p.q < 35 ? 2 : 1) * (1 + R.pj[p.id].n * (p.wide ? 3.375 : 5) * ESC / (p.len*S.widthAt(p,i+f)));
    if (Math.random() < risk) return endRun(g), hurt(g);
    if(g.s>=exit*2){
      const trip=g.trip,next=trip?.next;
      if(next&&G.pistes.includes(next.p)&&skiable(g,next.p)&&
          R.pj[p.id].joins.some(t=>t.i===exit&&t.p===next.p&&t.to===next.i)){
        endRun(g);return aPista(g,next);
      }
      if(exit<last&&(!trip.l||!canBoard(g,trip.l))){
        // Un cierre durante el descenso invalida el plan, nunca la geometría.
        g.trip=itinerary(g,{p,i:exit});return;
      }
      g.trip=null;endRun(g);
      if(trip?.l&&canBoard(g,trip.l)&&RED.local(g.x,g.z,trip.l.ax,trip.l.az)){
        if(RED.plaza(g.x,g.z))g.mountain=false;
        if(findBld(g,g.mountain?8:40))return;
        g.l=trip.l;return goTo(g,...COLA.final(g.l),'queue');
      }
      decide(g);
    }
  } else if (g.st == 'hurt') { if ((g.t -= dt) <= 0) { g.leaveH = Math.min(g.leaveH, G.h + 1); assistedReturn(g); } }
}

/* ---------- Remontes ---------- */
function board(l, r, c, i) { if(!skiLift(l)||G.h>ultima(l))return; const T = LIFTS[l.t], sube = r.q.length ? COLA.sube(l, r, T.cap - c.length) : []; for (const g of sube) monta(l, r, c, i, g, T); }
function monta(l, r, c, i, g, T) { r.wt = (r.wt || 0) + g.t; r.wn = (r.wn || 0) + 1; g.st = 'ride'; g.did['l'+l.id]=1; g.nightSki = G.h>=CLOSE && S.nightLift(l); g.ci = i; g.seat = c.length; c.push(g); r.today++; if (T.warm) mood(g, .8 * T.warm); const co = S.mjn(l, 'com'); if (co > 1) { mood(g, CMX[co]); if (!g.did.com) { g.did.com = 1; mood(g, co + 1, 'Qué cómodo es este remonte'); } } else if ((l.t == 'telesqui' || l.t == 'ancla') && g.skill == 0) mood(g, -.5); }
function stepLift(l, dt) {
  const r = R.lift[l.id], T = LIFTS[l.t];
  if (r.down > 0) {
    r.down -= dt * (1 + G.staff.mec * .8);
    for (const c of r.car) for (const g of c) g.sat -= dt * .35;
    if (r.down <= 0) say(tx`${nom(l)} vuelve a funcionar.`, 'ok'); return;
  }
  const night = !skiLift(l) || G.h < OPEN, busy = night && r.car.some(c => c.length);
  if (night && !busy) { if (G.h > (G.noc?.ski?NIGHT_CLEAR:18.8) && G.h < 28 && !off(l) && G.noc?.mec.includes(l.id)) r.ph = (r.ph + T.sp * .3 * dt) % (r.L * 2); return; } // de noche, los que están en revisión giran despacio y vacíos
  if (l.fail && G.h > l.fail) { l.fail = 0; r.down = S.para(l); for (const c of r.car) for (const g of c) mood(g, -5, 'Me quedé colgado en el remonte'); say(tx`Avería en ${nom(l)}.` + ' ' + (G.staff.mec ? tx('Los mecánicos van para allá.') : tx('Sin mecánicos tardará más.')), 'bad', [l.ax, l.az]); S.on('sfx', 'bad'); return; }
  if (l.ob) return; if (r.dwell > 0) { r.dwell -= dt; if (T.dwell && !off(l)) for (const c of r.car) if (c.at && c.length < T.cap) board(l, r, c, r.car.indexOf(c)); return; }
  const wind = G.fc[0]?.k == 'ventisca' ? T.wind : 1, step = T.sp * S.vel(l) * wind * dt, L2 = r.L * 2, sp = L2 / r.n;
  for (let i = 0; i < r.n; i++) {
    const d0 = (r.ph + i * sp) % L2, d1 = d0 + step, c = r.car[i];
    if (d0 < r.L && d1 >= r.L && c.length) { for (const g of c.splice(0)) atTop(g, l); }
    if (T.dwell) c.at = 0;
    if (d1 >= L2 && !off(l)) board(l, r, c, i);
    if (T.dwell && d1 >= L2) { c.at = 1; r.dwell = T.dwell / S.vel(l); }
  }
  r.ph = (r.ph + step) % L2;
}

/* ---------- Día y noche ---------- */
function closeDay() {
  const f = G.fin, cerrada = !G.today && !S.totalLen()&&!familyDemand(), k0 = cerrada ? .4 : 1; // sin pistas abiertas la estación no abre: remontes parados y plantilla mínima
  if (!cerrada) for (const l of G.lifts) if (!off(l)) pay(-S.upDe(l), 'remontes');
  if(G.noc?.ski) pay(-Math.round(G.pistes.filter(p=>S.nightEligible(p)).reduce((a,p)=>a+p.len*.7,0)+G.lifts.filter(S.nightLift).reduce((a,l)=>a+S.upDe(l)*.16,0)),'otros');
  pay(-Math.round(G.pistes.reduce((a, p) => a + (p.closed || p.ob ? 0 : p.len / ESC*S.widthMean(p)), 0) * .9), 'pistas');
  for (const k in STAFF) pay(-Math.round(STAFF[k].w * G.staff[k] * k0), 'personal');
  let beds = 0; for (const b of G.blds) { const T = BLDS[b.t]; if (T && !b.ob) { pay(-Math.round(b.her ? 0 : T.up * (lv(b).up || 1)), 'edificios'); beds += (T.beds || 0) * (lv(b).cap || 1); } }
  if (G.loan) pay(-Math.round(G.loan * .006), 'otros');
  if (G.ad && --G.ad.left <= 0) { say(tx('Ha terminado tu campaña de publicidad.')); G.ad = null; }
  for(const g of R.guests)if(g.st!=='out')IA.remember(g);
  const s = [...R.sats, ...R.guests.filter(g => g.st != 'out').map(g => g.sat)], avg = s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
  if (avg != null) G.rep = clamp(G.rep + (avg - G.rep) * .29, 5, 100);
  const inc = f.forfaits + f.rent + f.servicios + f.hotel + f.noche + f.premios, exp = f.remontes + f.pistas + f.personal + f.edificios + f.otros + f.nieve;
  const row = { d: G.day, s: G.season, v: G.today | 0, sat: avg == null ? null : Math.round(avg), inc, exp, obr: f.obras, net: inc + exp, m: Math.round(G.money) };
  let wt = 0, wn = 0; for (const l of G.lifts) { const q = R.lift[l.id]; if (q.wn) l.cola = (l.cola ?? q.wt / q.wn) * .5 + q.wt / q.wn * .5; wt += q.wt || 0; wn += q.wn || 0; q.wt = q.wn = 0; }
  row.cola = wn ? Math.round(wt / wn * 10) / 10 : 0; row.rent = f.rent; row.ser = f.servicios; row.noche = f.noche + f.hotel; row.pre = f.premios; G.turn = R.turned; T.cierre(row);
  G.hist.push(row); if (G.hist.length > 90) G.hist.shift();
  G.lastFin = f; G.fin = newFin(); G.lastOps = G.ops; G.ops = {}; R.sats = []; R.warnSoc = 0; G.boost = 0;
  S.on('dayend', row);
}
function nightWork() {
  let can = G.staff.pisa * 150;
  for (const p of G.pistes) { const tr = (p.today | 0) / p.len * ESC; p.q = clamp(p.q - 4, 0, 100); p.sec = p.sec.map((d,i) => Math.max(0, d - tr * .8 / S.widthAt(p,(i+.5)/p.sec.length*(p.pts.length-1)) - CUNDE)); p.sn = Math.min(...p.sec); p.last = p.today | 0; p.today = 0; if(S.family(p))p.lessons=0; }
  PER.noche();
  let mec = G.staff.mec * 2;
  for (const l of [...G.lifts].sort((a, b) => a.cond - b.cond)) { l.cond = clamp(l.cond - (l.over ? .028 : .048) + (mec-- > 0 ? .085 : 0), .2, 1); l.fail = 0; }
}
function newDay() {
  G.day++; G.h = OPEN; G.noc = null; half = -1; R.fab = {}; G.today = 0; R.night = false; R.guests = []; R.cars = [];
  if (G.day >= S.largo()) return S.closeSeason();
  for (const id in R.lift) { const r = R.lift[id]; r.q = []; r.car.forEach(c => c.length = 0); r.last = r.today; r.today = 0; r.down = 0; }
  for (const b of G.blds) b.in = 0;
  weatherSync(wxIndex(G)); workWeeks(STEP / 7);
  for (const l of G.lifts) if (Math.random() < S.averia(l)) l.fail = 10 + Math.random() * 5;
  { const a = [], c = []; for (const p of G.pistes) if (!p.closed && !p.ob) { if (p.sn < need(p) && !p.warn) { p.warn = 1; c.push(p); } else if (p.warn && p.sn > need(p) + 2) { p.warn = 0; a.push(p); } }
    if (c.length > 2) say(tx`Cierran ${c.length} pistas por falta de nieve.`, 'bad'); else for (const p of c) say(tx`${p.name} cierra por falta de nieve.` + (S.conGun(p) ? '' : ' ' + tx('Tócala para encargar cañones para el próximo invierno.')), 'bad', p.pts[0]);
    if (a.length > 2) say(tx`Ya hay nieve: abren ${a.length} pistas más.`, 'ok'); else for (const p of a) say(tx`Ya hay nieve en ${p.name}: abre hoy.`, 'ok', p.pts[0]); }
  if (G.day >= G.evDay && !G.ev && G.pistes.length) { const o = Object.keys(EVENTS).filter(k => EVENTS[k].ok(G)), n = o.filter(k => k != G.evU); G.ev = { k: pick(n.length ? n : o) }; G.evU = G.ev.k; G.evDay = G.day + 3 + Math.floor(Math.random() * 3); S.on('event'); } else if (G.ev && G.ev.age++ > 1) G.ev = null;
  if (G.ev) G.ev.age |= 0;
  S.rebuild(); if(G.camps.booking)CAMPS.tick(); planArrivals(); madruga();
  if (R.turned > 8) say(tx`Hoy se quedan fuera ${R.turned} visitantes: falta aparcamiento.`, 'bad');
  if (G.money < 0) say(tx('Estás en números rojos. Sube ingresos, recorta gastos o pide un préstamo.'), 'bad');
  S.on('newday'); if (S.estrena()) S.on('especial', S.semana());
}

/* ---------- Imprevistos ---------- */
const EVENTS = {
  cole: { ok: () => 1, t: 'Excursión escolar', d: 'Un colegio quiere traer a 30 alumnos hoy a mitad de precio.', a: 'Que vengan', b: 'Hoy no', yes() { R.come.push({ t: G.h + .05, n: 30, bus: 1 }); pay(-Math.round(G.price * 15), 'otros'); return tx('El autobús ya sube por la carretera.'); }, no: () => tx('Buscarán otra montaña.') },
  tele: { ok: () => G.money > 3000, t: 'Un equipo de televisión', d: 'Grabarán la estación si les pagas estancia y comidas: 1.500 €.', a: 'Pagar 1.500 €', b: 'Rechazar', yes() { pay(-1500, 'otros'); G.ad = { k: 'redes', left: 4 }; return tx('El reportaje traerá más gente durante cuatro semanas.'); }, no: () => tx('Se van a grabar vacas.') },
  carrera: { ok: () => !G.camps?.booking && !G.camps?.offer && !RACE.active(RACE.booked()) && G.pistes.some(p => p.diff > 1 && openP(p)), t: 'Carrera regional', d: 'La federación busca una pista roja o negra bien cuidada. Premio: 4.000 €.', a: 'Ofrecer la pista', b: 'Pasar', yes() { const p = G.pistes.filter(p => p.diff > 1 && openP(p)).sort((a, b) => b.q - a.q)[0]; if (p.q >= 60) { pay(4000, 'premios'); G.rep = Math.min(100, G.rep + 4); return tx`La carrera en ${p.name} es un éxito.`; } G.rep = Math.max(5, G.rep - 3); return tx`${p.name} estaba demasiado pisada y se suspende la carrera.`; }, no: () => tx('La harán en otro valle.') },
  inspector: { ok: () => G.lifts.length > 1, t: 'Inspección de remontes', d: 'Puedes pagar 1.200 € por una revisión a fondo o arriesgarte a la visita.', a: 'Pagar revisión', b: 'Arriesgarse', yes() { pay(-1200, 'otros'); for (const l of G.lifts) l.cond = 1; return tx('Todos los remontes quedan como nuevos.'); }, no() { const bad = G.lifts.filter(l => l.cond < .75).length; if (bad) { pay(-900 * bad, 'otros'); return tx`Multa por los remontes en mal estado: ${bad}.`; } return tx('El inspector no encuentra nada. Bien hecho.'); } }
};
S.EVENTS = EVENTS;
S.answer = yes => { const e = EVENTS[G.ev.k]; G.ev = null; say(yes ? e.yes() : e.no()); };

/* ---------- Objetivos ---------- */

/* ---------- Bucle ---------- */
let slow = 0;
S.tick = dt => {
  if (G.sum) { G.sum.f = (G.sum.f || 0) + dt / 7; G.t += dt; while (G.sum&&G.sum.f >= 1) { G.sum.f -= 1; summerWeek(); } goals(dt); return; }
  snowClock();
  const day = G.h < CLOSE, h0 = G.h;
  G.h += dt * NOC.ritmo(G.h); G.t += dt; if (!day) NOC.tick(h0, G.h);
  CAMPS.tick();
  if(h0<18&&G.h>=18&&RACE.booked()){G.raceSession=null;S.rebuild();if(G.noc)G.noc.ski=+S.hasNight();S.on('work');}
  if (h0 < CLOSE && G.h >= CLOSE) { R.night = true; NOC.anochece(); G.noc.ski = +S.hasNight(); S.on('noche', G.noc); }
  for (const h of [15.6, 16.7, 17.4, 18, 19.4, 21]) if (h0 < h && G.h >= h && R.guests.some(g => g.st == 'stop')) arrive({ bus: 1, n: 0 });
  const final = G.noc?.ski ? NIGHT_CLEAR : 20;
  if (h0 < final && G.h >= final) {
    for (const g of R.guests) if (g.st != 'out' && (g.st != 'walk' || !g.leave)) { if(g.car)g.car.back++;if(g.st=='in'&&g.b)g.b.in--;out(g); }
    for (const id in R.lift) { const q=R.lift[id];q.q=[];q.car.forEach(c=>c.length=0); }
    // No se pisa ninguna pista mientras los últimos esquiadores siguen bajando.
    if(G.noc && G.noc.groomStart==null){for(const p of G.pistes)p.qc=p.q;nightWork();G.noc.pis=(R.groom||[]).map(p=>p.id);G.noc.grooms=R.groomJobs||[];G.noc.groomStart=final;}
  }
  for (const c of R.cars) stepCar(c, dt); R.cars = R.cars.filter(c => c.st != 'gone');
  if (G.h >= 24 + OPEN) { snowClock(); closeDay(); newDay(); }
  while (R.come.length && R.come[R.come.length - 1].t <= G.h && G.h < 14.5) arrive(R.come.pop());
  for (const g of R.guests) if (g.st == 'walk' && g.then == 'top') { const d = dist(g.x, g.z, g.tx, g.tz); if (d < 1) { const r = R.lift[g.up.id]; if (r) { leaveTop(g, r, g.up); } else g.then = 'think'; } }
  CAM.mira(); CAM.vale = true; for (const l of G.lifts) { COLA.remonte(l, R.lift[l.id], dt); stepLift(l, dt); } COLA.taquillas(dt, g => { g.b = null; g.st = 'walk'; g.then = 'ticket'; g.tx = g.x; g.tz = g.z; g.ruta = null; });
  for (const g of R.guests) if (g.st != 'ride' && g.st != 'stop') stepGuest(g, dt); CAM.vale = false;
  goals(dt);
};
function goals(dt) {
  if ((slow += dt) > .5) {
    slow = 0; R.guests = R.guests.filter(g => g.st != 'out');
    const n = {}; for (const g of R.guests) if (g.st == 'ski') n[g.p.id] = (n[g.p.id] | 0) + 1;
    for (const p of G.pistes) R.pj[p.id].n = n[p.id] | 0;
    T.tick();
  }
}
S.loan = n => { if (G.sand) return; if (n > 0 && G.loan + n > 60000) return; if (n < 0) { n = -Math.min(-n, G.loan, Math.max(0, G.money)); } G.loan += n; G.money += n; };
S.advert = k => { const a = ADS[k]; if (G.ad || G.money < a.cost) return; pay(-a.cost, 'otros'); G.ad = { k, left: a.days }; };
const NOC = S.NOC = (root.TEMPORADA || require('./temporada.js'))(S, { pay, capOf, lv, off }); if (!root.PERSONAL) require('./personal.js'); const PER = S.PER = root.PERSONAL(S, { tx, say, mood }); S.loc = () => L.loc[L.id];
if (!root.RETOS) require('./retos.js'); T = S.RETOS = root.RETOS(S, { tx, openP, off, nom, loc: () => L.loc[L.id] });
if (!root.COMPETICION) require('./competicion.js'); const RACE=S.RACE=root.COMPETICION(S,{tx});
if(!root.CAMPAMENTOS)require('./entrenamientos.js');
const CAMPS=S.CAMPS=root.CAMPAMENTOS(S,{pay,tx,lv});
root.SIM = S; if (typeof module != 'undefined') module.exports = S;
})(typeof window != 'undefined' ? window : globalThis);

